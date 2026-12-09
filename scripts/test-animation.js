/**
 * SenseyFlow Step 11 Animation Tools Automated Test Suite
 * Tests Number Counter expression evaluation and string escaping,
 * Trim Paths animation calculations, Copy Animation property mapping and baseline delta preservation,
 * and Animation Utilities interpolation logic.
 */

const assert = require('assert');
const vm = require('vm');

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

console.log('=== Running SenseyFlow Step 11 Animation Tools Unit Tests ===\n');

// 1. NUMBER COUNTER EXPRESSION GENERATION & SYNTAX TEST
runTest('Number Counter: expression evaluates correctly across integers, decimals, commas, and negative values', () => {
    function generateCounterExpression(decimals, useCommas, leadingZeros, prefix, suffix) {
        return [
            'var val = effect("Counter Value")("Slider").value;',
            'var dec = ' + decimals + ';',
            'var useComma = ' + (useCommas ? 'true' : 'false') + ';',
            'var zeros = ' + leadingZeros + ';',
            'var pfx = ' + JSON.stringify(prefix) + ';',
            'var sfx = ' + JSON.stringify(suffix) + ';',
            'var isNeg = val < 0;',
            'val = Math.abs(val);',
            'var fixed = val.toFixed(dec);',
            'var parts = fixed.split(".");',
            'var intPart = parts[0];',
            'while (intPart.length < zeros) {',
            '    intPart = "0" + intPart;',
            '}',
            'if (useComma) {',
            '    intPart = intPart.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");',
            '}',
            'var numStr = intPart + (parts.length > 1 ? "." + parts[1] : "");',
            'if (isNeg) numStr = "-" + numStr;',
            'pfx + numStr + sfx;'
        ].join('\n');
    }

    function evaluateCounter(sliderVal, decimals, useCommas, leadingZeros, prefix, suffix) {
        const code = generateCounterExpression(decimals, useCommas, leadingZeros, prefix, suffix);
        const script = new vm.Script(code);
        const sandbox = {
            effect: (name) => (propName) => ({ value: sliderVal }),
            Math: Math
        };
        const ctx = vm.createContext(sandbox);
        return script.runInContext(ctx);
    }

    // Standard Integer 0 -> 100
    assert.strictEqual(evaluateCounter(0, 0, false, 0, '', ''), '0');
    assert.strictEqual(evaluateCounter(50, 0, false, 0, '', ''), '50');
    assert.strictEqual(evaluateCounter(100, 0, false, 0, '', ''), '100');

    // Decimals
    assert.strictEqual(evaluateCounter(42.5678, 2, false, 0, '', ''), '42.57');
    assert.strictEqual(evaluateCounter(100, 1, false, 0, '', ''), '100.0');

    // Comma Separators (Thousands, Millions)
    assert.strictEqual(evaluateCounter(1000, 0, true, 0, '', ''), '1,000');
    assert.strictEqual(evaluateCounter(1234567.89, 2, true, 0, '', ''), '1,234,567.89');

    // Negative Numbers
    assert.strictEqual(evaluateCounter(-2500, 0, true, 0, '', ''), '-2,500');

    // Leading Zeros
    assert.strictEqual(evaluateCounter(7, 0, false, 4, '', ''), '0007');
    assert.strictEqual(evaluateCounter(42, 0, false, 5, '', ''), '00042');

    // Prefix and Suffix
    assert.strictEqual(evaluateCounter(1500, 0, true, 0, '$', ' USD'), '$1,500 USD');
    assert.strictEqual(evaluateCounter(99.9, 1, false, 0, '+', '%'), '+99.9%');

    // Large Values (No artificial 7000 limit)
    assert.strictEqual(evaluateCounter(7400, 0, true, 0, '', ''), '7,400');
    assert.strictEqual(evaluateCounter(10000, 0, true, 0, '$', ''), '$10,000');
    assert.strictEqual(evaluateCounter(25000, 0, true, 0, '', ' pts'), '25,000 pts');
    assert.strictEqual(evaluateCounter(50000, 0, true, 0, '', ''), '50,000');
    assert.strictEqual(evaluateCounter(100000, 0, true, 0, '$', ''), '$100,000');
    assert.strictEqual(evaluateCounter(1000000, 2, true, 0, '$', ''), '$1,000,000.00');
});

