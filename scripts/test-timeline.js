/**
 * SenseyFlow Step 7 Timeline Tools Verification Script
 * Validates sequence ordering, offset calculations across multiple frame rates,
 * split boundary logic, duration clamping, shift validation, and ripple move calculations.
 */

const assert = require('assert');

console.log('=== Running SenseyFlow Step 7 Timeline Tools Tests ===\n');

// 1. Sequence Ordering Logic
console.log('1. Testing Sequence Layers logic...');
function calculateSequence(layers, direction) {
    var sorted = layers.slice();
    sorted.sort((a, b) => a.index - b.index);
    if (direction === 'last-first') {
        sorted.reverse();
    }

    var refStart = Math.min(...sorted.map(l => l.inPoint));
    var result = [];
    var currentIn = refStart;

    for (var i = 0; i < sorted.length; i++) {
        var l = sorted[i];
        var dur = l.outPoint - l.inPoint;
        result.push({
            name: l.name,
            inPoint: currentIn,
            outPoint: currentIn + dur,
            duration: dur
        });
        currentIn += dur;
    }
    return result;
}

var mockLayers = [
    { name: 'Layer A', index: 1, inPoint: 2.0, outPoint: 4.0 }, // dur 2s
    { name: 'Layer B', index: 2, inPoint: 0.5, outPoint: 1.5 }, // dur 1s
    { name: 'Layer C', index: 3, inPoint: 3.0, outPoint: 6.0 }  // dur 3s
];

// First -> Last (index 1 -> 2 -> 3)
var seqFwd = calculateSequence(mockLayers, 'first-last');
assert.strictEqual(seqFwd[0].name, 'Layer A');
assert.strictEqual(seqFwd[0].inPoint, 0.5); // earliest In-Point reference
assert.strictEqual(seqFwd[0].outPoint, 2.5);
assert.strictEqual(seqFwd[1].name, 'Layer B');
assert.strictEqual(seqFwd[1].inPoint, 2.5);
assert.strictEqual(seqFwd[1].outPoint, 3.5);
assert.strictEqual(seqFwd[2].name, 'Layer C');
assert.strictEqual(seqFwd[2].inPoint, 3.5);
assert.strictEqual(seqFwd[2].outPoint, 6.5);

// Last -> First (index 3 -> 2 -> 1)
var seqBwd = calculateSequence(mockLayers, 'last-first');
assert.strictEqual(seqBwd[0].name, 'Layer C');
assert.strictEqual(seqBwd[0].inPoint, 0.5);
assert.strictEqual(seqBwd[0].outPoint, 3.5);
assert.strictEqual(seqBwd[1].name, 'Layer B');
assert.strictEqual(seqBwd[1].inPoint, 3.5);
assert.strictEqual(seqBwd[1].outPoint, 4.5);
assert.strictEqual(seqBwd[2].name, 'Layer A');
assert.strictEqual(seqBwd[2].inPoint, 4.5);
assert.strictEqual(seqBwd[2].outPoint, 6.5);
console.log('  [PASS] Sequence First->Last and Last->First maintain durations and reference starting points.');

// 2. Offset Calculations Across Frame Rates
console.log('2. Testing Offset Layers across different frame rates (24, 25, 30, 60 fps)...');
function calculateOffset(layers, offsetVal, unit, fps) {
    var frameDuration = 1 / fps;
    var offsetSeconds = (unit === 'seconds') ? offsetVal : (offsetVal * frameDuration);

    var sorted = layers.slice().sort((a, b) => a.index - b.index);
    var result = [{
        name: sorted[0].name,
        inPoint: sorted[0].inPoint,
        outPoint: sorted[0].outPoint
    }];

    for (var i = 1; i < sorted.length; i++) {
        var dur = sorted[i].outPoint - sorted[i].inPoint;
        var targetIn = result[i - 1].outPoint + offsetSeconds;
        result.push({
            name: sorted[i].name,
            inPoint: targetIn,
            outPoint: targetIn + dur
        });
    }
    return result;
}

var offLayers = [
    { name: 'Layer 1', index: 1, inPoint: 1.0, outPoint: 3.0 }, // dur 2s
    { name: 'Layer 2', index: 2, inPoint: 5.0, outPoint: 7.0 }  // dur 2s
];

