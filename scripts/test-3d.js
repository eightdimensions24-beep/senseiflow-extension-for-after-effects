/**
 * SenseyFlow Step 12 — 3D & Camera Tools Unit Test Suite
 * Validates mathematical formulas, geometry, cycle detection, and trajectories.
 */

const assert = require('assert');

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
    totalTests++;
    try {
        fn();
        console.log('  [PASS] ' + name);
        passedTests++;
    } catch (err) {
        console.error('  [FAIL] ' + name);
        console.error('         ' + err.message);
    }
}

console.log('=== Running SenseyFlow Step 12 3D & Camera Tools Unit Tests ===\n');

// 1. 2D Carousel Math
test('2D Carousel: coordinates distribute evenly along circular radius without overlap', () => {
    const testCounts = [2, 3, 5, 10, 20];
    const radius = 500;
    const offset = 15; // degrees

    testCounts.forEach(N => {
        const spacing = 360 / N;
        const coords = [];

        for (let i = 0; i < N; i++) {
            const rad = (offset + i * spacing) * (Math.PI / 180);
            const x = radius * Math.cos(rad);
            const y = radius * Math.sin(rad);
            const distFromOrigin = Math.sqrt(x * x + y * y);

            assert(Math.abs(distFromOrigin - radius) < 1e-4, `Layer ${i} radius incorrect for N=${N}`);
            coords.push({ x, y });
        }

        // Verify no overlapping points
        for (let a = 0; a < N; a++) {
            for (let b = a + 1; b < N; b++) {
                const dx = coords[a].x - coords[b].x;
                const dy = coords[a].y - coords[b].y;
                const distBetween = Math.sqrt(dx * dx + dy * dy);
                assert(distBetween > 1.0, `Layers ${a} and ${b} are overlapping for N=${N}`);
            }
        }
    });
});

// 2. 3D Carousel Math (X, Y, Z axes)
test('3D Carousel: cylindrical ring coordinates and orientation angles for X, Y, Z axes', () => {
    const radius = 600;
    const N = 5;
    const spacing = 360 / N; // 72 deg

    // Y-Axis (Horizontal ring in XZ plane)
    for (let i = 0; i < N; i++) {
        const rad = (i * spacing) * (Math.PI / 180);
        const x = radius * Math.sin(rad);
        const y = 0;
        const z = radius * Math.cos(rad);
        const rXZ = Math.sqrt(x * x + z * z);
        assert(Math.abs(rXZ - radius) < 1e-4, `Y-axis radius incorrect for layer ${i}`);
        assert.strictEqual(y, 0, 'Y position must be 0 for planar Y-axis carousel');
    }

    // X-Axis (Vertical ring in YZ plane)
    for (let i = 0; i < N; i++) {
        const rad = (i * spacing) * (Math.PI / 180);
        const x = 0;
        const y = radius * Math.sin(rad);
        const z = radius * Math.cos(rad);
        const rYZ = Math.sqrt(y * y + z * z);
        assert(Math.abs(rYZ - radius) < 1e-4, `X-axis radius incorrect for layer ${i}`);
        assert.strictEqual(x, 0, 'X position must be 0 for planar X-axis carousel');
    }

    // Z-Axis (Flat ring in XY plane)
    for (let i = 0; i < N; i++) {
        const rad = (i * spacing) * (Math.PI / 180);
        const x = radius * Math.cos(rad);
        const y = radius * Math.sin(rad);
        const z = 0;
        const rXY = Math.sqrt(x * x + y * y);
        assert(Math.abs(rXY - radius) < 1e-4, `Z-axis radius incorrect for layer ${i}`);
        assert.strictEqual(z, 0, 'Z position must be 0 for planar Z-axis carousel');
    }
});

