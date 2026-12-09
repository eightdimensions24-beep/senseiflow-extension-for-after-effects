# SenseyFlow Testing & Verification Guide

This checklist provides step-by-step verification procedures for validating the SenseyFlow extension architecture during development and before release.

---

## Step 4 Transform Tools Test Matrix

The following test cases verify the real Adobe After Effects operations implemented in Step 4.

### 1. Anchor Point Verification (`anchor.*`)
- [ ] **2D Footage / Solid**:
  - Select an unrotated 1920x1080 solid.
  - Click Top-Left (`TL`), Center (`C`), Bottom-Right (`BR`).
  - *Expected*: Anchor Point moves to [0,0], [960,540], [1920,1080]. Position compensates so the layer does NOT visibly jump.
- [ ] **Scaled Layer**:
  - Scale a layer to 175%. Click `TL`, `TR`, `BL`.
  - *Expected*: Anchor point aligns with layer bounds. Visual compensation scales by 1.75x without jumping.
- [ ] **Rotated Layer**:
  - Rotate a layer by 35° or 45°. Click Top-Center (`TC`), Middle-Right (`MR`).
  - *Expected*: Position compensates along rotated local axes. The layer remains stationary in the comp viewport.
- [ ] **Text Layer**:
  - Create a multi-line text layer with variable font size.
  - Click `C` (Center) and `BL` (Bottom-Left).
  - *Expected*: Uses `sourceRectAtTime()` bounding box. Baseline/ascent offsets are respected; zero visual jump.
- [ ] **Shape Layer**:
  - Create parametric and bezier vector shape layers with arbitrary paths.
  - Click all 9 grid points.
  - *Expected*: Shape bounds accurately detected; zero jump.
- [ ] **Precomp Layer**:
  - Select a nested composition layer. Test all 9 anchor grid buttons.
  - *Expected*: Precomp dimensions used; position compensated.
- [ ] **3D Layer**:
  - Enable 3D switch on a layer. Rotate in X, Y, and Z, and apply non-zero Orientation.
  - Test anchor positioning.
  - *Expected*: 3D rotation matrix and orientation applied. Z anchor point preserved; position compensated across all 3 axes.
- [ ] **Parented Layer**:
  - Parent Layer B to rotated Layer A. Change Layer B's anchor point.
  - *Expected*: Visual comp position preserved; local parent coordinates updated cleanly.
- [ ] **Multiple Selection**:
  - Select 5 different layers with varying dimensions, scale, and rotations. Click `C` (Center).
  - *Expected*: Each layer computes its own bounds independently. All 5 anchor points update simultaneously.
- [ ] **Locked Layers & Error Resilience**:
  - Lock 1 layer and select it along with 2 unlocked layers. Click `TR`.
  - *Expected*: Unlocked layers update; toast reports: *"2 layers anchor point updated. (1 locked layer(s) skipped)"*.
  - When only a locked layer is selected: returns *"Selected layer is locked."*
- [ ] **Single Undo**:
  - Perform an anchor point repositioning on multiple layers. Press `Ctrl + Z`.
  - *Expected*: Entire operation reverts in one single undo step under `"SenseyFlow - Anchor Point"`.

---

### 2. Align Layer Verification (`align.*`)
- [ ] **2D Composition Edges**:
  - Select a 200x200 solid at arbitrary position.
  - Click **Align Left**: visual left edge touches comp X = 0.
  - Click **Align Top**: visual top edge touches comp Y = 0.
  - Click **Align Right**: visual right edge touches comp X = comp.width.
  - Click **Align Bottom**: visual bottom edge touches comp Y = comp.height.
  - Click **Align Horizontal Center**: layer visual center = comp.width / 2.
  - Click **Align Vertical Center**: layer visual center = comp.height / 2.
- [ ] **Rotated Layer Alignment**:
  - Rotate a layer by 45°. Click **Align Left** and **Align Top**.
  - *Expected*: Uses transformed bounding box (the furthest corner touches X=0 and Y=0).
- [ ] **Scaled Layer Alignment**:
  - Scale layer to 50% or 250%.
  - *Expected*: Alignment accurately positions the scaled visible boundary.
- [ ] **Parented Layer Alignment**:
  - Align a parented child layer to comp center.
  - *Expected*: Transforms target comp point into parent local space; layer centers in comp.
- [ ] **3D Layer Alignment**:
  - Select a 3D layer. Click Horizontal and Vertical Center.
  - *Expected*: Layer aligns to composition center plane while strictly preserving its Z depth and 3D orientation.
- [ ] **Multiple Layer Alignment**:
  - Select 4 layers scattered across comp. Click **Horizontal Center**.
  - *Expected*: Each layer centers individually relative to the composition.

---

### 3. Flip Horizontal / Vertical (`transform.flip*`)
- [ ] **Flip Horizontal (Centered Anchor)**:
  - Select a layer with anchor in center. Click **Flip H**.
  - *Expected*: Scale X is negated (`-100%`). Layer flips in place.
  - Click **Flip H** again: Scale X restores to positive; orientation toggles back.
- [ ] **Flip Horizontal (Off-Center Anchor)**:
  - Move anchor point to Top-Left (`TL`). Click **Flip H**.
  - *Expected*: Layer flips around its visible center; position compensates so it does NOT jump to the left.
- [ ] **Flip Vertical**:
  - Click **Flip V** on standard and rotated layers.
  - *Expected*: Scale Y is negated; visual center is preserved.
- [ ] **Already Negative Scale**:
  - On a layer with existing negative scale, verify that flipping toggles the sign cleanly back to positive.
- [ ] **Multiple Selection**:
  - Select multiple layers. Click Flip H. All layers flip in place around their respective centers.

---

### 4. Match Transform Verification (`transform.match`)
- [ ] **2D to 2D Match**:
  - Select Source layer first, then Target layer.
  - Check all properties (Anchor, Position, Scale, Rotation). Click `[ MATCH TRANSFORM ]`.
  - *Expected*: Target layer matches Source layer's transform exactly.
- [ ] **Multiple Targets**:
  - Select Source layer first, then 3 target layers. Click `[ MATCH TRANSFORM ]`.
  - *Expected*: All 3 targets match source properties.
- [ ] **Selective Checkboxes**:
  - Check only Scale and Rotation (uncheck Position and Anchor).
  - Click `[ MATCH TRANSFORM ]`.
  - *Expected*: Target's position and anchor point remain untouched; only scale and rotation update.
- [ ] **Cross-Parent / World Space Safety**:
  - Source layer is unparented at [960, 540]. Target layer is child of Layer C (which is translated and rotated).
  - Match Position.
  - *Expected*: Target's position in Layer C's space is computed such that target visually overlays the Source layer in world comp space.
- [ ] **3D to 3D Match**:
  - Match Orientation, X Rotation, Y Rotation, and Z Rotation between 3D layers.
  - *Expected*: All 3D rotation properties and orientation copy accurately.
- [ ] **Animated Source Notification**:
  - Set keyframes on Source layer's position. Click `[ MATCH TRANSFORM ]`.
  - *Expected*: Toast notification informs user: *"Animated transform copying will be handled by the Copy Layer Animation module; applied static values at current time."* Target animation is not corrupted.

---

## Step 5 Quick Layers Test Matrix

The following test suite verifies the Quick Layers creation system in Adobe After Effects:

