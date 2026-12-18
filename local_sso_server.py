"""
Zero-dependency local HTTP server for testing the Company OIDC PKCE POC
against http://127.0.0.1:6000/callback without browser CORS blocks.

Usage:
    python local_sso_server.py
Then open:
    http://127.0.0.1:6000/
"""

import json
import os
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

HOST = "127.0.0.1"
PORT = 6000
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))


class SsoPocHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/callback":
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/token":
            self._proxy_form_post()
            return
        if parsed.path == "/api/userinfo":
            self._proxy_userinfo()
            return
        self.send_error(404, "Not Found")

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def _send_json(self, status, payload_bytes):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload_bytes)))
        self.end_headers()
        self.wfile.write(payload_bytes)

    def _proxy_form_post(self):
        try:
            data = self._read_json_body()
            target_url = data.get("tokenEndpoint", "")
            form_body = data.get("body", "").encode("utf-8")
            if not target_url.startswith("https://"):
                self._send_json(400, json.dumps({"error": "invalid_token_endpoint"}).encode("utf-8"))
                return

            req = urllib.request.Request(
                target_url,
                data=form_body,
                headers={"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                self._send_json(resp.status, resp.read())
        except urllib.error.HTTPError as exc:
            self._send_json(exc.code, exc.read())
        except Exception as exc:
            self._send_json(502, json.dumps({"error": "proxy_error", "error_description": str(exc)}).encode("utf-8"))

    def _proxy_userinfo(self):
        try:
            data = self._read_json_body()
            target_url = data.get("userinfoEndpoint", "")
            token = data.get("accessToken", "")
            if not target_url.startswith("https://") or not token:
                self._send_json(400, json.dumps({"error": "invalid_userinfo_request"}).encode("utf-8"))
                return

            req = urllib.request.Request(
                target_url,
                headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
                method="GET",
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                self._send_json(resp.status, resp.read())
        except urllib.error.HTTPError as exc:
            self._send_json(exc.code, exc.read())
        except Exception as exc:
            self._send_json(502, json.dumps({"error": "proxy_error", "error_description": str(exc)}).encode("utf-8"))


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), SsoPocHandler)
    print(f"Serving SSO POC at http://{HOST}:{PORT}/ (callback: http://{HOST}:{PORT}/callback)")
    server.serve_forever()