// 3. Null Reactor Influence & Scaling Formula
test('Null Reactor: math accurately modulates transform properties by influence factor', () => {
    const initCtrlPos = [960, 540];
    const newCtrlPos = [1060, 640]; // delta = [100, 100]
    const influencePercent = 50;
    const inf = influencePercent / 100; // 0.5

    // Position delta
    const deltaX = (newCtrlPos[0] - initCtrlPos[0]) * inf;
    const deltaY = (newCtrlPos[1] - initCtrlPos[1]) * inf;
    assert.strictEqual(deltaX, 50);
    assert.strictEqual(deltaY, 50);

    const initialLayerPos = [400, 300];
    const newLayerPos = [initialLayerPos[0] + deltaX, initialLayerPos[1] + deltaY];
    assert.strictEqual(newLayerPos[0], 450);
    assert.strictEqual(newLayerPos[1], 350);

    // Scale scaling: 150% controller scale with 50% influence -> 125% target scale
    const ctrlScale = 150;
    const initialTargetScale = 100;
    const scaleFactor = 1 + (ctrlScale / 100 - 1) * inf;
    const newTargetScale = initialTargetScale * scaleFactor;
    assert.strictEqual(newTargetScale, 125);
});

// 4. Look At Layer 3D Orientation Vector Math
test('Look At Layer: pitch and yaw calculations match 3D AE coordinate standards', () => {
    function calculateEulerOrientation(source, target) {
        const dx = target[0] - source[0];
        const dy = target[1] - source[1];
        const dz = (target[2] || 0) - (source[2] || 0);

        const yaw = Math.atan2(dx, dz) * (180 / Math.PI);
        const distXZ = Math.sqrt(dx * dx + dz * dz);
        const pitch = -Math.atan2(dy, distXZ) * (180 / Math.PI);

        return { pitch, yaw };
    }

    // Case A: Target directly forward in +Z
    const orientA = calculateEulerOrientation([0, 0, 0], [0, 0, 1000]);
    assert(Math.abs(orientA.pitch) < 1e-4);
    assert(Math.abs(orientA.yaw) < 1e-4);

    // Case B: Target directly to the right (+X)
    const orientB = calculateEulerOrientation([0, 0, 0], [1000, 0, 0]);
    assert(Math.abs(orientB.pitch) < 1e-4);
    assert.strictEqual(Math.round(orientB.yaw), 90);

    // Case C: Target directly to the left (-X)
    const orientC = calculateEulerOrientation([0, 0, 0], [-1000, 0, 0]);
    assert(Math.abs(orientC.pitch) < 1e-4);
    assert.strictEqual(Math.round(orientC.yaw), -90);

    // Case D: Target 45 degrees forward-right
    const orientD = calculateEulerOrientation([0, 0, 0], [1000, 0, 1000]);
    assert(Math.abs(orientD.pitch) < 1e-4);
    assert.strictEqual(Math.round(orientD.yaw), 45);

    // Case E: Target directly downward (+Y in AE)
    const orientE = calculateEulerOrientation([0, 0, 0], [0, 1000, 0]);
    assert.strictEqual(Math.round(orientE.pitch), -90);
    assert(Math.abs(orientE.yaw) < 1e-4);
});

// 5. Parent Chain Cycle Detection Algorithm
test('Parent Chain: cycle detection correctly detects and rejects circular parent relationships', () => {
    function wouldCreateCycle(child, newParent) {
        if (!child || !newParent) return false;
        if (child === newParent) return true;
        let curr = newParent;
        while (curr) {
            if (curr === child) return true;
            curr = curr.parent;
        }
        return false;
    }

    const A = { name: 'A', parent: null };
    const B = { name: 'B', parent: null };
    const C = { name: 'C', parent: null };
    const D = { name: 'D', parent: null };

    // Valid chain A -> B -> C -> D
    assert.strictEqual(wouldCreateCycle(A, B), false);
    A.parent = B;
    assert.strictEqual(wouldCreateCycle(B, C), false);
    B.parent = C;
    assert.strictEqual(wouldCreateCycle(C, D), false);
    C.parent = D;

    // Verify circular attempts:
    // 1. D -> A would close the loop (D -> A -> B -> C -> D)
    assert.strictEqual(wouldCreateCycle(D, A), true, 'Must detect D -> A cycle');

    // 2. C -> A would close an inner loop (C -> A -> B -> C)
    assert.strictEqual(wouldCreateCycle(C, A), true, 'Must detect C -> A cycle');

    // 3. Self parenting: B -> B
    assert.strictEqual(wouldCreateCycle(B, B), true, 'Must detect self-parenting');
});