### TEST A — No Selection (Full Comp Defaults)
In an empty composition (or with all layers deselected), create each Quick Layer:
- [ ] **Adjustment Layer**: Created with full composition dimensions (`comp.width` x `comp.height`), spanning $0$ to `comp.duration`, `adjustmentLayer = true`.
- [ ] **Solid**: Created with full comp dimensions, duration $0$ to `comp.duration`, colored with UI hex color.
- [ ] **Null**: Created with duration $0$ to `comp.duration`, positioned at comp center.
- [ ] **Camera**: Created as 3D Camera spanning full comp duration.
- [ ] **Light**: Created as 3D Point Light spanning full comp duration.
- [ ] **Shape Layer**: Created as clean/empty shape layer spanning full comp duration.
- [ ] **Text Layer**: Created with initial content `"SENSEYFLOW"` spanning full comp duration.

### TEST B — One Selection (Timing Inheritance & Insertion)
- [ ] Trim a layer to $[2s, 6s]$. Select it and create each Quick Layer:
  - *Expected*: New layer's `startTime`, `inPoint`, and `outPoint` match $[2s, 6s]$ exactly.
  - *Expected*: New layer is inserted directly **above** the selected layer in the timeline.
  - *Expected*: The selected layer remains completely unchanged.

### TEST C — Multiple Selection (Combined Timing)
- [ ] Select 3 staggered layers (e.g. $[1s, 4s]$, $[2s, 7s]$, $[0.5s, 5s]$):
  - Click **Solid**, **Null**, or **Adjustment Layer**.
  - *Expected*: New layer spans from the earliest In Point ($0.5s$) to the latest Out Point ($7.0s$).
  - *Expected*: New layer is placed directly above the uppermost selected layer.

### TEST D — 2D Mode
- [ ] Ensure the **3D** toggle is unchecked (2D mode).
- [ ] Create **Null**, **Solid**, **Shape**, **Adjustment**, and **Text**:
  - *Expected*: All created with `threeDLayer = false`.
- [ ] Create **Camera** and **Light**:
  - *Expected*: Created as 3D (inherent requirement), displaying informative message: *"Camera layers are 3D."* / *"Light layers are 3D."*

### TEST E — 3D Mode
- [ ] Check the **3D** toggle.
- [ ] Create **Null**, **Solid**, **Shape**, **Adjustment**, and **Text**:
  - *Expected*: All created with `threeDLayer = true`.

### TEST F — Solid Color
- [ ] Pick `#ff5500` (orange) in the color picker, click **Solid**:
  - *Expected*: Solid created with normalized RGB $[1.0, 0.333, 0.0]$.
- [ ] Pick `#8b5cf6` (purple), click **Solid**:
  - *Expected*: Solid created with normalized RGB $[0.545, 0.361, 0.965]$.

### TEST G — Parent to Selected Null (Zero Visual Jump)
- [ ] Select one layer (rotated or scaled). Set Null Mode to **Parent to Selected**, click **Null**:
  - *Expected*: Null is created at the layer's position.
  - *Expected*: The layer is parented to the new Null.
  - *Expected*: The layer **does not visibly jump or shift** in the composition viewport.

### TEST H — Multiple Layer Parenting
- [ ] Select multiple layers across the comp. Click **Null** in **Parent to Selected** mode:
  - *Expected*: Null created at the average position of the selection.
  - *Expected*: All selected layers become children of the Null.
  - *Expected*: All child layers maintain their exact world-space position and visual appearance.

### TEST I — Camera Link Mode
- [ ] **No Camera in Comp**: Set Null Mode to **Link to Camera**, click **Null**:
  - *Expected*: Error toast: *"No camera found."* No orphan layers created.
- [ ] **With Camera in Comp**: Add a Camera. Set Null Mode to **Link to Camera**, click **Null**:
  - *Expected*: 3D Null created at camera's position and camera parented to the Null.

### TEST J — Locked Layer Handling
- [ ] Select a locked layer and an unlocked layer. Click **Null** (Parent to Selected):
  - *Expected*: Unlocked layer is parented; locked layer is skipped without error.
  - *Expected*: Toast reports: *"Null created and parented to 1 selected layers. (1 locked layer(s) skipped)"*.

---

## Step 6 — Precomp Tools Testing Checklist

### TEST 1 — Normal Precomp: Single Layer Auto & Custom Naming
- [ ] Select a single layer named "Hero Layer".
- [ ] Leave the **Comp Name** input blank and click **Precomp**:
  - *Expected*: Precomp created with name `"Hero Layer Comp"`.
  - *Expected*: Precomp layer occupies the exact timeline span of "Hero Layer".
- [ ] Enter `"Custom Title"` in the Comp Name input and click **Precomp**:
  - *Expected*: Precomp created with name `"Custom Title"`. Input field clears on success.

### TEST 2 — Normal Precomp: Multiple Layers
- [ ] Select 3 layers in the timeline.
- [ ] Click **Precomp**:
  - *Expected*: All 3 layers are precomposed into `"Pre-comp 1"`.
  - *Expected*: Stacking order, animations, effects, and parenting within the 3 layers are preserved.
  - *Expected*: Project Status card counter updates precomp count.

### TEST 3 — Normal Precomp: Locked Layer Protection
- [ ] Select a locked layer and an unlocked layer. Click **Precomp**:
  - *Expected*: Clear warning toast: *"Cannot precompose locked layer(s)... Please unlock before precomposing."*
  - *Expected*: No partial composition created.

### TEST 4 — Separate Precomp: Single Layer
- [ ] Select a single layer with inPoint at $2.0\text{s}$ and outPoint at $5.0\text{s}$. Click **Separate**:
  - *Expected*: Creates an independent precomp named `"[Layer Name] Comp"`.
  - *Expected*: The precomp layer in the parent comp has exact inPoint at $2.0\text{s}$ and outPoint at $5.0\text{s}$.
  - *Expected*: **Zero visual jump** or timing flicker in the composition window.

### TEST 5 — Separate Precomp: Multiple Layers Stacking & Index Safety
- [ ] Select multiple non-adjacent layers (e.g., layers 2, 5, 8). Click **Separate**:
  - *Expected*: Executed bottom-to-top (descending index order).
  - *Expected*: 3 separate precomps are created.
  - *Expected*: Relative stacking order is strictly maintained; non-selected layers maintain their exact layer indices.

### TEST 6 — Separate Precomp: Partial Locked Layer Tolerance
- [ ] Select 3 layers, where 1 layer is locked. Click **Separate**:
  - *Expected*: Unlocked layers are successfully separated into independent precomps.
  - *Expected*: Locked layer is skipped with an informative notification message.

### TEST 7 — Duplicate Precomp: Timeline Layer Selection
- [ ] Select a precomp layer in the active timeline. Click **Duplicate**:
  - *Expected*: The composition is deep-duplicated with a unique name (`"[Name] Copy"`).
  - *Expected*: A duplicate layer is inserted in the timeline and its source is swapped to the new copy.
  - *Expected*: Modifying the internal contents of the duplicate does **NOT** alter the original precomp.

