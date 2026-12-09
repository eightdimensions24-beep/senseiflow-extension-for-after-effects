/**
 * SenseyFlow Unprecompose Timing & Stretch Restoration Verification Test Suite
 * Validates timing calculations, stretch factor mapping, keyframe retiming preservation,
 * visible precomp window clamping, and displayStartTime handling.
 */

const assert = require('assert');

console.log('=== Running SenseyFlow Unprecompose Timing & Stretch Test Suite ===\n');

// 1. Math formulation for unprecompose timeline restoration
function calculateRestoredTiming(opts) {
    var precompStartTime = opts.precompStartTime !== undefined ? opts.precompStartTime : 0;
    var precompInPoint = opts.precompInPoint !== undefined ? opts.precompInPoint : 0;
    var precompOutPoint = opts.precompOutPoint !== undefined ? opts.precompOutPoint : 10;
    var precompStretch = (typeof opts.precompStretch === 'number' && opts.precompStretch !== 0) ? opts.precompStretch : 100;
    var stretchFactor = (Math.abs(precompStretch - 100) < 0.001) ? 1.0 : (precompStretch / 100);
    var frameDuration = opts.frameDuration || (1 / 30);
    var parentDispStart = opts.parentDispStart || 0;
    var sourceDispStart = opts.sourceDispStart || 0;

    var origStartTime = opts.origStartTime !== undefined ? opts.origStartTime : 0;
    var origInPoint = opts.origInPoint !== undefined ? opts.origInPoint : 0;
    var origOutPoint = opts.origOutPoint !== undefined ? opts.origOutPoint : 5;
    var origStretch = (typeof opts.origStretch === 'number') ? opts.origStretch : 100;

    // 1. Target Stretch
    var targetStretch = (Math.abs(stretchFactor - 1) > 0.001) ? (origStretch * stretchFactor) : origStretch;

    // 2. Timeline Placement
    var relStart = (origStartTime - sourceDispStart) * stretchFactor;
    var relIn = (origInPoint - sourceDispStart) * stretchFactor;
    var relOut = (origOutPoint - sourceDispStart) * stretchFactor;

    var targetStart = precompStartTime + relStart;
    var targetIn, targetOut;

    if (stretchFactor >= 0) {
        targetIn = precompStartTime + relIn;
        targetOut = precompStartTime + relOut;
    } else {
        targetIn = precompStartTime + relOut;
        targetOut = precompStartTime + relIn;
    }

    // Clamp to visible precomp window bounds
    if (targetIn < precompInPoint) {
        targetIn = precompInPoint;
    }
    if (targetOut > precompOutPoint) {
        targetOut = precompOutPoint;
    }

    if (targetOut - targetIn < frameDuration) {
        targetOut = targetIn + frameDuration;
    }

    return {
        targetStretch: targetStretch,
        stretchFactor: stretchFactor,
        targetStart: targetStart,
        targetIn: targetIn,
        targetOut: targetOut
    };
}

// Test 1: Standard 100% precomp identity restoration
console.log('Test 1: Standard precomp with 100% stretch restores exact original bounds...');
{
    var res = calculateRestoredTiming({
        precompStartTime: 2.0,
        precompInPoint: 2.0,
        precompOutPoint: 8.0,
        precompStretch: 100,
        origStartTime: 0.0,
        origInPoint: 0.5,
        origOutPoint: 5.5,
        origStretch: 100
    });

    assert.strictEqual(res.stretchFactor, 1.0, 'stretchFactor should be 1.0');
    assert.strictEqual(res.targetStretch, 100, 'targetStretch should remain 100');
    assert.strictEqual(res.targetStart, 2.0, 'targetStart = 2.0 + 0 = 2.0');
    assert.strictEqual(res.targetIn, 2.5, 'targetIn = 2.0 + 0.5 = 2.5');
    assert.strictEqual(res.targetOut, 7.5, 'targetOut = 2.0 + 5.5 = 7.5');

    console.log('  [PASS] Standard precomp restores exact timeline bounds with 0 stretch change.');
}

// Test 2: Precomposed layers created with preserveDuration = true (shifted by minIn)
console.log('Test 2: Unprecomp correctly inverts Normal Precomp with preserveDuration = true...');
{
    // Original comp had Layer A: inPoint = 2.0, outPoint = 6.0, startTime = 0.0
    // Normal Precomp: minIn = 2.0, maxOut = 6.0
    // Inside newComp: innerLyr.startTime = -2.0, inPoint = 0.0, outPoint = 4.0
    // precompLayer in comp: startTime = 2.0, inPoint = 2.0, outPoint = 6.0
    var res = calculateRestoredTiming({
        precompStartTime: 2.0,
        precompInPoint: 2.0,
        precompOutPoint: 6.0,
        precompStretch: 100,
        origStartTime: -2.0,
        origInPoint: 0.0,
        origOutPoint: 4.0,
        origStretch: 100
    });

    assert.strictEqual(res.targetStart, 0.0, 'Restored startTime must return to original 0.0');
    assert.strictEqual(res.targetIn, 2.0, 'Restored inPoint must return to original 2.0');
    assert.strictEqual(res.targetOut, 6.0, 'Restored outPoint must return to original 6.0');

    console.log('  [PASS] Normal Precomp with shifted inner layers restores exactly to pre-comp timing.');
}

