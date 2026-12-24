#!/usr/bin/env python3
"""MMDB Remote download site server (standard library only)."""
import argparse
import json
import os
import socket
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROUTES = {
    "/": "index.html",
    "/index.html": "index.html",
    "/app.apk": "app.apk",
    "/qr.svg": "qr.svg",
}


class Handler(BaseHTTPRequestHandler):
    server_version = 'MMDBRemote/1.0'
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

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        path = self.path.split('?', 1)[0]
        if path == '/health':
            body = json.dumps({'status': 'ok', 'service': 'mmdb-remote'}).encode()
            return self._send(body, 'application/json; charset=utf-8')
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