### TEST 8 — Duplicate Precomp: Nested Sub-Composition Recursion
- [ ] Create Comp A containing Comp B, which in turn contains Comp C.
- [ ] Select Comp A in timeline and click **Duplicate**:
  - *Expected*: Comp A, Comp B, and Comp C are all duplicated recursively (`"Comp A Copy"`, `"Comp B Copy"`, `"Comp C Copy"`).
  - *Expected*: Internal layer sources in `"Comp A Copy"` point to `"Comp B Copy"`, and `"Comp B Copy"` points to `"Comp C Copy"`.
  - *Expected*: Editing `"Comp C Copy"` leaves original Comp C untouched.

### TEST 9 — Duplicate Precomp: Shared Asset Reuse (Zero Asset Bloat)
- [ ] Ensure the precomp contains footage items (PNG, MP4, Audio) and solids.
- [ ] Click **Duplicate**:
  - *Expected*: Compositions are cloned, but footage items and solids are **reused**. No redundant copies of media files in Project panel.

### TEST 10 — Unprecomp: Stacking Order Integrity
- [ ] Create a precomp with internal layers 1 (Top), 2 (Middle), 3 (Bottom).
- [ ] In the parent comp, select the precomp layer and click **Unprecomp**:
  - *Expected*: All 3 layers are extracted directly into the parent comp.
  - *Expected*: Layer 1 remains above Layer 2, which remains above Layer 3.
  - *Expected*: Extracted layers occupy the exact timeline index where the precomp layer was located.
  - *Expected*: The precomp layer is removed cleanly.

### TEST 11 — Unprecomp: Timing Offsets & Transform Conversion
- [ ] Shift the precomp layer's startTime to $3.0\text{s}$.
- [ ] Scale the precomp layer to $120\%$ and rotate it $15^\circ$.
- [ ] Click **Unprecomp**:
  - *Expected*: Extracted layers have their `startTime`, `inPoint`, and `outPoint` offset by $+3.0\text{s}$.
  - *Expected*: Unparented root layers have position, scale, and rotation compensated to match the visual presentation.

### TEST 12 — Unprecomp: Internal Parenting & Time Remapping Protection
- [ ] **Internal Parenting**: Inside the precomp, child layer is parented to a parent layer.
  - *Expected*: After Unprecomp, the parent-child relationship between the extracted layers is fully preserved.
- [ ] **Time Remapping Guard**: Enable Time Remapping on the precomp layer in the parent comp. Click **Unprecomp**:
  - *Expected*: Operation safely halts with toast: *"Cannot unprecomp... Time Remapping is enabled."* Animation is not corrupted.

---

## Step 7 — Timeline Tools Testing Checklist

### TEST 1 — Sequence Layers (First → Last)
- [ ] Select 3 layers with different durations (e.g. 2s, 1s, 3s).
- [ ] Set Direction to **First → Last**, click **Sequence**:
  - *Expected*: Layers placed end-to-end starting at earliest In-Point ($0.5\text{s} \to 2.5\text{s}$, $2.5\text{s} \to 3.5\text{s}$, $3.5\text{s} \to 6.5\text{s}$).
  - *Expected*: Durations, effects, transforms, and animations are preserved.

### TEST 2 — Reverse Sequence (Last → First)
- [ ] Select 3 layers in timeline.
- [ ] Set Direction to **Last → First**, click **Sequence**:
  - *Expected*: Bottom layer in selection sequences first, followed by middle, then top layer.

### TEST 3 — Offset Layers: Gaps and Overlaps
- [ ] Select 3 layers.
- [ ] Set Offset to `0` frames, click **Offset**: Layers abut seamlessly with 0 gap.
- [ ] Set Offset to `10` frames, click **Offset**: 10-frame gaps inserted between each sequential layer.
- [ ] Set Offset to `-5` frames, click **Offset**: 5-frame overlap created between each sequential layer.

### TEST 4 — Frame Precision (24, 25, 30, 60 fps)
- [ ] Test in compositions of 24fps, 25fps, 30fps, and 60fps.
- [ ] Offset by 12 frames at 24fps ($0.5\text{s}$) vs 30 frames at 60fps ($0.5\text{s}$):
  - *Expected*: Exact sub-frame precision matching `comp.frameDuration`.

### TEST 5 — Split Layer (Left / Right & Boundary Guards)
- [ ] Move playhead to middle of layer, click **Split Left**:
  - *Expected*: Layer right side truncated to CTI ($In \to CTI$).
- [ ] Move playhead to middle of layer, click **Split Right**:
  - *Expected*: Layer left side truncated to CTI ($CTI \to Out$).
- [ ] Place playhead outside layer bounds (before In or after Out), click Split:
  - *Expected*: Clean error toast: *"Playhead is outside the range of the selected layer(s)."* No crash.

### TEST 6 — Trim to Work Area
- [ ] Set Work Area to $2\text{s} \to 7\text{s}$. Select layers and click **Work Area**:
  - *Expected*: Selected layers have In-Point snapped to $2\text{s}$ and Out-Point to $7\text{s}$.
  - *Expected*: Source content timing is preserved.

### TEST 7 — Trim to Playhead (Trim Left / Trim Right)
- [ ] Place playhead at $3\text{s}$, click **Trim Left**: Layer In-Point snaps to $3\text{s}$.
- [ ] Place playhead at $6\text{s}$, click **Trim Right**: Layer Out-Point snaps to $6\text{s}$.

### TEST 8 — Extend to Comp
- [ ] Select solid, shape, text, and footage layers. Click **Extend**:
  - *Expected*: Layer In-Point set to $0$ and Out-Point set to `comp.duration`.
  - *Expected*: If footage has finite duration, reports informative warning toast.

### TEST 9 — Set Layer Duration
- [ ] Set duration to `2` seconds, click **Duration**:
  - *Expected*: Layer In-Point stays anchored; Out-Point becomes `inPoint + 2s`.
- [ ] Set duration exceeding comp end (e.g. `20s` in `10s` comp):
  - *Expected*: Out-Point clamped to `comp.duration` with notification: *"Duration limited by composition."*

### TEST 10 — Shift In
- [ ] Select layer, enter `10` frames, click **Shift In**:
  - *Expected*: In-Point moves forward by 10 frames without shifting internal keyframe values.

### TEST 11 — Shift Out
- [ ] Select layer, enter `15` frames, click **Shift Out**:
  - *Expected*: Out-Point moves forward by 15 frames without shifting internal keyframe values.

### TEST 12 — Ripple Move Forward
- [ ] Select layer with following layers downstream. Enter `10` frames, direction **Forward**, click **Ripple**:
  - *Expected*: Selected layer shifts forward by 10 frames, and all subsequent layers shift forward by 10 frames.

### TEST 13 — Ripple Move Backward
- [ ] Select layer with following layers downstream. Enter `10` frames, direction **Backward**, click **Ripple**:
  - *Expected*: Selected layer and subsequent layers shift backward by 10 frames, clamped at $0$.

### TEST 14 — Locked Layer Protection
- [ ] Include locked layers in selection for Sequence, Offset, Split, Trim, Duration, Shift, and Ripple:
  - *Expected*: Locked layers remain completely unmodified and are reported as skipped in the toast notification.

### TEST 15 — Parented Layers
- [ ] Test Sequence and Ripple on layers parented to Nulls:
  - *Expected*: Timeline placement shifts smoothly; parenting hierarchies remain fully functional.

### TEST 16 — Animated Layers
- [ ] Test Shift In/Out and Ripple on layers with Position/Scale keyframes:
  - *Expected*: Keyframe values and easing are untouched.

