#!/usr/bin/env python3
"""MMDB Remote download site + multi-host center (standard library only)."""
import argparse
import json
import os
import socket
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
    return {
        "hostId": host.get("hostId", ""),
        "name": host.get("name", ""),
        "platform": host.get("platform", ""),
        "joinedAt": host.get("joinedAt", 0),
        "lastSeen": host.get("lastSeen", 0),
        "online": now_ms() - int(host.get("lastSeen", 0)) < ONLINE_MS,
    }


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

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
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
        path = urlparse(self.path).path
        if path == '/api/join':
            return self._post_join()
        if path == '/api/heartbeat':
            return self._post_heartbeat()
        if path == '/api/result':
            return self._post_result()
        if path == '/api/command':
            return self._post_command()
        return self._error(404, 'not found')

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