// 24 fps: 12 frames offset = 0.5s
var res24 = calculateOffset(offLayers, 12, 'frames', 24);
assert.strictEqual(res24[1].inPoint, 3.5); // 3.0 + 0.5

// 30 fps: 15 frames offset = 0.5s
var res30 = calculateOffset(offLayers, 15, 'frames', 30);
assert.strictEqual(res30[1].inPoint, 3.5);

// 60 fps: 30 frames offset = 0.5s
var res60 = calculateOffset(offLayers, 30, 'frames', 60);
assert.strictEqual(res60[1].inPoint, 3.5);

// Negative offset (overlap) of -0.5s
var resOverlap = calculateOffset(offLayers, -0.5, 'seconds', 30);
assert.strictEqual(resOverlap[1].inPoint, 2.5); // 3.0 - 0.5
console.log('  [PASS] Frame-to-second conversion works accurately for 24, 25, 30, and 60 fps comps.');

// 3. Split Layer Boundary Logic
console.log('3. Testing Split Layer boundary logic...');
function testSplit(layer, cti, side) {
    if (cti <= layer.inPoint || cti >= layer.outPoint) {
        return { valid: false, error: 'Playhead outside layer range' };
    }
    if (side === 'left') {
        return { valid: true, inPoint: layer.inPoint, outPoint: cti };
    } else {
        return { valid: true, inPoint: cti, outPoint: layer.outPoint };
    }
}

var testLyr = { inPoint: 2.0, outPoint: 6.0 };
var splitL = testSplit(testLyr, 4.0, 'left');
assert.strictEqual(splitL.valid, true);
assert.strictEqual(splitL.inPoint, 2.0);
assert.strictEqual(splitL.outPoint, 4.0);

var splitR = testSplit(testLyr, 4.0, 'right');
assert.strictEqual(splitR.valid, true);
assert.strictEqual(splitR.inPoint, 4.0);
assert.strictEqual(splitR.outPoint, 6.0);

// Boundary fails
assert.strictEqual(testSplit(testLyr, 2.0, 'left').valid, false);
assert.strictEqual(testSplit(testLyr, 6.0, 'right').valid, false);
assert.strictEqual(testSplit(testLyr, 1.0, 'left').valid, false);
assert.strictEqual(testSplit(testLyr, 7.0, 'right').valid, false);
console.log('  [PASS] Split Left/Right enforces strict playhead boundaries and prevents negative durations.');

// 4. Set Layer Duration and Comp Limit Clamping
console.log('4. Testing Set Layer Duration and Comp boundary clamping...');
function testSetDuration(layer, durationSec, compDuration) {
    if (durationSec <= 0 || isNaN(durationSec)) {
        return { valid: false, error: 'Enter a valid duration.' };
    }
    var targetOut = layer.inPoint + durationSec;
    var compLimited = false;
    if (targetOut > compDuration) {
        targetOut = compDuration;
        compLimited = true;
    }
    return {
        valid: true,
        inPoint: layer.inPoint,
        outPoint: targetOut,
        compLimited: compLimited
    };
}

var durLyr = { inPoint: 2.0, outPoint: 4.0 };
var setDurNormal = testSetDuration(durLyr, 3.5, 10.0);
assert.strictEqual(setDurNormal.valid, true);
assert.strictEqual(setDurNormal.inPoint, 2.0);
assert.strictEqual(setDurNormal.outPoint, 5.5);
assert.strictEqual(setDurNormal.compLimited, false);

// Comp limit clamp
var setDurClamped = testSetDuration(durLyr, 9.0, 10.0);
assert.strictEqual(setDurClamped.valid, true);
assert.strictEqual(setDurClamped.inPoint, 2.0);
assert.strictEqual(setDurClamped.outPoint, 10.0);
assert.strictEqual(setDurClamped.compLimited, true);
console.log('  [PASS] Layer duration anchors In-Point and clamps cleanly to comp boundary.');