### TEST 17 — Expression-Enabled Layers
- [ ] Apply `wiggle(2, 50)` on layer position. Perform Timeline operations:
  - *Expected*: Expressions remain active and unaltered.

### TEST 18 — Time-Remapped Layers
- [ ] Test Shift and Sequence on a layer with Time Remapping enabled:
  - *Expected*: Layer moves cleanly on timeline without corrupting remap curves.

### TEST 19 — Multiple Selected Layers
- [ ] Select 5 layers, execute Trim Work Area, Split, and Extend to Comp:
  - *Expected*: All 5 layers processed in a single unified undo step.

### TEST 20 — Non-Contiguous Selection
- [ ] Select layers 1, 3, 5 (skipping 2 and 4). Click Sequence / Offset / Ripple:
  - *Expected*: Selected non-contiguous layers are sequenced / staggered deterministically; unselected layers 2 and 4 remain untouched.

---

## Step 8 — Keyframe & Animation Timing Tools Testing Checklist

The following test suite verifies the native After Effects Keyframe Tools implemented in Step 8:

### TEST 1 — Normalize Animation: Proportional Timing Across Layer In/Out
- [ ] Create a layer with `inPoint = 2.0s` and `outPoint = 8.0s` ($6.0\text{s}$ duration).
- [ ] Add keyframes on Position or Scale at $3.0\text{s}$, $4.0\text{s}$, and $6.0\text{s}$.
- [ ] Select layer and click **Normalize**:
  - *Expected*: First keyframe moves to $2.0\text{s}$ (layer In-Point).
  - *Expected*: Middle keyframe moves to $4.0\text{s}$ ($2.0 + (1.0 / 3.0) \times 6.0$).
  - *Expected*: Last keyframe moves to $8.0\text{s}$ (layer Out-Point).
  - *Expected*: Keyframe values, temporal easing, and spatial tangents remain **100% unchanged**.
  - *Expected*: Toast reports: *"Animation normalized."*

### TEST 2 — Normalize Animation: Single Keyframe Skip
- [ ] Create a property with exactly 1 keyframe. Click **Normalize**:
  - *Expected*: Property is safely skipped without shifting.
  - *Expected*: Notification states: *"Single-keyframe property skipped."*

### TEST 3 — Keyframe Nudge: Forward & Backward Frame Precision
- [ ] Create keyframes at 10f, 20f, and 30f. Select all 3 keyframes.
- [ ] Click **+5F**:
  - *Expected*: Keyframes move to 15f, 25f, and 35f.
  - *Expected*: Toast reports: *"3 keyframes nudged."*
- [ ] Click **-1F**: Keyframes move to 14f, 24f, 34f.
- [ ] Click **+1F**: Keyframes move to 15f, 25f, 35f.
- [ ] Click **-5F**: Keyframes move to 10f, 20f, 30f.
- [ ] Enter `12` in custom nudge input and click **Nudge**: Keyframes move to 22f, 32f, 42f.
- [ ] Verify values and easing curves are completely unaltered.

### TEST 4 — Keyframe Nudge: Boundary Guard
- [ ] Select keyframe at 2f. Nudge by -10 frames:
  - *Expected*: Clamped at 0f boundary without deleting keyframe.

### TEST 5 — Keyframe Scale: 200% Expansion Around First Keyframe
- [ ] Create keyframes at 10f, 20f, and 30f. Select all 3 keyframes.
- [ ] Click **200%**:
  - *Expected*: First keyframe stays at 10f (reference point).
  - *Expected*: Middle keyframe moves to 30f ($10 + (10 \times 2)$).
  - *Expected*: Last keyframe moves to 50f ($10 + (20 \times 2)$).
  - *Expected*: Keyframe values remain strictly unchanged.

### TEST 6 — Keyframe Scale: 50% Compression Around First Keyframe
- [ ] Create keyframes at 10f, 20f, and 30f. Select all 3 keyframes.
- [ ] Click **50%**:
  - *Expected*: Keyframes move to 10f, 15f, and 20f.

### TEST 7 — Keyframe Scale: Custom Percentage
- [ ] Enter `150` in custom scale input and click **Custom Scale**:
  - *Expected*: Timing scales by 1.5x around the first keyframe.

### TEST 8 — Reverse Keyframes: Value & Curve Mirroring
- [ ] Create keyframes on 2D Position:
  - 10f $\to$ Value A `[100, 200]` with Linear in, Bezier out.
  - 20f $\to$ Value B `[300, 400]` with Bezier in, Bezier out.
  - 30f $\to$ Value C `[500, 600]` with Bezier in, Hold out.
- [ ] Select all 3 keyframes and click **Reverse**:
  - *Expected*: 10f now has Value C `[500, 600]`.
  - *Expected*: 20f now has Value B `[300, 400]`.
  - *Expected*: 30f now has Value A `[100, 200]`.
  - *Expected*: Temporal easing and spatial tangents inverted so motion path plays seamlessly in reverse.
  - *Expected*: Hold keyframe preserved.

### TEST 9 — Copy Layer Animation: Copy Position ON
- [ ] Layer A has animated Position, Scale, and Rotation starting at $1.0\text{s}$ (`inPoint = 0s`).
- [ ] Layer B has `inPoint = 3.0s` at a different position.
- [ ] Select Layer A first, then Layer B. Ensure **Copy Pos** is **checked**. Click **Copy Animation**:
  - *Expected*: Position, Scale, and Rotation animation copied to Layer B.
  - *Expected*: Target animation starts at $4.0\text{s}$ (preserving relative $1.0\text{s}$ offset from target inPoint).
  - *Expected*: Layer B adopts Layer A's position values.
  - *Expected*: Toast reports: *"Animation copied to 1 layer."*

### TEST 10 — Copy Layer Animation: Copy Position OFF (Baseline Preservation)
- [ ] Layer A has animated Position (e.g. moves $+200\text{px}$ right).
- [ ] Layer B is positioned at `[200, 800]`.
- [ ] Select Layer A first, then Layer B. **Uncheck Copy Pos**. Click **Copy Animation**:
  - *Expected*: Layer B stays at baseline `[200, 800]` and animates $+200\text{px}$ to `[400, 800]`.
  - *Expected*: Target layer's positional baseline is **strictly preserved**.

### TEST 11 — Copy Layer Animation: Expression Safety
- [ ] Layer A has an expression on Opacity: `wiggle(2, 30)`.
- [ ] Copy animation to Layer B:
  - *Expected*: Expression-driven property is skipped safely without corrupting Layer B's opacity.
  - *Expected*: Non-expression animated properties (Scale, Rotation) copy successfully.

### TEST 12 — Separate Dimensions: 2D Position
- [ ] Select a 2D layer. Click **Separate Dims**:
  - *Expected*: Position property separates natively into **X Position** and **Y Position**.
  - *Expected*: Any existing 2D keyframes are natively converted into X/Y keyframes.

### TEST 13 — Separate Dimensions: 3D Position
- [ ] Select a 3D layer. Click **Separate Dims**:
  - *Expected*: Position property separates natively into **X Position**, **Y Position**, and **Z Position**.