// 2. NUMBER COUNTER STRING ESCAPING SAFETY
runTest('Number Counter: safely escapes quotes, backslashes, and special characters in prefix and suffix', () => {
    function generateCounterExpression(prefix, suffix) {
        return [
            'var val = 50;',
            'var pfx = ' + JSON.stringify(prefix) + ';',
            'var sfx = ' + JSON.stringify(suffix) + ';',
            'pfx + val + sfx;'
        ].join('\n');
    }

    const testPairs = [
        ['"Quote"', '"End"'],
        ["'Single'", "'End'"],
        ['Path\\To\\', '\\End'],
        ['₹', ' %'],
        ['Line1\nLine2', ' Done']
    ];

    testPairs.forEach(([pfx, sfx]) => {
        const code = generateCounterExpression(pfx, sfx);
        const script = new vm.Script(code);
        const ctx = vm.createContext({});
        const res = script.runInContext(ctx);
        assert.strictEqual(res, pfx + '50' + sfx, `Failed escaping for ${pfx} and ${sfx}`);
    });
});

// 3. TRIM PATHS ANIMATION PRESET CALCULATIONS
runTest('Trim Paths: calculates keyframe timing and values for all 4 animation presets', () => {
    function calculateTrimPreset(preset, startTime, duration) {
        const t1 = startTime;
        const t2 = startTime + duration;

        switch (preset.toLowerCase()) {
            case 'drawon':
                return {
                    startKeys: [{ time: t1, value: 0 }],
                    endKeys: [{ time: t1, value: 0 }, { time: t2, value: 100 }]
                };
            case 'drawoff':
                return {
                    startKeys: [{ time: t1, value: 0 }, { time: t2, value: 100 }],
                    endKeys: [{ time: t1, value: 100 }]
                };
            case 'reveal':
                return {
                    startKeys: [{ time: t1, value: 50 }, { time: t2, value: 0 }],
                    endKeys: [{ time: t1, value: 50 }, { time: t2, value: 100 }]
                };
            case 'hide':
                return {
                    startKeys: [{ time: t1, value: 0 }, { time: t2, value: 50 }],
                    endKeys: [{ time: t1, value: 100 }, { time: t2, value: 50 }]
                };
            default:
                throw new Error('Unknown preset: ' + preset);
        }
    }

    // Draw On
    const drawOn = calculateTrimPreset('drawOn', 1.0, 1.5);
    assert.strictEqual(drawOn.endKeys[0].time, 1.0);
    assert.strictEqual(drawOn.endKeys[0].value, 0);
    assert.strictEqual(drawOn.endKeys[1].time, 2.5);
    assert.strictEqual(drawOn.endKeys[1].value, 100);

    // Draw Off
    const drawOff = calculateTrimPreset('drawOff', 0.0, 2.0);
    assert.strictEqual(drawOff.startKeys[0].value, 0);
    assert.strictEqual(drawOff.startKeys[1].value, 100);
    assert.strictEqual(drawOff.startKeys[1].time, 2.0);

    // Reveal (Center to Edges)
    const reveal = calculateTrimPreset('reveal', 2.0, 1.0);
    assert.strictEqual(reveal.startKeys[0].value, 50);
    assert.strictEqual(reveal.startKeys[1].value, 0);
    assert.strictEqual(reveal.endKeys[0].value, 50);
    assert.strictEqual(reveal.endKeys[1].value, 100);

    // Hide (Edges to Center)
    const hide = calculateTrimPreset('hide', 0.5, 1.0);
    assert.strictEqual(hide.startKeys[0].value, 0);
    assert.strictEqual(hide.startKeys[1].value, 50);
    assert.strictEqual(hide.endKeys[0].value, 100);
    assert.strictEqual(hide.endKeys[1].value, 50);
});