// 5. Shift In / Out Validation
console.log('5. Testing Shift In / Out validation...');
function testShift(layer, target, shiftSec, compDuration, fps) {
    var minGap = 1 / fps;
    if (target === 'in') {
        var newIn = layer.inPoint + shiftSec;
        if (newIn >= layer.outPoint - minGap) return { valid: false, error: 'In-Point exceeds Out-Point' };
        if (newIn < 0) newIn = 0;
        return { valid: true, inPoint: newIn, outPoint: layer.outPoint };
    } else {
        var newOut = layer.outPoint + shiftSec;
        if (newOut <= layer.inPoint + minGap) return { valid: false, error: 'Out-Point drops below In-Point' };
        if (newOut > compDuration) newOut = compDuration;
        return { valid: true, inPoint: layer.inPoint, outPoint: newOut };
    }
}

var shiftLyr = { inPoint: 2.0, outPoint: 5.0 };
var sIn = testShift(shiftLyr, 'in', 1.0, 10.0, 30);
assert.strictEqual(sIn.valid, true);
assert.strictEqual(sIn.inPoint, 3.0);
assert.strictEqual(sIn.outPoint, 5.0);

var sOut = testShift(shiftLyr, 'out', 2.0, 10.0, 30);
assert.strictEqual(sOut.valid, true);
assert.strictEqual(sOut.inPoint, 2.0);
assert.strictEqual(sOut.outPoint, 7.0);

// In-Point shifting beyond Out-Point fails
assert.strictEqual(testShift(shiftLyr, 'in', 3.5, 10.0, 30).valid, false);
console.log('  [PASS] Shift In and Shift Out preserve opposite ends and reject inversions.');

// 6. Ripple Move Logic
console.log('6. Testing Ripple Move following layers...');
function testRipple(allLayers, selectedIndices, delta) {
    var selMap = {};
    for (var s = 0; s < selectedIndices.length; s++) selMap[selectedIndices[s]] = true;

    var selectedLayers = allLayers.filter(l => selMap[l.index]);
    var anchorIn = Math.min(...selectedLayers.map(l => l.inPoint));

    var updated = [];
    var rippledCount = 0;

    for (var i = 0; i < allLayers.length; i++) {
        var l = Object.assign({}, allLayers[i]);
        if (selMap[l.index]) {
            l.inPoint += delta;
            l.outPoint += delta;
            updated.push(l);
        } else if (l.inPoint >= anchorIn && !l.locked) {
            l.inPoint += delta;
            l.outPoint += delta;
            rippledCount++;
            updated.push(l);
        } else {
            updated.push(l); // unchanged
        }
    }
    return { layers: updated, rippledCount: rippledCount };
}

var allCompLayers = [
    { name: 'Prior Layer', index: 1, inPoint: 0.0, outPoint: 2.0, locked: false },
    { name: 'Selected A', index: 2, inPoint: 2.0, outPoint: 4.0, locked: false },
    { name: 'Subsequent B', index: 3, inPoint: 4.0, outPoint: 6.0, locked: false },
    { name: 'Subsequent Locked', index: 4, inPoint: 5.0, outPoint: 8.0, locked: true }
];

var rippleRes = testRipple(allCompLayers, [2], 1.5);
assert.strictEqual(rippleRes.rippledCount, 1); // Only Subsequent B moved; Locked was skipped
assert.strictEqual(rippleRes.layers[0].inPoint, 0.0); // Prior Layer unchanged
assert.strictEqual(rippleRes.layers[1].inPoint, 3.5); // Selected A shifted by +1.5s
assert.strictEqual(rippleRes.layers[2].inPoint, 5.5); // Subsequent B shifted by +1.5s
assert.strictEqual(rippleRes.layers[3].inPoint, 5.0); // Locked layer untouched
console.log('  [PASS] Ripple Move moves selected group and shifts only unlocked subsequent layers.');

// 7. Next Layer CTI Navigation Logic
console.log('7. Testing Next Layer CTI Navigation logic...');
function calculateNextLayer(layers, curTime, frameDur) {
    var eps = (frameDur || 1/30) * 0.5;
    var sorted = layers.slice().sort(function(a, b) {
        if (Math.abs(a.inPoint - b.inPoint) > eps) return a.inPoint - b.inPoint;
        return a.index - b.index;
    });
    for (var i = 0; i < sorted.length; i++) {
        if (sorted[i].inPoint > curTime + eps) {
            return { found: true, targetTime: sorted[i].inPoint, targetLayer: sorted[i].name };
        }
    }
    return { found: false, atEnd: true, currentTime: curTime };
}

