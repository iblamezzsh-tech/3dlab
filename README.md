# 3D LAB / Gesture Engine V3

A browser-based spatial interaction studio built with Three.js and MediaPipe Hand Landmarker.

## Run

Serve the repository over localhost (`python -m http.server 8000`) or HTTPS. Requires WebGL 2 and internet access for pinned CDN libraries and the hand model.

## Gesture controls

Enable camera and allow access. Aim the mirrored cursor at an object. In Gesture auto mode:

- Thumb + index pinch: grab and translate the targeted object; release to stop.
- Thumb + middle pinch: rotate the targeted object.
- Two index pinches: spread to scale and twist to rotate around Z.
- Gravity on: release a moving object to throw it; ground bounce and approximate spherical collisions apply.
- Manual modes and mouse/touch drag remain available. Keyboard 1/2/3 selects manual modes; R resets.

Add up to 12 objects using the library, select via the hierarchy or viewport, duplicate/delete, change materials, orbit the camera, fit the scene, or enable Focus view.

## Limitations

Camera frames are processed locally. Gesture recognition is heuristic; webcam accuracy and latency vary by device and lighting. Collisions use approximate bounding spheres, not exact rigid-body shapes. Gesture menus and full depth tracking are not implemented. Physical webcam testing is required.
