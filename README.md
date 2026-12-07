# 3D LAB

A browser-based spatial interaction experiment using Three.js and MediaPipe Hand Landmarker. No backend or account required.

## Run locally

```sh
python -m http.server 8000
```

Open http://localhost:8000 in a WebGL 2 capable browser. On a deployed site, HTTPS is required for webcam access. Internet access is required to load the pinned CDN libraries, WASM and hand model.

## Controls

- Choose one of six geometries.
- Enable camera, grant permission, and show your hand in good light.
- Pinch thumb and index finger to engage; release to stop.
- Move mode: translate in X/Y. Rotate mode: rotate about X/Y. Scale mode: move the pinched hand vertically.
- Pinch with both hands and spread or bring them together to scale in any mode.
- Mouse/touch drag uses the selected mode; mouse wheel scales. Keys 1/2/3 switch modes, R resets.
- Adjust color, wireframe, grid, and sensitivity in the sidebar.

Camera frames are processed locally. Disable camera to stop its tracks. The app does not upload or store frames. GPU hand tracking falls back to CPU if initialization fails.

## Validation

Physical webcam tracking must be tested on a real device. Gesture recognition uses distance heuristics rather than a trained gesture classifier. Single-object manipulation is the initial scope; true 3D depth translation is not yet supported.