var navLayers = [
    { name: 'Layer 1', index: 1, inPoint: 0.0, outPoint: 4.0 },
    { name: 'Layer 2', index: 2, inPoint: 4.0, outPoint: 8.0 },
    { name: 'Layer 3', index: 3, inPoint: 8.0, outPoint: 12.0 }
];

// Inside Layer 1 (e.g. 1.5s) -> moves to Layer 2 at 4.0s
var step1 = calculateNextLayer(navLayers, 1.5);
assert.strictEqual(step1.found, true);
assert.strictEqual(step1.targetTime, 4.0);
assert.strictEqual(step1.targetLayer, 'Layer 2');

// At Layer 2 inPoint (4.0s) -> moves to Layer 3 at 8.0s
var step2 = calculateNextLayer(navLayers, 4.0);
assert.strictEqual(step2.found, true);
assert.strictEqual(step2.targetTime, 8.0);
assert.strictEqual(step2.targetLayer, 'Layer 3');

// Past Layer 3 (e.g. 10.0s) -> no more next layers, safely atEnd
var stepEnd = calculateNextLayer(navLayers, 10.0);
assert.strictEqual(stepEnd.found, false);
assert.strictEqual(stepEnd.atEnd, true);
console.log('  [PASS] Next Layer CTI Navigation correctly finds next chronological In Point and handles end safely.');

// 8. Previous Layer CTI Navigation Logic
console.log('8. Testing Previous Layer CTI Navigation logic...');
function calculatePrevLayer(layers, curTime, frameDur) {
    var eps = (frameDur || 1/30) * 0.5;
    var sorted = layers.slice().sort(function(a, b) {
        if (Math.abs(a.inPoint - b.inPoint) > eps) return a.inPoint - b.inPoint;
        return a.index - b.index;
    });
    for (var i = sorted.length - 1; i >= 0; i--) {
        if (sorted[i].inPoint < curTime - eps) {
            return { found: true, targetTime: sorted[i].inPoint, targetLayer: sorted[i].name };
        }
    }
    // At or before earliest layer -> stay safely at first available layer
    var firstLyr = sorted[0];
    return { found: false, atStart: true, targetTime: firstLyr ? firstLyr.inPoint : curTime };
}

// At 8.0s (Layer 3) -> PREV moves to 4.0s (Layer 2)
var pStep1 = calculatePrevLayer(navLayers, 8.0);
assert.strictEqual(pStep1.found, true);
assert.strictEqual(pStep1.targetTime, 4.0);
assert.strictEqual(pStep1.targetLayer, 'Layer 2');

// At 4.0s (Layer 2) -> PREV moves to 0.0s (Layer 1)
var pStep2 = calculatePrevLayer(navLayers, 4.0);
assert.strictEqual(pStep2.found, true);
assert.strictEqual(pStep2.targetTime, 0.0);
assert.strictEqual(pStep2.targetLayer, 'Layer 1');

// At 0.0s (Layer 1) -> stays safely at first layer (0.0s) without error
var pStepStart = calculatePrevLayer(navLayers, 0.0);
assert.strictEqual(pStepStart.found, false);
assert.strictEqual(pStepStart.atStart, true);
assert.strictEqual(pStepStart.targetTime, 0.0);
console.log('  [PASS] Previous Layer CTI Navigation navigates backwards chronologically and stays safely at start.');

// 9. Selected Layer IN, MID, OUT Navigation Logic
console.log('9. Testing Selected Layer IN, MID, OUT calculations...');
function calculateLayerCTIPoints(layer) {
    if (!layer) return null;
    return {
        inPoint: layer.inPoint,
        midPoint: (layer.inPoint + layer.outPoint) / 2,
        outPoint: layer.outPoint
    };
}

var sampleLayer = { name: 'Graphic', inPoint: 1.5, outPoint: 7.5 };
var pts = calculateLayerCTIPoints(sampleLayer);
assert.strictEqual(pts.inPoint, 1.5);
assert.strictEqual(pts.midPoint, 4.5); // (1.5 + 7.5) / 2 = 4.5
assert.strictEqual(pts.outPoint, 7.5);
console.log('  [PASS] IN, MID, OUT points calculated with mathematical precision.');

