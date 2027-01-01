"""Serve this folder at http://localhost:8000 (this computer only)."""
import functools, http.server, os
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.path.dirname(os.path.abspath(__file__)))
H.func.extensions_map = {**H.func.extensions_map, ".js": "text/javascript"}
print("Open http://localhost:8000  (Ctrl+C to stop)")
http.server.ThreadingHTTPServer(("127.0.0.1", 8000), H).serve_forever()