### TEST 14 — Single Undo Group Verification
- [ ] Execute each tool (Normalize, Nudge, Scale, Reverse, Copy Animation, Separate Dimensions).
- [ ] Press `Ctrl + Z`:
  - *Expected*: Entire operation reverts cleanly in one single undo step:
    - `"SenseyFlow - Normalize Keyframes"`
    - `"SenseyFlow - Nudge Keyframes"`
    - `"SenseyFlow - Scale Keyframes"`
    - `"SenseyFlow - Reverse Keyframes"`
    - `"SenseyFlow - Copy Layer Animation"`
    - `"SenseyFlow - Separate Dimensions"`

---

## Step 9 — Easing & Graph Live Testing Checklist

The following test suite verifies the native After Effects temporal easing and Graph Live system implemented in Step 9:

### TEST 1 — Built-in Presets on 2D Position Keyframes
- [ ] Create 2 keyframes on 2D Position at $1.0\text{s}$ and $3.0\text{s}$.
- [ ] Select both keyframes.
- [ ] Switch to **EASING** tab.
- [ ] Click **Ease**:
  - *Expected*: Temporal interpolation sets to Bezier.
  - *Expected*: Incoming and outgoing influence set to $33.33\%$.
  - *Expected*: Toast reports: *"Applied Ease easing to 2 keyframes."*
- [ ] Click **Ease In**:
  - *Expected*: Incoming influence sets to $60\%$, outgoing influence sets to $15\%$.
- [ ] Click **Ease Out**:
  - *Expected*: Incoming influence sets to $15\%$, outgoing influence sets to $60\%$.
- [ ] Click **Ease In Out**:
  - *Expected*: Influence sets to $50\%$ on both sides.
- [ ] Click **Hard In**:
  - *Expected*: Incoming influence sets to $85\%$, outgoing to $15\%$.
- [ ] Click **Hard Out**:
  - *Expected*: Outgoing influence sets to $85\%$, incoming to $15\%$.
- [ ] Click **Linear**:
  - *Expected*: Keyframes set to native AE Linear temporal interpolation.
- [ ] *Verification*: In AE Graph Editor (Speed Graph view), verify speed curves match standard ease curves. Keyframe times and positions remain **100% unchanged**.

### TEST 2 — Presets Across Varied Property Types
- [ ] Test presets on:
  - **Scale** (2D/3D vector)
  - **Rotation** (scalar angle)
  - **Opacity** (scalar percentage)
  - **Slider Control** (arbitrary float value)
  - **3D Position** (3D vector)
- [ ] *Expected*: Properties receive correct dimensional array of `KeyframeEase` objects matching their dimension count. Zero errors.

### TEST 3 — Separate Dimensions Compatibility
- [ ] Enable Separate Dimensions on Position (X Position, Y Position).
- [ ] Add keyframes on X Position only.
- [ ] Apply **Hard In**:
  - *Expected*: Easing applies strictly to X Position. Y Position remains unaffected.

### TEST 4 — Graph Live: Interactive Handle Dragging & Real-Time Numeric Sync
- [ ] Open **EASING** tab.
- [ ] Click and drag the purple outgoing handle (left):
  - *Expected*: Handle moves smoothly with glowing highlight.
  - *Expected*: Outgoing influence input (`#graph-out-inf`) updates in real-time ($1\% \to 100\%$).
- [ ] Click and drag the incoming handle (right):
  - *Expected*: Incoming influence input (`#graph-in-inf`) updates in real-time.
  - *Expected*: Readout header displays current percentage and speed.

### TEST 5 — Graph Live: Numeric Input Direct Editing
- [ ] Type `80` into **Out %** and `20` into **In %**:
  - *Expected*: Canvas handles immediately reposition to reflect $80\%$ outgoing and $20\%$ incoming curve.
- [ ] Click **Reset**:
  - *Expected*: Canvas and inputs reset to default Ease ($33\% / 33\%$).

### TEST 6 — Graph Live: Read from AE (`Read AE`)
- [ ] Select 2 keyframes in AE timeline with custom easing.
- [ ] Click **Read AE**:
  - *Expected*: Extension reads the selected keyframes' speed and influence.
  - *Expected*: Canvas curve and numeric inputs update to match the selected AE keyframes.

### TEST 7 — Graph Live: Apply to AE (`Apply Graph`)
- [ ] Select 2 keyframes in AE timeline.
- [ ] Adjust Graph Live handles to a steep S-curve (Out: 75%, In: 85%).
- [ ] Click **Apply Graph**:
  - *Expected*: Keyframes in AE receive exact ease curves matching Graph Live.
  - *Expected*: Toast reports: *"Graph easing applied (2 keys)."*

### TEST 8 — Ease Copy & Ease Paste (Same Property)
- [ ] Select a keyframe with custom easing. Click **Ease Copy**:
  - *Expected*: Toast reports: *"Easing copied (1 keyframe)."*
- [ ] Select 3 different keyframes on the same layer. Click **Ease Paste**:
  - *Expected*: All 3 keyframes receive the copied temporal ease.
  - *Expected*: Target keyframe values and timeline times remain completely untouched.

### TEST 9 — Ease Copy & Ease Paste (Dimension Adaptation)
- [ ] Select an **Opacity** keyframe (1D scalar). Click **Ease Copy**.
- [ ] Select keyframes on a 2D **Scale** property. Click **Ease Paste**:
  - *Expected*: 1D ease is safely replicated across both dimensions.
  - *Expected*: Toast reports: *"Easing pasted to 2 keyframes."*

### TEST 10 — Custom Presets: Full CRUD & Persistence
- [ ] Adjust Graph Live to a custom curve ($70\% / 70\%$).
- [ ] Click **+ Save Current**:
  - *Expected*: Prompt opens asking for preset name.
- [ ] Enter `"Snappy Snap"` and submit:
  - *Expected*: New preset `"Snappy Snap (70/70%)"` appears in the Custom Presets list.
- [ ] Click **Rename**:
  - *Expected*: Change name to `"Ultra Snap"`. Label updates in list.
- [ ] Click on `"Ultra Snap"` in the list:
  - *Expected*: Graph Live curve updates to $70\% / 70\%$ and applies to selected AE keyframes.
- [ ] Reload extension panel / restart AE:
  - *Expected*: `"Ultra Snap"` remains stored in `localStorage` and loads into the list.
- [ ] Click delete button (`×`):
  - *Expected*: Confirmation dialog asks to confirm deletion.
  - *Expected*: Preset is removed cleanly.

### TEST 11 — Single Undo Group Verification
- [ ] Apply Easing Preset $\to$ Press `Ctrl + Z`: Reverts under `"SenseyFlow - Apply Easing Preset"`.
- [ ] Apply Graph $\to$ Press `Ctrl + Z`: Reverts under `"SenseyFlow - Apply Graph Easing"`.
- [ ] Ease Paste $\to$ Press `Ctrl + Z`: Reverts under `"SenseyFlow - Ease Paste"`.

---

## Step 10 — Expressions & Bounce Testing Checklist

### TEST 1 — Remove Expression
- [ ] Select a property with an expression (e.g. Position with `wiggle(3, 25)`).
- [ ] Click **Remove**:
  - *Expected*: Expression is cleared from the property.
  - *Expected*: Keyframes and current property values remain completely unchanged.
  - *Expected*: Toast reports: *"Removed expressions from 1 property."*
  - *Expected*: Pressing `Ctrl + Z` restores expression under `"SenseyFlow - Remove Expression"`.