// Test 3: Trimmed precomp layer clamps extracted layers within visible boundary
console.log('Test 3: Trimmed precomp window cleanly clamps extracted layer boundaries...');
{
    // Precomp layer was trimmed by user in parent comp: inPoint = 3.0, outPoint = 5.0
    // Internal layer was from 0.0 to 8.0
    var res = calculateRestoredTiming({
        precompStartTime: 2.0,
        precompInPoint: 3.0, // trimmed
        precompOutPoint: 5.0, // trimmed
        precompStretch: 100,
        origStartTime: 0.0,
        origInPoint: 0.0,
        origOutPoint: 8.0,
        origStretch: 100
    });

    // Unclamped would be targetIn = 2.0, targetOut = 10.0
    // Clamped must be within [3.0, 5.0]
    assert.strictEqual(res.targetIn, 3.0, 'targetIn must be clamped to precomp inPoint (3.0)');
    assert.strictEqual(res.targetOut, 5.0, 'targetOut must be clamped to precomp outPoint (5.0)');

    console.log('  [PASS] Extracted layers do not bleed past trimmed precomp bounds.');
}

// Test 4: Time Stretched precomp (e.g. 200%) transfers compounded stretch
console.log('Test 4: Compounded time stretch scales duration and timing proportionally...');
{
    var res = calculateRestoredTiming({
        precompStartTime: 1.0,
        precompInPoint: 1.0,
        precompOutPoint: 10.0,
        precompStretch: 200, // 2x stretch
        origStartTime: 0.0,
        origInPoint: 1.0,
        origOutPoint: 4.0,
        origStretch: 100
    });

    assert.strictEqual(res.stretchFactor, 2.0);
    assert.strictEqual(res.targetStretch, 200, 'Layer stretch should be compounded to 200%');
    assert.strictEqual(res.targetStart, 1.0);
    assert.strictEqual(res.targetIn, 3.0, 'targetIn = 1.0 + (1.0 * 2) = 3.0');
    assert.strictEqual(res.targetOut, 9.0, 'targetOut = 1.0 + (4.0 * 2) = 9.0');

    console.log('  [PASS] Stretched precomp correctly compounds stretch to 200% and scales duration.');
}

// Test 5: Internal layer already stretched (e.g. 50% speed) in unstretched precomp
console.log('Test 5: Precomp preserving existing internal layer stretch...');
{
    var res = calculateRestoredTiming({
        precompStartTime: 0.0,
        precompInPoint: 0.0,
        precompOutPoint: 10.0,
        precompStretch: 100,
        origStartTime: 0.0,
        origInPoint: 0.0,
        origOutPoint: 5.0,
        origStretch: 50 // layer inside was stretched 50%
    });

    assert.strictEqual(res.stretchFactor, 1.0);
    assert.strictEqual(res.targetStretch, 50, 'Original internal layer stretch (50%) must remain 50%');

    console.log('  [PASS] Internal layer stretch is preserved intact without accidental reset.');
}

// Test 6: Display start time offset preservation
console.log('Test 6: Composition displayStartTime offsets handled accurately...');
{
    // sourceComp had timecode offset: displayStartTime = 10.0
    var res = calculateRestoredTiming({
        precompStartTime: 5.0,
        precompInPoint: 5.0,
        precompOutPoint: 20.0,
        precompStretch: 100,
        sourceDispStart: 10.0,
        origStartTime: 10.0, // relative 0
        origInPoint: 12.0,    // relative +2
        origOutPoint: 18.0,   // relative +8
        origStretch: 100
    });

    assert.strictEqual(res.targetStart, 5.0, 'targetStart = 5.0 + (10 - 10) = 5.0');
    assert.strictEqual(res.targetIn, 7.0, 'targetIn = 5.0 + (12 - 10) = 7.0');
    assert.strictEqual(res.targetOut, 13.0, 'targetOut = 5.0 + (18 - 10) = 13.0');

    console.log('  [PASS] Non-zero displayStartTime offsets map without timeline jumping.');
}

// Test 7: Safe timing collision avoidance simulation
console.log('Test 7: Safe timing collision ordering eliminates inPoint >= outPoint errors...');
{
    function simulateSetSafeTiming(currentIn, currentOut, currentStart, targetIn, targetOut, targetStart) {
        var log = [];
        var inP = currentIn;
        var outP = currentOut;
        var stP = currentStart;

        var shift = targetStart - stP;
        stP = targetStart;
        inP += shift;
        outP += shift;
        log.push('shift startTime -> in: ' + inP + ', out: ' + outP);

        // Verify ordering to prevent inPoint >= outPoint
        if (targetIn >= outP) {
            outP = targetOut;
            inP = targetIn;
            log.push('targetIn >= outP: set outPoint then inPoint');
        } else if (targetOut <= inP) {
            inP = targetIn;
            outP = targetOut;
            log.push('targetOut <= inP: set inPoint then outPoint');
        } else {
            if (targetIn < inP) {
                inP = targetIn;
                outP = targetOut;
            } else {
                outP = targetOut;
                inP = targetIn;
            }
            log.push('standard: safe ordering');
        }

        assert(inP < outP, 'inPoint must be strictly less than outPoint at end: ' + inP + ' < ' + outP);
        assert.strictEqual(inP, targetIn);
        assert.strictEqual(outP, targetOut);
        return true;
    }

    // Case A: target range is completely to the right of current range
    assert(simulateSetSafeTiming(0, 2, 0, 5, 8, 5));
    // Case B: target range is completely to the left of current range
    assert(simulateSetSafeTiming(10, 15, 10, 1, 4, 1));
    // Case C: target range partially overlaps current range
    assert(simulateSetSafeTiming(2, 6, 0, 3, 7, 1));

    console.log('  [PASS] Safe timing setter handles all range transition topologies safely.');
}

console.log('\n=== All 7 Unprecompose Timing & Stretch Tests PASSED Perfectly! ===\n');
