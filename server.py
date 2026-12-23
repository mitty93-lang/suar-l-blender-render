import os, subprocess, threading, json, hashlib, struct
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
root=Path("/app/output")
state={"status":"building"}
def build():
 try:
  subprocess.run(["blender","-b","-t","1","--python-exit-code","1","--python","/app/scene.py"],check=True,timeout=600)
  glb=(root/"cottage.glb").read_bytes(); png=(root/"preview.png").read_bytes()
  assert glb[:4]==b"glTF" and struct.unpack_from("<I",glb,8)[0]==len(glb)
  assert png[:8]==b"\x89PNG\r\n\x1a\n"
  state.update(status="ready",files={n:{"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()} for n,b in [("cottage.glb",glb),("preview.png",png)]})
 except Exception as e: state.update(status="failed",error=str(e))
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path in ("/","/healthz","/status"):
   data=json.dumps(state).encode(); typ="application/json"
  elif self.path in ("/cottage.glb","/preview.png") and state["status"]=="ready":
   data=(root/self.path[1:]).read_bytes(); typ="model/gltf-binary" if self.path.endswith("glb") else "image/png"
  else: self.send_error(404); return
  self.send_response(200); self.send_header("Content-Type",typ); self.send_header("Content-Length",str(len(data))); self.end_headers(); self.wfile.write(data)
threading.Thread(target=build,daemon=True).start()
ThreadingHTTPServer(("0.0.0.0",int(os.environ.get("PORT","10000"))),Handler).serve_forever()
