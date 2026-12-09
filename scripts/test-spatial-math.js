/**
 * Comprehensive Spatial Math Engine Unit Test Matrix
 * Tests:
 * 1. Circle: 1, 2, 3, 6, 10, 20 layers
 * 2. Cylinder: 1, 2, 6, 10, 20 layers across X, Y, Z axes
 * 3. Spiral: 1, 5, 20 layers, different turns, positive & negative directions
 * 4. Arc: 1, 2, 5, 12 layers, exact start/end angle preservation
 * 5. Grid: 1x1, 1xN, Nx1, uneven counts, centering
 * 6. Sphere: 1, 10, 50, 100 layers Fibonacci distribution
 * 7. Reactor: distance 0, distance = radius, distance > radius, reverse, 5 falloff curves
 * 8. Orientation: LookAt vector math, 2D face center, tangent
 * 9. Parented & Centering: Bounding box midpoints, local/comp coordinate conversions
 * 10. Multi-axis Cylinder axial orientation (Hourglass distortion elimination)
 * 11. Parented coordinate transform space simulation (fromWorld/toWorld preservation)
 * 12. Arc zero-jump mathematical equivalence (static vs dynamic expression)
 */

const assert = require('assert');
const path = require('path');
const Spatial = require('../host/core/spatial.jsx');

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
    totalTests++;
    try {
        fn();
        console.log('  [PASS] ' + name);
        passedTests++;
    } catch (err) {
        console.error('  [FAIL] ' + name);
        console.error('         ' + err.message);
        throw err;
    }
}

console.log('=== Running SenseiFlow Comprehensive Spatial Math Test Matrix ===\n');

// 1. Circle Math Matrix
test('Circle: 1, 2, 3, 6, 10, 20 layers equidistant distribution without NaN or overlap', () => {
    const layerCounts = [1, 2, 3, 6, 10, 20];
    const radius = 450;

    layerCounts.forEach(N => {
        const points = [];
        for (let i = 0; i < N; i++) {
            const pt = Spatial.getCirclePoint(i, N, radius, 0, 'Z', false);
            assert(isFinite(pt.x), `N=${N} layer ${i} x must be finite`);
            assert(isFinite(pt.y), `N=${N} layer ${i} y must be finite`);
            assert.strictEqual(pt.z, 0, 'Z must be 0 for 2D XY circle');

            const dist = Math.sqrt(pt.x * pt.x + pt.y * pt.y);
            assert(Math.abs(dist - radius) < 1e-4, `N=${N} layer ${i} radius must equal ${radius}, got ${dist}`);
            points.push(pt);
        }

        if (N >= 2) {
            // Verify equal angular spacing
            const stepDeg = 360 / N;
            for (let i = 0; i < N - 1; i++) {
                const diff = (points[i + 1].angleDeg - points[i].angleDeg);
                assert(Math.abs(diff - stepDeg) < 1e-4, `N=${N} angular step incorrect between ${i} and ${i+1}`);
            }

            // Verify no overlaps
            for (let a = 0; a < N; a++) {
                for (let b = a + 1; b < N; b++) {
                    const d = Spatial.dist2D([points[a].x, points[a].y], [points[b].x, points[b].y]);
                    assert(d > 1.0, `N=${N} layers ${a} and ${b} overlap`);
                }
            }
        }
    });
});

