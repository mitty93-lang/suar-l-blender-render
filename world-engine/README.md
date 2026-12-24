# Synthicsoft World Engine Studio 1.0

**Adam Joseph Rivers — CEO & Founder, Synthicsoft Labs LLC**  
https://github.com/mitty93-lang/suar-l-blender-render

World Engine Studio is a reusable local 3D browser-game authoring environment and player runtime. Design multi-scene projects, create hierarchies of entities, configure reusable components, import your own Blender GLB assets, playtest locally, retain progress, and export a completely standalone HTML game. The existing Blender asset-production worker remains independent and unmodified; Studio consumes its exact output contract.

## Quick start

1. Extract the ZIP and open **build/studio.html** in a modern browser with WebGL. The compiler embeds the renderer, engine, editor, examples and licenses. No runtime dependency installation, account, CDN, server or remote API.
2. Explore the two original non-personal **Botanical field lab** and **Orbital depot** worlds. Both demonstrate authored entities, player movement, navigation, collisions, NPC routes, collectible and dialogue objectives, portals and persistent quest rewards. The first also includes a scene hierarchy, dynamic weather, and falling/bouncing marker.
3. Click **Playtest**. WASD/arrows move, Shift sprints, E engages the nearest eligible interaction. Touch controls work for movement and interaction. Drag to orbit the scene, wheel to zoom. Stop to edit again without modifying authored poses.
4. Click **Save project** to download the editable world.json file with all imported local GLBs. **Open** reopens that project. **Export game** downloads a standalone playable HTML file with the complete project, assets, code and controls.

When WebGL cannot be created and Canvas 2D is available, the viewport uses an overhead rendering fallback. Actual 3D rendering requires WebGL. Audio is deliberately absent.

## Authoring workflow

- **Projects:** New creates an initial scene and player. Examples restores the two sample worlds. Save is explicit, in a downloadable JSON file, not limited to browser storage. Open validates its schema, embedded bytes and asset digests.
- **Scenes:** Add, rename, select and delete scenes. Remove existing portal references before deleting destinations. A playable scene contains one root player; portals require a destination with a player.
- **Hierarchy:** Select an entity by name or viewport click. Add a primitive box, solid wall, player, patrol NPC, collectible, physics body, or portal. Change parent and local position, rotation and scale in the inspector. Cyclic parents, unresolved references and invalid transforms reject the edit without replacing the authored project. Reparent children and remove quest links before deleting. Undo/redo retains validated revisions (bounded history with large assets).
- **Components:** Configure JSON fields directly in the inspector, with templates illustrating supported parameters. The rendering, motion and interaction systems are independent of the GUI.
- **Environment:** Choose clear, automatic climate, snow, blizzard, rain, fog, sleet or calm. Set the seed, sky/ground colors and bounds. The day/night clock and climate affect lighting, fog, precipitation visuals and movement traction.
- **Quests:** Enter an array of ordered quest objects, as in the example below. Targets are collect or talk entities within the scene, each assigned to one ordered quest. The HUD identifies progress, next target, compass direction and distance. Completion rewards are exact-once and survive scene travel.
- **Playtest:** Authored projects remain separate from runtime state. Save/Resume stores game progress locally using the project ID; Reset clears local progress. Save data is user-controlled state, not an authenticated achievement record.

Example quest definition:

    [{"id":"survey","name":"Survey the field","steps":["sample-1","guide-1"],"reward":10}]

## Reusable components

| Component | Fields | Behavior |
|---|---|---|
| render | shape, color, size | Box, sphere, cylinder, cone or plane |
| render asset | shape=asset, color, size, assetId, optional clip | Verified embedded GLB geometry and named native animation clip |
| player | speed, radius | Fixed-step, bounded movement, sprint and collision |
| collider | size | Static world-transformed axis-aligned solid |
| rigidBody | radius, bounce, velocity | Prior gravity, ground bounce, damping and obstruction integration |
| npc | speed, route | Waypoint patrol, static collision |
| interaction | kind, radius, message, optional targetScene | Proximity collect/talk or portal |
| script | kind, speed, amplitude | Built-in data-only spin or bob; no arbitrary code execution |

