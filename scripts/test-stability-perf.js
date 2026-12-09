/**
 * SenseyFlow v1.0 Stability & Performance Audit Verification Suite
 */
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
let testCount = 0;
let failCount = 0;

function assert(condition, testName) {
    testCount++;
    if (condition) {
        console.log(`  [PASS] ${testName}`);
    } else {
        failCount++;
        console.error(`  [FAIL] ${testName}`);
    }
}

console.log('=== Running SenseyFlow v1.0 Stability & Performance Verification Suite ===\n');

// 1. CEF Cache Limits in manifest.xml
const manifest = fs.readFileSync(path.join(ROOT_DIR, 'CSXS/manifest.xml'), 'utf8');
assert(manifest.includes('--disable-gpu-shader-disk-cache'), 'CEF GPU shader disk cache disabled in CSXS/manifest.xml');
assert(manifest.includes('--disk-cache-size=1048576'), 'CEF disk cache size clamped to 1MB in CSXS/manifest.xml');
assert(manifest.includes('--media-cache-size=1048576'), 'CEF media cache size clamped to 1MB in CSXS/manifest.xml');

// 2. Bridge Concurrency & Queue Safety
const bridgeJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/bridge.js'), 'utf8');
assert(bridgeJs.includes('inFlightCommands'), 'In-flight action deduplication implemented in client/js/bridge.js');
assert(bridgeJs.includes('escapeForExtendScript'), 'Safe ExtendScript string escaping helper present in client/js/bridge.js');
assert(bridgeJs.includes('\\u2028') && bridgeJs.includes('\\u2029'), 'Line terminators (\\u2028, \\u2029) escaped in bridge.js');
assert(!bridgeJs.includes('csi.evalScript(loadCommand'), 'ensureHostLoaded routes through Bridge.evalScript FIFO queue instead of direct csi.evalScript');

// 3. Host.JSON.stringify Depth Limit & Circular Safety
const hostJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/host.jsx'), 'utf8');
assert(hostJsx.includes('maxDepth = 10'), 'Host.JSON.stringify enforces max recursion depth limit (10)');
assert(hostJsx.includes('[Circular]'), 'Host.JSON.stringify detects and neutralizes circular references');
assert(hostJsx.includes('isAEObject'), 'Host.JSON.stringify guards against AE DOM objects');

// Execute simulated Host.JSON.stringify in Node.js
try {
    const jsonMatch = hostJsx.match(/Host\.JSON\s*=\s*\{[\s\S]*?\n\s*\};/);
    const Layer = function () {};
    const CompItem = function () {};
    const FootageItem = function () {};
    const FolderItem = function () {};
    const Property = function () {};
    const Host = {};
    eval(jsonMatch[0]);

    const circ = { val: 42 };
    circ.self = circ;
    const circStr = Host.JSON.stringify(circ);
    assert(circStr.includes('[Circular]'), 'Host.JSON.stringify properly serializes circular object without crashing');

    const deepObj = {};
    let cur = deepObj;
    for (let i = 0; i < 20; i++) {
        cur.next = {};
        cur = cur.next;
    }
    const deepStr = Host.JSON.stringify(deepObj);
    assert(deepStr.includes('[MaxDepth]'), 'Host.JSON.stringify cuts off deeply nested structures at MaxDepth');
} catch (e) {
    assert(false, 'Host.JSON.stringify execution threw error: ' + e.message);
}

// 4. Bounded Keyframe Removal (No while (numKeys > 0))
const animTools = fs.readFileSync(path.join(ROOT_DIR, 'host/features/animation-tools.jsx'), 'utf8');
assert(!animTools.includes('while (sliderProp.numKeys > 0)'), 'animation-tools.jsx removes while loop on sliderProp.numKeys');
assert(!animTools.includes('while (pStart.numKeys > 0)'), 'animation-tools.jsx removes while loop on pStart.numKeys');
assert(!animTools.includes('while (p.numKeys > 0)'), 'animation-tools.jsx removes while loop on p.numKeys');

const keyframeTools = fs.readFileSync(path.join(ROOT_DIR, 'host/features/keyframe-tools.jsx'), 'utf8');
assert(!keyframeTools.includes('while (p.numKeys > 0)'), 'keyframe-tools.jsx removes while loop on p.numKeys');
assert(!keyframeTools.includes('while (prop.numKeys > 0)'), 'keyframe-tools.jsx removes while loop on prop.numKeys');

const utilTools = fs.readFileSync(path.join(ROOT_DIR, 'host/features/utility-tools.jsx'), 'utf8');
assert(!utilTools.includes('while (prop.numKeys > 0)'), 'utility-tools.jsx removes while loop on prop.numKeys');
assert(!utilTools.includes('while (p.numKeys > 0)'), 'utility-tools.jsx removes while loop on p.numKeys');

const keyframesCore = fs.readFileSync(path.join(ROOT_DIR, 'host/core/keyframes.jsx'), 'utf8');
assert(!keyframesCore.includes('while (prop.numKeys > 0)'), 'keyframes.jsx removes while loop on prop.numKeys');

const maskSplitter = fs.readFileSync(path.join(ROOT_DIR, 'host/features/mask-splitter.jsx'), 'utf8');
assert(!maskSplitter.includes('while (dupMaskGroup.numProperties > 1)'), 'mask-splitter.jsx replaces while loop with bounded reverse for loop');

// 5. Timeline Tools Layer Bar Movement (shiftLayerTiming)
const tlTools = fs.readFileSync(path.join(ROOT_DIR, 'host/features/timeline-tools.jsx'), 'utf8');
assert(tlTools.includes('Host.Core.Layers.shiftLayerTiming(editable[u], uniformShift)'), 'timeline-tools.jsx uses shiftLayerTiming for uniform offset');
assert(tlTools.includes('Host.Core.Layers.shiftLayerTiming(editable[s], shift)'), 'timeline-tools.jsx uses shiftLayerTiming for progressive stagger');
assert(tlTools.includes('Host.Core.Layers.shiftLayerTiming(editable[i], shift)'), 'timeline-tools.jsx uses shiftLayerTiming for layer sequence');

// 6. Notification Center DOM Node Reuse
const notifJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/notifications.js'), 'utf8');
assert(notifJs.includes('getOrCreateToast'), 'notifications.js reuses pre-allocated DOM node via getOrCreateToast');

// 7. Clean Removal of Project Search
const html = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
assert(!html.includes('id="search-input"') && !html.includes('id="global-tool-search"'), 'Search inputs cleanly removed from index.html');
assert(!fs.existsSync(path.join(ROOT_DIR, 'client/js/search.js')), 'search.js file cleanly deleted');

// 8. Layout Placements
assert(html.includes('sf-card-timeline-bottom') || html.includes('sf-card-bottom-nav'), 'Timeline Navigation placed at very bottom row');
assert(html.includes('id="btn-delete-unused"'), 'Delete Unused button present in Project section');
assert(html.includes('id="btn-save-project"'), 'Save Project (Ctrl+S) button present in Project section');
assert(html.includes('id="timeline-dir-toggle"'), 'Common Direction toggle present for Stagger, Offset, and Ripple');

console.log(`\n====================================`);
console.log(`RESULTS: ${testCount - failCount}/${testCount} tests passed. (Failures: ${failCount})`);

if (failCount > 0) {
    process.exit(1);
}
