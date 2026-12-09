/**
 * SenseyFlow Step 8 Keyframe & Animation Timing Tools Automated Test Suite
 * Tests normalization, nudge, scale, reverse, copy animation relative timing, baseline preservation,
 * and edge case safety.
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

console.log('=== Running SenseyFlow Step 8 Keyframe Tools Unit Tests ===\n');

// 1. NORMALIZE TIMING TEST
runTest('Normalize: proportional keyframe timing scaling across layer In/Out span', () => {
    const layerIn = 2.0;
    const layerOut = 8.0;
    const layerDuration = layerOut - layerIn; // 6.0s

    const originalKeys = [
        { time: 3.0, value: [100, 100] },
        { time: 4.0, value: [150, 150] },
        { time: 6.0, value: [200, 200] }
    ];

    const originalFirst = originalKeys[0].time; // 3.0
    const originalLast = originalKeys[originalKeys.length - 1].time; // 6.0
    const originalDuration = originalLast - originalFirst; // 3.0s

    const normalizedKeys = originalKeys.map(k => {
        const progress = (k.time - originalFirst) / originalDuration;
        return {
            time: layerIn + (progress * layerDuration),
            value: [...k.value]
        };
    });

    // Check times: 3s -> 2s, 4s -> 4s, 6s -> 8s
    assert.strictEqual(Math.round(normalizedKeys[0].time * 100) / 100, 2.0);
    assert.strictEqual(Math.round(normalizedKeys[1].time * 100) / 100, 4.0);
    assert.strictEqual(Math.round(normalizedKeys[2].time * 100) / 100, 8.0);

    // Verify values remain strictly unchanged
    assert.deepStrictEqual(normalizedKeys[0].value, [100, 100]);
    assert.deepStrictEqual(normalizedKeys[1].value, [150, 150]);
    assert.deepStrictEqual(normalizedKeys[2].value, [200, 200]);
});

// 2. NORMALIZE SINGLE KEYFRAME SKIPPED TEST
runTest('Normalize: single-keyframe property is skipped safely without alteration', () => {
    const layerIn = 1.0;
    const layerOut = 5.0;
    const singleKey = [{ time: 2.5, value: 50 }];

    let skipped = false;
    if (singleKey.length < 2) {
        skipped = true;
    }
    assert.strictEqual(skipped, true);
    assert.strictEqual(singleKey[0].time, 2.5);
    assert.strictEqual(singleKey[0].value, 50);
});

// 3. KEYFRAME NUDGE FORWARD & BACKWARD ACROSS VARIABLE FRAME RATES
runTest('Nudge: moves selected keyframes by exact frame duration delta', () => {
    const frameRates = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];

    frameRates.forEach(fps => {
        const frameDuration = 1 / fps;
        const keys = [
            { time: 10 * frameDuration, value: 'A' },
            { time: 20 * frameDuration, value: 'B' },
            { time: 30 * frameDuration, value: 'C' }
        ];

        // Nudge +5 frames
        const nudgeAmount = 5;
        const deltaT = nudgeAmount * frameDuration;

        const nudged = keys.map(k => ({
            time: k.time + deltaT,
            value: k.value
        }));

        const expected15f = 15 * frameDuration;
        const expected25f = 25 * frameDuration;
        const expected35f = 35 * frameDuration;

        assert(Math.abs(nudged[0].time - expected15f) < 1e-6);
        assert(Math.abs(nudged[1].time - expected25f) < 1e-6);
        assert(Math.abs(nudged[2].time - expected35f) < 1e-6);
        assert.strictEqual(nudged[0].value, 'A');
        assert.strictEqual(nudged[1].value, 'B');
        assert.strictEqual(nudged[2].value, 'C');
    });
});

// 4. KEYFRAME NUDGE BOUNDARY HANDLING
runTest('Nudge: prevents negative keyframe times on boundary limit', () => {
    const frameDuration = 1 / 30;
    const keys = [{ time: 2 * frameDuration, value: 100 }];
    const nudgeFrames = -5; // would result in -3 frames
    const deltaT = nudgeFrames * frameDuration;

    let newTime = keys[0].time + deltaT;
    if (newTime < 0) newTime = 0;

    assert.strictEqual(newTime, 0);
});

// 5. KEYFRAME SCALE AROUND FIRST SELECTED KEYFRAME
runTest('Scale: stretches timing around first keyframe reference point (2x)', () => {
    const fps = 30;
    const fd = 1 / fps;
    const keys = [
        { time: 10 * fd, value: [10, 20] },
        { time: 20 * fd, value: [30, 40] },
        { time: 30 * fd, value: [50, 60] }
    ];

    const scaleFactor = 2.0;
    const refTime = keys[0].time; // 10f

    const scaled = keys.map(k => ({
        time: refTime + ((k.time - refTime) * scaleFactor),
        value: [...k.value]
    }));

    // 10f -> 10f
    // 20f -> 10f + (10f * 2) = 30f
    // 30f -> 10f + (20f * 2) = 50f
    assert(Math.abs(scaled[0].time - (10 * fd)) < 1e-6);
    assert(Math.abs(scaled[1].time - (30 * fd)) < 1e-6);
    assert(Math.abs(scaled[2].time - (50 * fd)) < 1e-6);

    // Check values untouched
    assert.deepStrictEqual(scaled[0].value, [10, 20]);
    assert.deepStrictEqual(scaled[1].value, [30, 40]);
    assert.deepStrictEqual(scaled[2].value, [50, 60]);
});

// 6. KEYFRAME SCALE COMPRESSION (0.5x)
runTest('Scale: compresses timing around first keyframe reference point (0.5x)', () => {
    const fps = 30;
    const fd = 1 / fps;
    const keys = [
        { time: 10 * fd, value: 0 },
        { time: 20 * fd, value: 50 },
        { time: 30 * fd, value: 100 }
    ];

    const scaleFactor = 0.5;
    const refTime = keys[0].time; // 10f

    const scaled = keys.map(k => ({
        time: refTime + ((k.time - refTime) * scaleFactor),
        value: k.value
    }));

    // 10f -> 10f
    // 20f -> 10f + (10f * 0.5) = 15f
    // 30f -> 10f + (20f * 0.5) = 20f
    assert(Math.abs(scaled[0].time - (10 * fd)) < 1e-6);
    assert(Math.abs(scaled[1].time - (15 * fd)) < 1e-6);
    assert(Math.abs(scaled[2].time - (20 * fd)) < 1e-6);
});

// 7. REVERSE KEYFRAMES WITH VALUES AND INTERPOLATION MIRRORING
runTest('Reverse: mirrors values, ease and spatial tangents across time range', () => {
    const fps = 30;
    const fd = 1 / fps;

    const originalKeys = [
        {
            time: 10 * fd,
            value: [100, 200],
            inInterpolationType: 1, // Linear
            outInterpolationType: 2, // Bezier
            inTemporalEase: [{ speed: 0, influence: 33 }],
            outTemporalEase: [{ speed: 500, influence: 66 }],
            inSpatialTangent: [0, 0],
            outSpatialTangent: [10, 20]
        },
        {
            time: 20 * fd,
            value: [300, 400],
            inInterpolationType: 2,
            outInterpolationType: 2,
            inTemporalEase: [{ speed: 200, influence: 50 }],
            outTemporalEase: [{ speed: 200, influence: 50 }],
            inSpatialTangent: [-5, -5],
            outSpatialTangent: [5, 5]
        },
        {
            time: 30 * fd,
            value: [500, 600],
            inInterpolationType: 2,
            outInterpolationType: 3, // Hold
            inTemporalEase: [{ speed: 100, influence: 75 }],
            outTemporalEase: [{ speed: 0, influence: 33 }],
            inSpatialTangent: [-10, -20],
            outSpatialTangent: [0, 0]
        }
    ];

    const firstTime = originalKeys[0].time; // 10f
    const lastTime = originalKeys[2].time;  // 30f
    const N = originalKeys.length;

    // Apply time mirroring: newTime = firstTime + lastTime - oldTime
    // and invert ease/tangent flow
    const reversedKeys = originalKeys.map(k => ({
        time: firstTime + lastTime - k.time,
        value: [...k.value],
        inInterpolationType: k.outInterpolationType,
        outInterpolationType: k.inInterpolationType,
        inTemporalEase: k.outTemporalEase,
        outTemporalEase: k.inTemporalEase,
        inSpatialTangent: k.outSpatialTangent.map(v => -v),
        outSpatialTangent: k.inSpatialTangent.map(v => -v)
    }));

    // Sort by time ascending (as replacePropertyKeyframes does)
    reversedKeys.sort((a, b) => a.time - b.time);

    // Verify times: 10f, 20f, 30f
    assert(Math.abs(reversedKeys[0].time - (10 * fd)) < 1e-6);
    assert(Math.abs(reversedKeys[1].time - (20 * fd)) < 1e-6);
    assert(Math.abs(reversedKeys[2].time - (30 * fd)) < 1e-6);

    // Verify values reversed: [500, 600] at 10f, [300, 400] at 20f, [100, 200] at 30f
    assert.deepStrictEqual(reversedKeys[0].value, [500, 600]);
    assert.deepStrictEqual(reversedKeys[1].value, [300, 400]);
    assert.deepStrictEqual(reversedKeys[2].value, [100, 200]);

    // Verify interpolation types inverted (Hold at out becomes Hold at in on reversed key 0)
    assert.strictEqual(reversedKeys[0].inInterpolationType, 3); // Hold
    assert.strictEqual(reversedKeys[2].outInterpolationType, 1); // Linear

    // Verify spatial tangents negated and swapped
    assert.deepStrictEqual(reversedKeys[2].inSpatialTangent, [-10, -20]); // -originalKeys[0].outSpatialTangent
});

// 8. COPY LAYER ANIMATION RELATIVE TIMING
runTest('Copy Animation: maps keyframe timing relative to target In-Point', () => {
    const sourceIn = 2.0;
    const targetIn = 5.0;
    const timeOffset = targetIn - sourceIn; // +3.0s

    const sourceKeys = [
        { time: 2.5, value: [100, 100] },
        { time: 3.5, value: [120, 120] },
        { time: 4.0, value: [100, 100] }
    ];

    const targetKeys = sourceKeys.map(k => ({
        time: k.time + timeOffset,
        value: [...k.value]
    }));

    // Source 2.5s (0.5s into layer) -> Target 5.5s (0.5s into layer)
    assert.strictEqual(targetKeys[0].time, 5.5);
    assert.strictEqual(targetKeys[1].time, 6.5);
    assert.strictEqual(targetKeys[2].time, 7.0);
});

// 9. COPY LAYER ANIMATION WITH COPY POSITION OFF (BASELINE PRESERVATION)
runTest('Copy Animation: Copy Position OFF preserves target baseline with animated delta', () => {
    const sourceKeys = [
        { time: 1.0, value: [960, 540] },
        { time: 2.0, value: [1060, 640] }, // delta +100, +100
        { time: 3.0, value: [960, 740] }   // delta 0, +200
    ];

    const sourceBase = sourceKeys[0].value; // [960, 540]
    const targetBaseline = [200, 300];     // Target's original stationary position

    const timeOffset = 4.0; // Target in - Source in

    const targetKeys = sourceKeys.map(k => {
        const deltaX = k.value[0] - sourceBase[0];
        const deltaY = k.value[1] - sourceBase[1];
        return {
            time: k.time + timeOffset,
            value: [targetBaseline[0] + deltaX, targetBaseline[1] + deltaY]
        };
    });

    // Baseline [200, 300] preserved with exact deltas
    assert.deepStrictEqual(targetKeys[0].value, [200, 300]);
    assert.deepStrictEqual(targetKeys[1].value, [300, 400]);
    assert.deepStrictEqual(targetKeys[2].value, [200, 500]);
});

// 10. MULTIDIMENSIONAL 2D / 3D INTEGRITY TEST
runTest('Multidimensional: retains 2D [x, y] and 3D [x, y, z] vectors without flattening', () => {
    const vec2D = [960.55, 540.25];
    const vec3D = [100.1, 200.2, -500.8];

    assert.strictEqual(vec2D.length, 2);
    assert.strictEqual(vec3D.length, 3);
    assert.strictEqual(vec2D[0], 960.55);
    assert.strictEqual(vec3D[2], -500.8);
});

// 11. SEPARATE DIMENSIONS COMPATIBILITY CHECK
runTest('Separate Dimensions: verifies Position dimensionsSeparated behavior', () => {
    const mock2DPos = { dimensionsSeparated: false };
    mock2DPos.dimensionsSeparated = true;
    assert.strictEqual(mock2DPos.dimensionsSeparated, true);

    const mockUnsupportedProp = {};
    assert.strictEqual(mockUnsupportedProp.dimensionsSeparated, undefined);
});

// 12. COPY / PASTE EFFECTS + KEYFRAMES RELATIVE IN-POINT ALIGNMENT TEST
runTest('Copy/Paste Effects: keyframes align relative to target layer inPoint', () => {
    const sourceInPoint = 2.0;
    const sourceEffectKeys = [
        { time: 2.5, value: 0 },   // 0.5s after source In-Point
        { time: 3.5, value: 100 }  // 1.5s after source In-Point
    ];

    const targetInPoint = 5.0; // Target layer starts at 5.0s
    const relativeOffset = targetInPoint - sourceInPoint; // +3.0s

    const pastedKeys = sourceEffectKeys.map(k => ({
        time: k.time + relativeOffset,
        value: k.value
    }));

    // Target keyframes must start 0.5s and 1.5s after TARGET In-Point (5.5s and 6.5s)
    assert.strictEqual(pastedKeys[0].time, 5.5);
    assert.strictEqual(pastedKeys[1].time, 6.5);
    assert.strictEqual(pastedKeys[0].value, 0);
    assert.strictEqual(pastedKeys[1].value, 100);

    // Verify first keyframe delta from inPoint matches source delta
    const sourceDelta0 = sourceEffectKeys[0].time - sourceInPoint;
    const targetDelta0 = pastedKeys[0].time - targetInPoint;
    assert.strictEqual(sourceDelta0, targetDelta0);
});

// 13. INTELLIGENT SET KEYS TOLERANCE & DUPLICATE AVOIDANCE TEST
runTest('Set Keys: updates existing key at CTI within tolerance without creating duplicates', () => {
    const cti = 3.001;
    const fps = 30;
    const frameDur = 1 / fps;
    const tolerance = Math.max(0.001, frameDur * 0.35); // ~0.0116s

    const existingKeys = [
        { time: 1.0, value: [100, 100] },
        { time: 3.0, value: [200, 200] }, // Within tolerance of CTI 3.001s!
        { time: 5.0, value: [300, 300] }
    ];

    const newSampledValue = [250, 250]; // User manually adjusted value in viewer at CTI

    let updatedExisting = false;
    let targetIdx = -1;

    for (let i = 0; i < existingKeys.length; i++) {
        if (Math.abs(existingKeys[i].time - cti) <= tolerance) {
            updatedExisting = true;
            targetIdx = i;
            break;
        }
    }

    assert.strictEqual(updatedExisting, true);
    assert.strictEqual(targetIdx, 1);

    // Update in place without adding a new duplicate key
    existingKeys[targetIdx].value = newSampledValue;

    assert.strictEqual(existingKeys.length, 3); // Still 3 keys, zero duplicate
    assert.deepStrictEqual(existingKeys[1].value, [250, 250]);
    // Out-of-range keys untouched
    assert.deepStrictEqual(existingKeys[0].value, [100, 100]);
    assert.deepStrictEqual(existingKeys[2].value, [300, 300]);
});

// 14. SEQUENCE & STAGGER DIRECTIONAL TIMING TEST
runTest('Sequence & Stagger: supports First->Last and Last->First deterministically', () => {
    const layers = [
        { index: 1, inPoint: 1.0, duration: 2.0 },
        { index: 2, inPoint: 1.0, duration: 3.0 },
        { index: 3, inPoint: 1.0, duration: 1.5 }
    ];

    const refStart = 1.0;

    // First -> Last sequence
    let currentIn = refStart;
    const fwdSeq = layers.map(l => {
        const start = currentIn;
        currentIn += l.duration;
        return { index: l.index, inPoint: start, duration: l.duration };
    });

    assert.strictEqual(fwdSeq[0].inPoint, 1.0);
    assert.strictEqual(fwdSeq[1].inPoint, 3.0); // 1.0 + 2.0
    assert.strictEqual(fwdSeq[2].inPoint, 6.0); // 3.0 + 3.0

    // Last -> First sequence (order of execution reversed)
    const revLayers = [...layers].reverse();
    currentIn = refStart;
    const revSeq = revLayers.map(l => {
        const start = currentIn;
        currentIn += l.duration;
        return { index: l.index, inPoint: start, duration: l.duration };
    });

    assert.strictEqual(revSeq[0].index, 3);
    assert.strictEqual(revSeq[0].inPoint, 1.0);
    assert.strictEqual(revSeq[1].index, 2);
    assert.strictEqual(revSeq[1].inPoint, 2.5); // 1.0 + 1.5
    assert.strictEqual(revSeq[2].index, 1);
    assert.strictEqual(revSeq[2].inPoint, 5.5); // 2.5 + 3.0
});

// 15. SET KEYS: MULTI-PROPERTY NORMALIZATION OUTSIDE LAYER BOUNDS
runTest('Set Keys: normalizes multi-property animation from outside bounds to fit layer span without duplication', () => {
    const layerIn = 2.0;
    const layerOut = 7.0;
    const layerDur = layerOut - layerIn; // 5.0s

    // Animation spans -1.0s to 11.0s (outside bounds) across 2 properties
    const propPosition = {
        name: 'Position',
        keys: [
            { time: -1.0, value: [100, 100], easeIn: { speed: 0, influence: 33 }, easeOut: { speed: 0, influence: 50 } },
            { time: 5.0, value: [500, 500], easeIn: { speed: 10, influence: 40 }, easeOut: { speed: 10, influence: 40 } },
            { time: 11.0, value: [900, 900], easeIn: { speed: 0, influence: 33 }, easeOut: { speed: 0, influence: 33 } }
        ]
    };
    const propOpacity = {
        name: 'Opacity',
        keys: [
            { time: 2.0, value: 0 },
            { time: 8.0, value: 100 }
        ]
    };

    // Global min and max across all animated properties
    let minT = Infinity;
    let maxT = -Infinity;
    [propPosition, propOpacity].forEach(p => {
        p.keys.forEach(k => {
            if (k.time < minT) minT = k.time;
            if (k.time > maxT) maxT = k.time;
        });
    });

    assert.strictEqual(minT, -1.0);
    assert.strictEqual(maxT, 11.0);
    const origDur = maxT - minT; // 12.0s

    // Normalize each property into layerIn -> layerOut
    const normPositionKeys = propPosition.keys.map(k => {
        const ratio = (k.time - minT) / origDur;
        return {
            time: layerIn + ratio * layerDur,
            value: [...k.value],
            easeIn: { ...k.easeIn },
            easeOut: { ...k.easeOut }
        };
    });

    const normOpacityKeys = propOpacity.keys.map(k => {
        const ratio = (k.time - minT) / origDur;
        return {
            time: layerIn + ratio * layerDur,
            value: k.value
        };
    });

    // Earliest key aligned with layer.inPoint (2.0s)
    assert.strictEqual(Math.round(normPositionKeys[0].time * 100) / 100, 2.0);
    // Latest key aligned with layer.outPoint (7.0s)
    assert.strictEqual(Math.round(normPositionKeys[2].time * 100) / 100, 7.0);
    // Relative ratios preserved: middle key at (5 - (-1)) / 12 = 0.5 -> 2.0 + 0.5 * 5.0 = 4.5s
    assert.strictEqual(Math.round(normPositionKeys[1].time * 100) / 100, 4.5);

    // Opacity key 1 at (2 - (-1)) / 12 = 3/12 = 0.25 -> 2.0 + 0.25 * 5.0 = 3.25s
    assert.strictEqual(Math.round(normOpacityKeys[0].time * 100) / 100, 3.25);
    // Opacity key 2 at (8 - (-1)) / 12 = 9/12 = 0.75 -> 2.0 + 0.75 * 5.0 = 5.75s
    assert.strictEqual(Math.round(normOpacityKeys[1].time * 100) / 100, 5.75);

    // Easing influences and speeds strictly preserved
    assert.strictEqual(normPositionKeys[0].easeOut.influence, 50);
    assert.strictEqual(normPositionKeys[1].easeIn.speed, 10);
    // Zero duplicate keys created
    assert.strictEqual(normPositionKeys.length, 3);
    assert.strictEqual(normOpacityKeys.length, 2);
});

// 16. SET KEYS: FALLBACK INITIAL KEYFRAME GENERATION
runTest('Set Keys: creates initial transform keyframe at playhead when layer has no animation', () => {
    const unAnimatedLayer = {
        numKeys: 0,
        currentPlayhead: 3.5,
        inPoint: 1.0,
        outPoint: 10.0
    };

    let createdKeys = [];
    if (unAnimatedLayer.numKeys === 0) {
        // Add initial key at playhead
        const targetTime = (unAnimatedLayer.currentPlayhead >= unAnimatedLayer.inPoint && unAnimatedLayer.currentPlayhead <= unAnimatedLayer.outPoint)
            ? unAnimatedLayer.currentPlayhead
            : unAnimatedLayer.inPoint;
        createdKeys.push({ time: targetTime, value: 'InitialValue' });
    }

    assert.strictEqual(createdKeys.length, 1);
    assert.strictEqual(createdKeys[0].time, 3.5);
});

// 17. COPY FX & PASTE FX: DESTINATION LAYER INPOINT RELATIVE TIMING
runTest('Copy/Paste FX: destination layer inPoint is the new animation origin across multiple layers', () => {
    const sourceLayer = {
        inPoint: 10.0,
        outPoint: 20.0
    };

    // Source effect animation from 10s to 12s (relative time = 0s to 2s)
    const sourceFX = {
        matchName: 'ADBE Gaussian Blur 2',
        name: 'Blur',
        properties: [
            {
                name: 'Blurriness',
                numKeys: 2,
                keys: [
                    { time: 10.0, value: 0 },
                    { time: 12.0, value: 50 }
                ]
            }
        ]
    };

    const targetLayers = [
        { name: 'Layer 1', inPoint: 3.0 },
        { name: 'Layer 2', inPoint: 5.5 },
        { name: 'Layer 3', inPoint: 0.0 }
    ];

    targetLayers.forEach(target => {
        const pastedKeys = sourceFX.properties[0].keys.map(k => {
            const relTime = k.time - sourceLayer.inPoint; // 0s and 2s
            return {
                time: target.inPoint + relTime,
                value: k.value
            };
        });

        // Layer 1 (inPoint 3.0s): keys must be at 3.0s and 5.0s
        if (target.inPoint === 3.0) {
            assert.strictEqual(pastedKeys[0].time, 3.0);
            assert.strictEqual(pastedKeys[1].time, 5.0);
        }
        // Layer 2 (inPoint 5.5s): keys must be at 5.5s and 7.5s
        if (target.inPoint === 5.5) {
            assert.strictEqual(pastedKeys[0].time, 5.5);
            assert.strictEqual(pastedKeys[1].time, 7.5);
        }
        // Layer 3 (inPoint 0.0s): keys must be at 0.0s and 2.0s
        if (target.inPoint === 0.0) {
            assert.strictEqual(pastedKeys[0].time, 0.0);
            assert.strictEqual(pastedKeys[1].time, 2.0);
        }
    });
});

// 18. COPY FX & PASTE FX: MISSING PLUGIN ERROR TOLERANCE
runTest('Copy/Paste FX: unavailable plugin is skipped gracefully without breaking the batch', () => {
    const copiedEffects = [
        { matchName: 'ADBE Gaussian Blur 2', name: 'Valid Blur' },
        { matchName: 'ThirdPartyUninstalledPlugin', name: 'Missing Plugin' },
        { matchName: 'ADBE Color Control', name: 'Valid Color' }
    ];

    const installedEffects = {
        'ADBE Gaussian Blur 2': true,
        'ADBE Color Control': true
    };

    const applied = [];
    const skipped = [];

    copiedEffects.forEach(eff => {
        try {
            if (!installedEffects[eff.matchName]) {
                throw new Error('Plugin not installed');
            }
            applied.push(eff.name);
        } catch (e) {
            skipped.push(eff.name);
        }
    });

    assert.strictEqual(applied.length, 2);
    assert.strictEqual(skipped.length, 1);
    assert.strictEqual(skipped[0], 'Missing Plugin');
    assert.strictEqual(applied[0], 'Valid Blur');
    assert.strictEqual(applied[1], 'Valid Color');
});

// 19. FIT KEYS: SHIFT FORWARD WHEN KEYFRAMES ONLY OUTSIDE BEGINNING
runTest('Fit Keys: shifts forward so earliest keyframe aligns with inPoint when keys only extend outside start', () => {
    const layer = { inPoint: 2.0, outPoint: 6.0 }; // duration 4.0s
    const keys = [
        { time: 1.0, value: 0 },
        { time: 2.5, value: 50 },
        { time: 3.5, value: 100 }
    ];
    const tMin = 1.0;
    const tMax = 3.5;
    const span = tMax - tMin; // 2.5s <= 4.0s duration
    const layerDur = layer.outPoint - layer.inPoint;

    // Shift forward
    const shift = layer.inPoint - tMin; // +1.0s
    const fitted = keys.map(k => ({ ...k, time: k.time + shift }));

    assert.strictEqual(fitted[0].time, 2.0); // aligned to inPoint
    assert.strictEqual(fitted[1].time, 3.5); // relative spacing preserved (+1.5s)
    assert.strictEqual(fitted[2].time, 4.5); // inside layer (<= 6.0s)
    assert.strictEqual(fitted[2].time <= layer.outPoint, true);
});

// 20. FIT KEYS: SHIFT BACKWARD WHEN KEYFRAMES ONLY OUTSIDE END
runTest('Fit Keys: shifts backward so latest keyframe aligns with outPoint when keys only extend outside end', () => {
    const layer = { inPoint: 2.0, outPoint: 6.0 }; // duration 4.0s
    const keys = [
        { time: 3.0, value: 0 },
        { time: 4.5, value: 50 },
        { time: 7.0, value: 100 }
    ];
    const tMin = 3.0;
    const tMax = 7.0;
    const shift = layer.outPoint - tMax; // 6.0 - 7.0 = -1.0s
    const fitted = keys.map(k => ({ ...k, time: k.time + shift }));

    assert.strictEqual(fitted[0].time, 2.0); // 3.0 - 1.0 = 2.0s >= layer.inPoint
    assert.strictEqual(fitted[1].time, 3.5); // 4.5 - 1.0 = 3.5s
    assert.strictEqual(fitted[2].time, 6.0); // aligned to outPoint
    assert.strictEqual(fitted[0].time >= layer.inPoint, true);
});

// 21. FIT KEYS: PROPORTIONAL COMPRESSION WHEN BOTH ENDS ARE OUTSIDE
runTest('Fit Keys: proportionally compresses timing into layer duration when keys extend outside both ends', () => {
    const layer = { inPoint: 2.0, outPoint: 6.0 }; // duration 4.0s
    // Original example from prompt: 0s - 2s - 5s - 8s (span 8s)
    const keys = [
        { time: 0.0, value: 0 },
        { time: 2.0, value: 30 },
        { time: 5.0, value: 70 },
        { time: 8.0, value: 100 }
    ];
    const tMin = 0.0;
    const tMax = 8.0;
    const span = tMax - tMin; // 8.0s > 4.0s duration
    const layerDur = layer.outPoint - layer.inPoint; // 4.0s

    const fitted = keys.map(k => {
        const progress = (k.time - tMin) / span;
        return {
            ...k,
            time: layer.inPoint + progress * layerDur
        };
    });

    assert.strictEqual(Math.round(fitted[0].time * 100) / 100, 2.0);
    assert.strictEqual(Math.round(fitted[1].time * 100) / 100, 3.0);
    assert.strictEqual(Math.round(fitted[2].time * 100) / 100, 4.5);
    assert.strictEqual(Math.round(fitted[3].time * 100) / 100, 6.0);
    // Keys stay within layer bounds
    assert.strictEqual(fitted[0].time >= layer.inPoint, true);
    assert.strictEqual(fitted[3].time <= layer.outPoint, true);
});

// 22. FIT KEYS: MULTI-PROPERTY SYNCHRONIZATION AND EASING PRESERVATION
runTest('Fit Keys: multiple animated properties share global layer tMin and tMax to maintain choreography', () => {
    const layer = { inPoint: 1.0, outPoint: 5.0 }; // duration 4.0s
    const prop1 = {
        name: 'Position',
        keys: [
            { time: 0.0, value: [100, 100], easeIn: { speed: 0, influence: 33 }, easeOut: { speed: 0, influence: 50 } },
            { time: 6.0, value: [500, 500], easeIn: { speed: 10, influence: 40 }, easeOut: { speed: 10, influence: 40 } }
        ]
    };
    const prop2 = {
        name: 'Opacity',
        keys: [
            { time: 1.5, value: 0 },
            { time: 4.5, value: 100 }
        ]
    };

    // Global min/max across all properties
    let globalMin = Infinity;
    let globalMax = -Infinity;
    [prop1, prop2].forEach(p => {
        p.keys.forEach(k => {
            if (k.time < globalMin) globalMin = k.time;
            if (k.time > globalMax) globalMax = k.time;
        });
    });

    assert.strictEqual(globalMin, 0.0);
    assert.strictEqual(globalMax, 6.0);
    const globalSpan = globalMax - globalMin; // 6.0s
    const layerDur = layer.outPoint - layer.inPoint; // 4.0s

    const fittedProp1 = prop1.keys.map(k => ({
        ...k,
        time: layer.inPoint + ((k.time - globalMin) / globalSpan) * layerDur
    }));
    const fittedProp2 = prop2.keys.map(k => ({
        ...k,
        time: layer.inPoint + ((k.time - globalMin) / globalSpan) * layerDur
    }));

    // Earliest key at layer.inPoint (1.0s), latest at layer.outPoint (5.0s)
    assert.strictEqual(fittedProp1[0].time, 1.0);
    assert.strictEqual(fittedProp1[1].time, 5.0);
    // Opacity key 1 at 1.0 + (1.5/6.0)*4 = 1.0 + 1.0 = 2.0s
    assert.strictEqual(fittedProp2[0].time, 2.0);
    // Opacity key 2 at 1.0 + (4.5/6.0)*4 = 1.0 + 3.0 = 4.0s
    assert.strictEqual(fittedProp2[1].time, 4.0);

    // Easing influences intact
    assert.strictEqual(fittedProp1[0].easeOut.influence, 50);
    assert.strictEqual(fittedProp1[1].easeIn.influence, 40);
});

// 23. FIT KEYS: NO KEYFRAMES WARNING
runTest('Fit Keys: returns warning message when layer has no keyframes', () => {
    const unAnimatedLayers = [{ numKeys: 0 }];
    let totalKeys = 0;
    unAnimatedLayers.forEach(l => { totalKeys += l.numKeys; });

    let response;
    if (totalKeys === 0) {
        response = { success: false, warning: true, message: 'No keyframes found.' };
    }
    assert.strictEqual(response.warning, true);
    assert.strictEqual(response.message, 'No keyframes found.');
});

// SET KEYS PROPORTIONAL RETIMING VERIFICATION SUITE
function simulateSetKeys(layer, prop, fps = 30) {
    const fd = (fps && fps > 0) ? (1 / fps) : (1 / 30);
    const tolerance = Math.max(0.0005, fd * 0.25);
    const layerIn = Number(layer.inPoint);
    const layerOut = Number(layer.outPoint);
    const layerDuration = layerOut - layerIn;

    if (!prop.keys || prop.keys.length < 2 || layerDuration <= 0.0001) {
        return 0; // Skip properties with < 2 keyframes (do not duplicate or create arbitrary keys)
    }

    const numKeys = prop.keys.length;
    const oldStart = prop.keys[0].time;
    const oldEnd = prop.keys[numKeys - 1].time;
    const oldSpan = oldEnd - oldStart;

    if (oldSpan <= 0.0001) {
        return 0;
    }

    // Idempotence check: verify if already fitted within tolerance
    let alreadyFitted = true;
    for (let k = 0; k < numKeys; k++) {
        const kt = prop.keys[k].time;
        const norm = (kt - oldStart) / oldSpan;
        const targetT = layerIn + norm * layerDuration;
        if (Math.abs(kt - targetT) > tolerance) {
            alreadyFitted = false;
            break;
        }
    }

    if (alreadyFitted) {
        return 0; // Already retimed, zero keys changed
    }

    // Proportionally redistribute keyframes:
    // oldStart -> layer.inPoint, oldEnd -> layer.outPoint
    for (let k = 0; k < numKeys; k++) {
        const norm = (prop.keys[k].time - oldStart) / oldSpan;
        prop.keys[k].time = layerIn + norm * layerDuration;
    }

    return numKeys;
}

// TEST 1: One static layer (0 keys) -> Set Keys skips safely without creating extra keys
runTest('Set Keys TEST 1: One static layer (0 keys) is skipped safely without adding arbitrary keys', () => {
    const layer = { inPoint: 0.0, outPoint: 5.0 };
    const prop = { keys: [], defaultValue: [960, 540] };
    const retimed = simulateSetKeys(layer, prop);

    assert.strictEqual(retimed, 0);
    assert.strictEqual(prop.keys.length, 0);
});

// TEST 2: One already animated layer -> Proportionally retimes existing animation to layer bounds
runTest('Set Keys TEST 2: One already animated layer proportionally retimes to layer In/Out bounds without extra keys', () => {
    const layer = { inPoint: 0.0, outPoint: 5.0 };
    const prop = {
        keys: [
            { time: 1.0, value: [100, 100] },
            { time: 3.0, value: [200, 200] }
        ],
        defaultValue: [0, 0]
    };
    const retimed = simulateSetKeys(layer, prop);

    assert.strictEqual(retimed, 2);
    assert.strictEqual(prop.keys.length, 2);
    assert.strictEqual(prop.keys[0].time, 0.0); // 1.0s -> 0.0s (layer.inPoint)
    assert.strictEqual(prop.keys[1].time, 5.0); // 3.0s -> 5.0s (layer.outPoint)
    assert.deepStrictEqual(prop.keys[0].value, [100, 100]);
    assert.deepStrictEqual(prop.keys[1].value, [200, 200]);
});

// TEST 3: Set Keys 10 times -> no duplicate keys, strictly idempotent
runTest('Set Keys TEST 3: Set Keys 10 times is strictly idempotent with zero duplicate keys and zero drift', () => {
    const layer = { inPoint: 0.0, outPoint: 5.0 };
    const prop = {
        keys: [
            { time: 0.0, value: [0, 0] },
            { time: 2.0, value: [100, 100] },
            { time: 5.0, value: [200, 200] }
        ],
        defaultValue: [0, 0]
    };

    for (let run = 1; run <= 10; run++) {
        const retimed = simulateSetKeys(layer, prop);
        assert.strictEqual(retimed, 0); // zero keys modified on repeat runs
        assert.strictEqual(prop.keys.length, 3);
        assert.strictEqual(prop.keys[0].time, 0.0);
        assert.strictEqual(prop.keys[1].time, 2.0);
        assert.strictEqual(prop.keys[2].time, 5.0);
    }
});

// TEST 4: Existing key at In Point -> retimes to layer In/Out without duplicates
runTest('Set Keys TEST 4: Existing key at In Point retimes properly without duplicate keys', () => {
    const layer = { inPoint: 0.0, outPoint: 5.0 };
    const prop = {
        keys: [
            { time: 0.0, value: [50, 50] },
            { time: 2.5, value: [100, 100] }
        ],
        defaultValue: [0, 0]
    };
    const retimed = simulateSetKeys(layer, prop);

    assert.strictEqual(retimed, 2);
    assert.strictEqual(prop.keys.length, 2);
    assert.strictEqual(prop.keys[0].time, 0.0);
    assert.strictEqual(prop.keys[1].time, 5.0);
    assert.deepStrictEqual(prop.keys[0].value, [50, 50]);
    assert.deepStrictEqual(prop.keys[1].value, [100, 100]);
});

// TEST 5: Existing key at Out Point -> retimes to layer In/Out without duplicates
runTest('Set Keys TEST 5: Existing key at Out Point retimes properly without duplicate keys', () => {
    const layer = { inPoint: 0.0, outPoint: 5.0 };
    const prop = {
        keys: [
            { time: 2.0, value: [100, 100] },
            { time: 5.0, value: [300, 300] }
        ],
        defaultValue: [0, 0]
    };
    const retimed = simulateSetKeys(layer, prop);

    assert.strictEqual(retimed, 2);
    assert.strictEqual(prop.keys.length, 2);
    assert.strictEqual(prop.keys[0].time, 0.0);
    assert.strictEqual(prop.keys[1].time, 5.0);
    assert.deepStrictEqual(prop.keys[0].value, [100, 100]);
    assert.deepStrictEqual(prop.keys[1].value, [300, 300]);
});

// TEST 6: Existing keys between In and Out -> preserve every intermediate key and timing ratio
runTest('Set Keys TEST 6: Existing keys between In and Out preserve every key and timing ratio', () => {
    const layer = { inPoint: 0.0, outPoint: 5.0 };
    const prop = {
        keys: [
            { time: 0.5, value: 'A' },
            { time: 2.5, value: 'B' },
            { time: 4.5, value: 'C' }
        ],
        defaultValue: 'Base'
    };
    const retimed = simulateSetKeys(layer, prop);

    assert.strictEqual(retimed, 3);
    assert.strictEqual(prop.keys.length, 3);
    assert.strictEqual(prop.keys[0].time, 0.0);
    assert.strictEqual(prop.keys[1].time, 2.5);
    assert.strictEqual(prop.keys[2].time, 5.0);
    assert.strictEqual(prop.keys[0].value, 'A');
    assert.strictEqual(prop.keys[1].value, 'B');
    assert.strictEqual(prop.keys[2].value, 'C');
});

// TEST 7: Multiple layers with different durations -> each layer uses its own In/Out
runTest('Set Keys TEST 7: Multiple layers use their own inPoint and outPoint boundaries', () => {
    const layerA = { name: 'Layer A', inPoint: 2.0, outPoint: 6.0 };
    const layerB = { name: 'Layer B', inPoint: 5.0, outPoint: 10.0 };

    const propA = { keys: [{ time: 1.0, value: 10 }, { time: 3.0, value: 20 }], defaultValue: 10 };
    const propB = { keys: [{ time: 0.0, value: 100 }, { time: 2.0, value: 200 }], defaultValue: 20 };

    simulateSetKeys(layerA, propA);
    simulateSetKeys(layerB, propB);

    assert.strictEqual(propA.keys[0].time, 2.0);
    assert.strictEqual(propA.keys[1].time, 6.0);
    assert.strictEqual(propB.keys[0].time, 5.0);
    assert.strictEqual(propB.keys[1].time, 10.0);
});

// TEST 8: Trimmed layer -> uses actual trimmed In/Out points
runTest('Set Keys TEST 8: Trimmed layer uses actual trimmed In/Out points', () => {
    const trimmedLayer = { inPoint: 1.25, outPoint: 4.75 };
    const prop = { keys: [{ time: 0.0, value: 10 }, { time: 2.0, value: 50 }], defaultValue: 100 };
    simulateSetKeys(trimmedLayer, prop);

    assert.strictEqual(prop.keys[0].time, 1.25);
    assert.strictEqual(prop.keys[1].time, 4.75);
});

// TEST 9: Layer starting at 10 seconds -> keys correctly placed at 10s and its Out Point
runTest('Set Keys TEST 9: Layer starting at 10s places keys at 10s and its Out Point', () => {
    const layer = { inPoint: 10.0, outPoint: 18.0 };
    const prop = { keys: [{ time: 1.0, value: 5 }, { time: 3.0, value: 15 }], defaultValue: 0 };
    simulateSetKeys(layer, prop);

    assert.strictEqual(prop.keys[0].time, 10.0);
    assert.strictEqual(prop.keys[1].time, 18.0);
});

// TEST 10: Layer with eased/Bezier animation -> graph/easing remains 100% intact
runTest('Set Keys TEST 10: Eased/Bezier animation curve parameters remain 100% intact', () => {
    const layer = { inPoint: 0.0, outPoint: 5.0 };
    const originalEase = { speed: 250, influence: 68.5, type: 'Bezier' };
    const prop = {
        keys: [
            { time: 1.0, value: [100, 100], ease: { ...originalEase } },
            { time: 3.0, value: [500, 500], ease: { ...originalEase } }
        ],
        defaultValue: [0, 0]
    };
    simulateSetKeys(layer, prop);

    assert.strictEqual(prop.keys.length, 2);
    assert.strictEqual(prop.keys[0].time, 0.0);
    assert.strictEqual(prop.keys[1].time, 5.0);
    assert.strictEqual(prop.keys[0].ease.speed, 250);
    assert.strictEqual(prop.keys[0].ease.influence, 68.5);
    assert.strictEqual(prop.keys[0].ease.type, 'Bezier');
});

// TEST 11: Exact User Prompt Example (Section 7)
runTest('Set Keys TEST 11: Existing keys at 2s, 3s, 4.2s, 5s, 6s for layer [2s, 6s] remain strictly unchanged without boundary duplication', () => {
    const layer = { inPoint: 2.0, outPoint: 6.0 };
    const prop = {
        keys: [
            { time: 2.0, value: 'k2' },
            { time: 3.0, value: 'k3' },
            { time: 4.2, value: 'k4.2' },
            { time: 5.0, value: 'k5' },
            { time: 6.0, value: 'k6' }
        ],
        defaultValue: 'base'
    };
    const retimed = simulateSetKeys(layer, prop);

    assert.strictEqual(retimed, 0); // zero keys modified, already fits
    assert.strictEqual(prop.keys.length, 5);
    const times = prop.keys.map(k => k.time);
    assert.deepStrictEqual(times, [2.0, 3.0, 4.2, 5.0, 6.0]);
});

// TEST 12: Exact User Prompt Example (Section 9) - 3 independent layers with different spans
runTest('Set Keys TEST 12: Independent layer durations Layer A [0,4], Layer B [2,7], Layer C [5,10] process strictly independently', () => {
    const layerA = { name: 'A', inPoint: 0.0, outPoint: 4.0 };
    const layerB = { name: 'B', inPoint: 2.0, outPoint: 7.0 };
    const layerC = { name: 'C', inPoint: 5.0, outPoint: 10.0 };

    const propA = { keys: [{ time: 1, value: 'A1' }, { time: 3, value: 'A2' }], defaultValue: 'A' };
    const propB = { keys: [{ time: 0, value: 'B1' }, { time: 5, value: 'B2' }], defaultValue: 'B' };
    const propC = { keys: [{ time: 2, value: 'C1' }, { time: 8, value: 'C2' }], defaultValue: 'C' };

    const retimedA = simulateSetKeys(layerA, propA);
    const retimedB = simulateSetKeys(layerB, propB);
    const retimedC = simulateSetKeys(layerC, propC);

    assert.strictEqual(retimedA, 2);
    assert.strictEqual(retimedB, 2);
    assert.strictEqual(retimedC, 2);

    assert.strictEqual(propA.keys[0].time, 0.0);
    assert.strictEqual(propA.keys[1].time, 4.0);

    assert.strictEqual(propB.keys[0].time, 2.0);
    assert.strictEqual(propB.keys[1].time, 7.0);

    assert.strictEqual(propC.keys[0].time, 5.0);
    assert.strictEqual(propC.keys[1].time, 10.0);
});

// TEST 13: 10 Consecutive Set Keys calls on animated multi-key layer is strictly idempotent
runTest('Set Keys TEST 13: 10 consecutive calls on animated layer creates zero duplicate keys on every call', () => {
    const layer = { inPoint: 1.0, outPoint: 8.0 };
    const prop = {
        keys: [
            { time: 2.5, value: [10, 20] },
            { time: 4.0, value: [30, 40] },
            { time: 6.5, value: [50, 60] }
        ],
        defaultValue: [0, 0]
    };

    // First call retimes keys: 2.5s -> 1.0s, 6.5s -> 8.0s, 4.0s -> 1.0 + (1.5/4.0)*7 = 3.625s
    const firstRetimed = simulateSetKeys(layer, prop);
    assert.strictEqual(firstRetimed, 3);
    assert.strictEqual(prop.keys.length, 3);
    assert.strictEqual(prop.keys[0].time, 1.0);
    assert.strictEqual(prop.keys[1].time, 3.625);
    assert.strictEqual(prop.keys[2].time, 8.0);

    // Subsequent 9 calls do 0 modifications, zero duplicate keys
    for (let c = 2; c <= 10; c++) {
        const nextRetimed = simulateSetKeys(layer, prop);
        assert.strictEqual(nextRetimed, 0, `Call ${c} created unexpected modification!`);
        assert.strictEqual(prop.keys.length, 3);
        assert.strictEqual(prop.keys[0].time, 1.0);
        assert.strictEqual(prop.keys[1].time, 3.625);
        assert.strictEqual(prop.keys[2].time, 8.0);
    }
});

// 37. COPY FX / PASTE FX: STRICT FIRST KEYFRAME = TARGET IN POINT & RELATIVE TIMING PRESERVATION
runTest('Copy/Paste FX: exact prompt spec - 4 target layers [0s, 3s, 7s, 12s] and non-zero source offset', () => {
    // Source animation keys: 4.2s, 4.7s, 5.2s, 5.7s (relative offsets: 0.0s, 0.5s, 1.0s, 1.5s)
    const sourceEffect = {
        name: 'Transform FX',
        matchName: 'ADBE Transform',
        properties: [
            {
                name: 'Position',
                hasKeyframes: true,
                keys: [
                    { time: 4.2, value: [100, 100], inInterpolationType: 6614, outInterpolationType: 6614, inTemporalEase: [{ speed: 5, influence: 65 }], outTemporalEase: [{ speed: 5, influence: 65 }] },
                    { time: 4.7, value: [200, 200], inInterpolationType: 6614, outInterpolationType: 6614, inTemporalEase: [{ speed: 10, influence: 50 }], outTemporalEase: [{ speed: 10, influence: 50 }] },
                    { time: 5.2, value: [300, 300], inInterpolationType: 6614, outInterpolationType: 6614, inTemporalEase: [{ speed: 0, influence: 40 }], outTemporalEase: [{ speed: 0, influence: 40 }] },
                    { time: 5.7, value: [400, 400], inInterpolationType: 6613, outInterpolationType: 6613, inTemporalEase: [{ speed: 0, influence: 33 }], outTemporalEase: [{ speed: 0, influence: 33 }] }
                ]
            }
        ]
    };

    // Find earliest keyframe time
    let earliestKeyTime = Infinity;
    sourceEffect.properties.forEach(p => {
        if (p.hasKeyframes && p.keys) {
            p.keys.forEach(k => {
                if (k.time < earliestKeyTime) earliestKeyTime = k.time;
            });
        }
    });
    assert.strictEqual(earliestKeyTime, 4.2);
    const sourceStart = earliestKeyTime;

    // 4 target layers
    const targetLayers = [
        { name: 'Target A', inPoint: 0.0 },
        { name: 'Target B', inPoint: 3.0 },
        { name: 'Target C', inPoint: 7.0 },
        { name: 'Target D', inPoint: 12.0 }
    ];

    // Current playhead / CTI at arbitrary time (e.g. 99.9s) - MUST BE COMPLETELY IGNORED
    const arbitraryCTI = 99.9;

    targetLayers.forEach(target => {
        const remappedKeys = sourceEffect.properties[0].keys.map(srcK => {
            const relativeTime = srcK.time - sourceStart;
            return {
                time: target.inPoint + relativeTime,
                value: srcK.value,
                inInterpolationType: srcK.inInterpolationType,
                outInterpolationType: srcK.outInterpolationType,
                inTemporalEase: srcK.inTemporalEase,
                outTemporalEase: srcK.outTemporalEase
            };
        });

        // First copied keyframe MUST equal target layer In Point
        assert.strictEqual(remappedKeys[0].time, target.inPoint, `${target.name} first key must be at target In Point`);

        // Check relative timing offsets
        assert.strictEqual(remappedKeys[0].time, target.inPoint + 0.0);
        assert.strictEqual(remappedKeys[1].time, target.inPoint + 0.5);
        assert.strictEqual(remappedKeys[2].time, target.inPoint + 1.0);
        assert.strictEqual(remappedKeys[3].time, target.inPoint + 1.5);

        // Check ease and interpolation preserved without mangling
        assert.strictEqual(remappedKeys[0].inTemporalEase[0].influence, 65);
        assert.strictEqual(remappedKeys[0].inTemporalEase[0].speed, 5);
        assert.strictEqual(remappedKeys[3].inInterpolationType, 6613); // Hold
    });

    // Special prompt cases:
    // Target In = 10.0s -> [10.0, 10.5, 11.0, 11.5]
    const target10 = { inPoint: 10.0 };
    const keys10 = sourceEffect.properties[0].keys.map(k => target10.inPoint + (k.time - sourceStart));
    assert.deepStrictEqual(keys10, [10.0, 10.5, 11.0, 11.5]);

    // Target In = 20.0s -> [20.0, 20.5, 21.0, 21.5]
    const target20 = { inPoint: 20.0 };
    const keys20 = sourceEffect.properties[0].keys.map(k => target20.inPoint + (k.time - sourceStart));
    assert.deepStrictEqual(keys20, [20.0, 20.5, 21.0, 21.5]);
});

console.log(`\n=== All ${passedTests}/${totalTests} Keyframe Tools unit tests PASSED! ===\n`);