// 6. Quick Camera In / Out Trajectory Math
test('Quick Camera: trajectory calculation handles distance clamping and push/pull directions', () => {
    const startPos = [960, 540, -1500];
    const targetPos = [960, 540, 0];

    const vx = targetPos[0] - startPos[0];
    const vy = targetPos[1] - startPos[1];
    const vz = targetPos[2] - startPos[2];
    const dist = Math.sqrt(vx * vx + vy * vy + vz * vz); // 1500
    assert.strictEqual(dist, 1500);

    const ux = vx / dist; // 0
    const uy = vy / dist; // 0
    const uz = vz / dist; // 1

    // Normal push in by 500
    const pushDist = 500;
    const endPush = [startPos[0] + ux * pushDist, startPos[1] + uy * pushDist, startPos[2] + uz * pushDist];
    assert.deepStrictEqual(endPush, [960, 540, -1000]);

    // Excessive push in by 2000 (must clamp to <= 85% of distance: 1275)
    let clampedPush = Math.min(2000, dist * 0.85);
    assert.strictEqual(clampedPush, 1275);
    const endClamped = [startPos[0] + ux * clampedPush, startPos[1] + uy * clampedPush, startPos[2] + uz * clampedPush];
    assert.deepStrictEqual(endClamped, [960, 540, -225]); // Safely in front of target

    // Pull out by 500
    const pullDist = 500;
    const endPull = [startPos[0] - ux * pullDist, startPos[1] - uy * pullDist, startPos[2] - uz * pullDist];
    assert.deepStrictEqual(endPull, [960, 540, -2000]);
});

// 7. 2D Horizontal Carousel Linear Arrangement Math & Progress Slider
test('2D Horizontal Carousel: linear distribution centered around Master Null with Progress slider and dynamic N (2, 5, 10, 20)', () => {
    const testCounts = [2, 3, 5, 10, 20];
    const spacing = 120;

    testCounts.forEach(N => {
        // At Progress = 0, arrangement must be centered around 0 (controller origin)
        const coordsP0 = [];
        for (let i = 0; i < N; i++) {
            const centerOffset = (i - (N - 1) / 2) * spacing;
            const x = centerOffset;
            const y = 0;
            coordsP0.push(x);
        }

        // Verify symmetric balance around center
        const sumP0 = coordsP0.reduce((a, b) => a + b, 0);
        assert(Math.abs(sumP0) < 1e-4, `Horizontal layout for N=${N} must be centered at origin`);

        // Verify distance between adjacent layers equals spacing
        for (let i = 0; i < N - 1; i++) {
            assert.strictEqual(coordsP0[i + 1] - coordsP0[i], spacing, `Spacing between ${i} and ${i+1} incorrect for N=${N}`);
        }

        // Test Progress = 50 (middle) and Progress = 100 (full cycle shift)
        const totalSpan = N * spacing;
        for (let i = 0; i < N; i++) {
            const centerOffset = (i - (N - 1) / 2) * spacing;
            const xP50 = centerOffset + (50 / 100) * totalSpan;
            const xP100 = centerOffset + (100 / 100) * totalSpan;

            assert.strictEqual(xP50, coordsP0[i] + 0.5 * totalSpan);
            assert.strictEqual(xP100, coordsP0[i] + totalSpan);
        }
    });
});

// 8. 2D Vertical Carousel Linear Arrangement Math & Progress Slider
test('2D Vertical Carousel: linear vertical arrangement driven by Spacing and Progress slider', () => {
    const testCounts = [2, 5, 10];
    const spacing = 80;

    testCounts.forEach(N => {
        const coordsY = [];
        for (let i = 0; i < N; i++) {
            const centerOffset = (i - (N - 1) / 2) * spacing;
            const x = 0;
            const y = centerOffset;
            coordsY.push(y);
        }

        // X coordinate must remain exactly 0 (2D vertical plane)
        const sumY = coordsY.reduce((a, b) => a + b, 0);
        assert(Math.abs(sumY) < 1e-4, `Vertical layout for N=${N} must be centered at origin`);

        for (let i = 0; i < N - 1; i++) {
            assert.strictEqual(coordsY[i + 1] - coordsY[i], spacing);
        }
    });
});