### TEST 2 — Enable & Disable Expression
- [ ] Select a property with an expression.
- [ ] Click **Disable**:
  - *Expected*: `expressionEnabled` set to `false` (AE displays expression disabled with red slash). Expression text is preserved.
  - *Expected*: Toast reports: *"Disabled expressions on 1 property."*
- [ ] Click **Enable**:
  - *Expected*: `expressionEnabled` set to `true`.
  - *Expected*: Toast reports: *"Enabled expressions on 1 property."*

### TEST 3 — Copy & Paste Expression
- [ ] Select Layer A Position property with an expression.
- [ ] Click **Copy**:
  - *Expected*: Toast reports: *"Expression copied."*
  - *Expected*: In-memory clipboard stores expression text and enabled state.
- [ ] Select Layer B Position property (without expression).
- [ ] Click **Paste**:
  - *Expected*: Expression is applied to Layer B Position.
  - *Expected*: Toast reports: *"Expression pasted to 1 property."*

### TEST 4 — Expression Overwrite Guard
- [ ] Select a property that already has an active expression.
- [ ] Uncheck **Replace** in the UI. Click **Paste** (or Apply Preset):
  - *Expected*: Action safely skips overwriting.
  - *Expected*: Toast warns: *"Existing expression detected. Replace manually or remove it first."*
- [ ] Check **Replace** in the UI. Click **Paste**:
  - *Expected*: Expression is replaced cleanly.

### TEST 5 — Built-in Expression Presets
- [ ] Test each of the 8 built-in motion-design presets on Position / Scale / Rotation / Opacity / Slider:
  1. `Loop`: `loopOut("cycle");`
  2. `Ping Pong`: `loopOut("pingpong");`
  3. `Loop Offset`: `loopOut("offset");`
  4. `Wiggle`: `wiggle(3, 25);`
  5. `Smooth Wiggle`: `wiggle(1, 15, 2);`
  6. `Random`: `seedRandom(index, true); random(value * 0.8, value * 1.2);`
  7. `Float`: `value + [0, Math.sin(time * speed) * amp]` (1D/2D/3D adaptive)
  8. `Simple Bounce`: Clean inertial overshoot
- [ ] *Expected*: All expressions evaluate without syntax or AE runtime errors.

### TEST 6 — Custom Expression Presets (CRUD & Persistence)
- [ ] Write a custom expression in the Expression Editor (or click **Read from AE** to load one).
- [ ] Click **+ Save Current**:
  - *Expected*: Prompt asks for preset name. Enter `"Gentle Float"`.
  - *Expected*: Preset appears in Custom Presets list with Apply, Rename, and Delete buttons.
- [ ] Click **Apply**:
  - *Expected*: Expression applies to selected AE properties.
- [ ] Click **Rename**:
  - *Expected*: Change name to `"Ultra Float"`. Label updates in UI.
- [ ] Close extension panel and reopen (or restart AE):
  - *Expected*: `"Ultra Float"` remains persisted from `localStorage`.
- [ ] Click **Delete (`×`)**:
  - *Expected*: Preset is removed cleanly.

### TEST 7 — Bounce Engine & Keyframe Preservation
- [ ] Animate Layer Position: Keyframe 1 at 0.0s, Keyframe 2 at 1.0s.
- [ ] Select Position property, click **Apply Bounce**:
  - *Expected*: Inertial bounce expression applied.
  - *Expected*: Keyframes 1 and 2 times, values, and interpolation remain 100% intact.
  - *Expected*: Before 1.0s, animation plays exactly according to original keyframes.
  - *Expected*: After 1.0s, layer smoothly oscillates with natural physical damping and settles after 2.0s.
  - *Expected*: Single undo group `"SenseyFlow - Apply Bounce"`.

### TEST 8 — 5 Distinct Bounce Presets
- [ ] Test all 5 Bounce presets:
  1. **Soft**: Gentle elastic bounce ($Freq: 2.0$, $Decay: 8.0$)
  2. **Normal**: Standard bounce ($Freq: 3.0$, $Decay: 5.0$)
  3. **Strong**: High-energy overshoot ($Freq: 4.0$, $Decay: 4.0$)
  4. **Fast**: High-frequency snappy bounce ($Freq: 6.0$, $Decay: 6.0$)
  5. **Heavy**: High-inertia heavy impact ($Freq: 2.5$, $Decay: 3.0$)
- [ ] *Expected*: Sliders sync locally on preset click. Visibly distinct physical damping and frequencies.

### TEST 9 — Multi-Dimensional & Property Support
- [ ] Test Bounce across:
  - 2D Position (`[x, y]`)
  - 3D Position (`[x, y, z]`)
  - 2D/3D Scale (`[x, y]`)
  - Rotation (scalar degrees)
  - Opacity (scalar percentage)
  - Slider Control (scalar effect)
- [ ] *Expected*: Vector math handles arrays and scalar properties natively without dimension mismatch errors.

---

## Step 11 — Animation Tools Testing Checklist

### TEST 1 — Number Counter: Basic 0 → 100 Animation
- [ ] Open active composition with CTI at $1.0\text{s}$.
- [ ] Set Start: `0`, End: `100`, Duration: `2.0`, Decimals: `0`.
- [ ] Click **Create Counter**:
  - *Expected*: Real Text Layer named `"Number Counter"` is created.
  - *Expected*: Slider Control `"Counter Value"` is added with keyframe at $1.0\text{s}$ (value $0$) and keyframe at $3.0\text{s}$ (value $100$).
  - *Expected*: `Source Text` expression converts slider number to text.
  - *Expected*: Number updates dynamically as CTI plays from $0$ to $100$.
  - *Expected*: Pressing `Ctrl + Z` removes counter cleanly under single undo group `"SenseyFlow - Create Number Counter"`.

### TEST 2 — Number Counter: Formatting Options
- [ ] Set Start: `0`, End: `1500000`, Duration: `3.0`, Decimals: `2`, Prefix: `$`, Suffix: ` USD`.
- [ ] Check **Commas**, click **Create Counter**:
  - *Expected*: Text displays `$0.00 USD` at start and progresses to `$1,500,000.00 USD` at end.
- [ ] Set Leading Zeros: `5`, Start: `0`, End: `42`:
  - *Expected*: Text displays `00000` $\to$ `00042`.

### TEST 3 — Number Counter: Apply to Selected Text Layer
- [ ] Create or select an existing styled text layer (font, size, color).
- [ ] Check **Use Selected**, click **Create Counter**:
  - *Expected*: Slider Control and expression are applied to the selected text layer.
  - *Expected*: Font family, color, tracking, and styling remain untouched.

### TEST 4 — Number Counter: Step 9 Easing Compatibility
- [ ] Select the two generated keyframes on `"Counter Value"`.
- [ ] Open **EASING** tab $\to$ Click **Ease In Out** (or adjust in Graph Live):
  - *Expected*: Keyframes receive easing curves.
  - *Expected*: Number counter slows in and eases out naturally without errors.

### TEST 5 — Trim Paths: Add & Set Static Values
- [ ] Select a Shape Layer. Click **+ Add Trim**:
  - *Expected*: `ADBE Vector Filter - Trim` added to shape contents.
- [ ] Click **+ Add Trim** again:
  - *Expected*: Reports: *"Trim Paths already exists on selected Shape Layer(s)."* No duplicate created.
- [ ] Set Start: `20`, End: `80`, Offset: `45`, click **Set**:
  - *Expected*: Shape path trimmed between $20\%$ and $80\%$ with $45^\circ$ offset.

