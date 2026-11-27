#!/usr/bin/env python3
"""Local development server for Beekey Medics (npm start).
Same as `python3 -m http.server`, but tells the browser not to cache, so after any code change a
normal refresh always loads the latest files (no blank page from a mix of old and new modules)."""
import http.server, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
print(f'Beekey Medics → http://localhost:{port}')
http.server.ThreadingHTTPServer(('', port), NoCache).serve_forever()
