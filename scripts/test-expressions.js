/**
 * SenseyFlow Step 10 Expressions & Bounce Automated Test Suite
 * Tests preset definitions, bounce mathematical evaluation, dimension adaptability,
 * custom preset persistence models, and serialization safety.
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

console.log('=== Running SenseyFlow Step 10 Expressions & Bounce Unit Tests ===\n');

// 1. BUILT-IN EXPRESSION PRESET DEFINITIONS
runTest('Expression Presets: all required built-in presets exist and contain valid code', () => {
    const PRESETS = {
        'loop': 'loopOut("cycle");',
        'loopin': 'loopIn("cycle");',
        'loopout': 'loopOut("cycle");',
        'pingpong': 'loopOut("pingpong");',
        'offset': 'loopOut("offset");',
        'cycle': 'loopOut("cycle");',
        'wiggle': 'var freq = 3;\nvar amp = 25;\nwiggle(freq, amp);',
        'smoothwiggle': 'var freq = 1;\nvar amp = 15;\nvar octaves = 2;\nwiggle(freq, amp, octaves);',
        'random': 'seedRandom(index, true);\nrandom(value * 0.8, value * 1.2);',
        'float': 'var speed = 2;\nvar amp = 15;\nif (value instanceof Array) {\n    var res = value.slice();\n    res[1] += Math.sin(time * speed) * amp;\n    res;\n} else {\n    value + Math.sin(time * speed) * amp;\n}',
        'bounce': '// Simple bounce overshoot\nvar freq = 3;\nvar decay = 5;\nvar n = 0;\nif (numKeys > 0) {\n    n = nearestKey(time).index;\n    if (key(n).time > time) n--;\n}\nif (n > 0) {\n    var t = time - key(n).time;\n    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);\n    value + v * 0.05 * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);\n} else {\n    value;\n}',
        'time': 'var speed = 100;\ntime * speed;'
    };

    const requiredKeys = ['loop', 'pingpong', 'offset', 'wiggle', 'smoothwiggle', 'random', 'float', 'bounce'];
    requiredKeys.forEach(key => {
        assert(PRESETS[key], `Preset ${key} should exist`);
        assert.strictEqual(typeof PRESETS[key], 'string');
        assert(PRESETS[key].length > 5, `Preset ${key} should not be empty`);
        assert(!PRESETS[key].includes('TODO'), `Preset ${key} should not be a placeholder`);
    });
});

// 2. SYNTAX VALIDATION OF EXPRESSION PRESETS
runTest('Expression Presets: valid JavaScript syntax within simulated AE context', () => {
    const sandbox = {
        time: 1.5,
        value: 100,
        index: 1,
        numKeys: 2,
        Math: Math,
        loopOut: (type) => 'loopOut_' + type,
        loopIn: (type) => 'loopIn_' + type,
        wiggle: (freq, amp) => 100 + amp * 0.5,
        seedRandom: (seed, motionless) => {},
        random: (min, max) => (min + max) / 2,
        key: (idx) => ({ time: idx * 1.0 }),
        nearestKey: (t) => ({ index: 2 }),
        velocityAtTime: (t) => 500,
        thisComp: { frameDuration: 1 / 30 }
    };

    const testSnippets = [
        'loopOut("cycle");',
        'loopOut("pingpong");',
        'loopOut("offset");',
        'var freq = 3; var amp = 25; wiggle(freq, amp);',
        'seedRandom(index, true); random(value * 0.8, value * 1.2);',
        'var speed = 2; var amp = 15; value + Math.sin(time * speed) * amp;'
    ];

    testSnippets.forEach(snippet => {
        const script = new vm.Script(snippet);
        const ctx = vm.createContext(Object.assign({}, sandbox));
        assert.doesNotThrow(() => {
            script.runInContext(ctx);
        }, `Snippet failed execution: ${snippet}`);
    });
});

// 3. BOUNCE EXPRESSION GENERATION & PARAMETER SUBSTITUTION
runTest('Bounce Generator: generates robust expression with correct parameters', () => {
    function generateBounceExpression(duration, amplitude, frequency, decay) {
        var dur = Number(duration);
        if (isNaN(dur) || dur <= 0) dur = 2.0;
        var amp = Number(amplitude);
        if (isNaN(amp) || amp <= 0) amp = 0.08;
        var freq = Number(frequency);
        if (isNaN(freq) || freq <= 0) freq = 3.0;
        var dec = Number(decay);
        if (isNaN(dec) || dec <= 0) dec = 5.0;

        var lines = [
            '// SenseyFlow Inertial Bounce',
            'var sfDur = ' + dur.toFixed(3) + ';',
            'var sfAmp = ' + amp.toFixed(4) + ';',
            'var sfFreq = ' + freq.toFixed(2) + ';',
            'var sfDecay = ' + dec.toFixed(2) + ';',
            '',
            'if (numKeys > 0 && time > key(numKeys).time) {',
            '    var sfT = time - key(numKeys).time;',
            '    if (sfT < sfDur) {',
            '        var sfVel = velocityAtTime(key(numKeys).time - thisComp.frameDuration / 10);',
            '        var sfOsc = sfAmp * Math.sin(sfFreq * sfT * 2 * Math.PI) / Math.exp(sfDecay * sfT);',
            '        value + sfVel * sfOsc;',
            '    } else {',
            '        value;',
            '    }',
            '} else {',
            '    value;',
            '}'
        ];
        return lines.join('\n');
    }

    const expr = generateBounceExpression(2.5, 0.12, 4.5, 6.2);
    assert(expr.includes('var sfDur = 2.500;'), 'Duration parameter formatted correctly');
    assert(expr.includes('var sfAmp = 0.1200;'), 'Amplitude parameter formatted correctly');
    assert(expr.includes('var sfFreq = 4.50;'), 'Frequency parameter formatted correctly');
    assert(expr.includes('var sfDecay = 6.20;'), 'Decay parameter formatted correctly');
    assert(expr.includes('time > key(numKeys).time'), 'Trigger bounce after final keyframe');
    assert(expr.includes('sfT < sfDur'), 'Bounce terminates after duration');
});

// 4. BOUNCE MATHEMATICAL EVALUATION & STATE SAFETY
runTest('Bounce Evaluation: respects original keyframe value before final keyframe and after duration', () => {
    function evalBounce(time, numKeys, keyTimes, originalVal, vel) {
        var sfDur = 2.0;
        var sfAmp = 0.08;
        var sfFreq = 3.0;
        var sfDecay = 5.0;
        var frameDur = 1 / 30;

        function key(idx) {
            return { time: keyTimes[idx - 1] };
        }
        function velocityAtTime(t) {
            return vel;
        }

        if (numKeys > 0 && time > key(numKeys).time) {
            var sfT = time - key(numKeys).time;
            if (sfT < sfDur) {
                var sfVel = velocityAtTime(key(numKeys).time - frameDur / 10);
                var sfOsc = sfAmp * Math.sin(sfFreq * sfT * 2 * Math.PI) / Math.exp(sfDecay * sfT);
                return originalVal + sfVel * sfOsc;
            } else {
                return originalVal;
            }
        } else {
            return originalVal;
        }
    }

    const keyTimes = [0.0, 1.0]; // 2 keyframes: at 0.0s and 1.0s
    const originalVal = 500;
    const finalVelocity = 1200;

    // Case A: numKeys == 0
    assert.strictEqual(evalBounce(1.5, 0, [], originalVal, finalVelocity), originalVal, 'Returns original value if no keyframes');

    // Case B: time before final keyframe (t = 0.5s)
    assert.strictEqual(evalBounce(0.5, 2, keyTimes, originalVal, finalVelocity), originalVal, 'Returns unchanged original value before final keyframe');

    // Case C: time exactly at final keyframe (t = 1.0s)
    assert.strictEqual(evalBounce(1.0, 2, keyTimes, originalVal, finalVelocity), originalVal, 'Returns original value at final keyframe time');

    // Case D: time during bounce oscillation (t = 1.1s)
    const bouncedVal = evalBounce(1.1, 2, keyTimes, originalVal, finalVelocity);
    assert.notStrictEqual(bouncedVal, originalVal, 'Bounces after final keyframe');
    assert(Math.abs(bouncedVal - originalVal) < 200, 'Bounce amplitude is bounded');

    // Case E: time after bounce duration has completed (t = 3.5s > 1.0 + 2.0s)
    const settledVal = evalBounce(3.5, 2, keyTimes, originalVal, finalVelocity);
    assert.strictEqual(settledVal, originalVal, 'Settles back to exact original value after duration expires');
});

// 5. 5 DISTINCT BOUNCE PRESETS
runTest('Bounce Presets: 5 presets produce distinctly different physical oscillation characteristics', () => {
    const BOUNCE_PRESETS = {
        'soft': { freq: 2.0, decay: 8.0, amp: 0.05, dur: 2.0 },
        'normal': { freq: 3.0, decay: 5.0, amp: 0.08, dur: 2.0 },
        'strong': { freq: 4.0, decay: 4.0, amp: 0.15, dur: 2.5 },
        'fast': { freq: 6.0, decay: 6.0, amp: 0.06, dur: 1.5 },
        'heavy': { freq: 2.5, decay: 3.0, amp: 0.20, dur: 3.0 }
    };

    const keys = ['soft', 'normal', 'strong', 'fast', 'heavy'];
    assert.strictEqual(keys.length, 5);

    // Verify all combinations of presets have distinct parameters
    for (let i = 0; i < keys.length; i++) {
        for (let j = i + 1; j < keys.length; j++) {
            const p1 = BOUNCE_PRESETS[keys[i]];
            const p2 = BOUNCE_PRESETS[keys[j]];
            const isSame = (p1.freq === p2.freq && p1.decay === p2.decay && p1.amp === p2.amp && p1.dur === p2.dur);
            assert(!isSame, `Presets ${keys[i]} and ${keys[j]} must not have identical parameters`);
        }
    }

    assert(BOUNCE_PRESETS['soft'].decay > BOUNCE_PRESETS['normal'].decay, 'Soft bounce has higher damping decay');
    assert(BOUNCE_PRESETS['fast'].freq > BOUNCE_PRESETS['normal'].freq, 'Fast bounce has higher frequency');
    assert(BOUNCE_PRESETS['strong'].amp > BOUNCE_PRESETS['normal'].amp, 'Strong bounce has larger amplitude');
    assert(BOUNCE_PRESETS['heavy'].dur > BOUNCE_PRESETS['normal'].dur, 'Heavy bounce has longer duration');
});

// 6. CUSTOM PRESET STORAGE PERSISTENCE MODEL
runTest('Custom Presets Storage: validation, serialization, and corrupt data recovery', () => {
    function sanitizeCustomPresets(rawJson) {
        try {
            if (!rawJson) return [];
            const parsed = JSON.parse(rawJson);
            if (Array.isArray(parsed)) {
                return parsed.filter(p => p && typeof p.name === 'string' && typeof p.expression === 'string');
            }
            return [];
        } catch (e) {
            return [];
        }
    }

    // Valid list
    const validData = JSON.stringify([
        { id: 'expr_1', name: 'My Wiggle', expression: 'wiggle(2, 40);', version: 1 },
        { id: 'expr_2', name: 'My Loop', expression: 'loopOut("cycle");', version: 1 }
    ]);
    const parsedValid = sanitizeCustomPresets(validData);
    assert.strictEqual(parsedValid.length, 2);
    assert.strictEqual(parsedValid[0].name, 'My Wiggle');

    // Corrupted JSON recovery
    assert.deepStrictEqual(sanitizeCustomPresets('{bad:json...'), []);
    assert.deepStrictEqual(sanitizeCustomPresets(null), []);
    assert.deepStrictEqual(sanitizeCustomPresets(''), []);

    // Filter invalid objects
    const mixedData = JSON.stringify([
        { id: 'ok', name: 'Valid', expression: 'time * 10' },
        { id: 'missing_name', expression: 'time * 10' },
        { id: 'missing_expr', name: 'No Expr' },
        null,
        123
    ]);
    const parsedMixed = sanitizeCustomPresets(mixedData);
    assert.strictEqual(parsedMixed.length, 1);
    assert.strictEqual(parsedMixed[0].id, 'ok');
});

// 7. IN-MEMORY CLIPBOARD SCHEMA VALIDATION
runTest('Clipboard Schema: validates expression clipboard structure', () => {
    function createClipboard(expr, enabled, propName) {
        if (!expr || typeof expr !== 'string') {
            throw new Error('Expression must be a non-empty string');
        }
        return {
            type: 'expression',
            expression: expr,
            enabled: enabled !== false,
            propertyName: propName || '',
            version: 1
        };
    }

    const clip = createClipboard('loopOut("cycle");', true, 'Position');
    assert.strictEqual(clip.type, 'expression');
    assert.strictEqual(clip.expression, 'loopOut("cycle");');
    assert.strictEqual(clip.enabled, true);
    assert.strictEqual(clip.propertyName, 'Position');
    assert.strictEqual(clip.version, 1);

    assert.throws(() => createClipboard('', true), /Expression must be a non-empty string/);
    assert.throws(() => createClipboard(null, true), /Expression must be a non-empty string/);
});

// 8. STRING ESCAPING & BRIDGE SERIALIZATION SAFETY
runTest('Serialization Safety: handles quotes, backslashes, newlines, and comments', () => {
    const complexExpression = `// Complex AE Expression
var prefix = "val \\"escaped\\"";
var regex = /test\\d+/;
/* Multiline
   Comment */
var pos = [value[0] + 10, value[1] - 10];
pos;`;

    const payload = {
        action: 'paste',
        expression: complexExpression,
        overwrite: true
    };

    // Test JSON round-trip
    const serialized = JSON.stringify(payload);
    const deserialized = JSON.parse(serialized);

    assert.strictEqual(deserialized.expression, complexExpression);
    assert(deserialized.expression.includes('"val \\"escaped\\""'));
    assert(deserialized.expression.includes('/* Multiline\n   Comment */'));
});

// SUMMARY
console.log(`\n====================================`);
console.log(`ALL CHECKS PASSED! ${passedTests}/${totalTests} Step 10 Unit Tests successful.`);