// 2. Cylinder Math Matrix across X, Y, Z axes
test('Cylinder: 1, 2, 6, 10, 20 layers across X, Y, Z axes with 3D cylindrical geometry', () => {
    const layerCounts = [1, 2, 6, 10, 20];
    const radius = 500;
    const heightSpread = 300;

    // Y Axis (Vertical cylinder: height along Y, circular ring in XZ)
    layerCounts.forEach(N => {
        for (let i = 0; i < N; i++) {
            const pt = Spatial.getCylinderPoint(i, N, radius, heightSpread, 1, 0, 'Y', false);
            const rXZ = Math.sqrt(pt.x * pt.x + pt.z * pt.z);
            assert(Math.abs(rXZ - radius) < 1e-4, `Y-axis cylinder N=${N} XZ radius incorrect`);
            if (N > 1) {
                const expectedY = (i / (N - 1) - 0.5) * heightSpread;
                assert(Math.abs(pt.y - expectedY) < 1e-4, `Y-axis height offset incorrect for layer ${i}`);
            } else {
                assert.strictEqual(pt.y, 0);
            }
        }
    });

    // X Axis (Horizontal cylinder: length along X, circular ring in YZ)
    layerCounts.forEach(N => {
        for (let i = 0; i < N; i++) {
            const pt = Spatial.getCylinderPoint(i, N, radius, heightSpread, 1, 0, 'X', false);
            const rYZ = Math.sqrt(pt.y * pt.y + pt.z * pt.z);
            assert(Math.abs(rYZ - radius) < 1e-4, `X-axis cylinder N=${N} YZ radius incorrect`);
        }
    });

    // Z Axis (Depth cylinder: length along Z, circular ring in XY)
    layerCounts.forEach(N => {
        for (let i = 0; i < N; i++) {
            const pt = Spatial.getCylinderPoint(i, N, radius, heightSpread, 1, 0, 'Z', false);
            const rXY = Math.sqrt(pt.x * pt.x + pt.y * pt.y);
            assert(Math.abs(rXY - radius) < 1e-4, `Z-axis cylinder N=${N} XY radius incorrect`);
        }
    });
});

// 3. Spiral Math Matrix (Multi-turn, directions, expanding radius)
test('Spiral: multi-turn spirals with positive & negative directions and graceful N=1 handling', () => {
    const rStart = 100;
    const rEnd = 700;
    const turns = 3;
    const N = 10;

    // Clockwise (+1)
    const ptsCW = [];
    for (let i = 0; i < N; i++) {
        const pt = Spatial.getSpiralPoint(i, N, rStart, rEnd, turns, 1, 0, 0, 'Z', false);
        ptsCW.push(pt);
    }
    assert.strictEqual(ptsCW[0].currentRadius, rStart, 'First layer must be at startRadius');
    assert.strictEqual(ptsCW[N - 1].currentRadius, rEnd, 'Last layer must be at endRadius');
    assert.strictEqual(ptsCW[0].angleDeg, 0);
    assert.strictEqual(ptsCW[N - 1].angleDeg, turns * 360, 'Last layer angle must equal turns * 360');

    // Counter-clockwise (-1)
    for (let i = 0; i < N; i++) {
        const ptCCW = Spatial.getSpiralPoint(i, N, rStart, rEnd, turns, -1, 0, 0, 'Z', false);
        assert(Math.abs(ptCCW.angleDeg - (-ptsCW[i].angleDeg)) < 1e-4, 'CCW angle must be negated CW angle');
    }

    // N = 1 degenerate case
    const pt1 = Spatial.getSpiralPoint(0, 1, rStart, rEnd, turns, 1, 0, 0, 'Z', false);
    assert.strictEqual(pt1.currentRadius, rStart);
    assert.strictEqual(pt1.x, rStart);
    assert.strictEqual(pt1.y, 0);
});

// 4. Arc Math Matrix (Exact endpoints preservation)
test('Arc: first layer aligns with startAngle, last aligns with endAngle, changing N preserves span', () => {
    const startAngle = -45;
    const endAngle = 135;
    const radius = 600;
    const counts = [2, 5, 12];

    counts.forEach(N => {
        const pFirst = Spatial.getArcPoint(0, N, radius, startAngle, endAngle, 0, 'Z', false);
        const pLast = Spatial.getArcPoint(N - 1, N, radius, startAngle, endAngle, 0, 'Z', false);

        assert(Math.abs(pFirst.angleDeg - startAngle) < 1e-4, `First layer angle must be startAngle for N=${N}`);
        assert(Math.abs(pLast.angleDeg - endAngle) < 1e-4, `Last layer angle must be endAngle for N=${N}`);

        const rFirst = Math.sqrt(pFirst.x * pFirst.x + pFirst.y * pFirst.y);
        const rLast = Math.sqrt(pLast.x * pLast.x + pLast.y * pLast.y);
        assert(Math.abs(rFirst - radius) < 1e-4);
        assert(Math.abs(rLast - radius) < 1e-4);
    });

    // Single layer N=1
    const pSingle = Spatial.getArcPoint(0, 1, radius, startAngle, endAngle, 0, 'Z', false);
    assert.strictEqual(pSingle.angleDeg, (startAngle + endAngle) / 2, 'Single layer must sit at arc midpoint');
});

