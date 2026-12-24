# SPDX-License-Identifier: LicenseRef-NULLIFY-Attribution-1.0
"""Deterministic self-contained browser app compiler, no downloads."""
import argparse,base64,json,pathlib,html
ROOT=pathlib.Path(__file__).resolve().parent
MODULES=[
("assets/three.module.js",{}),
("assets/utils/BufferGeometryUtils.js",{"../three.module.js":"assets/three.module.js"}),
("assets/utils/SkeletonUtils.js",{"../three.module.js":"assets/three.module.js"}),
("assets/loaders/GLTFLoader.js",{"../three.module.js":"assets/three.module.js","../utils/BufferGeometryUtils.js":"assets/utils/BufferGeometryUtils.js"}),
("runtime.js",{}),("weather-world.js",{}),("climate.js",{}),("project.js",{}),
("simulation.js",{"./assets/three.module.js":"assets/three.module.js","./runtime.js":"runtime.js","./weather-world.js":"weather-world.js","./climate.js":"climate.js","./project.js":"project.js"}),
("view3d.js",{"./assets/three.module.js":"assets/three.module.js","./assets/loaders/GLTFLoader.js":"assets/loaders/GLTFLoader.js","./assets/utils/SkeletonUtils.js":"assets/utils/SkeletonUtils.js","./project.js":"project.js","./simulation.js":"simulation.js"}),
("studio.js",{"./project.js":"project.js","./simulation.js":"simulation.js","./view3d.js":"view3d.js"})
]
def b64(path):return base64.b64encode((ROOT/path).read_bytes()).decode("ascii")
def safe_json(obj):return json.dumps(obj,ensure_ascii=True,separators=(",",":")).replace("<","\\u003c").replace(">","\\u003e").replace("&","\\u0026")
def build():
    licenses="NULLIFY Attribution License — first-party material\n\n"+(ROOT/"LICENSE-SYNTHICSOFT-ATTRIBUTION").read_text()+"\n\nTHREE.JS / GLTFLoader / BufferGeometryUtils / SkeletonUtils — MIT\n\n"+(ROOT/"assets/THREE-LICENSE.txt").read_text()
    payload={"css":b64("style.css"),"licenses":base64.b64encode(licenses.encode()).decode(),"modules":[{"name":n,"deps":d,"source":b64(n)}for n,d in MODULES]}
    source=(ROOT/"bootstrap.js").read_text()
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Synthicsoft World Engine Studio</title><style>'+(ROOT/"style.css").read_text()+'</style></head><body><noscript>This local browser engine needs JavaScript.</noscript><div id="boot-message" style="padding:24px">Preparing local engine…</div><template id="license-text"><pre>'+html.escape(licenses)+'</pre></template><script>'+source+'\nsynthicBoot('+safe_json(payload)+',"editor",null);</script></body></html>').encode("utf8")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("destination");a=p.parse_args();pathlib.Path(a.destination).write_bytes(build())
