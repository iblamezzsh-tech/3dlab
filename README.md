# 3D LAB — Spatial Studio V5

A browser-based spatial design workspace for creating and manipulating 3D geometry using a webcam or conventional pointer input.

## Run locally

Serve the project root over HTTP on localhost:

```sh
python -m http.server 8000
```

Open http://localhost:8000. Webcam access outside localhost requires HTTPS. The Three.js renderer, MediaPipe WASM runtime and hand-landmarker model load from pinned external CDN URLs; an internet connection is required.

## Workflow

- Explore Form study, Composition and Orbit templates, or create a fresh project.
- Add up to twelve shapes, choose materials, adjust numeric transforms, and navigate the viewport.
- In automatic gesture mode, point at a form and pinch thumb/index to move; pinch thumb/middle to rotate. Two index pinches scale and twist.
- The hand toolbar requires a brief aim and confirmed pinch. Pointer input supports dragging objects and orbiting the background.
- Use the inspector for precision values, adjustable render quality, optional relative depth, gravity and camera compositing.
- Undo and redo up to forty checkpoints. Project changes are stored in browser localStorage; JSON import/export transfers projects. PNG export includes the rendered 3D scene only, not camera footage.

## Structure

- `index.html`: semantic editor and onboarding markup
- `studio.css`: responsive visual system
- `studio.js`: renderer, tracking, project state, and interface
- `tests/smoke.mjs`: syntax, DOM wiring, validation and camera-mapping checks

Run checks with `node tests/smoke.mjs`.

## Limitations and privacy

The camera feed is processed locally, and the app does not upload or store camera frames. Gesture recognition is heuristic; actual latency and accuracy depend on hardware and lighting. The webcam background is a video composite, not world-anchored AR. Relative depth is estimated from apparent hand size. Gravity and collisions use approximate bounding spheres, not exact rigid bodies. Live WebGL and physical webcam testing are still needed.