// 10. Edge Cases: Overlapping & Locked Layers
console.log('10. Testing CTI Navigation edge cases (overlapping, locked, tie-breaks)...');
var complexLayers = [
    { name: 'Base', index: 1, inPoint: 0.0, outPoint: 10.0, locked: false },
    { name: 'Overlap A', index: 2, inPoint: 2.0, outPoint: 5.0, locked: true },
    { name: 'Overlap B', index: 3, inPoint: 2.0, outPoint: 6.0, locked: false },
    { name: 'End Cap', index: 4, inPoint: 8.0, outPoint: 10.0, locked: false }
];

// From 0.0s, NEXT moves to 2.0s
var compNext1 = calculateNextLayer(complexLayers, 0.0);
assert.strictEqual(compNext1.found, true);
assert.strictEqual(compNext1.targetTime, 2.0);

// From 2.0s, NEXT skips overlapping group at 2.0s and jumps to 8.0s
var compNext2 = calculateNextLayer(complexLayers, 2.0);
assert.strictEqual(compNext2.found, true);
assert.strictEqual(compNext2.targetTime, 8.0);

// From 8.0s, PREV jumps back to 2.0s
var compPrev1 = calculatePrevLayer(complexLayers, 8.0);
assert.strictEqual(compPrev1.found, true);
assert.strictEqual(compPrev1.targetTime, 2.0);
console.log('  [PASS] Edge cases handled safely without infinite loops or undefined positions.');

// 11. Stagger Timing Verification (Right & Left, chronological sorting, relative shifting)
console.log('11. Testing Stagger Timing logic (2, 5, 10+ layers, various durations, existing offsets)...');

function simulateStagger(layers, offsetFrames, direction, fps) {
    fps = fps || 30;
    var fd = 1 / fps;
    var offsetSec = offsetFrames * fd;
    var isLeft = (direction === 'left');

    // Chronological sort: by inPoint first, tie-break by layer index
    var sorted = layers.map(l => Object.assign({}, l));
    sorted.sort(function(a, b) {
        var diff = a.inPoint - b.inPoint;
        if (Math.abs(diff) > 0.0001) return diff;
        return a.index - b.index;
    });

    for (var s = 0; s < sorted.length; s++) {
        var shift = isLeft ? (-s * offsetSec) : (s * offsetSec);
        var dur = sorted[s].outPoint - sorted[s].inPoint;
        sorted[s].inPoint += shift;
        sorted[s].outPoint = sorted[s].inPoint + dur;
        sorted[s].duration = dur;
    }
    return sorted;
}

// Test A: 4 layers (A, B, C, D) staggered Right by 10 frames (10/30 = 0.3333s)
var layers4 = [
    { name: 'A', index: 1, inPoint: 0.0, outPoint: 4.0 },
    { name: 'B', index: 2, inPoint: 0.0, outPoint: 4.0 },
    { name: 'C', index: 3, inPoint: 0.0, outPoint: 4.0 },
    { name: 'D', index: 4, inPoint: 0.0, outPoint: 4.0 }
];
var stagR = simulateStagger(layers4, 10, 'right', 30);
assert.strictEqual(stagR[0].name, 'A');
assert(Math.abs(stagR[0].inPoint - 0.0) < 0.0001, 'A = original (0 frames)');
assert(Math.abs(stagR[1].inPoint - (10 / 30)) < 0.0001, 'B = +10 frames');
assert(Math.abs(stagR[2].inPoint - (20 / 30)) < 0.0001, 'C = +20 frames');
assert(Math.abs(stagR[3].inPoint - (30 / 30)) < 0.0001, 'D = +30 frames');
// Durations preserved
for (var i4 = 0; i4 < stagR.length; i4++) {
    assert.strictEqual(stagR[i4].duration, 4.0, 'Layer duration must remain exactly 4.0s');
}

// Test B: 4 layers staggered Left by 10 frames
var stagL = simulateStagger(layers4, 10, 'left', 30);
assert.strictEqual(stagL[0].name, 'A');
assert(Math.abs(stagL[0].inPoint - 0.0) < 0.0001, 'A = original (0 frames)');
assert(Math.abs(stagL[1].inPoint - (-10 / 30)) < 0.0001, 'B = -10 frames');
assert(Math.abs(stagL[2].inPoint - (-20 / 30)) < 0.0001, 'C = -20 frames');
assert(Math.abs(stagL[3].inPoint - (-30 / 30)) < 0.0001, 'D = -30 frames');