Motion controllers are scene roots. Static colliders cannot share a moving controller or descend from moving entities. Physics is a small gameplay model, not an industrial rigid-body solver.

Example render component:

    {"render":{"shape":"box","color":"#7ca8d1","size":[1,1,1]},"collider":{"size":[1,1,1]}}

## SUARL Blender pipeline intake

The existing worker base f29e502b220c4fb678ed8b80fd6ed6a2c146a42d generates a Blender source scene, GLB, two PNG previews and report. Its GET /status contract contains assets[kind].status and assets[kind].files[name] with byte-count and SHA-256. The worker records structural_pass for its successful geometry/file checks and requests visual review.

Studio integrates this exact **output handoff**, without submitting arbitrary scenes, triggering remote rendering or changing the worker:

1. Save an authorized /status JSON receipt and its matching kind.glb locally.
2. Enter ownership/redistribution-license text in the asset rights field.
3. Expand **SUARL intake**, choose the actual pipeline kind, load the status JSON and import the matching GLB.
4. Studio verifies structural_pass, exact GLB size and hash, and presence and metadata form of the declared .blend, front/back PNG and JSON companion entries. It verifies the imported GLB's self-contained internal structure. The other files are declared by the receipt but are not byte-verified by Studio.
5. Select the asset and Place it into the scene; adjust its render size, transforms and optional animation clip.
6. Export **Asset handoff** for the registry with exact imported file digests, rights, pipeline revision, stage list, and retained qualification state. The manifest omits binary payloads; saved project JSON embeds the actual GLB bytes.

Ordinary Import GLB also supports owner-selected local GLB assets without claiming SUARL structural qualification. The parser supports self-contained uncompressed triangular GLB 2.0, embedded binary and PNG/JPEG images. Per-file 16 MiB and aggregate 32 MiB limits apply. External resource URIs, unsupported required extensions, malformed accessors, nonfinite positions and cyclic/ambiguous mesh hierarchy reject intake. Import only material authorized for the intended use and redistribution. Structural qualification is separate from visual/artistic acceptance.

## Architecture

    Studio UI + edit history
       │
       ├── validated project/scene/asset model (project.js)
       │     ├── editable project JSON
       │     └── SUARL asset handoff
       │
       ├── scene/entity hierarchy ───► Three.js r170 / GLTFLoader (view3d.js)
       │                                     ▲
       └── play runtime (simulation.js) ──────┘
             ├── fixed-step movement and collisions
             ├── prior Physics, NPC, questState, registry (runtime.js)
             ├── prior skyClock, weather effects/navigation (weather-world.js)
             ├── prior winterClimate function (climate.js)
             └── transitions, exact-once quests and save state
       │
       └── compiler/export (bootstrap.js / build.py)
             └── single-file offline editor/player + licenses

The portable project model and simulation have no DOM dependency. The viewport maps authored hierarchy/runtime state to the independent renderer. Studio handles user editing and gameplay controls. The compiler resolves bundled module dependencies through local Blob URLs without CDN requests. The original Expo 0.10 archive and worker remain intact. Only selected generic source modules and licensed renderer code are reused. Personal Christmas world visuals, assets, characters, text and audio are not included.

## Rebuild and tests

    python build.py build/studio.html
    node --test tests.mjs
    node --experimental-vm-modules test-bootstrap.mjs

The optional actual-browser test needs Playwright and a functional Chromium installation:

    python browser_acceptance.py --browser /path/to/chromium

Current qualification: 25/25 native tests passed and the exact 11-module bootstrap/export regression passed, including module dependency rewriting, hostile title escaping, project round trip and license inclusion. The cloud's Chromium launch failed because its executable is absent; the separate browser could not open a file URL or connect to the private loopback test server. Visual WebGL user-interaction acceptance remains open and the browser test is supplied for replay. No production browser-performance or public deployment claim.

## Rights

First-party material uses the exact approved LicenseRef-NULLIFY-Attribution-1.0; preserve creator credit at launch and in exported games. Three.js r170 and loaders/utils retain original MIT licenses/copyright notices. The existing Blender worker and its previous license grants are unchanged. Source provenance is in PROVENANCE.md.
