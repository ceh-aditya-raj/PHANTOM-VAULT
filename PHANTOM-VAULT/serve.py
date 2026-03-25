import http.server
import socketserver
import json
import uuid
import os
import time

PORT = 8000
DIRECTORY = "."
LOG_FILE = "access_log.txt"

mock_vault = {}

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def do_POST(self):
        if self.path == '/api/upload':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            admin_secret = self.headers.get('X-Admin-Secret')
            if not admin_secret:
                self.send_response(401)
                self.end_headers()
                return

            payload = json.loads(post_data)
            vault_id = str(uuid.uuid4())
            
            mock_vault[vault_id] = {
                "files": payload['files'],
                "vaultKey": payload.get('vaultKey'),
                "expiry": payload['expiry'],
                "singleUse": payload['expiry'] == 0,
                "createdAt": time.time()
            }

            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({"id": vault_id}).encode())

    def do_GET(self):
        if self.path == '/api/admin/vaults':
            admin_secret = self.headers.get('X-Admin-Secret')
            if not admin_secret:
                self.send_response(401)
                self.end_headers()
                return
            
            vaults = []
            for vid, data in mock_vault.items():
                vaults.append({
                    "id": vid,
                    "vaultKey": data.get('vaultKey'),
                    "fileCount": len(data['files']),
                    "expiry": data['expiry'],
                    "uploadedAt": data.get('createdAt', time.time()) * 1000
                })
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(vaults).encode())

        elif self.path.startswith('/api/download/'):
            vault_id = self.path.split('/')[-1]
            session_id = self.headers.get('X-Session-ID', 'UNKNOWN')
            
            if vault_id in mock_vault:
                data = mock_vault[vault_id]
                
                with open(LOG_FILE, "a") as f:
                    f.write(f"[{time.ctime()}] ACCESS_GRANTED: Vault={vault_id} Session={session_id}\n")

                if data['expiry'] > 0 and (time.time() - data['createdAt']) > data['expiry']:
                    del mock_vault[vault_id]
                    self.send_response(404)
                    self.end_headers()
                    return

                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps(data).encode())

                if data['singleUse']:
                    del mock_vault[vault_id]
            else:
                self.send_response(404)
                self.end_headers()
        else:
            super().do_GET()

    def do_DELETE(self):
        if self.path.startswith('/api/admin/vaults/'):
            admin_secret = self.headers.get('X-Admin-Secret')
            if not admin_secret:
                self.send_response(401)
                self.end_headers()
                return

            vault_id = self.path.split('/')[-1]
            if vault_id in mock_vault:
                del mock_vault[vault_id]
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode())
            else:
                self.send_response(404)
                self.end_headers()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()

if __name__ == "__main__":
    os.chdir(DIRECTORY)
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        print(f"PHANTOM_VAULT // LOCAL_SIMULATOR_ESTABLISHED")
        print(f"Uplink active at: http://localhost:{PORT}")
        print(f"Access Log: {LOG_FILE}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nSession terminated.")
