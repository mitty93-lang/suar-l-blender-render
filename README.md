# SUARL Blender Render & Synthicsoft World Engine

Adam Joseph Rivers — CEO & Founder, Synthicsoft Labs LLC.

An integrated game-development toolset: the Blender render worker produces and qualifies reusable 3D assets, and World Engine Studio lets developers import those assets, author multi-scene browser games, test interactions and export a standalone playable HTML game. The existing renderer stays intact.

## World Engine Studio v1.0.0

- [Documentation and quickstart](world-engine/README.md)
- [Download the complete Studio package](releases/world-engine/Synthicsoft-World-Engine-Studio-v1.0.0.zip)
- [Archive SHA-256](releases/world-engine/SHA256SUMS)
- [Source and architecture](world-engine/)

Extract the package and open `build/studio.html` in a modern WebGL browser. Create scenes and entities, set transforms and component behavior, import local GLBs with the Blender worker's exact receipt, playtest, save a project, and export a self-contained game. The package includes two demo worlds, source, documentation, and reproducible tests.

## Blender render worker

Synthicsoft Labs LLC — Blender CPU rendering qualification worker.

Initial smoke test builds a procedural cottage, exports GLB, renders PNG, and verifies file headers and SHA-256. GET /status reports readiness; /cottage.glb and /preview.png expose generated outputs. No arbitrary remote code or uploaded scenes accepted. This is a smoke test, not final artistic qualification. Deploy Docker on Render free tier; output is ephemeral and regenerated on restart.
