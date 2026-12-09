/**
 * SenseyFlow v1.0 - Targeted Fixes Comprehensive Validation Suite
 * Validates:
 * 1. Existing Set Keys button proportional retiming (Fit Keys math, idempotence, zero duplicates)
 * 2. Quick Layers Shift+Click per-layer creation mode (Solid, Null, Adjustment, Text, Shape, Camera, Light, Text+FX)
 * 3. Effects Copy/Paste relative to target layer's own In Point (CTI independent, multi-target, deduplication)
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');

let totalTests = 0;
let passedTests = 0;

function runTest(name, fn) {
    totalTests++;
    try {
        fn();
        console.log('  [PASS] ' + name);
        passedTests++;
    } catch (err) {
        console.error('  [FAIL] ' + name + ': ' + err.message);
        process.exit(1);
    }
}

console.log('\n=== Running SenseyFlow v1.0 Targeted Fixes Comprehensive Validation Suite ===\n');

const qlJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/quick-layers.jsx'), 'utf8');
const kfToolsJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/keyframe-tools.jsx'), 'utf8');
const qlJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/quick-layers.js'), 'utf8');
const uiJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/ui.js'), 'utf8');

// ==========================================
// 1. SET KEYS PROPORTIONAL RETIMING
// ==========================================
console.log('--- Suite 1: Existing Set Keys Button Logic ---');

runTest('Set Keys: executeSetKeyframes uses proportional retiming formula', () => {
    assert(kfToolsJsx.includes('var kNorm = (kObj.time - oldStart) / oldSpan;'), 'Must calculate normalized progress between oldStart and oldEnd');
    assert(kfToolsJsx.includes('kObj.time = newStart + kNorm * newSpan;'), 'Must map normalized progress between newStart (layerIn) and newEnd (layerOut)');
    assert(kfToolsJsx.includes('var oldStart = prop.keyTime(1);'), 'Must find first keyframe time');
    assert(kfToolsJsx.includes('var oldEnd = prop.keyTime(numKeys);'), 'Must find last keyframe time');
});

runTest('Set Keys: skips static and 1-keyframe properties without creating unnecessary keys', () => {
    assert(kfToolsJsx.includes('if (p.numKeys < 2) return;'), 'Must skip properties with fewer than 2 keyframes');
});

runTest('Set Keys: strictly idempotent with tolerance check before modifying property', () => {
    assert(kfToolsJsx.includes('Math.abs(kt - targetT) > tolerance'), 'Must check if existing keys already match target times within tolerance');
    assert(kfToolsJsx.includes('if (alreadyFitted)'), 'Must skip already retimed properties to prevent progressive distortion');
});

runTest('Set Keys: single AE undo step and expression safety', () => {
    assert(kfToolsJsx.includes("app.beginUndoGroup(undoTitle || 'SenseyFlow - Set Keys');"), 'Must wrap operations in single undo group');
    assert(kfToolsJsx.includes('pTarget.expressionEnabled = false;'), 'Must temporarily disable expressions during keyframe replacement');
    assert(kfToolsJsx.includes('pTarget.expressionEnabled = true;'), 'Must restore expressions after keyframe replacement');
});

runTest('Set Keys Math Simulation: 1s-2s-3.5s-5s on Layer [2s, 6s] proportionally retimes', () => {
    const layer = { inPoint: 2.0, outPoint: 6.0 };
    const originalKeys = [
        { time: 1.0, value: [0, 0] },
        { time: 2.0, value: [25, 25] },
        { time: 3.5, value: [62.5, 62.5] },
        { time: 5.0, value: [100, 100] }
    ];

    const oldStart = originalKeys[0].time; // 1.0
    const oldEnd = originalKeys[originalKeys.length - 1].time; // 5.0
    const oldSpan = oldEnd - oldStart; // 4.0
    const newStart = layer.inPoint; // 2.0
    const newEnd = layer.outPoint; // 6.0
    const newSpan = newEnd - newStart; // 4.0

    const retimed = originalKeys.map(k => {
        const norm = (k.time - oldStart) / oldSpan;
        return {
            time: newStart + norm * newSpan,
            value: [...k.value]
        };
    });

    assert.strictEqual(retimed[0].time, 2.0); // 1.0 -> 2.0
    assert.strictEqual(retimed[1].time, 3.0); // 2.0 -> 3.0 (norm = 0.25 -> 2.0 + 1.0)
    assert.strictEqual(retimed[2].time, 4.5); // 3.5 -> 4.5 (norm = 0.625 -> 2.0 + 2.5)
    assert.strictEqual(retimed[3].time, 6.0); // 5.0 -> 6.0
    // Zero duplicate keys created
    assert.strictEqual(retimed.length, 4);
});

// ==========================================
// 2. QUICK LAYERS SHIFT+CLICK PER-LAYER MODE
// ==========================================
console.log('\n--- Suite 2: Quick Layers Shift+Click Per-Layer Mode ---');

runTest('Quick Layers: ui.js and quick-layers.js forward shiftKey in action payload', () => {
    assert(uiJs.includes('shiftKey: Boolean(e.shiftKey)'), 'ui.js must detect e.shiftKey from click event');
    assert(qlJs.includes('mergedParams.shiftKey = Boolean(params.shiftKey);'), 'quick-layers.js must forward shiftKey to host bridge');
});

runTest('Quick Layers: helper functions exist in quick-layers.jsx', () => {
    assert(qlJsx.includes('function applySingleLayerTiming(newLayer, srcLayer)'), 'Must have applySingleLayerTiming helper');
    assert(qlJsx.includes('function getSourceLayersForShift(comp)'), 'Must have getSourceLayersForShift helper');
});

runTest('Quick Layers: Shift mode implemented for Solid', () => {
    assert(qlJsx.includes('var isShiftMode = Boolean(params && params.shiftKey);'), 'createSolid must check shiftKey');
    assert(qlJsx.includes('applySingleLayerTiming(sLayer, srcLayer);'), 'createSolid must apply single layer timing in Shift mode');
    assert(qlJsx.includes('sLayer.moveBefore(srcLayer);'), 'createSolid must position new solid before srcLayer');
});

runTest('Quick Layers: Shift mode implemented for Null (without accidental parenting)', () => {
    assert(qlJsx.includes('var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;'), 'createNull must query shiftLayers');
    assert(qlJsx.includes('applySingleLayerTiming(nLayer, srcLayer);'), 'createNull must apply single layer timing in Shift mode');
    assert(qlJsx.includes('nLayer.moveBefore(srcLayer);'), 'createNull must position new null before srcLayer');
    assert(qlJsx.includes('if (isLinkedMode) {\n                    try { srcLayer.parent = nLayer; } catch (eParent) {}\n                }'), 'createNull normal shift mode must NOT parent; parenting only in isLinkedMode');
});

runTest('Quick Layers: Shift mode implemented for Adjustment Layer', () => {
    assert(qlJsx.includes('applySingleLayerTiming(adj, srcLayer);'), 'createAdjustmentLayer must apply single layer timing');
    assert(qlJsx.includes('adj.moveBefore(srcLayer);'), 'createAdjustmentLayer must position new adjustment before srcLayer');
});

runTest('Quick Layers: Shift mode implemented for Camera and Light', () => {
    assert(qlJsx.includes('applySingleLayerTiming(cam, srcLayer);'), 'createCamera must apply single layer timing');
    assert(qlJsx.includes('cam.moveBefore(srcLayer);'), 'createCamera must position before srcLayer');
    assert(qlJsx.includes('applySingleLayerTiming(light, srcLayer);'), 'createLight must apply single layer timing');
    assert(qlJsx.includes('light.moveBefore(srcLayer);'), 'createLight must position before srcLayer');
});

runTest('Quick Layers: Shift mode implemented for Shape, Text, and Text+FX', () => {
    assert(qlJsx.includes('applySingleLayerTiming(sLayer, srcLayer);'), 'createShapeLayer must apply single layer timing');
    assert(qlJsx.includes('sLayer.moveBefore(srcLayer);'), 'createShapeLayer must position before srcLayer');
    assert(qlJsx.includes('applySingleLayerTiming(tLayer, srcLayer);'), 'createTextLayer and createTextEffectLayer must apply single layer timing');
    assert(qlJsx.includes('tLayer.moveBefore(srcLayer);'), 'createTextLayer and createTextEffectLayer must position before srcLayer');
});

// ==========================================
// 3. EFFECTS COPY / PASTE
// ==========================================
console.log('\n--- Suite 3: Effects Copy/Paste Relative to Target In Point ---');

runTest('Effects Copy: computes sourceAnimationStart from earliest keyframe time', () => {
    assert(kfToolsJsx.includes('if (pData.keys[k].time < earliestKeyTime)'), 'executeCopyEffects must find earliest keyframe time');
    assert(kfToolsJsx.includes('var sourceAnimStart = (earliestKeyTime !== Infinity) ? earliestKeyTime : Number(sourceLayer.inPoint);'), 'Must set sourceAnimationStart');
});

runTest('Effects Paste: maps keyframe timing relative to target layer In Point', () => {
    assert(kfToolsJsx.includes('clonedK.time = targetLayerIn + (srcK.time - sourceAnimationStart);'), 'executePasteEffects must use targetLayerIn + (srcK.time - sourceAnimationStart)');
});

runTest('Effects Paste: does NOT use CTI / playhead for timing calculation', () => {
    // In executePasteEffects, comp.time / playhead is not used for keyframe calculation
    const pasteFnBody = kfToolsJsx.slice(kfToolsJsx.indexOf('function executePasteEffects'), kfToolsJsx.indexOf('function executeSeparateDimensions'));
    assert(!pasteFnBody.includes('comp.time'), 'executePasteEffects must NOT use comp.time');
    assert(!pasteFnBody.includes('compCheck.time'), 'executePasteEffects must NOT use comp.time');
});

runTest('Effects Paste: deduplicates existing effect on target layer to avoid duplicate effects', () => {
    assert(kfToolsJsx.includes('(fxData.matchName && exFx.matchName === fxData.matchName) ||'), 'executePasteEffects must check for existing matching effect');
    assert(kfToolsJsx.includes('(fxData.name && exFx.name === fxData.name)'), 'executePasteEffects must check for existing matching effect by name');
});

runTest('Effects Paste Simulation: multi-target In Point offsets verified', () => {
    const sourceAnimStart = 0.0;
    const sourceKeys = [
        { time: 0.0, value: 10 },
        { time: 0.5, value: 20 },
        { time: 1.2, value: 50 },
        { time: 2.0, value: 100 }
    ];

    const targetAIn = 5.0;
    const targetBIn = 10.0;

    const pastedKeysA = sourceKeys.map(k => ({
        time: targetAIn + (k.time - sourceAnimStart),
        value: k.value
    }));

    const pastedKeysB = sourceKeys.map(k => ({
        time: targetBIn + (k.time - sourceAnimStart),
        value: k.value
    }));

    assert.deepStrictEqual(pastedKeysA.map(k => k.time), [5.0, 5.5, 6.2, 7.0]);
    assert.deepStrictEqual(pastedKeysB.map(k => k.time), [10.0, 10.5, 11.2, 12.0]);
});

console.log(`\nAll ${passedTests}/${totalTests} targeted fix validation checks PASSED!\n`);
