# 3D LAB / FIELD — Engineering 2.0

A spatial interaction studio with real-time 3D rendering, hand tracking, parametric mesh deformation, project history and optional rigid-body simulation.

## Development and release

Node.js 22 or newer is required for the build/test toolchain.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Serve `dist/` using a local HTTP server; the raw source also works on localhost with pinned CDN imports. Vercel builds the production distribution using the lockfile. The model is downloaded on demand from its pinned official Google URL. The runtime JS and WASM libraries are served locally in a production build.

## Architecture

- `index.html`, `field.js`, `field.css`: procedural landing experience.
- `studio.html`, `studio.css`, `studio.js`: editor shell and interaction coordinator.
- `core/project.mjs`: validated project schema, history and local storage with backup.
- `core/gestures.mjs`: stable hand association, temporal hysteresis and smoothing.
- `core/vision.mjs`, `core/vision-worker.js`: cancellable vision pipeline with one in-flight frame and main-thread fallback.
- `core/geometry.mjs`: geometry construction and reversible mesh deformation.
- `core/rendering.mjs`: renderer and GPU lifecycle.
- `core/rigid-physics.mjs`, `core/physics.mjs`: optional Rapier dynamics and deterministic simplified fallback.
- `tests/`: source checks, unit tests and Chromium integration checks.

## Interaction

Index/thumb pinch moves a targeted form; middle/thumb pinch rotates in automatic mode; two index pinches scale and twist. Brief loss of tracking pauses rather than immediately releasing the gesture. Use Bend to deform the entire mesh, or Brush to pull/push a local surface with adjustable radius. Brush strokes are saved with the project. Optional index pinch calibration records only two numeric thresholds. Tools exposes material editing, transforms, backups, imports, exports and history. Switching experiments asks for confirmation and preserves a recoverable backup.

## Limitations

Camera frames are processed in the browser. Webcam accuracy varies by hardware, orientation and light. The worker may fall back to main-thread inference. Camera compositing is not world-anchored AR, and relative depth remains estimated. Rapier uses convex approximations for concave geometry; compatibility physics uses spheres. Mesh editing offers global parametric bending and a localized pull/push brush, not dynamic remeshing or full topology editing. Browser tests simulate camera permission/cancellation; physical webcam and real-device performance tests remain necessary.

## Device diagnostics
The inspector reports actual inference turnaround, p95 frame time, vision backend and physics backend. Measurements depend on device and browser. The build attempts to vendor the versioned hand model; if unavailable it uses the upstream URL. Browser tests enforce bounded deadlines and include a synthetic webcam path.

## Hologram mode
Open `studio.html?mode=hologram` or switch between Field and Hologram in the header. Hologram controls the selected object from anywhere in the camera image: index pinch moves, middle pinch rotates, and two index pinches translate, scale and twist. Relative hand depth is enabled by default in this mode, but is estimated rather than measured. Cycle remote targets with the visible buttons or the touchless target toolbar. The cyan projection is a real-time WebGL visual effect, not a physical hologram or world-anchored AR. Both experiences share the same scene and preserve materials. Field retains precise surface-targeted sculpting and editing.

Hologram defaults to an unobstructed viewport: the command toolbar and camera preview are hidden, the floor and grid are removed, and camera-space movement limits replace the smaller studio bounds. Commands (C) opens touchless tools, V toggles the optional hand/camera visualization, and Tools opens the precision panels. Field's view and mode are restored on exit.

Hologram performance: single-pass projection geometry, no shadows, automatic lower render resolution under sustained low FPS, adaptive worker input resolution, time-based movement smoothing and latency-aware short hand-loss recovery. Real device performance is not guaranteed; diagnostics expose measured FPS and inference turnaround.

Remote control defaults to planar movement to eliminate unintended depth jitter. Depth can be enabled in Commands; it uses a filtered palm-size proxy, not physical depth sensing. F or the center-target button restores the target to the middle without changing its material or shape. The projection retains the built-in opaque material and hidden hand cursors.

## Engineering 3.0
Video-clock scheduling separates vision from rendering. Production attempts a validated classic MediaPipe worker bundle (for the WASM loader), with a throttled, resized main-thread fallback. Hologram uses stable palm anchors, bounded short-horizon visual prediction, quaternion interpolation, sphere/frustum constraints and canonical saved rotations. Physics remains in Field to avoid invisible collision boundaries. Worker startup and real-device latency require runtime verification.

The studio now separates scene object creation, overlay drawing, camera scheduling, geometry, projection, persistence and recovery. Hologram styles live in hologram.css. Checkpoints are mirrored asynchronously to a bounded IndexedDB recovery archive; the primary small project remains in localStorage. CSP is report-only pending browser compatibility verification. The build logs the official model SHA-256 for reproducibility review.

The model is SHA-256 pinned to the official versioned asset obtained in the verified CI build, and checked before WASM initialization. The vision scheduler polls the video clock independently of rendering to handle hidden-video throttling. Expanded QA adds stale interaction cancellation, two-hand remote scaling, archive persistence, dependency auditing, and Firefox/WebKit smoke coverage.

## Engineering 4.0
Startup recovers archived or backup projects before creating defaults. Checkpoint picker exposes prior versions. Scene restoration stages new objects before replacing the existing scene. Remote association uses handedness and wrist velocity. Remote wheel and predicted transforms use camera-space constraints; Field reframes displaced objects. These are targeted regression fixes, not real-device certification.

4.0 adds demand-based GPU submission for unchanged scenes, independent of the camera and frame clocks. Gesture recognition combines valid estimated world landmarks with image-plane distances and supports separately calibrated index and middle thresholds. Old index-only calibration remains readable. World landmarks are not real depth-sensor measurements.

4.0 physics uses compound overlapping sphere colliders for undeformed torus and Field rings, preserving the central opening; deformed or other complex forms still use convex approximations. The preview enforces CSP; browser integration applies the same response headers as Vercel. The security workflow includes development dependencies; CI reports Node unit coverage and tests actual Rapier compound colliders. Performance and security claims require passing release checks.
