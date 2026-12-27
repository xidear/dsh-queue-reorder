#!/usr/bin/env python3
"""MMDB Remote download site + multi-host center (standard library only)."""
import argparse
import base64
import hashlib
import html
import json
import os
import queue
import re
import select
import socket
import struct
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROUTES = {
    "/": "index.html",
    "/index.html": "index.html",
    "/app.apk": "app.apk",
    "/qr.svg": "qr.svg",
}

CENTER_LOCK = threading.Lock()
DEFAULT_CENTER_CODE = "CHANGE-ME-CENTER-CODE"
ONLINE_MS = 15000
MAX_RESULTS = 300
RESULT_TTL_MS = 10 * 60 * 1000
WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
WS_MAX_MESSAGE = 128 * 1024 * 1024
WS_PING_INTERVAL_SECONDS = 15
WS_PING_TIMEOUT_SECONDS = 45
HOST_LINKS = {}
HOST_LINKS_LOCK = threading.Lock()
REMOTE_UI_PATH = re.compile(r'^/remote-ui/([A-Za-z0-9_-]+)(/.*)?$')
REMOTE_UI_OPEN_PATH = re.compile(r'^/remote-ui-open/([A-Za-z0-9_-]+)/?$')


def now_ms():
    return int(time.time() * 1000)


def center_path():
    return os.path.join(Handler.root, "center-state.json")


def load_center_state():
    path = center_path()
    try:
        with open(path, "r", encoding="utf-8") as handle:
            state = json.load(handle)
    except (FileNotFoundError, ValueError):
        state = {}
    if not isinstance(state, dict):
        state = {}
    state.setdefault("version", 1)
    state.setdefault("code", DEFAULT_CENTER_CODE)
    state.setdefault("hosts", {})
    state.setdefault("commands", {})
    state.setdefault("results", {})
    return state


def save_center_state(state):
    path = center_path()
    temporary = path + ".tmp"
    with open(temporary, "w", encoding="utf-8") as handle:
        json.dump(state, handle, ensure_ascii=False)
    os.replace(temporary, path)


def host_view(host):
    host_id = host.get("hostId", "")
    with HOST_LINKS_LOCK:
        link = HOST_LINKS.get(host_id)
        web_tunnel = link is not None and link.alive and link.ready
    return {
        "hostId": host_id,
        "name": host.get("name", ""),
        "platform": host.get("platform", ""),
        "joinedAt": host.get("joinedAt", 0),
        "lastSeen": host.get("lastSeen", 0),
        "online": now_ms() - int(host.get("lastSeen", 0)) < ONLINE_MS,
        "webTunnel": web_tunnel,
    }


