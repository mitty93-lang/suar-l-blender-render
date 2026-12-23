# SUARL Blender Render
Synthicsoft Labs LLC — Blender CPU rendering qualification worker.

Initial smoke test builds a procedural cottage, exports GLB, renders PNG, and verifies file headers and SHA-256. GET /status reports readiness; /cottage.glb and /preview.png expose generated outputs. No arbitrary remote code or uploaded scenes accepted. This is a smoke test, not final artistic qualification. Deploy Docker on Render free tier; output is ephemeral and regenerated on restart.