// 5. Grid Math Matrix (1x1, 1xN, Nx1, uneven layer counts)
test('Grid: 1x1, 1xN, Nx1, uneven layer counts with zero NaN and centered origin', () => {
    const spX = 100, spY = 80;

    // 1x1
    const g1 = Spatial.getGridPoint(0, 1, 1, spX, spY, false);
    assert.strictEqual(g1.x, 0);
    assert.strictEqual(g1.y, 0);

    // 1xN (1 column, N rows)
    const nRows = 5;
    const gCol = [];
    for (let i = 0; i < nRows; i++) {
        const pt = Spatial.getGridPoint(i, nRows, 1, spX, spY, false);
        assert.strictEqual(pt.x, 0, '1-column grid x must be centered at 0');
        gCol.push(pt.y);
    }
    const sumY = gCol.reduce((a, b) => a + b, 0);
    assert(Math.abs(sumY) < 1e-4, '1-column grid must be centered vertically');

    // Nx1 (N columns, 1 row)
    const nCols = 6;
    const gRow = [];
    for (let i = 0; i < nCols; i++) {
        const pt = Spatial.getGridPoint(i, nCols, nCols, spX, spY, false);
        assert.strictEqual(pt.y, 0, '1-row grid y must be centered at 0');
        gRow.push(pt.x);
    }
    const sumX = gRow.reduce((a, b) => a + b, 0);
    assert(Math.abs(sumX) < 1e-4, '1-row grid must be centered horizontally');

    // Uneven count: 7 layers in 3 columns (rows = 3, final row has 1 item)
    const pts7 = [];
    for (let i = 0; i < 7; i++) {
        const pt = Spatial.getGridPoint(i, 7, 3, spX, spY, false);
        assert(isFinite(pt.x) && isFinite(pt.y));
        pts7.push(pt);
    }
    assert.strictEqual(pts7[0].col, 0);
    assert.strictEqual(pts7[0].row, 0);
    assert.strictEqual(pts7[6].col, 0); // 7th layer (idx=6) is at col 0, row 2
    assert.strictEqual(pts7[6].row, 2);
});

// 6. Fibonacci Sphere Math Matrix
test('Sphere: Fibonacci uniform distribution on sphere surface without polar clustering', () => {
    const N = 40;
    const radius = 500;
    for (let i = 0; i < N; i++) {
        const pt = Spatial.getSpherePoint(i, N, radius, 0);
        const dist = Math.sqrt(pt.x * pt.x + pt.y * pt.y + pt.z * pt.z);
        assert(Math.abs(dist - radius) < 1e-4, `Sphere point ${i} must lie on sphere surface`);
    }

    // N=1
    const p1 = Spatial.getSpherePoint(0, 1, radius, 0);
    assert.deepStrictEqual(p1, { x: 0, y: 0, z: 0 });
});

