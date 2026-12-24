# SPDX-License-Identifier: LicenseRef-NULLIFY-Attribution-1.0
"""Deterministically build the additive World Engine Studio ZIP."""
import hashlib,sys,zipfile
from pathlib import Path
root=Path(__file__).resolve().parent
files=['README.md','PROVENANCE.md','NOTICE','CITATION.cff','LICENSE-SYNTHICSOFT-ATTRIBUTION','pipeline-reference.json','package.json',
       'project.js','simulation.js','runtime.js','weather-world.js','climate.js','view3d.js','studio.js','style.css','bootstrap.js','build.py','browser_acceptance.py','tests.mjs','test-bootstrap.mjs','package_release.py','verification.json','build/studio.html',
       'assets/three.module.js','assets/loaders/GLTFLoader.js','assets/utils/BufferGeometryUtils.js','assets/utils/SkeletonUtils.js','assets/THREE-LICENSE.txt','assets/THREE-LOADER-LICENSE.txt']
payload={n:(root/n).read_bytes() for n in files}
payload['SHA256SUMS']=(''.join(f'{hashlib.sha256(b).hexdigest()}  {n}\n' for n,b in sorted(payload.items()))).encode()
with zipfile.ZipFile(sys.argv[1],'x',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for n,b in sorted(payload.items()):
        info=zipfile.ZipInfo(n,(2026,12,23,0,0,0));info.external_attr=0o100644<<16
        z.writestr(info,b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
print(hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest())