### TEST 6 — Trim Paths: Quick Animation Presets
- [ ] Select Shape Layer, set Duration `1.0s`, click **Draw On**:
  - *Expected*: Start set to $0\%$, End animated from $0\%$ at CTI to $100\%$ at CTI $+ 1.0\text{s}$.
- [ ] Click **Draw Off**:
  - *Expected*: End set to $100\%$, Start animated from $0\%$ to $100\%$.
- [ ] Click **Reveal**:
  - *Expected*: Symmetrical expansion from center ($50\% \to 0\%$ and $50\% \to 100\%$).
- [ ] Click **Hide**:
  - *Expected*: Symmetrical contraction from edges to center ($0\% \to 50\%$ and $100\% \to 50\%$).

### TEST 7 — Enhanced Copy Layer Animation
- [ ] Select Source Layer with animated Position and Rotation. Select Target Layer.
- [ ] **Copy Position ON**: Click **Copy Animation**:
  - *Expected*: Both Position and Rotation animations transferred to target.
- [ ] **Copy Position OFF**: Move Target to new screen coordinates. Click **Copy Animation**:
  - *Expected*: Target maintains its new screen position baseline while inheriting relative delta movement and rotation.
- [ ] **Timing Alignment**:
  - Select `Current Playhead (CTI)` $\to$ Target keyframes start at CTI.
  - Select `Target In-Point` $\to$ Target keyframes align to layer In-point.

### TEST 8 — Animation Utilities
- [ ] Select keyframed property $\to$ Click **Hold First**: First keyframe changes to Hold interpolation.
- [ ] Click **Hold Last**: Last keyframe changes to Hold interpolation.
- [ ] Click **Loop Cycle**: `loopOut("cycle")` applied to property.
- [ ] Click **Ping Pong**: `loopOut("pingpong")` applied.
- [ ] Click **Clear Anim**: Keyframes removed while maintaining exact value at playhead.

---

## Step 12 — 3D & Camera Tools Testing Checklist

### TEST 1 — 2D Carousel Creation & Controller Sliders
- [ ] In an active composition, create 4 solid layers of distinct colors.
- [ ] Select all 4 layers. Set Radius: `500`, Axis: `Horizontal (2D)`, Center: `Comp Center`.
- [ ] Click **Create 2D**:
  - *Expected*: A Null controller named `SF_Carousel_CTRL` is created at comp center.
  - *Expected*: Layers are parented to `SF_Carousel_CTRL` and distributed in a circle at 0°, 90°, 180°, 270°.
  - *Expected*: `SF_Carousel_CTRL` has Slider Controls: `Radius`, `Rotation`, `Offset`, `Spacing`.
  - *Expected*: Scrubbing the `Radius` slider on `SF_Carousel_CTRL` dynamically expands and contracts the circle.
  - *Expected*: Scrubbing the `Rotation` slider rotates the entire carousel smoothly.

### TEST 2 — 3D Cylindrical Carousel (X, Y, Z Axes)
- [ ] Select 5 or 6 layers. Toggle Mode to **3D**.
- [ ] Set Axis: `Y (Horizontal 3D)`, Radius: `600`, Offset: `0`, Spacing: `0` (Auto).
- [ ] Click **Create 3D**:
  - *Expected*: All selected layers converted to 3D (`threeDLayer = true`).
  - *Expected*: 3D Null controller `SF_Carousel_CTRL` created with 3D enabled.
  - *Expected*: Layers arranged along a horizontal cylindrical ring in the XZ plane.
  - *Expected*: Each layer's Y-Rotation is tangentially oriented so layers face outward around the circle.
  - *Expected*: Select Axis `X (Vertical 3D)` on another set $\to$ layers arranged along vertical ring in YZ plane.

### TEST 3 — Null Reactor Rigging & Safety Warnings
- [ ] Select a Null controller and 3 target layers.
- [ ] In RELATIONSHIPS card, check **Pos** and **Scale**, set Influence to `75%`.
- [ ] Click **Create Reactor**:
  - *Expected*: Controller Null has `Influence`, `Position Factor`, and `Scale Factor` slider controls.
  - *Expected*: Moving or scaling the Controller Null drives the target layers proportionately.
- [ ] **Existing Parent Safety**: Ensure one target layer already has an existing parent layer. Click **Create Reactor**:
  - *Expected*: Operation succeeds via expressions without breaking or destroying the existing parent hierarchy.
  - *Expected*: Toast notification alerts: *"Notice: 1 layer(s) have existing parents which were preserved safely"*.

### TEST 4 — Quick 3D Setup: Scene Rigging Without Duplicates
- [ ] In a new comp with 3 2D layers, select all layers.
- [ ] Check **3D Layers**, **Camera**, **Control Null**, and **Light**. Set Distance: `1500`.
- [ ] Click **Setup 3D Scene**:
  - *Expected*: Layers converted to 3D.
  - *Expected*: `SF_Main_Camera` created at Z: `-1500`.
  - *Expected*: `SF_3D_CTRL` 3D Null created at comp center.
  - *Expected*: `SF_Main_Light` created.
- [ ] Click **Setup 3D Scene** a second time:
  - *Expected*: Toast reports: *"Existing camera reused, Existing light reused"*. No redundant duplicate cameras or lights created!

### TEST 5 — Look At This Layer: World Coordinates & Orientations
- [ ] Create a 3D Layer at $[1500, 300, 500]$.
- [ ] Select active camera (1st) and the 3D layer (2nd). Click **Look At Layer**:
  - *Expected*: Camera's `Point of Interest` snaps directly to the target layer's world coordinates.
  - *Expected*: Camera points directly at the layer regardless of zoom or position.
- [ ] Select a 3D solid (1st) and target layer (2nd). Click **Look At Layer**:
  - *Expected*: 3D solid computes pitch and yaw and orients its face directly toward the target layer.

### TEST 6 — Parent Chain: Linear Ordering & Cycle Protection
- [ ] Select Layer 1, Layer 2, Layer 3, Layer 4 in sequence. Click **Parent Chain**:
  - *Expected*: Layer 1 parented to Layer 2, Layer 2 to Layer 3, Layer 3 to Layer 4.
  - *Expected*: Root is Layer 4.
- [ ] **Cycle Rejection Test**: Select Layer 4 and Layer 1. Click **Parent Chain**:
  - *Expected*: Operation halts safely with error: *"Circular parenting detected between 'Layer 4' and 'Layer 1'. Operation aborted safely."* Zero changes committed.

### TEST 7 — Auto-Orientation Modes
- [ ] Select an animated layer moving along a curved path. Click **Path**:
  - *Expected*: Layer auto-orients along its motion path (`AutoOrientType.ALONG_PATH`).
- [ ] Select a 3D layer. Click **Camera**:
  - *Expected*: Layer auto-orients toward the active camera (`AutoOrientType.CAMERA_OR_POINT_OF_INTEREST`).
- [ ] Click **Disable**:
  - *Expected*: Auto-orientation disabled cleanly.

### TEST 8 — Quick Camera In / Out & Keyframe Protection
- [ ] Select target layer. Move playhead to $1.0\text{s}$.
- [ ] Set Duration: `1.5s`, Distance: `600px`, check **Smooth Ease**.
- [ ] Click **Camera In**:
  - *Expected*: Camera position keyframed from $1.0\text{s}$ to $2.5\text{s}$, pushing forward toward target with smooth Bezier easing.