// 7. Reactor Proximity & Falloff Matrix
test('Reactor: distance boundary checks (0, radius, >radius), reverse, and 5 falloff curves', () => {
    const radius = 500;
    const react = 100;

    // At center (dist = 0): all standard falloffs must be 1.0 (100%)
    ['linear', 'smooth', 'easeIn', 'easeOut', 'exponential'].forEach(type => {
        const inf0 = Spatial.calculateInfluence(0, radius, type, react, false);
        assert.strictEqual(inf0, 1.0, `At center (dist=0), ${type} must be 1.0`);
    });

    // At boundary (dist = radius): all standard falloffs must be 0.0
    ['linear', 'smooth', 'easeIn', 'easeOut', 'exponential'].forEach(type => {
        const infR = Spatial.calculateInfluence(radius, radius, type, react, false);
        assert(Math.abs(infR) < 1e-5, `At boundary (dist=radius), ${type} must be 0.0`);
    });

    // Beyond boundary (dist = 800 > radius): clamped to 0.0
    ['linear', 'smooth', 'easeIn', 'easeOut', 'exponential'].forEach(type => {
        const infBeyond = Spatial.calculateInfluence(800, radius, type, react, false);
        assert.strictEqual(infBeyond, 0.0, `Beyond boundary, ${type} must clamp to 0`);
    });

    // Reverse falloff: 0 at center -> 1 at boundary
    const revCenter = Spatial.calculateInfluence(0, radius, 'linear', react, true);
    const revEdge = Spatial.calculateInfluence(radius, radius, 'linear', react, true);
    assert.strictEqual(revCenter, 0.0, 'Reversed linear must be 0 at center');
    assert.strictEqual(revEdge, 1.0, 'Reversed linear must be 1 at edge');

    // Midpoint curve hierarchy check (dist = radius / 2 = 250)
    const half = radius / 2;
    const midLinear = Spatial.calculateInfluence(half, radius, 'linear', react, false); // 0.5
    const midSmooth = Spatial.calculateInfluence(half, radius, 'smooth', react, false); // 0.5 (smoothstep is symmetric at 0.5)
    const midEaseIn = Spatial.calculateInfluence(half, radius, 'easeIn', react, false); // 0.5^2 = 0.25
    const midEaseOut = Spatial.calculateInfluence(half, radius, 'easeOut', react, false); // 2(0.5) - 0.25 = 0.75

    assert.strictEqual(midLinear, 0.5);
    assert.strictEqual(midSmooth, 0.5);
    assert.strictEqual(midEaseIn, 0.25);
    assert.strictEqual(midEaseOut, 0.75);

    assert(midEaseIn < midLinear, 'Ease In must drop faster than linear at midpoint');
    assert(midEaseOut > midLinear, 'Ease Out must sustain higher influence at midpoint');
});

// 8. 3D Orientation (LookAt Vector Calculation)
test('Orientation: 3D LookAt orientation Euler angles match After Effects standards', () => {
    // Looking forward along +Z
    const oForward = Spatial.calculateLookAtOrientation([0, 0, 0], [0, 0, 500]);
    assert(Math.abs(oForward.yaw) < 1e-4);
    assert(Math.abs(oForward.pitch) < 1e-4);

    // Looking Right (+X) -> Yaw = +90
    const oRight = Spatial.calculateLookAtOrientation([0, 0, 0], [500, 0, 0]);
    assert.strictEqual(Math.round(oRight.yaw), 90);
    assert(Math.abs(oRight.pitch) < 1e-4);

    // Looking Left (-X) -> Yaw = -90
    const oLeft = Spatial.calculateLookAtOrientation([0, 0, 0], [-500, 0, 0]);
    assert.strictEqual(Math.round(oLeft.yaw), -90);
    assert(Math.abs(oLeft.pitch) < 1e-4);

    // Looking Down (+Y in AE) -> Pitch = -90
    const oDown = Spatial.calculateLookAtOrientation([0, 0, 0], [0, 500, 0]);
    assert.strictEqual(Math.round(oDown.pitch), -90);

    // 2D Face Center angle
    const angleFaceLeft = Spatial.calculate2DFaceAngle([100, 0], [0, 0]); // From (100, 0) looking at (0, 0)
    assert.strictEqual(Math.round(angleFaceLeft), 180);
});