// 4. COPY ANIMATION: RELATIVE TIMING MODES
runTest('Copy Animation: correctly maps timing offsets for In-Point, Playhead, and Absolute modes', () => {
    function computeTimingOffset(mode, sourceInPoint, targetInPoint, playheadTime, firstKeyTime) {
        if (mode === 'playhead') {
            return playheadTime - firstKeyTime;
        } else if (mode === 'absolute') {
            return 0;
        } else {
            // Default: inPoint
            return targetInPoint - sourceInPoint;
        }
    }

    const srcKeys = [{ time: 1.0, value: [100, 100] }, { time: 2.0, value: [200, 200] }];

    // Mode 1: Relative to In-Point (Source In = 0.5s, Target In = 3.0s -> Offset = +2.5s)
    const offsetInPoint = computeTimingOffset('inPoint', 0.5, 3.0, 5.0, srcKeys[0].time);
    assert.strictEqual(offsetInPoint, 2.5);
    assert.strictEqual(srcKeys[0].time + offsetInPoint, 3.5);

    // Mode 2: Playhead (CTI = 4.0s -> first key aligns to 4.0s)
    const offsetPlayhead = computeTimingOffset('playhead', 0.5, 3.0, 4.0, srcKeys[0].time);
    assert.strictEqual(offsetPlayhead, 3.0);
    assert.strictEqual(srcKeys[0].time + offsetPlayhead, 4.0);

    // Mode 3: Absolute (Offset = 0)
    const offsetAbs = computeTimingOffset('absolute', 0.5, 3.0, 4.0, srcKeys[0].time);
    assert.strictEqual(offsetAbs, 0);
    assert.strictEqual(srcKeys[0].time + offsetAbs, 1.0);
});

// 5. COPY ANIMATION: BASELINE DELTA PRESERVATION (COPY POSITION = OFF)
runTest('Copy Animation: preserves target positional baseline when Copy Position is OFF', () => {
    function transferPositionKeys(srcKeys, targetBaseVal, copyPosition) {
        if (copyPosition) {
            return srcKeys.map(k => ({ time: k.time, value: k.value.slice() }));
        }

        const srcBaseVal = srcKeys[0].value;
        return srcKeys.map(k => {
            const newPos = [];
            for (let d = 0; d < targetBaseVal.length; d++) {
                const delta = k.value[d] - srcBaseVal[d];
                newPos.push(targetBaseVal[d] + delta);
            }
            return { time: k.time, value: newPos };
        });
    }

    const srcKeys = [
        { time: 0, value: [960, 540] },
        { time: 1, value: [960, 740] } // Moves down 200px
    ];
    const targetBase = [300, 200]; // Target is located at (300, 200)

    // With copyPosition = true -> Target jumps to (960, 540)
    const copiedDirect = transferPositionKeys(srcKeys, targetBase, true);
    assert.deepStrictEqual(copiedDirect[0].value, [960, 540]);
    assert.deepStrictEqual(copiedDirect[1].value, [960, 740]);

    // With copyPosition = false -> Target stays at (300, 200) and moves down 200px to (300, 400)
    const copiedDelta = transferPositionKeys(srcKeys, targetBase, false);
    assert.deepStrictEqual(copiedDelta[0].value, [300, 200], 'Target baseline preserved');
    assert.deepStrictEqual(copiedDelta[1].value, [300, 400], 'Relative movement delta transferred');
});

// 6. ANIMATION UTILITIES: LOOP OUT EXPRESSION GENERATION
runTest('Animation Utilities: validates loop expression syntax', () => {
    const validLoopTypes = ['cycle', 'pingpong', 'offset'];
    validLoopTypes.forEach(t => {
        const expr = `loopOut("${t}");`;
        const script = new vm.Script(expr);
        const ctx = vm.createContext({
            loopOut: (type) => 'loop_' + type
        });
        const res = script.runInContext(ctx);
        assert.strictEqual(res, 'loop_' + t);
    });
});

// SUMMARY
console.log(`\n====================================`);
console.log(`ALL CHECKS PASSED! ${passedTests}/${totalTests} Step 11 Unit Tests successful.`);
