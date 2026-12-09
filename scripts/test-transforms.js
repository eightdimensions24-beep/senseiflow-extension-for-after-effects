/**
 * SenseyFlow Step 4 Mathematical Verification Script
 * Validates coordinate transformations, 2D/3D matrix rotations,
 * anchor point compensation, visual-center flipping, and parent projections.
 */

const assert = require('assert');

console.log('=== Running SenseyFlow Step 4 Transform Mathematics Tests ===\n');

const DEG_TO_RAD = Math.PI / 180;

function rotate2D(vec, angleDeg) {
    var rad = angleDeg * DEG_TO_RAD;
    var cosA = Math.cos(rad);
    var sinA = Math.sin(rad);
    return [
        vec[0] * cosA - vec[1] * sinA,
        vec[0] * sinA + vec[1] * cosA
    ];
}

function get3DRotationMatrix(orient, rx, ry, rz) {
    orient = orient || [0, 0, 0];
    rx = (rx || 0) * DEG_TO_RAD;
    ry = (ry || 0) * DEG_TO_RAD;
    rz = (rz || 0) * DEG_TO_RAD;
    var ox = (orient[0] || 0) * DEG_TO_RAD;
    var oy = (orient[1] || 0) * DEG_TO_RAD;
    var oz = (orient[2] || 0) * DEG_TO_RAD;

    function matMul(a, b) {
        var c = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (var i = 0; i < 3; i++) {
            for (var j = 0; j < 3; j++) {
                c[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
            }
        }
        return c;
    }

    function rotX(angle) {
        var c = Math.cos(angle), s = Math.sin(angle);
        return [[1, 0, 0], [0, c, -s], [0, s, c]];
    }

    function rotY(angle) {
        var c = Math.cos(angle), s = Math.sin(angle);
        return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
    }

    function rotZ(angle) {
        var c = Math.cos(angle), s = Math.sin(angle);
        return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
    }

    var rEuler = matMul(rotZ(rz), matMul(rotY(ry), rotX(rx)));
    var rOrient = matMul(rotZ(oz), matMul(rotY(oy), rotX(ox)));
    return matMul(rOrient, rEuler);
}

function matMulVec(m, v) {
    var x = v[0] || 0, y = v[1] || 0, z = v[2] || 0;
    return [
        m[0][0] * x + m[0][1] * y + m[0][2] * z,
        m[1][0] * x + m[1][1] * y + m[1][2] * z,
        m[2][0] * x + m[2][1] * y + m[2][2] * z
    ];
}

function matTranspose(m) {
    return [
        [m[0][0], m[1][0], m[2][0]],
        [m[0][1], m[1][1], m[2][1]],
        [m[0][2], m[1][2], m[2][2]]
    ];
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

// Test 1: 2D Rotation precision
test('2D vector rotation by 90 degrees', () => {
    const v = [10, 0];
    const r = rotate2D(v, 90);
    assert(Math.abs(r[0] - 0) < 1e-9, 'Expected X = 0');
    assert(Math.abs(r[1] - 10) < 1e-9, 'Expected Y = 10');
});

// Test 2: 3D Rotation Matrix Orthonormality (M * M^T = Identity)
test('3D rotation matrix invertibility via transpose', () => {
    const mat = get3DRotationMatrix([15, 30, 45], 20, -10, 35);
    const inv = matTranspose(mat);
    const vec = [12, -45, 88];
    const rotated = matMulVec(mat, vec);
    const restored = matMulVec(inv, rotated);
    assert(Math.abs(restored[0] - vec[0]) < 1e-6, 'Restored X mismatch');
    assert(Math.abs(restored[1] - vec[1]) < 1e-6, 'Restored Y mismatch');
    assert(Math.abs(restored[2] - vec[2]) < 1e-6, 'Restored Z mismatch');
});

// Test 3: Anchor Point Compensation Math
test('Anchor Point shift with Scale and Rotation preserves visual position', () => {
    // Initial state
    const oldAnchor = [50, 50];
    const newAnchor = [100, 100];
    const pos = [960, 540];
    const scale = [150, 150];
    const rotDeg = 45;

    // Delta in local space
    const deltaX = newAnchor[0] - oldAnchor[0]; // 50
    const deltaY = newAnchor[1] - oldAnchor[1]; // 50

    // Scaled delta
    const scaledDelta = [deltaX * (scale[0] / 100), deltaY * (scale[1] / 100)];

    // Rotated delta
    const parentDelta = rotate2D(scaledDelta, rotDeg);

    // Compensated position
    const newPos = [pos[0] + parentDelta[0], pos[1] + parentDelta[1]];

    // Verify visual comp point of any arbitrary local point (e.g. [20, 20])
    const arbitraryLocalPt = [20, 20];

    // Under old anchor:
    const oldOffset = [(arbitraryLocalPt[0] - oldAnchor[0]) * (scale[0] / 100), (arbitraryLocalPt[1] - oldAnchor[1]) * (scale[1] / 100)];
    const oldRot = rotate2D(oldOffset, rotDeg);
    const oldVisualComp = [pos[0] + oldRot[0], pos[1] + oldRot[1]];

    // Under new anchor:
    const newOffset = [(arbitraryLocalPt[0] - newAnchor[0]) * (scale[0] / 100), (arbitraryLocalPt[1] - newAnchor[1]) * (scale[1] / 100)];
    const newRot = rotate2D(newOffset, rotDeg);
    const newVisualComp = [newPos[0] + newRot[0], newPos[1] + newRot[1]];

    assert(Math.abs(oldVisualComp[0] - newVisualComp[0]) < 1e-6, 'Visual comp X changed!');
    assert(Math.abs(oldVisualComp[1] - newVisualComp[1]) < 1e-6, 'Visual comp Y changed!');
});

// Test 4: Flip Horizontal Visual Center Conservation
test('Flip Horizontal preserves layer visual center when anchor is off-center', () => {
    const bounds = { left: 0, top: 0, width: 200, height: 100 };
    const visualCenterLocal = [100, 50];
    const anchor = [0, 0]; // Anchor at top-left
    const pos = [500, 300];
    const scale = [100, 100];
    const rotDeg = 30;

    // Offset from anchor to visual center
    const centerOffset = [visualCenterLocal[0] - anchor[0], visualCenterLocal[1] - anchor[1]];
    const oldScaled = [centerOffset[0] * (scale[0] / 100), centerOffset[1] * (scale[1] / 100)];
    const oldParentVec = rotate2D(oldScaled, rotDeg);

    // Visual center in parent space before flip:
    const visualCenterBefore = [pos[0] + oldParentVec[0], pos[1] + oldParentVec[1]];

    // Flip horizontally: newScale = [-100, 100]
    const newScale = [-scale[0], scale[1]];
    const newScaled = [centerOffset[0] * (newScale[0] / 100), centerOffset[1] * (newScale[1] / 100)];
    const newParentVec = rotate2D(newScaled, rotDeg);

    // Compensate position: newPos = pos + oldParentVec - newParentVec
    const newPos = [pos[0] + oldParentVec[0] - newParentVec[0], pos[1] + oldParentVec[1] - newParentVec[1]];

    // Visual center after flip:
    const visualCenterAfter = [newPos[0] + newParentVec[0], newPos[1] + newParentVec[1]];

    assert(Math.abs(visualCenterBefore[0] - visualCenterAfter[0]) < 1e-6, 'Visual center X shifted during flip!');
    assert(Math.abs(visualCenterBefore[1] - visualCenterAfter[1]) < 1e-6, 'Visual center Y shifted during flip!');
});

// Test 5: Align Bounding Box Projection
test('Align Left correctly computes delta for rotated bounding box', () => {
    const compWidth = 1920;
    const compHeight = 1080;
    const bounds = { left: 0, top: 0, width: 200, height: 100 };
    const anchor = [100, 50]; // Center
    const pos = [960, 540];
    const rotDeg = 45;

    // 4 corners transformed
    const corners = [
        [bounds.left, bounds.top],
        [bounds.left + bounds.width, bounds.top],
        [bounds.left + bounds.width, bounds.top + bounds.height],
        [bounds.left, bounds.top + bounds.height]
    ];

    let minX = Infinity;
    for (let c of corners) {
        let dx = c[0] - anchor[0];
        let dy = c[1] - anchor[1];
        let rot = rotate2D([dx, dy], rotDeg);
        let compX = pos[0] + rot[0];
        if (compX < minX) minX = compX;
    }

    // Align left: deltaX = 0 - minX
    const deltaX = 0 - minX;
    const newPos = [pos[0] + deltaX, pos[1]];

    // Re-project corners with newPos
    let newMinX = Infinity;
    for (let c of corners) {
        let dx = c[0] - anchor[0];
        let dy = c[1] - anchor[1];
        let rot = rotate2D([dx, dy], rotDeg);
        let compX = newPos[0] + rot[0];
        if (compX < newMinX) newMinX = compX;
    }

    assert(Math.abs(newMinX - 0) < 1e-6, 'Rotated layer left boundary is not at 0!');
});

console.log(`\nAll ${passedTests} mathematical transform unit tests PASSED successfully!`);