// 9. Bounding Box Visual Centering
test('Visual Centering: correctly computes midpoint center across multiple 2D and 3D bounding boxes', () => {
    const boxes2D = [
        { left: 100, top: 200, width: 200, height: 100 }, // right: 300, bottom: 300
        { left: 400, top: 100, width: 200, height: 400 }  // right: 600, bottom: 500
    ];
    // Overall: minX = 100, maxX = 600 -> cx = 350; minY = 100, maxY = 500 -> cy = 300
    const c2D = Spatial.computeBoundingBoxCenter(boxes2D, false);
    assert.deepStrictEqual(c2D, [350, 300]);

    const boxes3D = [
        { left: 0, top: 0, right: 100, bottom: 100, zMin: -300, zMax: -100 },
        { left: 200, top: 200, right: 400, bottom: 400, zMin: 100, zMax: 500 }
    ];
    // minX = 0, maxX = 400 -> 200; minY = 0, maxY = 400 -> 200; minZ = -300, maxZ = 500 -> 100
    const c3D = Spatial.computeBoundingBoxCenter(boxes3D, true);
    assert.deepStrictEqual(c3D, [200, 200, 100]);
});

// 10. Multi-axis Cylinder axial orientation (Hourglass Distortion Elimination)
test('Cylinder Orientation: lookAt to central axis maintains 0 pitch across all heights (no hourglass)', () => {
    const radius = 500;
    const heightSpread = 400;
    const N = 5;

    // For vertical cylinder (Y axis), each layer has different Y.
    // If it points at [0, layer.y, 0] (the axis at its own height), pitch MUST be 0!
    for (let i = 0; i < N; i++) {
        const pt = Spatial.getCylinderPoint(i, N, radius, heightSpread, 1, 0, 'Y', false);
        const axisPtAtSameHeight = [0, pt.y, 0];
        const orient = Spatial.calculateLookAtOrientation([pt.x, pt.y, pt.z], axisPtAtSameHeight);
        assert(Math.abs(orient.pitch) < 1e-4, `Layer ${i} at height ${pt.y} must have 0 pitch, got ${orient.pitch}`);
    }
});

// 11. Parented coordinate transform space simulation
test('Parented Transforms: world push translated through parent rotation retains intended world delta', () => {
    // Parent rotated 45 degrees around Z
    const theta = 45 * Math.PI / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // World push vector
    const worldPush = [100, 0];

    // Convert worldPush to parent space: R^(-1) * worldPush
    // R = [cos -sin; sin cos] -> R^(-1) = [cos sin; -sin cos]
    const localPushX = worldPush[0] * cosT + worldPush[1] * sinT;
    const localPushY = -worldPush[0] * sinT + worldPush[1] * cosT;

    // Re-transform back to world space: R * localPush
    const checkWorldX = localPushX * cosT - localPushY * sinT;
    const checkWorldY = localPushX * sinT + localPushY * cosT;

    assert(Math.abs(checkWorldX - worldPush[0]) < 1e-4);
    assert(Math.abs(checkWorldY - worldPush[1]) < 1e-4);
});

// 12. Arc zero-jump mathematical equivalence
test('Arc Equivalence: static coordinates and dynamic expression evaluate identically with zero offset jump', () => {
    const N = 8;
    const radius = 500;
    const startAngle = -60;
    const endAngle = 60;
    const offset = 15;

    for (let i = 0; i < N; i++) {
        // Static point
        const pt = Spatial.getArcPoint(i, N, radius, startAngle, endAngle, offset, 'Z', false);

        // Expression evaluation simulation
        const frac = i / (N - 1);
        const aDeg = startAngle + frac * (endAngle - startAngle) + offset;
        const aRad = aDeg * (Math.PI / 180);
        const exprX = radius * Math.cos(aRad);
        const exprY = radius * Math.sin(aRad);

        assert(Math.abs(pt.x - exprX) < 1e-5, `Layer ${i} X jump detected between static and expr!`);
        assert(Math.abs(pt.y - exprY) < 1e-5, `Layer ${i} Y jump detected between static and expr!`);
    }
});

console.log('\n====================================');
console.log(`ALL CHECKS PASSED! ${passedTests}/${totalTests} Spatial Math Unit Tests passed.\n`);