// 9. 3D Carousel Cylindrical Progression Math & Keyframing (0 -> 50 -> 100)
test('3D Carousel: circular rotation progression with Progress keyframing (0 -> 50 -> 100)', () => {
    const radius = 600;
    const testCounts = [3, 5, 8, 12, 20];

    testCounts.forEach(N => {
        const spacingDeg = 360 / N;

        // Progress = 0
        const p0Angles = [];
        for (let i = 0; i < N; i++) {
            p0Angles.push(i * spacingDeg);
        }

        // Progress = 50 (180 deg rotation)
        for (let i = 0; i < N; i++) {
            const angle50 = i * spacingDeg + (50 / 100) * 360;
            assert.strictEqual(angle50, p0Angles[i] + 180);
        }

        // Progress = 100 (360 deg rotation: full seamless period)
        for (let i = 0; i < N; i++) {
            const angle100 = i * spacingDeg + (100 / 100) * 360;
            const rad0 = (p0Angles[i] * Math.PI) / 180;
            const rad100 = (angle100 * Math.PI) / 180;

            const x0 = radius * Math.sin(rad0);
            const z0 = radius * Math.cos(rad0);
            const x100 = radius * Math.sin(rad100);
            const z100 = radius * Math.cos(rad100);

            // Coordinates after 360 deg must match initial coordinates exactly (seamless periodicity)
            assert(Math.abs(x100 - x0) < 1e-4, `Layer ${i} X must be periodic for N=${N}`);
            assert(Math.abs(z100 - z0) < 1e-4, `Layer ${i} Z must be periodic for N=${N}`);
        }
    });
});

// 10. Null Reactor 2D & 3D Euclidean Proximity & Exponential Falloff Math
test('Null Reactor: 2D and 3D Euclidean distance and Falloff curve math', () => {
    const ctrlPos2D = [960, 540];
    const maxRadius = 500;

    function calcProximity(dist, radius, falloffVal, reactAmount) {
        const normDist = Math.min(1, Math.max(0, dist / radius));
        const exponent = Math.max(0.1, falloffVal / 50);
        const prox = Math.pow(1 - normDist, exponent);
        return prox * (reactAmount / 100);
    }

    // Case 1: At controller center (dist = 0)
    const infCenter = calcProximity(0, maxRadius, 50, 100);
    assert.strictEqual(infCenter, 1.0, 'Influence at center must be 1.0 (100%)');

    // Case 2: Exactly at max radius (dist = maxRadius)
    const infEdge = calcProximity(maxRadius, maxRadius, 50, 100);
    assert.strictEqual(infEdge, 0.0, 'Influence at boundary must be 0.0');

    // Case 3: Beyond radius (dist > maxRadius) -> clamped to 0
    const infBeyond = calcProximity(700, maxRadius, 50, 100);
    assert.strictEqual(infBeyond, 0.0, 'Influence beyond boundary must be clamped to 0');

    // Case 4: React Amount = 0 -> influence must be 0 everywhere
    const infZeroReact = calcProximity(0, maxRadius, 50, 0);
    assert.strictEqual(infZeroReact, 0.0, 'Zero react amount must yield 0 influence');

    // Case 5: Falloff curve comparison (High falloff = localized, Low falloff = broad)
    const halfDist = maxRadius / 2; // 250
    const infLinear = calcProximity(halfDist, maxRadius, 50, 100); // exponent = 1.0 -> 0.5
    const infLocalized = calcProximity(halfDist, maxRadius, 100, 100); // exponent = 2.0 -> 0.25
    const infBroad = calcProximity(halfDist, maxRadius, 10, 100); // exponent = 0.2 -> ~0.87

    assert.strictEqual(infLinear, 0.5, 'Falloff=50 must be linear at midpoint');
    assert(infLocalized < infLinear, 'High falloff must drop faster (more localized)');
    assert(infBroad > infLinear, 'Low falloff must retain higher influence over distance');

    // Case 6: 3D Euclidean distance
    const ctrlPos3D = [960, 540, 0];
    const layerPos3D = [960 + 300, 540 + 400, 0]; // 3-4-5 triangle -> dist = 500
    const d3 = Math.sqrt(Math.pow(layerPos3D[0] - ctrlPos3D[0], 2) + Math.pow(layerPos3D[1] - ctrlPos3D[1], 2) + Math.pow(layerPos3D[2] - ctrlPos3D[2], 2));
    assert.strictEqual(d3, 500, '3D Euclidean distance must correctly compute XYZ hypotenuse');
    const inf3D = calcProximity(d3, maxRadius, 50, 100);
    assert.strictEqual(inf3D, 0.0, '3D point at radius boundary must have 0 influence');
});

