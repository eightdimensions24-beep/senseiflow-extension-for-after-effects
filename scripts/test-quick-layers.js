/**
 * SenseyFlow Step 5 Quick Layers Verification Script
 * Validates hex-to-normalized-RGB conversion, timing inheritance logic,
 * name trimming, and multi-selection context calculations.
 */

const assert = require('assert');

console.log('=== Running SenseyFlow Step 5 Quick Layers Tests ===\n');

function hexToNormalizedRGB(hex) {
    var defaultColor = [0.545, 0.361, 0.965]; // SenseyFlow purple #8b5cf6
    if (!hex || typeof hex !== 'string') return defaultColor;

    var cleanHex = hex.replace('#', '').trim();
    if (cleanHex.length === 3) {
        cleanHex = cleanHex.charAt(0) + cleanHex.charAt(0) +
                   cleanHex.charAt(1) + cleanHex.charAt(1) +
                   cleanHex.charAt(2) + cleanHex.charAt(2);
    }
    if (cleanHex.length !== 6) return defaultColor;

    var r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    var g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    var b = parseInt(cleanHex.substring(4, 6), 16) / 255;

    if (isNaN(r) || isNaN(g) || isNaN(b)) return defaultColor;

    return [
        Math.max(0, Math.min(1, r)),
        Math.max(0, Math.min(1, g)),
        Math.max(0, Math.min(1, b))
    ];
}

function resolveLayerName(requestedName, defaultName) {
    var clean = (requestedName || '').replace(/^\s+|\s+$/g, '');
    if (!clean || clean === 'undefined' || clean === 'null' || clean === 'Untitled') {
        return defaultName;
    }
    return clean;
}

function calculateSelectionTiming(layers, compDuration) {
    if (!layers || layers.length === 0) {
        return { inPoint: 0, outPoint: compDuration, startTime: 0, hasSelection: false };
    }
    if (layers.length === 1) {
        return {
            inPoint: layers[0].inPoint,
            outPoint: layers[0].outPoint,
            startTime: layers[0].startTime,
            hasSelection: true
        };
    }
    let minIn = layers[0].inPoint;
    let maxOut = layers[0].outPoint;
    for (let l of layers) {
        if (l.inPoint < minIn) minIn = l.inPoint;
        if (l.outPoint > maxOut) maxOut = l.outPoint;
    }
    return { inPoint: minIn, outPoint: maxOut, startTime: minIn, hasSelection: true };
}

let passedTests = 0;

function test(name, fn) {
    try {
        fn();
        console.log('  [PASS] ' + name);
        passedTests++;
    } catch (err) {
        console.error('  [FAIL] ' + name + ': ' + err.message);
        process.exit(1);
    }
}

// Test 1: Hex to Normalized RGB Conversion
test('Hex color to normalized RGB (0.0 to 1.0)', () => {
    const red = hexToNormalizedRGB('#FF0000');
    assert.deepStrictEqual(red, [1, 0, 0], 'Pure red mismatch');

    const green = hexToNormalizedRGB('#00FF00');
    assert.deepStrictEqual(green, [0, 1, 0], 'Pure green mismatch');

    const blue = hexToNormalizedRGB('#0000FF');
    assert.deepStrictEqual(blue, [0, 0, 1], 'Pure blue mismatch');

    const purple = hexToNormalizedRGB('#8b5cf6');
    assert(Math.abs(purple[0] - 139/255) < 1e-6, 'Red channel mismatch');
    assert(Math.abs(purple[1] - 92/255) < 1e-6, 'Green channel mismatch');
    assert(Math.abs(purple[2] - 246/255) < 1e-6, 'Blue channel mismatch');

    const shorthand = hexToNormalizedRGB('#FFF');
    assert.deepStrictEqual(shorthand, [1, 1, 1], 'Shorthand #FFF mismatch');

    const fallback = hexToNormalizedRGB('invalid');
    assert.deepStrictEqual(fallback, [0.545, 0.361, 0.965], 'Fallback mismatch');
});

// Test 2: Name trimming and default resolution
test('Common layer name trimming and sensible fallbacks', () => {
    assert.strictEqual(resolveLayerName('   Controller   ', 'Null'), 'Controller');
    assert.strictEqual(resolveLayerName('', 'Adjustment Layer'), 'Adjustment Layer');
    assert.strictEqual(resolveLayerName('   ', 'Solid'), 'Solid');
    assert.strictEqual(resolveLayerName('undefined', 'Camera'), 'Camera');
    assert.strictEqual(resolveLayerName('null', 'Light'), 'Light');
    assert.strictEqual(resolveLayerName('Untitled', 'Shape Layer'), 'Shape Layer');
    assert.strictEqual(resolveLayerName('Custom Layer', 'Text Layer'), 'Custom Layer');
});

// Test 3: Selection Timing Calculation (Cases A, B, C)
test('Selection timing context inheritance', () => {
    const compDuration = 10.0;

    // Case A: No selection
    const noSel = calculateSelectionTiming([], compDuration);
    assert.strictEqual(noSel.inPoint, 0);
    assert.strictEqual(noSel.outPoint, 10.0);
    assert.strictEqual(noSel.hasSelection, false);

    // Case B: Single layer selection
    const singleLayer = [{ inPoint: 2.5, outPoint: 7.2, startTime: 1.0 }];
    const singleSel = calculateSelectionTiming(singleLayer, compDuration);
    assert.strictEqual(singleSel.inPoint, 2.5);
    assert.strictEqual(singleSel.outPoint, 7.2);
    assert.strictEqual(singleSel.startTime, 1.0);
    assert.strictEqual(singleSel.hasSelection, true);

    // Case C: Multiple layers selection
    const multiLayers = [
        { inPoint: 1.5, outPoint: 4.0, startTime: 0.5 },
        { inPoint: 0.8, outPoint: 6.5, startTime: 0.0 },
        { inPoint: 3.2, outPoint: 8.9, startTime: 2.0 }
    ];
    const multiSel = calculateSelectionTiming(multiLayers, compDuration);
    assert.strictEqual(multiSel.inPoint, 0.8, 'Expected earliest inPoint');
    assert.strictEqual(multiSel.outPoint, 8.9, 'Expected latest outPoint');
    assert.strictEqual(multiSel.hasSelection, true);
});

console.log(`\nAll ${passedTests} Quick Layers unit tests PASSED successfully!`);