class WebSocketConnection:
    """Small RFC 6455 server connection used by the host tunnel."""

    def __init__(self, handler):
        self.socket = handler.connection
        self.reader = handler.rfile
        self.open = True
        self.send_lock = threading.Lock()
        self.last_read_at = time.monotonic()

    @classmethod
    def accept(cls, handler):
        key = handler.headers.get('Sec-WebSocket-Key')
        if not isinstance(key, str) or key.strip() == '':
            return None
        accept = base64.b64encode(hashlib.sha1((key.strip() + WS_GUID).encode('ascii')).digest()).decode('ascii')
        lines = [
            'HTTP/1.1 101 Switching Protocols',
            'Upgrade: websocket',
            'Connection: Upgrade',
            'Sec-WebSocket-Accept: ' + accept,
        ]
        protocols = handler.headers.get('Sec-WebSocket-Protocol')
        if isinstance(protocols, str) and protocols.strip():
            lines.append('Sec-WebSocket-Protocol: ' + protocols.split(',')[0].strip())
        try:
            handler.wfile.write(('\r\n'.join(lines) + '\r\n\r\n').encode('latin-1'))
            handler.wfile.flush()
        except OSError:
            return None
        handler.close_connection = True
        return cls(handler)

    def _read_exact(self, size):
        data = self.reader.read(size)
        if len(data) != size:
            raise EOFError('websocket closed')
        return data

    def _read_frame(self):
        first, second = self._read_exact(2)
        fin = (first & 0x80) != 0
        opcode = first & 0x0F
        masked = (second & 0x80) != 0
        length = second & 0x7F
        if length == 126:
            length = struct.unpack('!H', self._read_exact(2))[0]
        elif length == 127:
            length = struct.unpack('!Q', self._read_exact(8))[0]
        if length > WS_MAX_MESSAGE:
            raise ValueError('websocket frame too large')
        mask = self._read_exact(4) if masked else None
        payload = self._read_exact(length) if length else b''
        if mask is not None:
            payload = bytes(value ^ mask[index & 3] for index, value in enumerate(payload))
        self.last_read_at = time.monotonic()
        return fin, opcode, payload

    def _write_frame_locked(self, opcode, payload):
        header = bytearray([0x80 | opcode])
        length = len(payload)
        if length < 126:
            header.append(length)
        elif length < 65536:
            header.append(126)
            header.extend(struct.pack('!H', length))
        else:
            header.append(127)
            header.extend(struct.pack('!Q', length))
        self.socket.sendall(bytes(header) + payload)

    def _send_frame(self, opcode, payload):
        with self.send_lock:
            if not self.open:
                raise OSError('websocket closed')
            self._write_frame_locked(opcode, payload)

    def send_text(self, text):
        self._send_frame(1, text.encode('utf-8'))

    def ping(self):
        self._send_frame(9, b'qdr')

    def send_json(self, payload):
        self.send_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')))

    def read_message(self):
        fragments = []
        message_opcode = None
        while True:
            try:
                fin, opcode, payload = self._read_frame()
            except (EOFError, OSError):
                return None, None
            if opcode == 8:
                try:
                    self.close()
                except OSError:
                    pass
                return 8, payload
            if opcode == 9:
                try:
                    self._send_frame(10, payload)
                except OSError:
                    return None, None
                continue
            if opcode == 10:
                continue
            if opcode in (1, 2):
                message_opcode = opcode
                fragments = [payload]
            elif opcode == 0:
                if message_opcode is None:
                    raise ValueError('unexpected websocket continuation')
                fragments.append(payload)
            else:
                raise ValueError('unsupported websocket opcode')
            if fin:
                return message_opcode, b''.join(fragments)

    def close(self, code=1000, reason=''):
        with self.send_lock:
            if not self.open:
                return
            payload = struct.pack('!H', code) + str(reason).encode('utf-8')[:120]
            try:
                self._write_frame_locked(8, payload)
            except OSError:
                pass
            self.open = False
        try:
            self.socket.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass


class TunnelStream:
    """One browser-facing byte stream carried by a host tunnel."""

    def __init__(self):
        self.queue = queue.Queue()
        self.lock = threading.Lock()
        self.ended = False

    def push_data(self, data):
        with self.lock:
            if self.ended:
                return
        self.queue.put(('data', data))

    def push_end(self):
        with self.lock:
            if self.ended:
                return
            self.ended = True
        self.queue.put(('eof', None))


class HostTunnel:
    """A host's outbound WS control channel and its raw TCP streams."""

    def __init__(self, host_id, websocket):
        self.host_id = host_id
        self.websocket = websocket
        self.alive = True
        self.ready = False
        self.origin = ''
        self.cookie = ''
        self.streams = {}
        self.streams_lock = threading.Lock()
        self.heartbeat_stop = threading.Event()

    def send_json(self, payload):
        self.websocket.send_json(payload)

    def register(self, stream_id, stream):
        with self.streams_lock:
            self.streams[stream_id] = stream

    def unregister(self, stream_id):
        with self.streams_lock:
            return self.streams.pop(stream_id, None)

    def start_stream(self, stream_id):
        stream = TunnelStream()
        self.register(stream_id, stream)
        self.send_json({'t': 'open', 'id': stream_id})
        return stream

    def dispatch(self, message):
        kind = message.get('t')
        if kind == 'hello' and not self.ready:
            origin = message.get('origin')
            if not isinstance(origin, str):
                return
            parsed = urlparse(origin)
            if parsed.scheme not in ('http', 'https') or not parsed.hostname or parsed.port is None:
                return
            self.origin = origin.rstrip('/')
            cookie = message.get('cookie')
            self.cookie = cookie.replace('\r', '').replace('\n', '') if isinstance(cookie, str) else ''
            self.ready = True
            return
        stream_id = message.get('id')
        with self.streams_lock:
            stream = self.streams.get(stream_id)
        if stream is None:
            return
        if kind == 'data':
            try:
                payload = base64.b64decode(message.get('b') or '')
            except (ValueError, TypeError):
                payload = b''
            stream.push_data(payload)
        elif kind in ('eof', 'close'):
            stream.push_end()

    def _heartbeat(self):
        while not self.heartbeat_stop.wait(WS_PING_INTERVAL_SECONDS):
            if not self.alive:
                break
            if time.monotonic() - self.websocket.last_read_at > WS_PING_TIMEOUT_SECONDS:
                self.close(1001, 'heartbeat timeout')
                break
            try:
                self.websocket.ping()
                self.websocket.send_json({'t': 'ping'})
            except OSError:
                self.close(1001, 'heartbeat failed')
                break

    def run(self):
        threading.Thread(target=self._heartbeat, name='mmdb-tunnel-' + self.host_id, daemon=True).start()
        try:
            while self.alive:
                opcode, payload = self.websocket.read_message()
                if opcode is None or opcode == 8:
                    break
                if opcode not in (1, 2):
                    continue
                try:
                    message = json.loads(payload.decode('utf-8'))
                except (ValueError, UnicodeDecodeError):
                    continue
                if isinstance(message, dict):
                    self.dispatch(message)
        except Exception as error:
            sys.stderr.write('mmdb-remote: host tunnel %s failed: %s\n' % (self.host_id, error))
        finally:
            self.alive = False
            self.ready = False
            self.heartbeat_stop.set()
            with HOST_LINKS_LOCK:
                if HOST_LINKS.get(self.host_id) is self:
                    del HOST_LINKS[self.host_id]
            self.websocket.close(1011, 'tunnel closed')
            with self.streams_lock:
                streams = list(self.streams.values())
                self.streams.clear()
            for stream in streams:
                stream.push_end()

    def close(self, code=1001, reason=''):
        if not self.alive:
            return
        self.heartbeat_stop.set()
        self.websocket.close(code, reason)


