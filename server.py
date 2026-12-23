import os, subprocess, threading, json, hashlib, struct
from pathlib import Path
from urllib.parse import urlsplit
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
root=Path("/app/output")
state={"status":"building","assets":{}}
def build():
 try:
  subprocess.run(["blender","-b","-t","1","--python-exit-code","1","--python","/app/scene.py"],check=True,timeout=600)
  glb=(root/"cottage.glb").read_bytes(); png=(root/"preview.png").read_bytes()
  assert glb[:4]==b"glTF" and struct.unpack_from("<I",glb,8)[0]==len(glb)
  assert png[:8]==b"\x89PNG\r\n\x1a\n"
  state.update(status="smoke_pass",files={n:{"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()} for n,b in [("cottage.glb",glb),("preview.png",png)]})
  for kind in json.loads(Path("/app/pipeline.json").read_text())["assets"]:
   for attempt in range(2):
    try:
     subprocess.run(["blender","-b","-t","1","--python-exit-code","1","--python","/app/engine.py","--",kind],check=True,timeout=600)
     names=[kind+".glb",kind+".blend",kind+"-front.png",kind+"-back.png",kind+".json"]
     data={n:(root/n).read_bytes() for n in names}
     assert data[names[0]][:4]==b"glTF" and struct.unpack_from("<I",data[names[0]],8)[0]==len(data[names[0]]) and all(data[n][:8]==b"\x89PNG\r\n\x1a\n" for n in names[2:4])
     print("SUARL asset qualified:",kind,flush=True)
     state["assets"][kind]={"status":"structural_pass","attempt":attempt+1,"files":{n:{"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()} for n,b in data.items()}}
     break
    except Exception as e:
     print("SUARL asset failure:",kind,str(e),flush=True)
     state["assets"][kind]={"status":"failed","error":str(e)}
  state["status"]="visual_review_required" if all(v["status"]=="structural_pass" for v in state["assets"].values()) else "partial_failure"
 except Exception as e: state.update(status="failed",error=str(e))
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  self.path=urlsplit(self.path).path
  if self.path=="/readyz" and state["status"]!="visual_review_required":
   self.send_error(503); return
  if self.path in ("/","/healthz","/status","/readyz"):
   data=json.dumps(state).encode(); typ="application/json"
  elif self.path[1:] in {"preview.png","cottage.glb"} | {n for v in state["assets"].values() for n in v.get("files",{})} and (root/self.path[1:]).is_file():
   data=(root/self.path[1:]).read_bytes(); typ="model/gltf-binary" if self.path.endswith("glb") else "image/png" if self.path.endswith(".png") else "application/octet-stream"
  else: self.send_error(404); return
  self.send_response(200); self.send_header("Content-Type",typ); self.send_header("Content-Length",str(len(data))); self.end_headers(); self.wfile.write(data)
threading.Thread(target=build,daemon=True).start()
ThreadingHTTPServer(("0.0.0.0",int(os.environ.get("PORT","10000"))),Handler).serve_forever()
