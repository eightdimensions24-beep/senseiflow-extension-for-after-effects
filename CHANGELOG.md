# Changelog — SenseyFlow

All notable changes, architectural implementations, and verification steps for **SenseyFlow** (`com.senseitubeai.senseasyflow`).

---

## [1.0.0] — 2026-09-17

### Initial Production Release

#### 1. Architecture & Bridge
- Built on Adobe CEP 7.0+ runtime with Node.js integration enabled (`--enable-nodejs`).
- Centralized asynchronous CSInterface bridge (`client/js/bridge.js`) and ExtendScript host dispatcher (`host/host.jsx`).
- Universal structured JSON response envelopes `{ success: boolean, message: string, data: object }`.
- Robust error boundary handling with try/catch/finally blocks preventing uncaught exceptions.
- Single source of truth configuration (`client/js/config.js`) for version, extension ID, and brand metadata.
- 100% offline architecture: zero remote dependencies, zero external CDNs, zero analytics, zero telemetry.

#### 2. User Interface & Themes
- Adobe Charcoal, SenseyFlow High-Contrast Purple, and Light AE skin themes with instant synchronization.
- Sticky navigation tabs: `MAIN`, `EASING`, `ANIMATION`, `EXPRESSIONS`, `PROJECT`, `SETTINGS`.
- Responsive layout adapting to narrow (240px), medium (320px), and wide (900px) panels.
- Floating tooltip portal with directional clipping guards.
- Toast notification system with auto-dismiss and color-coded statuses (Success, Info, Warning, Error).
- Native confirmation modal system for destructive actions (Purge All, Delete Snapshots).
- Made by SenseiTubeAI branding with CEP-safe external browser launcher.

#### 3. Transform Tools
- 9-point Anchor Point alignment with automatic position compensation preventing visual layer jumps.
- 6-point Composition boundary alignment grid (Top, V-Center, Bottom, Left, H-Center, Right).
- Flip Horizontal and Flip Vertical with keyframe-aware scale inversion.
- Match Transform with granular property checkboxes (Anchor, Position, Scale, Rotation, Orientation).
- Wrapped in single undo groups.

#### 4. Quick Layers
- Instant single-click creation of Adjustment Layers, Solids (with native AE color picker), Null Objects, Cameras, Lights, Shape Layers, and Text Layers.
- Custom naming and 2D/3D creation toggles.
- Context-aware insertion: places new layers directly above the current selection or at the comp top.

#### 5. Precomp Tools
- Normal Precompose: transfers attributes cleanly, preserving layer stacking order.
- Separate Precompose: simultaneously creates individual compositions for every selected layer.
- Duplicate Precomp: creates true unlinked project duplicates and replaces timeline layers.
- Unprecompose: extracts nested layers into the parent composition while preserving world transforms, in/out points, and parenting hierarchies.

#### 6. Timeline Tools
- Sequence Layers and Reverse Sequence with optional frame overlap.
- Offset Layers forward or backward by custom frame counts.
- Split Layer at playhead (Left or Right segment).
- Trim to Work Area and Trim to Playhead (Left / Right).
- Extend Layer to Comp duration and Set Exact Duration.
- Shift Layer In / Out points independently.
- Ripple Move for subsequent timeline layers.

#### 7. Keyframe & Animation Timing Tools
- Normalize Animation: snaps first keyframe to In-Point and last keyframe to Out-Point, proportionally scaling intermediate keyframes without altering curve shapes.
- Keyframe Nudge: frame-accurate shifting (+1F, -1F, +5F, -5F, Custom) with boundary protection at 0f.
- Keyframe Scale: timing compression/expansion around the first keyframe (50%, 200%, Custom).
- Reverse Keyframes: value inversion and curve mirror with hold keyframe preservation.
- Copy Layer Animation: copies animation with optional Copy Position toggle to preserve positional baselines.
- Separate Dimensions: splits X/Y/Z position channels without destroying keyframe curves.

#### 8. Easing & Graph Live
- Built-in curves: Linear, Ease, Ease In, Ease Out, Ease In Out, Hard In, Hard Out.
- Ease Copy & Ease Paste: cross-property speed and influence transfer.
- Interactive Graph Live Editor: HTML5 canvas with dynamic Bezier curve handles.
- Custom Graph Presets: local storage persistence with rename and delete capabilities.

#### 9. Expressions & Bounce
- Expression tools: Remove, Copy, Paste, Enable, Disable.
- Built-in presets: Loop, Ping Pong, Loop Offset, Wiggle, Smooth Wiggle, Random, Float, Bounce, Time Float.
- Expression Code Editor with syntax highlighting, UTF-8 encoding, and "Read from AE" / "Apply" functions.
- Custom Expression Presets: save, load, and manage custom code in local storage.
- Inertial Bounce Generator: physics-based overshoot generator with Duration, Intensity, and Frequency sliders.

#### 10. Animation Tools
- Number Counter: animated counting text with custom Prefix, Suffix, Duration, and Decimal precision.
- Trim Paths Tools: Draw On (0% to 100%), Draw Off (0% to 100%), and Ping Pong stroke animations.

#### 11. 3D & Camera Tools
- 2D Circular Carousel with master Null controller.
- 3D Cylindrical Carousel along X, Y, or Z axis with automatic tangential Euler orientation.
- Null Reactor: multi-layer reactive controller rig with Influence, Position, Scale, Rotation, and Opacity sliders.
- Quick 3D Setup: instant 3D environment with camera, null controller, and light, protected against duplicate creation.
- Look At This Layer: 3D vector orientation toward target layer using true composition world coordinates.
- Parent Chain: sequential parent-child linking ($A \to B \to C \to D$) with recursive cycle detection.
- Auto-Orientation: along motion path or toward active camera.
- Quick Camera In / Out: smooth push-in / pull-out moves with 85% distance clamping and keyframe collision guards.

#### 12. Project Management & System Tools
- Organize Project: categorizes loose items into standard folders (`01_COMPS`, `02_PRECOMPS`, `03_FOOTAGE`, `04_IMAGES`, `05_AUDIO`, `06_SOLIDS`) with category filter checkboxes.
- Non-destructive folder management: reuses existing folders, never creates empty folders, never alters user custom folders or breaks composition references.
- Real-time Project and Active Composition Statistics counters.
- System RAM monitoring: truthful OS memory querying via Node.js `os` module.
- Storage Status: displays `.aep` file path and disk size.
- Cache Purge: Image Cache, Undo History, All Memory, and native Purge All (Memory & Disk) with confirmation dialog.
- Global Layer Label Colors: 16 native AE timeline label swatches with locked layer skipping.
- Project Snapshots: timestamped `.aep` copies in `SenseyFlow_Snapshots` via native `File.copy()`, with snapshot browser and Windows Explorer integration.

#### 13. Packaging & Installation
- Automated Windows 1-click batch installer (`INSTALL_SENSEYFLOW.cmd`) targeting user-level `%APPDATA%\Adobe\CEP\extensions`.
- Clean batch uninstaller (`UNINSTALL_SENSEYFLOW.cmd`).
- Development mode toggles (`ENABLE_DEV_MODE.cmd`, `DISABLE_DEV_MODE.cmd`) for CEP `PlayerDebugMode` across CSXS versions 7 through 17.
- Complete documentation suite: `README.md`, `USER_GUIDE.md`, `INSTALLATION.md`, `DEVELOPMENT_INSTALL.md`, and `docs/TROUBLESHOOTING.md`.
- Automated release packaging script generating `release/SenseyFlow_v1.0.0_DEV.zip`.