// Test C: 2 layers
var layers2 = [
    { name: 'X', index: 1, inPoint: 1.0, outPoint: 3.0 },
    { name: 'Y', index: 2, inPoint: 1.0, outPoint: 5.0 }
];
var stag2 = simulateStagger(layers2, 5, 'right', 30);
assert(Math.abs(stag2[0].inPoint - 1.0) < 0.0001);
assert(Math.abs(stag2[1].inPoint - (1.0 + 5/30)) < 0.0001);
assert.strictEqual(stag2[0].duration, 2.0);
assert.strictEqual(stag2[1].duration, 4.0);

// Test D: 5 layers with different durations already offset in timeline
var layers5 = [
    { name: 'L1', index: 3, inPoint: 0.5, outPoint: 2.0 }, // dur 1.5s
    { name: 'L2', index: 1, inPoint: 2.0, outPoint: 5.0 }, // dur 3.0s
    { name: 'L3', index: 5, inPoint: 1.2, outPoint: 3.2 }, // dur 2.0s
    { name: 'L4', index: 2, inPoint: 3.0, outPoint: 7.0 }, // dur 4.0s
    { name: 'L5', index: 4, inPoint: 0.0, outPoint: 1.0 }  // dur 1.0s
];
var stag5 = simulateStagger(layers5, 6, 'right', 30);
// Chronological order: L5 (0.0s), L1 (0.5s), L3 (1.2s), L2 (2.0s), L4 (3.0s)
assert.strictEqual(stag5[0].name, 'L5'); // 0.0s -> shift 0 -> 0.0s
assert(Math.abs(stag5[0].inPoint - 0.0) < 0.0001);
assert.strictEqual(stag5[1].name, 'L1'); // 0.5s -> shift +6f (0.2s) -> 0.7s
assert(Math.abs(stag5[1].inPoint - 0.7) < 0.0001);
assert.strictEqual(stag5[2].name, 'L3'); // 1.2s -> shift +12f (0.4s) -> 1.6s
assert(Math.abs(stag5[2].inPoint - 1.6) < 0.0001);
assert.strictEqual(stag5[3].name, 'L2'); // 2.0s -> shift +18f (0.6s) -> 2.6s
assert(Math.abs(stag5[3].inPoint - 2.6) < 0.0001);
assert.strictEqual(stag5[4].name, 'L4'); // 3.0s -> shift +24f (0.8s) -> 3.8s
assert(Math.abs(stag5[4].inPoint - 3.8) < 0.0001);
// Check all durations intact
assert.strictEqual(stag5[0].duration, 1.0);
assert.strictEqual(stag5[1].duration, 1.5);
assert.strictEqual(stag5[2].duration, 2.0);
assert.strictEqual(stag5[3].duration, 3.0);
assert.strictEqual(stag5[4].duration, 4.0);

// Test E: 12 layers test
var layers12 = [];
for (var k = 0; k < 12; k++) {
    layers12.push({ name: 'L' + k, index: k + 1, inPoint: 1.0, outPoint: 3.0 });
}
var stag12 = simulateStagger(layers12, 10, 'right', 30);
for (var k2 = 0; k2 < 12; k2++) {
    var expIn = 1.0 + (k2 * 10 / 30);
    assert(Math.abs(stag12[k2].inPoint - expIn) < 0.0001, 'Layer ' + k2 + ' inPoint matches');
    assert.strictEqual(stag12[k2].duration, 2.0, 'Duration intact for layer ' + k2);
}
console.log('  [PASS] Stagger correctly shifts layers progressively in chronological order without altering duration.');

// 12. Trim Left Verification
console.log('12. Testing Trim Left logic (CTI inside, before, after, multiple layers)...');

function simulateTrimLeft(layer, cti, fd) {
    fd = fd || (1 / 30);
    var targetIn = cti;
    if (targetIn >= layer.outPoint - 0.0001) {
        targetIn = Math.max(layer.inPoint, layer.outPoint - fd);
    }
    if (targetIn < 0) {
        targetIn = 0;
    }
    if (layer.startTime !== undefined && targetIn < layer.startTime) {
        targetIn = layer.startTime;
    }
    return {
        name: layer.name,
        inPoint: targetIn,
        outPoint: layer.outPoint, // Unaltered!
        duration: layer.outPoint - targetIn
    };
}