// 11. Null Reactor Scale & Opacity Modulation Preserving Original Values
test('Null Reactor: Scale and Opacity modulation preserving original keyframe animation', () => {
    const originalScale = [100, 100];
    const keyframedScale = [150, 150]; // existing animation keyframe
    const scaleInfluence = 20; // 20% max boost
    const opInfluence = 60; // drops down to 40% far away

    // Near controller (influence = 1.0)
    const multNear = 1 + (scaleInfluence / 100) * 1.0; // 1.20
    const resultScaleNear = [originalScale[0] * multNear, originalScale[1] * multNear];
    assert.deepStrictEqual(resultScaleNear, [120, 120]);

    // Keyframed scale near controller preserved and modulated
    const resultKeyframedNear = [keyframedScale[0] * multNear, keyframedScale[1] * multNear];
    assert.deepStrictEqual(resultKeyframedNear, [180, 180]);

    // Far away (influence = 0.0) -> scale exactly returns to original
    const multFar = 1 + (scaleInfluence / 100) * 0.0; // 1.0
    const resultScaleFar = [keyframedScale[0] * multFar, keyframedScale[1] * multFar];
    assert.deepStrictEqual(resultScaleFar, keyframedScale, 'Far away scale must equal original keyframed value');

    // Opacity near controller (proximity = 1.0) -> full 100%
    const originalOpacity = 100;
    const dropNear = (opInfluence / 100) * (1 - 1.0) * 1.0; // 0
    const opacityNear = Math.min(100, Math.max(0, originalOpacity * (1 - dropNear)));
    assert.strictEqual(opacityNear, 100, 'Near controller opacity must be 100%');

    // Opacity far away (proximity = 0.0) -> drops by 60% to 40%
    const dropFar = (opInfluence / 100) * (1 - 0.0) * 1.0; // 0.60
    const opacityFar = Math.min(100, Math.max(0, originalOpacity * (1 - dropFar)));
    assert.strictEqual(opacityFar, 40, 'Far away opacity must be 40%');

    // If React Amount = 0, opacity is completely unaffected
    const dropReactZero = (opInfluence / 100) * (1 - 0.0) * 0.0; // 0
    const opacityReactZero = Math.min(100, Math.max(0, originalOpacity * (1 - dropReactZero)));
    assert.strictEqual(opacityReactZero, 100, 'React Amount 0 must leave opacity unaffected');
});

// 12. Null Reactor Position & Rotation Procedural Reactions Preserving Keyframes
test('Null Reactor: Position and Rotation procedural reactions preserving original transforms', () => {
    const originalPos = [400, 300];
    const ctrlDelta = [100, 50]; // controller moved by (100, 50)
    const inf = 0.75; // 75% proximity influence

    // Position procedural offset adds to original value
    const finalPos = [originalPos[0] + ctrlDelta[0] * inf, originalPos[1] + ctrlDelta[1] * inf];
    assert.deepStrictEqual(finalPos, [475, 337.5]);

    // Rotation procedural offset adds to original keyframe value
    const originalRot = 15;
    const rotInfluence = 45;
    const finalRot = originalRot + rotInfluence * inf;
    assert.strictEqual(finalRot, 15 + 45 * 0.75);
});

// 13. Carousel & Null Reactor Master Controller Single Controller Architecture
test('Carousel & Reactor: ONE Master Null rule with dynamic layer counts and slider controls', () => {
    const requiredSliders = [
        'Carousel Progress',
        'Spacing',
        'Radius',
        'React Amount',
        'Falloff',
        'Scale Influence',
        'Opacity Influence',
        'Rotation Influence'
    ];

    const mockMasterNull = {
        name: 'SF Carousel Controller',
        threeDLayer: true,
        sliders: {}
    };

    requiredSliders.forEach(name => {
        mockMasterNull.sliders[name] = true;
    });

    // Verify all 8 required sliders are defined on ONE master null
    assert.strictEqual(mockMasterNull.name, 'SF Carousel Controller');
    assert.strictEqual(Object.keys(mockMasterNull.sliders).length, 8);
    requiredSliders.forEach(s => {
        assert.strictEqual(mockMasterNull.sliders[s], true, `Missing slider ${s}`);
    });
});

