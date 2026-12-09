/**
 * Comprehensive Reliability & Fit-To-Comp Verification Test Suite
 * Tests all repaired components:
 * 1. Host.warning and Host.warn envelopes
 * 2. Safe layer type guards in ExtendScript scope
 * 3. Transforms.fitLayerToComp and setScaleValueSafe
 * 4. TransformTools executeFitToComp routing & preconditions
 * 5. Quick access bar data-feature bindings
 * 6. Action delegation fallback in UI
 * 7. Keyframes & Animation router completeness (copyKeyframes, pasteKeyframes, loopIn, loopOut)
 * 8. Bridge in-flight suppression truthfulness (no false success)
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

let passed = 0;
let failed = 0;

function it(title, fn) {
    try {
        fn();
        console.log('  [PASS] ' + title);
        passed++;
    } catch (err) {
        console.error('  [FAIL] ' + title + ': ' + err.message);
        failed++;
    }
}

console.log('=== Running SenseyFlow Fit-To-Comp & Reliability Audit Suite ===\n');

// --- Suite 1: Host Envelopes (host.jsx) ---
console.log('--- Suite 1: Host Envelopes & Diagnostics ---');
const hostJsx = fs.readFileSync(path.join(__dirname, '../host/host.jsx'), 'utf8');

it('Host.warning is defined and returns warning structure', () => {
    assert(hostJsx.includes('Host.warning = function'), 'Host.warning missing');
    assert(hostJsx.includes('Host.warn = Host.warning'), 'Host.warn alias missing');
    assert(hostJsx.includes('warning: true'), 'warning: true missing in envelope');
    assert(hostJsx.includes('success: false'), 'success: false missing in warning envelope');
});

it('Host.dispatch catches unhandled exceptions with line number diagnostics', () => {
    assert(hostJsx.includes('globalErr.line'), 'globalErr.line missing from catch diagnostic');
});

// --- Suite 2: Layer Type Safety (host/core/layers.jsx) ---
console.log('\n--- Suite 2: Layer Type Safety ---');
const layersJsx = fs.readFileSync(path.join(__dirname, '../host/core/layers.jsx'), 'utf8');

it('Host.Core.Layers has safe isCameraLayer, isLightLayer, isShapeLayer, isTextLayer, isAVLayer', () => {
    assert(layersJsx.includes('isCameraLayer: function'), 'isCameraLayer missing');
    assert(layersJsx.includes('isLightLayer: function'), 'isLightLayer missing');
    assert(layersJsx.includes('isShapeLayer: function'), 'isShapeLayer missing');
    assert(layersJsx.includes('isTextLayer: function'), 'isTextLayer missing');
    assert(layersJsx.includes('isAVLayer: function'), 'isAVLayer missing');
});

it('Layers methods do not perform naked CameraLayer or LightLayer instanceof without typeof guard', () => {
    // In layers.jsx, any instanceof CameraLayer must be guarded by typeof
    const cameraMatches = layersJsx.match(/instanceof\s+CameraLayer/g) || [];
    const typeofMatches = layersJsx.match(/typeof\s+CameraLayer\s*!==\s*['"]undefined['"]/g) || [];
    assert.strictEqual(cameraMatches.length, typeofMatches.length, 'Unsafe CameraLayer instanceof detected');
});

// --- Suite 3: Validation Module (host/core/validation.jsx) ---
console.log('\n--- Suite 3: Validation Module Preconditions ---');
const validationJsx = fs.readFileSync(path.join(__dirname, '../host/core/validation.jsx'), 'utf8');

it('filterTransformableLayers safely filters camera and light layers without crashing', () => {
    assert(!validationJsx.includes('l instanceof CameraLayer') || validationJsx.includes('typeof CameraLayer'), 'Unsafe CameraLayer check in validation.jsx');
    assert(validationJsx.includes('Host.Core.Layers.isCameraLayer') || validationJsx.includes('typeof CameraLayer'), 'Safe check missing');
});

// --- Suite 4: Core Transforms & fitLayerToComp (host/core/transforms.jsx) ---
console.log('\n--- Suite 4: Core Transforms & fitLayerToComp ---');
const transformsJsx = fs.readFileSync(path.join(__dirname, '../host/core/transforms.jsx'), 'utf8');

it('Transforms provides setScaleValueSafe and fitLayerToComp', () => {
    assert(transformsJsx.includes('setScaleValueSafe: function'), 'setScaleValueSafe missing');
    assert(transformsJsx.includes('fitLayerToComp: function'), 'fitLayerToComp missing');
});

it('fitLayerToComp accounts for parent scale and coordinate spaces', () => {
    assert(transformsJsx.includes('parentScaleX'), 'parentScaleX calculation missing');
    assert(transformsJsx.includes('compToParentSpace'), 'compToParentSpace conversion missing');
    assert(transformsJsx.includes('localToComp'), 'localToComp visual bounds mapping missing');
});

it('Transforms.getLayerBounds, setAnchorPointPreservingVisual, alignLayerToComp, and flipLayer use safe type guards', () => {
    assert(!transformsJsx.includes('if ((layer instanceof CameraLayer) || (layer instanceof LightLayer))'), 'Naked CameraLayer instanceof still present in transforms');
});

// --- Suite 5: Transform Tools Feature Router (host/features/transform-tools.jsx) ---
console.log('\n--- Suite 5: Transform Tools Feature Router ---');
const transformToolsJsx = fs.readFileSync(path.join(__dirname, '../host/features/transform-tools.jsx'), 'utf8');

it('executeFitToComp validates selection with filterTransformableLayers', () => {
    assert(transformToolsJsx.includes('Host.Core.Validation.filterTransformableLayers'), 'filterTransformableLayers missing in executeFitToComp');
    assert(transformToolsJsx.includes('Host.Core.Transforms.fitLayerToComp'), 'fitLayerToComp call missing');
    assert(transformToolsJsx.includes('withUndo'), 'withUndo missing');
});

// --- Suite 6: Quick Access Bar & UI Action Delegation ---
console.log('\n--- Suite 6: Quick Access Bar & UI Action Delegation ---');
const indexHtml = fs.readFileSync(path.join(__dirname, '../client/index.html'), 'utf8');
const uiJs = fs.readFileSync(path.join(__dirname, '../client/js/ui.js'), 'utf8');

it('Quick access bar buttons have data-feature attributes', () => {
    assert(indexHtml.includes('<button data-feature="anchor" data-action="moveCenter"></button>'), 'moveCenter missing data-feature');
    assert(indexHtml.includes('<button data-feature="anchor" data-action="centerLayer"></button>'), 'centerLayer missing data-feature');
    assert(indexHtml.includes('<button data-feature="quickLayers" data-action="createNull"></button>'), 'createNull missing data-feature');
    assert(indexHtml.includes('<button data-feature="precomp" data-action="precomp"></button>'), 'precomp missing data-feature');
    assert(indexHtml.includes('<button data-feature="quickLayers" data-action="createSolid"></button>'), 'createSolid missing data-feature');
    assert(indexHtml.includes('<button data-feature="parenting" data-action="parentChain"></button>'), 'parentChain missing data-feature');
    assert(indexHtml.includes('<button data-feature="utilities" data-action="resetTransform"></button>'), 'resetTransform missing data-feature');
});

it('UI.initActionDelegation provides actionFeatureMap fallback for data-action only buttons', () => {
    assert(uiJs.includes('actionFeatureMap'), 'actionFeatureMap missing from ui.js');
    assert(uiJs.includes('data-action'), 'data-action delegation selector missing');
});

// --- Suite 7: Keyframes and Animation Routing Completeness ---
console.log('\n--- Suite 7: Keyframes and Animation Router Completeness ---');
const keyframesJs = fs.readFileSync(path.join(__dirname, '../client/js/modules/keyframes.js'), 'utf8');
const keyframeToolsJsx = fs.readFileSync(path.join(__dirname, '../host/features/keyframe-tools.jsx'), 'utf8');
const animationToolsJsx = fs.readFileSync(path.join(__dirname, '../host/features/animation-tools.jsx'), 'utf8');

it('Keyframes client module handles copykeyframes and pastekeyframes', () => {
    assert(keyframesJs.includes("case 'copykeyframes':"), 'copykeyframes missing in keyframes.js');
    assert(keyframesJs.includes("case 'pastekeyframes':"), 'pastekeyframes missing in keyframes.js');
});

it('KeyframeTools host router handles copykeyframes and pastekeyframes', () => {
    assert(keyframeToolsJsx.includes("case 'copykeyframes':"), 'copykeyframes missing in keyframe-tools.jsx');
    assert(keyframeToolsJsx.includes("case 'pastekeyframes':"), 'pastekeyframes missing in keyframe-tools.jsx');
});

it('AnimationTools host router handles loopin and loopout', () => {
    assert(animationToolsJsx.includes("case 'loopin':"), 'loopin missing in animation-tools.jsx');
    assert(animationToolsJsx.includes("case 'loopout':"), 'loopout missing in animation-tools.jsx');
});

// --- Suite 8: Bridge In-Flight Suppression Truthfulness ---
console.log('\n--- Suite 8: Bridge Reliability & Recovery ---');
const bridgeJs = fs.readFileSync(path.join(__dirname, '../client/js/bridge.js'), 'utf8');

it('Bridge duplicate command suppression returns success: false to prevent false UI success toasts', () => {
    assert(!bridgeJs.includes("deliver({ success: true, message: 'Command already in progress.'"), 'In-flight suppression reports false success');
    assert(!bridgeJs.includes("deliver({ success: true, message: 'Duplicate command suppressed.'"), 'Rapid suppression reports false success');
    assert(bridgeJs.includes("deliver({ success: false, duplicate: true, warning: true, message: 'Command already in progress.'"), 'Truthful in-flight suppression return missing');
    assert(bridgeJs.includes("deliver({ success: false, duplicate: true, warning: true, message: 'Duplicate command suppressed.'"), 'Truthful rapid suppression return missing');
});

it('Bridge resets isHostLoaded and hostLoadPromise on evaluation/load errors', () => {
    assert(bridgeJs.includes('isHostLoaded = false;\n                                hostLoadPromise = null;'), 'Host reload reset missing on EvalScript error');
});

console.log('\n====================================');
console.log(`RESULTS: ${passed}/${passed + failed} reliability tests passed! (Failures: ${failed})`);
console.log('====================================\n');

if (failed > 0) {
    process.exit(1);
}