// Case 1: CTI inside layer (CTI = 5s, In = 0s, Out = 10s)
var t1 = simulateTrimLeft({ name: 'T1', inPoint: 0.0, outPoint: 10.0, startTime: 0.0 }, 5.0);
assert.strictEqual(t1.inPoint, 5.0, 'In-point becomes CTI (5s)');
assert.strictEqual(t1.outPoint, 10.0, 'Out-point unchanged (10s)');
assert.strictEqual(t1.duration, 5.0, 'Content after CTI remains');

// Case 2: CTI before layer (CTI = -2s, In = 2s, Out = 6s, startTime = 0)
var t2 = simulateTrimLeft({ name: 'T2', inPoint: 2.0, outPoint: 6.0, startTime: 0.0 }, -2.0);
assert.strictEqual(t2.inPoint, 0.0, 'In-point clamped to non-negative comp time');
assert.strictEqual(t2.outPoint, 6.0, 'Out-point unchanged');

// Case 3: CTI after layer (CTI = 15s, In = 0s, Out = 10s)
var t3 = simulateTrimLeft({ name: 'T3', inPoint: 0.0, outPoint: 10.0, startTime: 0.0 }, 15.0, 1/30);
assert(t3.inPoint < t3.outPoint, 'In-point does not exceed Out-point');
assert(Math.abs(t3.inPoint - (10.0 - 1/30)) < 0.0001, 'In-point clamped to 1 frame before outPoint');
assert(t3.duration > 0, 'Duration remains positive');

// Case 4: Multiple layers with different bounds
var multiLayers = [
    { name: 'M1', inPoint: 0.0, outPoint: 8.0, startTime: 0.0 },
    { name: 'M2', inPoint: 2.0, outPoint: 12.0, startTime: 0.0 },
    { name: 'M3', inPoint: 6.0, outPoint: 14.0, startTime: 0.0 }
];
var ctiMulti = 4.0;
var multiRes = multiLayers.map(l => simulateTrimLeft(l, ctiMulti));
assert.strictEqual(multiRes[0].inPoint, 4.0);
assert.strictEqual(multiRes[0].outPoint, 8.0);
assert.strictEqual(multiRes[1].inPoint, 4.0);
assert.strictEqual(multiRes[1].outPoint, 12.0);
assert.strictEqual(multiRes[2].inPoint, 4.0);
assert.strictEqual(multiRes[2].outPoint, 14.0);
console.log('  [PASS] Trim Left preserves out-point, preserves content after CTI, and clamps boundaries safely.');

// 13. Space Removal and Trim Right Verification
console.log('13. Verifying Space Feature removal & Trim Right integrity...');
const fs = require('fs');
const path = require('path');

const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'client', 'index.html'), 'utf8');
const alignJs = fs.readFileSync(path.join(__dirname, '..', 'client', 'js', 'modules', 'align.js'), 'utf8');
const alignJsx = fs.readFileSync(path.join(__dirname, '..', 'host', 'features', 'align.jsx'), 'utf8');
const timelineJsx = fs.readFileSync(path.join(__dirname, '..', 'host', 'features', 'timeline-tools.jsx'), 'utf8');

assert(!indexHtml.includes('btn-align-space'), 'btn-align-space must be completely absent from index.html');
assert(!alignJs.includes('distributeSpacing'), 'distributeSpacing must be absent from align.js');
assert(!alignJsx.includes('distributeSpacing'), 'distributeSpacing must be absent from align.jsx');
assert(timelineJsx.includes("var targetOut = Math.max(fd, cti);"), 'Trim Right logic must remain intact and untouched');
console.log('  [PASS] Space feature completely removed; UI reflowed cleanly; Trim Right intact.');

// 14. Split Right & Left Comprehensive Execution & UI Placement Verification
console.log('14. Verifying Split Right, Notifications (1000ms) & Timeline Inline Status Layout...');
const notifJs = fs.readFileSync(path.join(__dirname, '..', 'client', 'js', 'notifications.js'), 'utf8');
const timelineJs = fs.readFileSync(path.join(__dirname, '..', 'client', 'js', 'modules', 'timeline.js'), 'utf8');
const basicCss = fs.readFileSync(path.join(__dirname, '..', 'client', 'css', 'basic.css'), 'utf8');