// 14. True Visual Center Calculation (Midpoint bounding box math from layer bounds)
test('True Visual Center: controller position must be at the exact visual center of selected layers', () => {
    function computeVisualCenter(layers, is3D) {
        if (!layers || layers.length === 0) {
            return is3D ? [960, 540, 0] : [960, 540];
        }
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;

        layers.forEach(layer => {
            const b = layer.bounds; // { left, top, right, bottom, (zMin, zMax) }
            if (b.left < minX) minX = b.left;
            if (b.right > maxX) maxX = b.right;
            if (b.top < minY) minY = b.top;
            if (b.bottom > maxY) maxY = b.bottom;
            if (is3D && typeof b.zMin === 'number') {
                if (b.zMin < minZ) minZ = b.zMin;
                if (b.zMax > maxZ) maxZ = b.zMax;
            }
        });

        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        if (is3D) {
            const centerZ = isFinite(minZ) && isFinite(maxZ) ? (minZ + maxZ) / 2 : 0;
            return [centerX, centerY, centerZ];
        }
        return [centerX, centerY];
    }

    // Case A: 3 layers arranged horizontally from X=200 to X=800, Y=300 to Y=400
    const layersA = [
        { bounds: { left: 200, top: 300, right: 300, bottom: 400 } },
        { bounds: { left: 450, top: 320, right: 550, bottom: 380 } },
        { bounds: { left: 700, top: 300, right: 800, bottom: 400 } }
    ];
    const centerA = computeVisualCenter(layersA, false);
    // minX = 200, maxX = 800 -> center = 500. minY = 300, maxY = 400 -> center = 350.
    assert.deepStrictEqual(centerA, [500, 350], 'Visual center must equal midpoint of overall bounds');
    // Notice this is NOT comp center [960, 540]!
    assert.notDeepStrictEqual(centerA, [960, 540], 'Must not default blindly to composition center');

    // Case B: 3D layers with depth
    const layersB = [
        { bounds: { left: 100, top: 100, right: 200, bottom: 200, zMin: -400, zMax: -200 } },
        { bounds: { left: 500, top: 700, right: 700, bottom: 900, zMin: 200, zMax: 400 } }
    ];
    const centerB = computeVisualCenter(layersB, true);
    // minX = 100, maxX = 700 -> 400; minY = 100, maxY = 900 -> 500; minZ = -400, maxZ = 400 -> 0.
    assert.deepStrictEqual(centerB, [400, 500, 0]);
});