- [ ] Move playhead to $3.0\text{s}$, click **Camera Out**:
  - *Expected*: Camera pulls back by $600\text{px}$ from $3.0\text{s}$ to $4.5\text{s}$.
- [ ] **Collision Guard**: Click **Camera In** again without moving playhead:
  - *Expected*: Operation prevents corrupting existing keyframes: *"Camera has existing keyframe(s) in the animation range. Enable Overwrite or move playhead."*

### TEST 9 — Single Undo Integrity
- [ ] Execute each of the 8 Step 12 actions.
- [ ] Press **Ctrl+Z** after each:
  - *Expected*: Exactly 1 undo step cleanly restores the scene to its previous state.

---

## 14. Step 13 — Project Management & System Tools Verification Checklist

### TEST 1 — Real Project Organization & Asset Categorization
- [ ] Open a messy After Effects project with loose compositions, precomps, footage files (`.mov`, `.mp4`), images (`.png`, `.psd`), audio files (`.wav`), and solids in the root of the Project panel.
- [ ] Switch to **PROJECT** tab. Ensure all category checkboxes are checked. Click **Organize Project**:
  - *Expected*: Standard folders created only for non-empty categories (`01_COMPS`, `02_PRECOMPS`, `03_FOOTAGE`, `04_IMAGES`, `05_AUDIO`, `06_SOLIDS`).
  - *Expected*: Loose root items moved into appropriate standard folders.
  - *Expected*: No composition links, footage bindings, or expressions are broken.
  - *Expected*: Notification states: *"Organized X item(s) into Y folder(s)."*

### TEST 2 — Selective Category Organization
- [ ] Uncheck **Footage** and **Audio**. Click **Organize Project**:
  - *Expected*: Footage and audio items remain in their original positions.
  - *Expected*: Only checked categories (e.g. Comps, Images, Solids) are organized.
  - *Expected*: Empty standard folders (e.g. `05_AUDIO` if unselected or empty) are **never** created.

### TEST 3 — Custom User Folder & Nested Precomp Protection
- [ ] Place items inside a user-created custom folder (e.g. `My_Special_Assets`).
- [ ] Click **Organize Project**:
  - *Expected*: Items inside `My_Special_Assets` and the folder itself are **strictly untouched**.
  - *Expected*: Composition items nested inside other comps are correctly classified into `02_PRECOMPS`.
  - *Expected*: Root-level master compositions with no parent comps are classified into `01_COMPS`.

### TEST 4 — Live Project & Active Composition Statistics
- [ ] Open a complex composition with text layers, 3D solids, shape layers, nulls, cameras, lights, and expressions.
- [ ] Click **Refresh** in Project Statistics:
  - *Expected*: Active Comp displays accurate counts for Layers, 3D, Text, Shapes, Nulls, Cams, Lights, and Expressions.
  - *Expected*: Total Project Assets counters accurately reflect Comps, Precomps, Footage, Images, Audio, and Solids across the entire project.

### TEST 5 — Real System RAM Monitoring
- [ ] Inspect the **System & Storage** card and the footer status bar:
  - *Expected*: Labeled honestly as **SYSTEM RAM** (never fake AE RAM).
  - *Expected*: Displays actual OS RAM usage e.g. `14.2 / 32.0 GB ( 44% )` via Node.js `os` module.
  - *Expected*: Clicking **Refresh** immediately re-queries and updates RAM metrics.

### TEST 6 — Project Storage Status
- [ ] In an unsaved new project:
  - *Expected*: Displays *"Project not saved"* and *"Unavailable"*.
- [ ] Save the project (`Ctrl+S`) and click **Refresh**:
  - *Expected*: Project path and exact `.aep` file size on disk are displayed (e.g. `12.45 MB`).

### TEST 7 — Memory & Cache Purging
- [ ] Click **Image Cache**:
  - *Expected*: AE image frame cache is cleared immediately (`app.purge(PurgeTarget.IMAGE_CACHES)`).
- [ ] Click **Undo**:
  - *Expected*: AE undo history cache is cleared (`app.purge(PurgeTarget.UNDO_CACHES)`).
- [ ] Click **Memory**:
  - *Expected*: All memory caches cleared (`app.purge(PurgeTarget.ALL_CACHES)`).
- [ ] Click **Purge All (Mem & Disk)**:
  - *Expected*: Native confirmation modal appears asking: *"This will clear all RAM and disk caches... Proceed?"*.
  - *Expected*: Clicking **Cancel** aborts without purging.
  - *Expected*: Clicking **Confirm** executes full purge including disk cache command.

### TEST 8 — Global Layer Label Color Swatches
- [ ] Select 3 layers in active comp; lock one of the layers.
- [ ] In the Layer Label Colors card, click color swatch **10 (Purple)**:
  - *Expected*: Swatch highlights with active ring and updates header label to *"10 Purple"*.
- [ ] Click **Apply Color to Selected**:
  - *Expected*: Unlocked layers change to label color 10 in the AE timeline.
  - *Expected*: The locked layer is safely preserved without error.
  - *Expected*: Toast reports: *"Applied label color (10) to 2 layer(s). (1 locked layer(s) skipped)"*.

### TEST 9 — Project Snapshot System
- [ ] Save the active project (`My_Commercial.aep`).
- [ ] Click **+ Create Snapshot**:
  - *Expected*: Timestamped copy created in `SenseyFlow_Snapshots` directory adjacent to the project file (e.g. `My_Commercial_Snapshot_2026-09-17_143000.aep`).
  - *Expected*: The active working file remains `My_Commercial.aep` (zero disruptive `saveAs()` calls).
  - *Expected*: Snapshot list updates immediately showing new snapshot, file size, and timestamp.

### TEST 10 — Snapshot Management & Explorer Integration
- [ ] Click **Open Folder**:
  - *Expected*: Opens `SenseyFlow_Snapshots` directory directly in Windows Explorer.
- [ ] Click the trash icon next to a snapshot:
  - *Expected*: Confirmation modal appears asking: *"Are you sure you want to permanently delete snapshot..."*.
  - *Expected*: Clicking **Confirm** removes the `.aep` copy from disk and refreshes the snapshot list.

### TEST 11 — Single Undo Group Verification
- [ ] Run **Organize Project** and press **Ctrl+Z**:
  - *Expected*: 1 undo step restores the previous project panel folder organization.
- [ ] Run **Apply Color to Selected** and press **Ctrl+Z**:
  - *Expected*: 1 undo step restores layer label colors.

---

## Automated Verification Scripts

Run the built-in syntax, structural, and mathematical validators:

```powershell
# In com.senseitubeai.senseasyflow directory:
npm test

# Run Project Management & System Tools unit tests:
npm run test:project

# Run 3D & Camera Tools unit tests:
npm run test:3d

# Run Animation Tools unit tests:
npm run test:animation

# Run Expression & Bounce unit tests:
npm run test:expressions

# Run Easing & Graph Live unit tests:
npm run test:easing

# Run Keyframe Tools unit tests:
npm run test:keyframes

# Run Timeline Tools unit tests:
npm run test:timeline

# Run Precomp Tools unit tests:
npm run test:precomp

# Run Quick Layers unit tests:
npm run test:quicklayers

# Run pure mathematical transformation unit tests:
npm run test:math
```