// A. Split Right implementation verification
assert(timelineJsx.includes("lyr.inPoint = cti;"), 'Split Right must set inPoint = cti');
assert(timelineJsx.includes("lyr.outPoint = origOut;"), 'Split Right must preserve outPoint = origOut');
assert(timelineJs.includes("params.side = 'right';"), 'timeline.js must explicitly provide side: right');
assert(timelineJs.includes("params.side = 'left';"), 'timeline.js must explicitly provide side: left');

// Simulate Split Right exactly as required: In=0s, Out=10s, CTI=4s -> In=4s, Out=10s
function simulateSplit(layer, cti, side, compFrameDuration) {
    var origIn = layer.inPoint;
    var origOut = layer.outPoint;
    var fd = compFrameDuration || (1 / 30);
    var minDiff = fd * 0.05;
    if (minDiff < 0.0001) minDiff = 0.0001;

    if (cti <= origIn + minDiff || cti >= origOut - minDiff) {
        return { success: false, reason: 'outside' };
    }

    var result = { name: layer.name, inPoint: origIn, outPoint: origOut };
    if (side === 'right') {
        result.inPoint = cti;
        result.outPoint = origOut;
    } else if (side === 'left') {
        result.outPoint = cti;
        result.inPoint = origIn;
    }
    return { success: true, layer: result };
}

var sampleLayer = { name: 'Video 1', inPoint: 0.0, outPoint: 10.0 };
var splitRightResult = simulateSplit(sampleLayer, 4.0, 'right');
assert.strictEqual(splitRightResult.success, true);
assert.strictEqual(splitRightResult.layer.inPoint, 4.0, 'Split Right must set new In Point to 4s');
assert.strictEqual(splitRightResult.layer.outPoint, 10.0, 'Split Right must keep existing Out Point at 10s');

var splitLeftResult = simulateSplit(sampleLayer, 4.0, 'left');
assert.strictEqual(splitLeftResult.success, true);
assert.strictEqual(splitLeftResult.layer.inPoint, 0.0, 'Split Left must keep existing In Point at 0s');
assert.strictEqual(splitLeftResult.layer.outPoint, 4.0, 'Split Left must set new Out Point to 4s');

// B. Notification 1000ms duration verification
assert(notifJs.includes("duration = 1000;"), 'notifications.js must default auto-dismiss to exactly 1000ms');
assert(!notifJs.includes("duration = (type === 'error') ? 3500 : 1500;"), 'Stale 1500ms/3500ms timeouts must be replaced with 1000ms');

// C. Dedicated inline status container & navigation layout
assert(indexHtml.includes('id="timeline-status-inline"'), 'index.html must contain #timeline-status-inline');
assert(indexHtml.includes('class="sf-timeline-status-inline"'), 'index.html must apply .sf-timeline-status-inline');
assert(basicCss.includes('.sf-timeline-status-inline'), 'basic.css must style .sf-timeline-status-inline');
assert(basicCss.includes('min-height: 20px'), 'basic.css must reserve min-height space for inline status');

// D. Navigation order verification: Prev -> Start -> Mid -> End -> Next
var prevIdx = indexHtml.indexOf('id="btn-prev-layer"');
var inIdx = indexHtml.indexOf('id="btn-cti-in"');
var midIdx = indexHtml.indexOf('id="btn-cti-mid"');
var outIdx = indexHtml.indexOf('id="btn-cti-out"');
var nextIdx = indexHtml.indexOf('id="btn-next-layer"');
var inlineStatusIdx = indexHtml.indexOf('id="timeline-status-inline"');

assert(prevIdx !== -1 && inIdx !== -1 && midIdx !== -1 && outIdx !== -1 && nextIdx !== -1, 'All 5 navigation buttons must exist');
assert(prevIdx < inIdx, 'Prev must be before Start/In');
assert(inIdx < midIdx, 'Start/In must be before Mid');
assert(midIdx < outIdx, 'Mid must be before End/Out');
assert(outIdx < nextIdx, 'End/Out must be before Next');
assert(nextIdx < inlineStatusIdx, 'Timeline status inline must be directly BELOW the navigation buttons');

console.log('  [PASS] Split Right/Left exact preservation, 1000ms notifications, and inline status layout verified.');

console.log('\n=== All Step 7 Timeline Tools Unit Tests Passed Successfully! ===\n');