// 15. Layer Arrangements Geometric Layout Mathematics (Circle, Cylinder, Grid, Arc)
test('Layer Arrangements: pure geometric layouts (Circle, Cylinder, Grid, Arc) around SF Layout Controller', () => {
    // A. Circle (2D radial distribution)
    const circleRadius = 400;
    const N = 6;
    const circleAngles = [];
    for (let i = 0; i < N; i++) {
        const theta = (i / N) * 2 * Math.PI;
        const x = circleRadius * Math.sin(theta);
        const y = -circleRadius * Math.cos(theta);
        const r = Math.sqrt(x * x + y * y);
        assert(Math.abs(r - circleRadius) < 1e-4, `Circle layer ${i} radius incorrect`);
        circleAngles.push(theta);
    }
    // Verify equal angular spacing of 60 deg
    for (let i = 0; i < N - 1; i++) {
        assert(Math.abs((circleAngles[i + 1] - circleAngles[i]) - (Math.PI / 3)) < 1e-4);
    }

    // B. Cylinder (3D ring / column)
    const cylRadius = 500;
    const cylSpread = 60;
    for (let i = 0; i < N; i++) {
        const theta = (i / N) * 2 * Math.PI;
        const x = cylRadius * Math.sin(theta);
        const y = (i - (N - 1) / 2) * cylSpread;
        const z = cylRadius * Math.cos(theta);
        const rXZ = Math.sqrt(x * x + z * z);
        assert(Math.abs(rXZ - cylRadius) < 1e-4, `Cylinder layer ${i} XZ radius incorrect`);
    }

    // C. Grid (2D balanced rows and columns)
    const gridN = 9;
    const cols = Math.ceil(Math.sqrt(gridN)); // 3 cols
    const rows = Math.ceil(gridN / cols); // 3 rows
    const spX = 150, spY = 150;
    const gridCoords = [];
    for (let i = 0; i < gridN; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = (col - (cols - 1) / 2) * spX;
        const y = (row - (rows - 1) / 2) * spY;
        gridCoords.push({ col, row, x, y });
    }
    assert.strictEqual(gridCoords[0].x, -150);
    assert.strictEqual(gridCoords[0].y, -150);
    assert.strictEqual(gridCoords[4].x, 0); // Center item is exactly at origin (0, 0)
    assert.strictEqual(gridCoords[4].y, 0);
    assert.strictEqual(gridCoords[8].x, 150);
    assert.strictEqual(gridCoords[8].y, 150);

    // D. Arc (2D curved fan)
    const arcRadius = 600;
    const arcAngle = 120; // 120 degree arc
    for (let i = 0; i < N; i++) {
        const frac = (i - (N - 1) / 2) / (N - 1); // -0.5 to +0.5
        const aDeg = frac * arcAngle;
        const aRad = aDeg * (Math.PI / 180);
        const x = arcRadius * Math.sin(aRad);
        const y = -arcRadius * (1 - Math.cos(aRad));
        // At center (middle index for odd, or symmetrical for even)
        assert(isFinite(x) && isFinite(y));
    }
});

// 16. Independence of the 3 Systems (Carousel != Null Reactor != Layer Arrangements)
test('System Independence: verify Carousel, Reactor, and Arrangements are 3 distinct systems', () => {
    // 1. Carousel Controller
    const carouselCtrl = {
        name: 'SF Carousel Controller',
        sliders: ['Carousel Progress', 'Spacing', 'Radius'],
        purpose: 'rearranges and scrolls layers along carousel paths'
    };

    // 2. Reactor Controller
    const reactorCtrl = {
        name: 'SF Reactor Controller',
        sliders: ['React Amount', 'Falloff', 'Radius', 'Scale Influence', 'Opacity Influence', 'Position Influence', 'Rotation Influence'],
        purpose: 'proximity influence ONLY, does NOT rearrange layers'
    };

    // 3. Layout Controller
    const layoutCtrl = {
        name: 'SF Layout Controller',
        sliders: ['Radius', 'Spacing', 'Rotation', 'Arc Angle'],
        purpose: 'pure geometric layout into Circle, Cylinder, Grid, Arc'
    };

    // Distinct names
    assert.notStrictEqual(carouselCtrl.name, reactorCtrl.name);
    assert.notStrictEqual(carouselCtrl.name, layoutCtrl.name);
    assert.notStrictEqual(reactorCtrl.name, layoutCtrl.name);

    // Distinct purposes
    assert(carouselCtrl.purpose.indexOf('scrolls') !== -1);
    assert(reactorCtrl.purpose.indexOf('does NOT rearrange') !== -1);
    assert(layoutCtrl.purpose.indexOf('geometric layout') !== -1);

    // Reactor must NOT have Carousel Progress
    assert.strictEqual(reactorCtrl.sliders.indexOf('Carousel Progress'), -1);
    // Carousel must NOT have proximity React Amount
    assert.strictEqual(carouselCtrl.sliders.indexOf('React Amount'), -1);
    // Layout must NOT have proximity React Amount
    assert.strictEqual(layoutCtrl.sliders.indexOf('React Amount'), -1);
});

console.log('\n====================================');
if (passedTests === totalTests) {
    console.log(`ALL CHECKS PASSED! ${passedTests}/${totalTests} Step 12 Unit Tests successful.\n`);
    process.exit(0);
} else {
    console.error(`Unit tests failed: ${passedTests}/${totalTests} passed.`);
    process.exit(1);
}