def live_host_tunnel(host_id):
    with HOST_LINKS_LOCK:
        link = HOST_LINKS.get(host_id)
        if link is None or not link.alive or not link.ready:
            return None
        return link


class Handler(BaseHTTPRequestHandler):
    server_version = 'MMDBRemote/1.1'
    root = '.'

    def log_message(self, fmt, *args):
        sys.stderr.write('%s %s\n' % (self.address_string(), fmt % args))

    def _send(self, body, ctype, extra=None):
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def _json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get('Content-Length') or 0)
        raw = self.rfile.read(length) if length > 0 else b'{}'
        value = json.loads(raw.decode('utf-8') or '{}')
        if not isinstance(value, dict):
            raise ValueError('JSON body must be an object')
        return value

    def _error(self, status, message):
        self._json({'ok': False, 'error': message}, status)

    def _is_websocket_upgrade(self):
        return (self.headers.get('Upgrade') or '').lower() == 'websocket'

    def _remote_web_method(self):
        parsed = urlparse(self.path)
        remote = REMOTE_UI_PATH.match(parsed.path)
        if remote is None:
            return self._error(404, 'not found')
        return self._serve_remote_http(remote.group(1), parsed)

    def _web_error(self, status, message):
        body = ('<!doctype html><html><head><meta charset="utf-8"><title>MMDB Remote</title></head>'
                '<body style="font:14px system-ui,sans-serif;padding:24px;background:#161616;color:#ddd">'
                '<p>' + html.escape(message) + '</p></body></html>').encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def _serve_host_tunnel(self, parsed):
        query = parse_qs(parsed.query)
        host_id = (query.get('hostId') or [''])[0].strip()
        code = (query.get('code') or [''])[0]
        with CENTER_LOCK:
            state = load_center_state()
            known = host_id in state['hosts']
            code_ok = code == state.get('code')
        if not known:
            return self._error(404, 'unknown host')
        if not code_ok:
            return self._error(403, 'bad center code')
        if not self._is_websocket_upgrade():
            return self._error(426, 'websocket upgrade required')
        websocket = WebSocketConnection.accept(self)
        if websocket is None:
            return self._error(400, 'invalid websocket handshake')
        link = HostTunnel(host_id, websocket)
        with HOST_LINKS_LOCK:
            old = HOST_LINKS.get(host_id)
            HOST_LINKS[host_id] = link
        if old is not None:
            old.close()
        link.run()

    def _serve_remote_open(self, host_id, parsed):
        if live_host_tunnel(host_id) is None:
            return self._web_error(503, '远程主机原生界面尚未连接；请确认主机已更新并在线。')
        path_literal = json.dumps('/remote-ui/' + host_id + '/')
        body = ('<!doctype html><html><head><meta charset="utf-8"><title>打开远程 DSH</title></head>'
                '<body style="font:14px system-ui,sans-serif;padding:24px;background:#161616;color:#ddd">'
                '<p id="status">正在打开远程 DSH…</p><script>'
                'try {'
                'var sid = new URLSearchParams(location.search).get("session") || "";'
                'if (sid) localStorage.setItem("dsh.sessions.current", JSON.stringify({ sessionId: sid }));'
                'else localStorage.removeItem("dsh.sessions.current");'
                'location.replace(' + path_literal + ');'
                '} catch (error) { document.getElementById("status").textContent = String(error); }'
                '</script></body></html>').encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def _build_upstream_request(self, link, host_id, parsed):
        prefix = '/remote-ui/' + host_id
        suffix = parsed.path[len(prefix):] or '/'
        if not suffix.startswith('/'):
            suffix = '/' + suffix
        if parsed.query:
            suffix += '?' + parsed.query
        upstream = urlparse(link.origin)
        lines = [self.command + ' ' + suffix + ' ' + (self.request_version or 'HTTP/1.1')]
        skipped = {'host', 'cookie', 'origin', 'referer', 'sec-fetch-site', 'connection'}
        for name, value in self.headers.items():
            if name.lower() in skipped:
                continue
            lines.append(name + ': ' + value)
        lines.append('Host: ' + upstream.netloc)
        lines.append('Origin: ' + link.origin)
        lines.append('Referer: ' + link.origin + '/')
        lines.append('Sec-Fetch-Site: same-origin')
        if link.cookie:
            lines.append('Cookie: ' + link.cookie)
        connection = 'Upgrade' if self._is_websocket_upgrade() else 'close'
        lines.append('Connection: ' + connection)
        lines.append('')
        lines.append('')
        return '\r\n'.join(lines).encode('latin-1')

    def _send_tunnel_bytes(self, link, stream_id, data):
        if not data:
            return
        for offset in range(0, len(data), 65536):
            chunk = data[offset:offset + 65536]
            link.send_json({'t': 'data', 'id': stream_id, 'b': base64.b64encode(chunk).decode('ascii')})

    def _forward_request_body(self, link, stream_id):
        transfer = (self.headers.get('Transfer-Encoding') or '').lower()
        if 'chunked' in transfer:
            while True:
                line = self.rfile.readline()
                if not line:
                    break
                self._send_tunnel_bytes(link, stream_id, line)
                try:
                    size = int(line.split(b';', 1)[0].strip(), 16)
                except ValueError:
                    break
                if size == 0:
                    while True:
                        trailer = self.rfile.readline()
                        if not trailer:
                            break
                        self._send_tunnel_bytes(link, stream_id, trailer)
                        if trailer in (b'\r\n', b'\n'):
                            break
                    break
                data = self.rfile.read(size + 2)
                self._send_tunnel_bytes(link, stream_id, data)
                if len(data) < size + 2:
                    break
            return
        raw_length = self.headers.get('Content-Length')
        if raw_length is None:
            return
        remaining = int(raw_length)
        while remaining > 0:
            chunk = self.rfile.read(min(655360, remaining))
            if not chunk:
                break
            self._send_tunnel_bytes(link, stream_id, chunk)
            remaining -= len(chunk)

    def _serve_remote_http(self, host_id, parsed):
        link = live_host_tunnel(host_id)
        if link is None:
            return self._web_error(503, '远程主机原生界面通道未连接。')
        stream_id = uuid.uuid4().hex
        try:
            stream = link.start_stream(stream_id)
            request_bytes = self._build_upstream_request(link, host_id, parsed)
            self._send_tunnel_bytes(link, stream_id, request_bytes)
            self._forward_request_body(link, stream_id)
            wrote = False
            while True:
                kind, payload = stream.queue.get()
                if kind == 'data':
                    wrote = True
                    self.connection.sendall(payload)
                else:
                    if not wrote:
                        return self._web_error(502, '远程主机原生界面没有返回数据。')
                    return
        except (OSError, ValueError, ConnectionError):
            return
        finally:
            link.unregister(stream_id)
            try:
                link.send_json({'t': 'close', 'id': stream_id})
            except OSError:
                pass
            self.close_connection = True

    def _serve_remote_websocket(self, host_id, parsed):
        link = live_host_tunnel(host_id)
        if link is None:
            return self._web_error(503, '远程主机原生界面通道未连接。')
        stream_id = uuid.uuid4().hex
        try:
            stream = link.start_stream(stream_id)
            self._send_tunnel_bytes(link, stream_id, self._build_upstream_request(link, host_id, parsed))
            done = False
            while not done:
                try:
                    kind, payload = stream.queue.get(timeout=0.02)
                    while True:
                        if kind == 'data':
                            try:
                                self.connection.sendall(payload)
                            except OSError:
                                done = True
                                break
                        else:
                            done = True
                            break
                        try:
                            kind, payload = stream.queue.get_nowait()
                        except queue.Empty:
                            break
                except queue.Empty:
                    pass
                if done:
                    break
                try:
                    readable, _, _ = select.select([self.connection], [], [], 0.02)
                except (OSError, ValueError):
                    break
                if not readable:
                    continue
                try:
                    chunk = self.connection.recv(65536)
                except OSError:
                    break
                if not chunk:
                    try:
                        link.send_json({'t': 'eof', 'id': stream_id})
                    except OSError:
                        pass
                    break
                self._send_tunnel_bytes(link, stream_id, chunk)
        except (OSError, ValueError, ConnectionError):
            pass
        finally:
            link.unregister(stream_id)
            try:
                link.send_json({'t': 'close', 'id': stream_id})
            except OSError:
                pass
            self.close_connection = True

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path == '/api/ui-tunnel':
            return self._serve_host_tunnel(parsed)
        remote = REMOTE_UI_PATH.match(path)
        if remote is not None:
            if remote.group(2) is None:
                target = '/remote-ui/' + remote.group(1) + '/'
                if parsed.query:
                    target += '?' + parsed.query
                self.send_response(308)
                self.send_header('Location', target)
                self.send_header('Content-Length', '0')
                self.end_headers()
                return
            if self._is_websocket_upgrade():
                return self._serve_remote_websocket(remote.group(1), parsed)
            return self._serve_remote_http(remote.group(1), parsed)
        opened = REMOTE_UI_OPEN_PATH.match(path)
        if opened is not None:
            return self._serve_remote_open(opened.group(1), parsed)
        if path == '/health':
            return self._json({'status': 'ok', 'service': 'mmdb-remote'})
        if path == '/api/hosts':
            with CENTER_LOCK:
                state = load_center_state()
            hosts = [host_view(host) for host in state['hosts'].values()]
            hosts.sort(key=lambda host: host['name'])
            return self._json({'ok': True, 'hosts': hosts})
        if path == '/api/result':
            query = parse_qs(parsed.query)
            result_id = (query.get('id') or [''])[0]
            with CENTER_LOCK:
                state = load_center_state()
            result = state['results'].get(result_id)
            if result is None:
                return self._json({'ok': True, 'status': 'pending'})
            payload = {'ok': True, 'status': 'done', 'resultOk': result.get('ok') is True}
            payload['data'] = result.get('data')
            payload['error'] = result.get('error', '')
            return self._json(payload)
        if path == '/api/config':
            with CENTER_LOCK:
                state = load_center_state()
            return self._json({'ok': True, 'code': state['code']})
        if path == '/app-info.json':
            with open(os.path.join(self.root, 'app-info.json'), 'rb') as f:
                body = f.read()
            return self._send(body, 'application/json; charset=utf-8')
        name = ROUTES.get(path)
        if name is None:
            body = b'not found\n'
            self.send_response(404)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(body)
            return
        target = os.path.join(self.root, name)
        with open(target, 'rb') as f:
            body = f.read()
        if name.endswith('.html'):
            ctype = 'text/html; charset=utf-8'
        elif name.endswith('.svg'):
            ctype = 'image/svg+xml'
        elif name.endswith('.apk'):
            ctype = 'application/vnd.android.package-archive'
            extra = {'Content-Disposition': 'attachment; filename="dsh-better-remote.apk"'}
            return self._send(body, ctype, extra)
        else:
            ctype = 'application/octet-stream'
        self._send(body, ctype)

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        remote = REMOTE_UI_PATH.match(path)
        if remote is not None:
            return self._serve_remote_http(remote.group(1), parsed)
        if path == '/api/join':
            return self._post_join()
        if path == '/api/heartbeat':
            return self._post_heartbeat()
        if path == '/api/result':
            return self._post_result()
        if path == '/api/command':
            return self._post_command()
        return self._error(404, 'not found')

    def do_PUT(self):
        return self._remote_web_method()

    def do_PATCH(self):
        return self._remote_web_method()

    def do_DELETE(self):
        return self._remote_web_method()

    def do_OPTIONS(self):
        return self._remote_web_method()

    def _post_join(self):
        try:
            data = self._read_json()
        except (ValueError, UnicodeDecodeError) as error:
            return self._error(400, 'bad json: %s' % error)
        with CENTER_LOCK:
            state = load_center_state()
            if data.get('code') != state['code']:
                return self._error(403, 'bad center code')
            hosts = state['hosts']
            host_id = data.get('hostId')
            if not isinstance(host_id, str) or host_id not in hosts:
                host_id = uuid.uuid4().hex[:12]
            name = str(data.get('name') or 'DSH')[:120]
            hosts[host_id] = {
                'hostId': host_id,
                'name': name,
                'platform': str(data.get('platform') or ''),
                'joinedAt': hosts.get(host_id, {}).get('joinedAt', now_ms()),
                'lastSeen': now_ms(),
            }
            save_center_state(state)
            return self._json({'ok': True, 'hostId': host_id})

    def _post_heartbeat(self):
        try:
            data = self._read_json()
        except (ValueError, UnicodeDecodeError) as error:
            return self._error(400, 'bad json: %s' % error)
        host_id = data.get('hostId')
        with CENTER_LOCK:
            state = load_center_state()
            host = state['hosts'].get(host_id)
            if host is None:
                return self._error(404, 'unknown host')
            host['lastSeen'] = now_ms()
            if data.get('name'):
                host['name'] = str(data.get('name'))[:120]
            commands = state['commands'].pop(host_id, [])
            for command in commands:
                command['deliveredAt'] = now_ms()
            save_center_state(state)
        return self._json({'ok': True, 'commands': commands})

    def _post_result(self):
        try:
            data = self._read_json()
        except (ValueError, UnicodeDecodeError) as error:
            return self._error(400, 'bad json: %s' % error)
        result_id = data.get('id')
        if not isinstance(result_id, str) or result_id == '':
            return self._error(400, 'missing result id')
        with CENTER_LOCK:
            state = load_center_state()
            state['results'][result_id] = {
                'ok': data.get('ok') is True,
                'data': data.get('data'),
                'error': str(data.get('error') or ''),
                'finishedAt': now_ms(),
            }
            cutoff = now_ms() - RESULT_TTL_MS
            state['results'] = {
                key: value for key, value in state['results'].items()
                if int(value.get('finishedAt', 0)) >= cutoff
            }
            if len(state['results']) > MAX_RESULTS:
                ordered = sorted(state['results'].items(), key=lambda item: item[1].get('finishedAt', 0))
                state['results'] = dict(ordered[-MAX_RESULTS:])
            save_center_state(state)
        return self._json({'ok': True})

    def _post_command(self):
        try:
            data = self._read_json()
        except (ValueError, UnicodeDecodeError) as error:
            return self._error(400, 'bad json: %s' % error)
        host_id = data.get('hostId')
        command_type = data.get('type')
        if command_type not in ('sessions.list', 'session.history', 'session.prompt', 'session.cancel'):
            return self._error(400, 'unsupported command type')
        with CENTER_LOCK:
            state = load_center_state()
            if host_id not in state['hosts']:
                return self._error(404, 'unknown host')
            command_id = uuid.uuid4().hex
            state['commands'].setdefault(host_id, []).append({
                'id': command_id,
                'type': command_type,
                'payload': data.get('payload') if isinstance(data.get('payload'), dict) else {},
                'createdAt': now_ms(),
            })
            save_center_state(state)
        return self._json({'ok': True, 'id': command_id})


class DualStackServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    address_family = socket.AF_INET6

    def server_bind(self):
        try:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        except OSError:
            pass
        super().server_bind()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', default=os.path.dirname(os.path.abspath(__file__)))
    parser.add_argument('--port', type=int, required=True)
    parser.add_argument('--bind', default='::')
    args = parser.parse_args()
    Handler.root = args.root
    try:
        server = DualStackServer((args.bind, args.port), Handler)
    except OSError as error:
        sys.stderr.write('IPv6 bind failed (%s); falling back to 0.0.0.0\n' % error)
        server = ThreadingHTTPServer(('0.0.0.0', args.port), Handler)
    sys.stderr.write('mmdb-remote listening on %s:%d root=%s\n' % (args.bind, args.port, args.root))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
