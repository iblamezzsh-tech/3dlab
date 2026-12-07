# 3D LAB / FIELD

An experimental browser-based spatial instrument. The homepage renders a live procedural sculpture, and the studio provides camera-based hand interaction, geometry deformation and multi-object composition.

## Run

Serve this directory on localhost (for example, `python -m http.server 8000`) or deploy to HTTPS. The homepage uses a small native WebGL renderer with a Canvas2D projected-mesh fallback. The studio uses Three.js and MediaPipe loaded from pinned CDN versions. Webcam access requires permission, a compatible browser and internet access for the model.

## Interactions

- Thumb + index pinch: aim, grab and move a form.
- Thumb + middle pinch: rotate in automatic mode.
- Two index pinches: scale and twist.
- Sculpt mode: select Sculpt, then pinch or drag horizontally to deform actual mesh vertices. Reset form restores the original geometry.
- Drag background to orbit the view. Mouse and touch controls remain available.
- Tools opens the inspector, including material, numeric transforms, deformation, quality settings, project files and history.
- Camera World is a video composite, not a world-anchored AR scene. Relative hand depth is experimental.
- Local project storage, JSON import/export, PNG rendering and history are supported. Camera frames are not stored or uploaded by this app.

## Source

`index.html`, `field.css`, `field.js`: live landing experience.
`studio.html`, `studio.css`, `studio.js`: spatial workspace.
Run `node tests/smoke.mjs` for basic source and project checks.

Physical camera performance and the full deployed WebGL studio still require device testing. Collision geometry is approximate.
