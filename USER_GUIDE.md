# SenseyFlow — User Guide
**Professional Adobe After Effects CEP Extension**  
*Version 1.0.0 • Developed by SenseiTubeAI*

---

## Welcome to SenseyFlow

SenseyFlow is an all-in-one productivity and workflow acceleration extension for **Adobe After Effects 2024+ (Windows 10/11)**. Engineered for professional motion designers, video editors, and visual effects artists, SenseyFlow brings essential timeline, transform, layer, keyframe, curve, expression, 3D, and project management tools into a unified, responsive dark-purple interface.

---

## Quick Navigation

- [1. Transform Tools](#1-transform-tools)
- [2. Quick Layers](#2-quick-layers)
- [3. Precomp Tools](#3-precomp-tools)
- [4. Timeline Tools](#4-timeline-tools)
- [5. Keyframe & Timing Tools](#5-keyframe--timing-tools)
- [6. Easing & Graph Live](#6-easing--graph-live)
- [7. Expressions & Bounce](#7-expressions--bounce)
- [8. Animation Tools](#8-animation-tools)
- [9. 3D & Camera Tools](#9-3d--camera-tools)
- [10. Project & System Tools](#10-project--system-tools)

---

## 1. Transform Tools
*Location: MAIN Tab*

### 9-Point Anchor Point Alignment
- **What it does**: Repositions the anchor point to any of 9 standard positions (Top-Left, Top-Center, Top-Right, Middle-Left, Center, Middle-Right, Bottom-Left, Bottom-Center, Bottom-Right) on selected layers.
- **Safety**: Automatically compensates the layer's Position property so the layer does **not** jump on the screen.
- **Multi-layer support**: Works simultaneously across all selected unlocked layers.

### Comp Alignment Grid
- **What it does**: Aligns selected layers to the composition boundaries: Top, Vertical Center, Bottom, Left, Horizontal Center, Right.
- **Visual Center Accuracy**: Computes exact visual bounding boxes taking layer scale into account.

### Flip Horizontal & Flip Vertical
- **What it does**: Mirrors layers horizontally or vertically around their visual center without altering anchor points.
- **Keyframe awareness**: Safely inverts Scale without corrupting existing keyframe tangents.

### Match Transform
- **What it does**: Copies selected transform properties from the **Source Layer** (first selected) to all other **Target Layers** (remaining selection).
- **Property options**: Check or uncheck Anchor Point, Position, Scale, Rotation, and Orientation.

---

## 2. Quick Layers
*Location: MAIN Tab*

- **Instant Layer Creation**: Single-click creation of:
  - **Adjustment Layer**: Pre-configured with adjustment flag.
  - **Solid Layer**: Configurable dimensions and native color picker.
  - **Null Object**: Centered, guide layer enabled.
  - **Camera**: Standard 35mm two-node camera.
  - **Light**: Point light with shadow casting.
  - **Shape Layer**: Empty vector container ready for drawing.
  - **Text Layer**: Editable text layer centered on screen.
- **Options**:
  - **Name input**: Sets custom name or uses clean standard names.
  - **3D toggle**: Automatically sets created layer as 3D.
  - **Insertion order**: Automatically inserts directly above current selection or at the top of the stack.

---

## 3. Precomp Tools
*Location: MAIN Tab*

- **Normal Precomp**: Precomposes selected layers into a single composition, transferring attributes cleanly and maintaining layer order.
- **Separate Precomp**: Precomposes each selected layer into its own individual composition in a single click.
- **Duplicate Precomp**: Creates an independent, unlinked duplicate in the Project panel and replaces the selected layer in the active composition, allowing edits without altering the original comp.
- **Unprecomp**: Extracts layers from a selected precomposition back into the main timeline, accurately preserving positions, scale, rotation, in/out points, and parenting hierarchies.

---

## 4. Timeline Tools
*Location: MAIN Tab*

- **Sequence Layers**: Staggers selected layers sequentially based on their duration or in/out points, with optional overlap frames.
- **Reverse Sequence**: Sequences selected layers in reverse order.
- **Offset Layers**: Shifts the in-points of selected layers by a specified number of frames (e.g., +5F or -3F).
- **Split Layer**: Splits selected layers at the playhead (Left segment or Right segment).
- **Trim to Work Area**: Trims layer in-point and out-point to the composition's Work Area.
- **Trim to Playhead (Left / Right)**: Sets layer in-point to playhead (Trim Left) or out-point to playhead (Trim Right).
- **Extend Layer to Comp**: Extends selected layers to span the entire composition duration.
- **Set Layer Duration**: Sets layer length to an exact number of frames or seconds.
- **Shift In / Out**: Nudges layer in-points or out-points independently.
- **Ripple Move**: Shifts subsequent timeline layers when moving or trimming a layer.

---

## 5. Keyframe & Timing Tools
*Location: MAIN Tab*

- **Normalize Animation**: Aligns the first keyframe to the layer In-Point and the last keyframe to the layer Out-Point, proportionally redistributing intermediate keyframes without altering easing curves or spatial trajectories.
- **Keyframe Nudge**: Nudges selected keyframes forward or backward by +1F, -1F, +5F, -5F, or a custom frame value with boundary protection at 0f.
- **Keyframe Scale**: Compresses or expands keyframe timing around the first keyframe by 50%, 200%, or a custom percentage.
- **Reverse Keyframes**: Inverts keyframe timing and swaps start/end values while correctly inverting temporal easing tangents.
- **Copy Layer Animation**: Copies keyframes and animations from one layer to others, with an optional **Copy Pos** toggle to preserve target layers' original spatial position baseline.
- **Separate Dimensions**: Toggles X, Y (and Z) position separation on selected layers without corrupting existing keyframe values.

---

## 6. Easing & Graph Live
*Location: EASING Tab*

- **Standard Easing Presets**: Single-click application of:
  - **Linear**: 0% influence.
  - **Ease**: Standard 33% ease.
  - **Ease In / Ease Out**: 50% directional ease.
  - **Ease In Out**: Smooth symmetric S-curve (65% influence).
  - **Hard In / Hard Out**: Dynamic 85% high-velocity curve.
- **Ease Copy & Ease Paste**: Reads the exact incoming and outgoing speed and influence from one keyframe and applies them to any target keyframes across different properties.
- **Graph Live Editor**: Interactive Bezier curve canvas displaying handles for visual curve shaping in real-time.
- **Custom Graph Presets**: Save custom curve profiles to persistent storage, rename them, or delete them anytime.

---

## 7. Expressions & Bounce
*Location: EXPRESSIONS Tab*

- **Expression Controls**:
  - **Remove**: Removes expressions from selected properties without deleting keyframes.
  - **Copy / Paste**: Copies an expression from one property and pastes it to compatible properties on other layers.
  - **Enable / Disable**: Temporarily toggles expression evaluation without deleting code.
- **Built-in Presets**:
  - `Loop` (`loopOut('cycle')`)
  - `Ping Pong` (`loopOut('pingpong')`)
  - `Loop Offset` (`loopOut('offset')`)
  - `Wiggle` (`wiggle(freq, amp)`)
  - `Smooth Wiggle` (Multi-octave smooth motion)
  - `Random` (`seedRandom`)
  - `Float` (Sinusoidal oscillation)
  - `Bounce` (Clean overshoot simulation)
  - `Time Float` (Continuous rotation/motion)
- **Expression Editor**: Read expressions directly from After Effects, preview code, edit inline, and apply back to selected properties.
- **Inertial Bounce Generator**: Generates physics-based overshoot expressions on selected keyframed properties with sliders for Duration, Intensity, and Frequency.

---

## 8. Animation Tools
*Location: ANIMATION Tab*

- **Number Counter**:
  - Generates an automated counting number text animation.
  - Configurable Start Value, End Value, Duration, and Decimal places.
  - Prefix (e.g. `$`) and Suffix (e.g. `%`) support.
- **Trim Paths Tools**:
  - Adds a Trim Paths operator to selected shape layers.
  - **Draw On**: Animates `End` from 0% to 100%.
  - **Draw Off**: Animates `Start` from 0% to 100%.
  - **Ping Pong**: Loops stroke drawing back and forth.

---

## 9. 3D & Camera Tools
*Location: ANIMATION Tab*

- **2D Carousel**: Arranges selected layers along a circular 2D arc with a master Null controller slider rig.
- **3D Carousel**: Converts layers to 3D and arranges them in a cylindrical carousel around the **X**, **Y**, or **Z** axis with automatic tangential Euler orientation.
- **Null Reactor**: Connects multiple layers to a master Null controller with configurable sliders for Position, Scale, Rotation, and Opacity influence.
- **Quick 3D Setup**: Instant production-ready 3D environment with camera, controller null, and light, protected against duplicate creation.
- **Look At This Layer**: Automatically aims a 3D layer or camera directly at a target layer using true composition world coordinate vector math.
- **Parent Chain**: Chains selected layers in sequential parent-child order ($A \to B \to C \to D$) with recursive cycle prevention.
- **Auto-Orientation**: Toggles native AE auto-orientation along motion path or toward active camera.
- **Quick Camera In / Out**: Smooth push-in or pull-out camera moves with automatic distance clamping (caps push-in at 85% of target distance) and keyframe overwrite collision protection.

---

## 10. Project & System Tools
*Location: PROJECT Tab*

- **Organize Project**:
  - Automatically sorts loose Project panel items into standard folders:
    - `01_COMPS`
    - `02_PRECOMPS`
    - `03_FOOTAGE`
    - `04_IMAGES`
    - `05_AUDIO`
    - `06_SOLIDS`
  - Reuses existing folders; never creates empty folders for unused asset types.
  - Never alters user-created custom folders or breaks composition references.
  - Category filter checkboxes let you organize only chosen types.
- **Project & Comp Statistics**:
  - Live counts of Layers, 3D, Text, Shapes, Nulls, Cameras, Lights, and Expressions in the active composition.
  - Total project asset counts across Comps, Precomps, Footage, Images, Audio, and Solids.
- **System RAM & Storage**:
  - Truthfully reports actual **SYSTEM RAM** usage (e.g., `14.2 / 32.0 GB ( 44% )`) via Node.js in CEP.
  - Displays project file path and disk size.
- **Purge Caches**:
  - Instant purging of Image Cache, Undo History, or All Memory.
  - Full Memory & Disk Cache purge with native confirmation dialog.
- **Layer Label Colors**:
  - 16 native AE timeline label color swatches.
  - Automatically skips locked layers safely.
- **Project Snapshots**:
  - Creates timestamped copies of your project file in `SenseyFlow_Snapshots` next to your `.aep`.
  - Non-destructive `File.copy()` leaves your active project and undo history completely untouched.
  - Built-in snapshot browser with file size, timestamps, Windows Explorer opening, and safe deletion.

---

## Offline & Privacy Guarantee

SenseyFlow operates **100% locally and offline**. It makes zero network requests, contains zero tracking or telemetry, requires no internet connection, and never transmits your project data.
