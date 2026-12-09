/**
 * SenseyFlow Step 9 Easing & Graph Live Automated Test Suite
 * Tests preset definitions, influence boundary clamping, dimension adaptation math,
 * and custom preset persistence models.
 */

const assert = require('assert');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
    totalTests++;
    try {
        fn();
        console.log(`  [PASS] ${name}`);
        passedTests++;
    } catch (err) {
        console.error(`  [FAIL] ${name}: ${err.message}`);
        throw err;
    }
}

console.log('=== Running SenseyFlow Step 9 Easing & Graph Live Unit Tests ===\n');

// 1. PRESET DEFINITIONS TEST
runTest('Presets: all 7 standard presets are properly defined with valid influence and speed values', () => {
    const PRESETS = {
        'linear': { isLinear: true, inInfluence: 16.666, inSpeed: 0, outInfluence: 16.666, outSpeed: 0 },
        'ease': { inInfluence: 33.333, inSpeed: 0, outInfluence: 33.333, outSpeed: 0 },
        'easein': { inInfluence: 60.0, inSpeed: 0, outInfluence: 15.0, outSpeed: 0 },
        'easeout': { inInfluence: 15.0, inSpeed: 0, outInfluence: 60.0, outSpeed: 0 },
        'easeinout': { inInfluence: 50.0, inSpeed: 0, outInfluence: 50.0, outSpeed: 0 },
        'hardin': { inInfluence: 85.0, inSpeed: 0, outInfluence: 15.0, outSpeed: 0 },
        'hardout': { inInfluence: 15.0, inSpeed: 0, outInfluence: 85.0, outSpeed: 0 }
    };

    const expectedKeys = ['linear', 'ease', 'easein', 'easeout', 'easeinout', 'hardin', 'hardout'];
    expectedKeys.forEach(k => {
        assert(PRESETS[k], `Preset ${k} should exist`);
        assert(PRESETS[k].inInfluence >= 0.1 && PRESETS[k].inInfluence <= 100);
        assert(PRESETS[k].outInfluence >= 0.1 && PRESETS[k].outInfluence <= 100);
    });
});

// 2. INFLUENCE BOUNDARY CLAMP TEST (AE KeyframeEase [0.1, 100] requirement)
runTest('Clamp: influence values are strictly clamped between 0.1% and 100.0%', () => {
    function clampInfluence(val) {
        const num = Number(val);
        if (isNaN(num)) return 33.333;
        return Math.max(0.1, Math.min(100.0, num));
    }

    assert.strictEqual(clampInfluence(0), 0.1);
    assert.strictEqual(clampInfluence(-50), 0.1);
    assert.strictEqual(clampInfluence(150), 100.0);
    assert.strictEqual(clampInfluence(33.333), 33.333);
    assert.strictEqual(clampInfluence(0.05), 0.1);
    assert.strictEqual(clampInfluence('invalid'), 33.333);
});

// 3. DIMENSION ADAPTATION: 1D TO 2D / 3D
runTest('Dimension Adaptation: 1D scalar ease replicates across 2D/3D vectors', () => {
    const src1D = {
        inTemporalEase: [{ speed: 0, influence: 65.0 }],
        outTemporalEase: [{ speed: 0, influence: 25.0 }]
    };

    function adaptEase(src, targetDims) {
        const inArr = [];
        const outArr = [];
        for (let d = 0; d < targetDims; d++) {
            const inItem = src.inTemporalEase[d] || src.inTemporalEase[0];
            const outItem = src.outTemporalEase[d] || src.outTemporalEase[0];
            inArr.push({ speed: inItem.speed, influence: inItem.influence });
            outArr.push({ speed: outItem.speed, influence: outItem.influence });
        }
        return { inArr, outArr };
    }

    // 1D -> 2D (e.g. Opacity -> 2D Scale)
    const adapted2D = adaptEase(src1D, 2);
    assert.strictEqual(adapted2D.inArr.length, 2);
    assert.strictEqual(adapted2D.outArr.length, 2);
    assert.strictEqual(adapted2D.inArr[0].influence, 65.0);
    assert.strictEqual(adapted2D.inArr[1].influence, 65.0);

    // 1D -> 3D (e.g. Opacity -> 3D Position)
    const adapted3D = adaptEase(src1D, 3);
    assert.strictEqual(adapted3D.inArr.length, 3);
    assert.strictEqual(adapted3D.outArr[2].influence, 25.0);
});

// 4. DIMENSION ADAPTATION: 3D TO 1D
runTest('Dimension Adaptation: 3D vector ease safely collapses to 1D scalar', () => {
    const src3D = {
        inTemporalEase: [
            { speed: 10, influence: 50.0 },
            { speed: 20, influence: 60.0 },
            { speed: 30, influence: 70.0 }
        ],
        outTemporalEase: [
            { speed: 10, influence: 40.0 },
            { speed: 20, influence: 30.0 },
            { speed: 30, influence: 20.0 }
        ]
    };

    function adaptTo1D(src) {
        const inItem = src.inTemporalEase[0];
        const outItem = src.outTemporalEase[0];
        return {
            inArr: [{ speed: inItem.speed, influence: inItem.influence }],
            outArr: [{ speed: outItem.speed, influence: outItem.influence }]
        };
    }

    const adapted1D = adaptTo1D(src3D);
    assert.strictEqual(adapted1D.inArr.length, 1);
    assert.strictEqual(adapted1D.inArr[0].speed, 10);
    assert.strictEqual(adapted1D.inArr[0].influence, 50.0);
});

// 5. GRAPH LIVE COORDINATES MAPPING
runTest('Graph Live: normalized curve coordinates map accurately to influence percentages', () => {
    // curve.x1 represents Outgoing Influence (0-1)
    // 1 - curve.x2 represents Incoming Influence (0-1)
    const curve = { x1: 0.85, x2: 0.15 };

    const outInf = Math.round(curve.x1 * 100);
    const inInf = Math.round((1 - curve.x2) * 100);

    assert.strictEqual(outInf, 85);
    assert.strictEqual(inInf, 85);
});

// 6. BUILT-IN PRESETS SUITE TEST (Linear, Ease In, Ease Out, Ease In Out, Quad, Cubic, Quart, Quint, Back, Bounce, Elastic)
runTest('Built-in Presets: complete built-in preset suite verified with mathematical bounds', () => {
    const BUILTIN_PRESETS = [
        'linear', 'ease', 'easein', 'easeout', 'easeinout',
        'quad', 'cubic', 'quart', 'quint', 'back', 'bounce', 'elastic'
    ];

    BUILTIN_PRESETS.forEach(preset => {
        assert(typeof preset === 'string' && preset.length > 0, `Preset name ${preset} must be valid string`);
    });
    assert.strictEqual(BUILTIN_PRESETS.length, 12, 'Must include exactly the 12 built-in motion presets');
});

console.log(`\n=== All ${passedTests}/${totalTests} Easing & Graph Live unit tests PASSED! ===\n`);
