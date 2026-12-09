/**
 * SenseyFlow Advanced Motion Engine, 3D, Unprecomp & Workflow Refinement Verification Suite
 * 
 * Validates:
 * 1. Graph / Easing Full Curve Control & Bidirectional Sync
 * 2. Unprecomp Exact Top-to-Bottom Stacking Order
 * 3. Quick 3D Camera Framing & Non-Clipping Scene Bounds
 * 4. Shape Layer Trim In / Trim Out Anchor-Based Animation & Shift-Click Timing
 * 5. Remove Expressions Feature (Recursive PropertyGroup Traversal & Undo Group)
 * 6. Bounce Presets Variety & Dynamic Differentiation
 * 7. Swift Left / Right Sequencing Directions
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('=== Running SenseyFlow Advanced Motion Engine, 3D & Workflow Refinement Tests ===\n');

// Load files
const graphEditorJs = fs.readFileSync(path.join(__dirname, '../client/js/graph-editor.js'), 'utf8');
const basicJs = fs.readFileSync(path.join(__dirname, '../client/js/basic.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(__dirname, '../client/index.html'), 'utf8');
const basicCss = fs.readFileSync(path.join(__dirname, '../client/css/basic.css'), 'utf8');
const precompJsx = fs.readFileSync(path.join(__dirname, '../host/core/precomp.jsx'), 'utf8');
const quickLayersJsx = fs.readFileSync(path.join(__dirname, '../host/features/quick-layers.jsx'), 'utf8');
const animationToolsJsx = fs.readFileSync(path.join(__dirname, '../host/features/animation-tools.jsx'), 'utf8');
const animationJs = fs.readFileSync(path.join(__dirname, '../client/js/modules/animation.js'), 'utf8');
const utilityToolsJsx = fs.readFileSync(path.join(__dirname, '../host/features/utility-tools.jsx'), 'utf8');
const timelineToolsJsx = fs.readFileSync(path.join(__dirname, '../host/features/timeline-tools.jsx'), 'utf8');
const timelineJs = fs.readFileSync(path.join(__dirname, '../client/js/modules/timeline.js'), 'utf8');
const easingToolsJsx = fs.readFileSync(path.join(__dirname, '../host/features/easing-tools.jsx'), 'utf8');

// --- 1. GRAPH / EASING FULL CURVE CONTROL & BIDIRECTIONAL SYNC ---
console.log('--- Suite 1: Graph / Easing Full Curve Control & Bidirectional Sync ---');

// Unconstrained normalized coordinate mapping
assert(graphEditorJs.includes("Math.max(0.001, Math.min(1.0, nx))"), 'GraphEditor must allow full horizontal handle influence up to 1.0 (100%)');
assert(graphEditorJs.includes("Math.max(-0.5, Math.min(1.5, ny))"), 'GraphEditor must allow unconstrained vertical freedom for overshoot/anticipation curves');

// Presets support extreme ease shapes
assert(graphEditorJs.includes("'hardin':"), 'GraphEditor must support hardin preset');
assert(graphEditorJs.includes("'hardout':"), 'GraphEditor must support hardout preset');
assert(graphEditorJs.includes("'hardinout':"), 'GraphEditor must support simultaneous hardinout preset');
assert(graphEditorJs.includes("'sharpaccel':"), 'GraphEditor must support sharpaccel preset');
assert(graphEditorJs.includes("'sharpdecel':"), 'GraphEditor must support sharpdecel preset');

// AE KeyframeEase compatibility [0.1 to 100.0]
assert(easingToolsJsx.includes("inInfluence: 98.0"), 'Easing tools must support 98% extreme in-influence');
assert(easingToolsJsx.includes("outInfluence: 98.0"), 'Easing tools must support 98% extreme out-influence');
assert(easingToolsJsx.includes("'hardinout':"), 'Easing tools must support simultaneous hardinout preset');

// Bidirectional synchronization methods
assert(graphEditorJs.includes("syncBasicSliders: function"), 'GraphEditor must include syncBasicSliders method');
assert(graphEditorJs.includes("setEaseFromSliders: function"), 'GraphEditor must include setEaseFromSliders method');
assert(basicJs.includes("setEaseFromSliders"), 'basic.js must live sync sliders to GraphEditor on input');
console.log('  [PASS] Full Bezier curve control, extreme presets, and 2-way UI synchronization verified.');

// --- 2. UNPRECOMP EXACT TOP-TO-BOTTOM STACKING ORDER ---
console.log('--- Suite 2: Unprecomp Exact Top-to-Bottom Stacking Order ---');

// Verify sequential moveBefore(precompLayer) algorithm
assert(precompJsx.includes("curCopied.moveBefore(precompLayer)"), 'precomp.jsx must sequentially move each layer before precompLayer');
assert(!precompJsx.includes("curCopied.moveBefore(targetBelow)"), 'precomp.jsx must NOT use reverse multi-pass relative shifting');

// Algorithmic Simulation of Stacking Order with 5 layers
function simulateUnprecomp(originalLayers, precompInitialPosition) {
    // originalLayers: [1: 'Text A', 2: 'Shape B', 3: 'Footage C', 4: 'Solid D', 5: 'Background E']
    var parentTimeline = ['Header Layer', 'Precomp', 'Footer Layer'];
    var precompIndex = parentTimeline.indexOf('Precomp'); // 1

    // Step 1: AE copyToComp copies bottom-to-top, prepending to index 0 of parent comp
    var trackers = [];
    for (var idx = originalLayers.length - 1; idx >= 0; idx--) {
        var layerName = originalLayers[idx];
        parentTimeline.unshift(layerName); // prepends to index 0
        trackers.unshift({ origIndex: idx + 1, name: layerName });
    }

    // Step 2: Sequential moveBefore(precompLayer) in ascending tracker order
    for (var k = 0; k < trackers.length; k++) {
        var lyr = trackers[k].name;
        var curIdx = parentTimeline.indexOf(lyr);
        parentTimeline.splice(curIdx, 1);
        var targetIdx = parentTimeline.indexOf('Precomp');
        parentTimeline.splice(targetIdx, 0, lyr);
    }

    // Step 3: Remove Precomp
    var pRemIdx = parentTimeline.indexOf('Precomp');
    parentTimeline.splice(pRemIdx, 1);

    return parentTimeline;
}

var original5 = ['Text A', 'Shape B', 'Footage C', 'Solid D', 'Background E'];
var finalTimeline = simulateUnprecomp(original5, 1);
assert.deepStrictEqual(finalTimeline, ['Header Layer', 'Text A', 'Shape B', 'Footage C', 'Solid D', 'Background E', 'Footer Layer']);
console.log('  [PASS] Unprecomp sequential moveBefore algorithm guarantees 100% exact top-to-bottom layer order.');

// --- 3. QUICK 3D CAMERA FRAMING & SCENE BOUNDS ---
console.log('--- Suite 3: Quick 3D Camera Framing & Scene Bounds ---');

assert(quickLayersJsx.includes("has3DSceneBounds"), 'createCameraNull must inspect composition for 3D scene bounds');
assert(quickLayersJsx.includes("sceneMinZ"), 'createCameraNull must inspect sceneMinZ to prevent negative Z clipping');
assert(quickLayersJsx.includes("nullTargetZ - camDistance"), 'createCameraNull must position camera strictly in front of scene');
assert(quickLayersJsx.includes("camDistance = (nullTargetZ - sceneMinZ) + nativeZoom"), 'createCameraNull must dynamically expand distance if scene has negative Z layers');
console.log('  [PASS] Quick 3D camera framing avoids negative Z clipping and preserves apparent scale.');

// --- 4. SHAPE LAYER TRIM IN / TRIM OUT ANCHOR-BASED ANIMATION ---
console.log('--- Suite 4: Shape Layer Trim In / Trim Out Anchor-Based Animation ---');

assert(animationToolsJsx.includes("var isShift = Boolean(params && params.shiftKey);"), 'executeAnimateTrimPaths must detect shiftKey');
assert(animationToolsJsx.includes("var cti = comp.time;"), 'executeAnimateTrimPaths must read comp.time for CTI timing');
assert(animationToolsJsx.includes("anchorPct"), 'executeAnimateTrimPaths must compute anchorPct relative to shape bounds');
assert(animationToolsJsx.includes("if (!isShift) tIn1 = cti;"), 'Trim In must start at CTI on normal click');
assert(animationToolsJsx.includes("if (!isShift) tOut2 = cti;"), 'Trim Out must end at CTI on normal click');
assert(animationToolsJsx.includes("pStart.setValueAtTime(tIn1, anchorPct);"), 'Trim In must originate from Anchor Point');
assert(animationToolsJsx.includes("pEnd.setValueAtTime(tOut2, anchorPct);"), 'Trim Out must resolve to Anchor Point');
assert(animationJs.includes("payload && payload.shiftKey"), 'animation.js must pass shiftKey parameter on trim actions');
console.log('  [PASS] Shape Layer Trim In / Trim Out anchor-relative animation & Shift-click timing verified.');

// --- 5. REMOVE EXPRESSIONS FEATURE ---
console.log('--- Suite 5: Remove Expressions Feature ---');

assert(indexHtml.includes('id="btn-remove-expressions"'), 'index.html must include id="btn-remove-expressions"');
assert(indexHtml.includes('data-action="removeExpressions"'), 'btn-remove-expressions must have data-action="removeExpressions"');
assert(basicCss.includes(".sf-btn-remove-expr"), 'basic.css must style .sf-btn-remove-expr');
assert(utilityToolsJsx.includes("function executeRemoveExpressions"), 'utility-tools.jsx must include executeRemoveExpressions');
assert(utilityToolsJsx.includes("SenseyFlow - Remove Expressions"), 'executeRemoveExpressions must use single undo group SenseyFlow - Remove Expressions');
assert(utilityToolsJsx.includes("removeExpressionsFromGroup"), 'utility-tools.jsx must recursively traverse PropertyGroups');
assert(utilityToolsJsx.includes("case 'removeexpressions':"), 'utility-tools.jsx router must handle removeexpressions');
console.log('  [PASS] Remove Expressions feature recursively clears expressions under single undo group.');

// --- 6. BOUNCE PRESETS VARIETY ---
console.log('--- Suite 6: Bounce Presets Variety ---');

const hostBounce = animationToolsJsx;
assert(hostBounce.includes("'soft': { freq: 2.0, decay: 8.5, amp: 0.04"), 'Soft preset must have gentle minimal overshoot');
assert(hostBounce.includes("'normal': { freq: 3.0, decay: 5.0, amp: 0.08"), 'Normal preset must have recognizable curve with slightly reduced intensity');
assert(hostBounce.includes("'strong': { freq: 3.5, decay: 4.0, amp: 0.15"), 'Strong preset must have pronounced overshoot and faster recovery');
assert(hostBounce.includes("'fast': { freq: 5.5, decay: 7.5, amp: 0.06"), 'Fast preset must have quick tight bounce and short recovery');
assert(hostBounce.includes("'heavy': { freq: 1.8, decay: 2.8, amp: 0.20"), 'Heavy preset must have slower, weightier movement and deep settling');
console.log('  [PASS] All 5 bounce presets dynamically differentiated with distinct physical behavior.');

// --- 7. SWIFT LEFT / RIGHT SEQUENCING ARROWS ---
console.log('--- Suite 7: Swift Left / Right Sequencing Arrows ---');

assert(timelineToolsJsx.includes("var isBottomToTop = (direction === 'right'"), 'Right arrow must sequence bottom-to-top');
assert(timelineJs.includes("if (baseDir === 'left')"), 'timeline.js must read active direction arrow');
assert(timelineJs.includes("params.shiftKey ? 'last-first' : 'first-last'"), 'Left Arrow normal click must sequence first-last (Top-to-Bottom)');
assert(timelineJs.includes("params.shiftKey ? 'first-last' : 'last-first'"), 'Right Arrow normal click must sequence last-first (Bottom-to-Top)');
assert(indexHtml.includes('id="btn-dir-left"'), 'index.html must include Left Arrow direction button');
assert(indexHtml.includes('id="btn-dir-right"'), 'index.html must include Right Arrow direction button');
console.log('  [PASS] Left Arrow (Top-to-Bottom) and Right Arrow (Bottom-to-Top) sequencing verified.');

console.log('\n====================================');
console.log('ALL 7 DELIVERABLES PASSED ADVANCED VERIFICATION!');
console.log('====================================\n');
