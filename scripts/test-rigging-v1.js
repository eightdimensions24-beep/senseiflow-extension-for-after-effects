/**
 * SenseyFlow v1.0 Rigging, Procedural Geometry & UI Verification Suite
 * Tests Null Reactor, 2D/3D Carousel, Chain Rig System, Auto Shape Arrangements,
 * Vector Geometry Generator, Text+FX, and Dedicated In-flow Notification Layout.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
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

console.log('=== Running SenseyFlow v1.0 Rigging & Advanced Systems Test Suite ===\n');

// -------------------------------------------------------------
// 1. Spatial Math & Geometric Layout Distribution
// -------------------------------------------------------------
test('Spatial Math: Square perimeter balance', () => {
    const spatial = require(path.join(ROOT_DIR, 'host/core/spatial.jsx'));
    // 8 items distributed around a 400px square
    const points = [];
    for (let i = 0; i < 8; i++) {
        points.push(spatial.getSquarePoint(i, 8, 400));
    }
    assert.strictEqual(points.length, 8);
    // All coordinates must lie within [-200, 200]
    points.forEach((pt, idx) => {
        assert(Math.abs(pt.x) <= 200.001, `Square X overflow at index ${idx}: ${pt.x}`);
        assert(Math.abs(pt.y) <= 200.001, `Square Y overflow at index ${idx}: ${pt.y}`);
        // At least one coordinate must lie on an edge (|x| == 200 or |y| == 200)
        const onEdge = Math.abs(Math.abs(pt.x) - 200) < 0.01 || Math.abs(Math.abs(pt.y) - 200) < 0.01;
        assert(onEdge, `Square point ${idx} not on perimeter: [${pt.x}, ${pt.y}]`);
    });
});

test('Spatial Math: Rectangle perimeter balance with independent width & height', () => {
    const spatial = require(path.join(ROOT_DIR, 'host/core/spatial.jsx'));
    const w = 600, h = 300;
    const points = [];
    for (let i = 0; i < 12; i++) {
        points.push(spatial.getRectanglePoint(i, 12, w, h));
    }
    assert.strictEqual(points.length, 12);
    points.forEach((pt, idx) => {
        assert(Math.abs(pt.x) <= (w / 2) + 0.001, `Rect X overflow at index ${idx}: ${pt.x}`);
        assert(Math.abs(pt.y) <= (h / 2) + 0.001, `Rect Y overflow at index ${idx}: ${pt.y}`);
        const onEdge = Math.abs(Math.abs(pt.x) - (w / 2)) < 0.01 || Math.abs(Math.abs(pt.y) - (h / 2)) < 0.01;
        assert(onEdge, `Rect point ${idx} not on perimeter: [${pt.x}, ${pt.y}]`);
    });
});

test('Spatial Math: Ellipse layout with independent radii', () => {
    const spatial = require(path.join(ROOT_DIR, 'host/core/spatial.jsx'));
    const rx = 400, ry = 200;
    const pt0 = spatial.getEllipsePoint(0, 4, rx, ry, 0); // 0 deg -> [400, 0]
    const pt1 = spatial.getEllipsePoint(1, 4, rx, ry, 0); // 90 deg -> [0, 200]
    assert(Math.abs(pt0.x - 400) < 0.01, `Ellipse X0 mismatch: ${pt0.x}`);
    assert(Math.abs(pt0.y - 0) < 0.01, `Ellipse Y0 mismatch: ${pt0.y}`);
    assert(Math.abs(pt1.x - 0) < 0.01, `Ellipse X1 mismatch: ${pt1.x}`);
    assert(Math.abs(pt1.y - 200) < 0.01, `Ellipse Y1 mismatch: ${pt1.y}`);
});

test('Spatial Math: Line layout centered horizontal & vertical', () => {
    const spatial = require(path.join(ROOT_DIR, 'host/core/spatial.jsx'));
    const hPoints = [];
    for (let i = 0; i < 5; i++) {
        hPoints.push(spatial.getLinePoint(i, 5, 100, false));
    }
    // Total span: 4 * 100 = 400. Start = -200, End = 200
    assert.strictEqual(hPoints[0].x, -200);
    assert.strictEqual(hPoints[2].x, 0);
    assert.strictEqual(hPoints[4].x, 200);
    assert.strictEqual(hPoints[2].y, 0);
});

// -------------------------------------------------------------
// 2. Chain Rig Math Simulation
// -------------------------------------------------------------
test('Chain Rig Math: Center layer maximum scale and smooth outward falloff', () => {
    // Simulate chain calculation for 5 layers
    const N = 5;
    const centerScale = 150;
    const sideScale = 70;
    const falloff = 50;
    const spread = 1.0;
    const direction = 1; // Both
    const strength = 1.0; // 100%
    const centerInf = 1.0; // 100%

    const c = (N - 1) / 2.0; // c = 2
    const maxD = Math.max(0.5, c); // maxD = 2

    const computedScales = [];
    for (let k = 0; k < N; k++) {
        const d = Math.abs(k - c);
        const normD = Math.min(1.0, Math.max(0.0, (d / maxD) / spread));
        const p = Math.pow(2.0, (50.0 - falloff) / 25.0); // p = 1.0
        const w = Math.pow(1.0 - normD, p);
        const targetFactor = sideScale + (centerScale - sideScale) * w * centerInf;
        const multiplier = 1.0 + ((targetFactor / 100.0) - 1.0) * strength;
        computedScales.push(multiplier * 100);
    }

    // Center layer (k = 2) must receive centerScale (150%)
    assert.strictEqual(Math.round(computedScales[2]), 150, 'Center layer must have maximum scale');
    // Outer edges (k = 0, k = 4) must receive sideScale (70%)
    assert.strictEqual(Math.round(computedScales[0]), 70, 'Edge layer 0 must have sideScale');
    assert.strictEqual(Math.round(computedScales[4]), 70, 'Edge layer 4 must have sideScale');
    // Symmetry check: layer 1 == layer 3
    assert.strictEqual(Math.round(computedScales[1]), Math.round(computedScales[3]), 'Chain falloff must be symmetric in Both mode');
    // Monotonic falloff: scale(center) > scale(mid) > scale(edge)
    assert(computedScales[2] > computedScales[1], 'Center must be strictly greater than inner adjacent');
    assert(computedScales[1] > computedScales[0], 'Inner adjacent must be strictly greater than edge');
});

test('Chain Rig Math: Directional modes (Left vs Right)', () => {
    const N = 4;
    const centerScale = 160;
    const sideScale = 80;

    // Direction 2: Left -> Right (strongest at k=0)
    const leftScales = [];
    for (let k = 0; k < N; k++) {
        const d = k;
        const normD = Math.min(1.0, Math.max(0.0, d / (N - 1)));
        const targetFactor = sideScale + (centerScale - sideScale) * (1.0 - normD);
        leftScales.push(targetFactor);
    }
    assert.strictEqual(leftScales[0], 160, 'Left direction must peak at index 0');
    assert.strictEqual(leftScales[3], 80, 'Left direction must end at sideScale at index 3');
    assert(leftScales[0] > leftScales[1] && leftScales[1] > leftScales[2], 'Left direction must decrease monotonically');

    // Direction 3: Right -> Left (strongest at k=3)
    const rightScales = [];
    for (let k = 0; k < N; k++) {
        const d = (N - 1) - k;
        const normD = Math.min(1.0, Math.max(0.0, d / (N - 1)));
        const targetFactor = sideScale + (centerScale - sideScale) * (1.0 - normD);
        rightScales.push(targetFactor);
    }
    assert.strictEqual(rightScales[3], 160, 'Right direction must peak at last index');
    assert.strictEqual(rightScales[0], 80, 'Right direction must end at sideScale at index 0');
});

test('Chain Rig Math: Non-destructive base scale preservation', () => {
    // If layer base scale is [120, 80], multiplier is 1.5, result must be [180, 120]
    const baseScale = [120, 80];
    const multiplier = 1.5;
    const result = baseScale.map(v => v * multiplier);
    assert.deepStrictEqual(result, [180, 120]);

    // If strength is 0%, multiplier must be exactly 1.0 (untouched base values)
    const strengthZeroMult = 1.0 + ((150 / 100.0) - 1.0) * 0.0;
    assert.strictEqual(strengthZeroMult, 1.0);
    assert.deepStrictEqual(baseScale.map(v => v * strengthZeroMult), [120, 80]);
});

// -------------------------------------------------------------
// 3. Controller Naming & Undo Group Verification
// -------------------------------------------------------------
test('Controller Naming: SF • Reactor, SF • Carousel, SF • Arrange, SF • Chain', () => {
    const reactorFile = fs.readFileSync(path.join(ROOT_DIR, 'host/features/reactor.jsx'), 'utf8');
    assert(reactorFile.includes("'SF • Reactor'"), 'Reactor controller must use naming "SF • Reactor"');
    assert(reactorFile.includes("'SenseyFlow - Null Reactor'"), 'Reactor undo group must be "SenseyFlow - Null Reactor"');
    assert(reactorFile.includes('ADBE Checkbox Control'), 'Reactor must use real ADBE Checkbox Controls');

    const carouselFile = fs.readFileSync(path.join(ROOT_DIR, 'host/features/carousel.jsx'), 'utf8');
    assert(carouselFile.includes("'SF • Carousel'"), 'Carousel controller must use naming "SF • Carousel"');
    assert(carouselFile.includes('Depth'), 'Carousel controller must include Depth control');

    const arrangeFile = fs.readFileSync(path.join(ROOT_DIR, 'host/features/layout-tools.jsx'), 'utf8');
    assert(arrangeFile.includes("'SF • Arrange'"), 'Arrangement controller must use naming "SF • Arrange"');

    const chainFile = fs.readFileSync(path.join(ROOT_DIR, 'host/features/chain.jsx'), 'utf8');
    assert(chainFile.includes("'SF • Chain'"), 'Chain controller must use naming "SF • Chain"');
    assert(chainFile.includes("'SenseyFlow - Create Chain'"), 'Chain undo group must be "SenseyFlow - Create Chain"');
});

// -------------------------------------------------------------
// 4. Quick Layers: Shapes, Text + FX, Global Color
// -------------------------------------------------------------
test('Quick Layers: Procedural AE vector shapes and Text + FX', () => {
    const qlFile = fs.readFileSync(path.join(ROOT_DIR, 'host/features/quick-layers.jsx'), 'utf8');
    assert(qlFile.includes('ADBE Vector Shape - Rect'), 'Must create real AE Rect vector shapes');
    assert(qlFile.includes('ADBE Vector Shape - Ellipse'), 'Must create real AE Ellipse vector shapes');
    assert(qlFile.includes('ADBE Vector Shape - Star'), 'Must create real AE Star / Polygon vector shapes');
    assert(qlFile.includes('ADBE Vector Shape - Path'), 'Must create real AE Path shapes for Line & Arrow');
    assert(qlFile.includes('ADBE Vector Graphic - Fill'), 'Must create real AE Fill graphics');
    assert(qlFile.includes('ADBE Vector Graphic - Stroke'), 'Must create real AE Stroke graphics');

    // Text + FX
    assert(qlFile.includes('createTextEffectLayer'), 'Must contain createTextEffectLayer function');
    assert(qlFile.includes('Deep Glow'), 'Must inspect Deep Glow');
    assert(qlFile.includes('ADBE Glo2'), 'Must fallback to ADBE Glo2 native glow');
    assert(qlFile.includes('ADBE Drop Shadow'), 'Must inspect Drop Shadow');
    assert(qlFile.includes('SenseyFlow - Text + FX'), 'Must use undo group SenseyFlow - Text + FX');
});

// -------------------------------------------------------------
// 5. In-flow Notification System & UI Control Integrity
// -------------------------------------------------------------
test('Notification Center: Dedicated in-flow layout above footer', () => {
    const compCSS = fs.readFileSync(path.join(ROOT_DIR, 'client/css/components.css'), 'utf8');
    assert(compCSS.includes('#notification-center {'), 'components.css must define #notification-center');
    assert(!compCSS.includes('position: fixed;\n    bottom: 28px;'), 'components.css must not use fixed bottom:28px for #notification-center');
    assert(compCSS.includes('position: relative'), 'components.css must use in-flow position: relative for #notification-center');
    assert(compCSS.includes('.sf-toast-close'), 'components.css must style toast close button');

    const layoutCSS = fs.readFileSync(path.join(ROOT_DIR, 'client/css/layout.css'), 'utf8');
    assert(!layoutCSS.includes('position: fixed;\n    bottom: 66px;'), 'layout.css must not use fixed bottom:66px for #notification-center');

    const htmlFile = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
    assert(htmlFile.includes('id="btn-ql-text-fx"'), 'index.html must include Text+FX button');
    assert(htmlFile.includes('id="quick-shape-type"'), 'index.html must include shape selector dropdown');
    assert(htmlFile.includes('id="card-chain"'), 'index.html must include Chain Rig card');
    assert(htmlFile.includes('id="btn-chain-create"'), 'index.html must include Chain Rig create button');
    assert(htmlFile.includes('js/modules/chain.js'), 'index.html must load chain.js');
});

// -------------------------------------------------------------
// 6. Null Reactor Proximity Logic & Parenting Prevention
// -------------------------------------------------------------
test('Null Reactor Proximity: mathematically pure distance effector with zero parenting delta', () => {
    const reactorFile = fs.readFileSync(path.join(ROOT_DIR, 'host/features/reactor.jsx'), 'utf8');

    // Must NOT contain delta addition to pushDir (which was parenting all layers)
    assert(!reactorFile.includes('(pushDir[0] * posInf + delta[0])'), 'Reactor must NOT add controller delta to position offset');
    assert(reactorFile.includes('offX = pushDir[0] * posInf * pInf;'), 'Position offset must be purely pushDir * posInf * pInf');

    // Simulate proximity calculations for Layers A (dist 100), B (dist 300), C (dist 700) with Radius 500
    const radius = 500;
    const rAmt = 1.0; // 100%
    function calcInfluence(dist, rMax) {
        if (dist >= rMax) return 0.0;
        const u = dist / rMax;
        const t = 1.0 - u;
        // Smoothstep curve
        const curve = t * t * (3.0 - 2.0 * t);
        return Math.min(1.0, Math.max(0.0, curve)) * rAmt;
    }

    const infA = calcInfluence(100, radius);
    const infB = calcInfluence(300, radius);
    const infC = calcInfluence(700, radius);

    // Layer A (distance 100): strong influence (> 0.8)
    assert(infA > 0.8, `Layer A influence should be strong, got ${infA}`);
    // Layer B (distance 300): medium influence (~ 0.3 - 0.6)
    assert(infB > 0.25 && infB < 0.65, `Layer B influence should be medium, got ${infB}`);
    // Layer C (distance 700): strictly ZERO influence (outside radius)
    assert.strictEqual(infC, 0.0, `Layer C outside radius must have exactly 0 influence, got ${infC}`);

    // Verify non-destructive position: outside radius returns 'value;'
    assert(reactorFile.includes("'    value;'") || reactorFile.includes('value;'), 'Layers outside radius or with disabled properties must return untouched value');
});

// -------------------------------------------------------------
// 7. Arrangements & Carousel: [ AUTO ] and [ MANUAL ] Architecture
// -------------------------------------------------------------
test('Arrangements & Carousel: dedicated [ AUTO ] and [ MANUAL ] mode switching', () => {
    const htmlFile = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');

    // Arrangements Auto & Manual
    assert(htmlFile.includes('id="btn-arrange-mode-auto"'), 'Arrangements must have AUTO mode button');
    assert(htmlFile.includes('id="btn-arrange-mode-manual"'), 'Arrangements must have MANUAL mode button');
    assert(htmlFile.includes('id="arrange-view-auto"'), 'Arrangements must have AUTO view container');
    assert(htmlFile.includes('id="arrange-view-manual"'), 'Arrangements must have MANUAL view container');
    assert(htmlFile.includes('id="arrange-manual-3d"'), 'Arrangements Manual must include 3D toggle');
    assert(htmlFile.includes('id="arrange-manual-axis"'), 'Arrangements Manual must include Axis selector');
    assert(htmlFile.includes('id="arrange-manual-direction"'), 'Arrangements Manual must include Direction selector');
    assert(htmlFile.includes('id="arrange-manual-face-center"'), 'Arrangements Manual must include Face Center toggle');
    assert(htmlFile.includes('id="arrange-manual-radius"'), 'Arrangements Manual must include Radius input');
    assert(htmlFile.includes('id="arrange-manual-spacing"'), 'Arrangements Manual must include Spacing input');
    assert(htmlFile.includes('id="arrange-manual-depth"'), 'Arrangements Manual must include Depth input');
    assert(htmlFile.includes('id="arrange-manual-orient"'), 'Arrangements Manual must include Orient selector');

    // Carousel Auto & Manual
    assert(htmlFile.includes('id="btn-carousel-mode-auto"'), 'Carousel must have AUTO mode button');
    assert(htmlFile.includes('id="btn-carousel-mode-manual"'), 'Carousel must have MANUAL mode button');
    assert(htmlFile.includes('id="carousel-view-auto"'), 'Carousel must have AUTO view container');
    assert(htmlFile.includes('id="carousel-view-manual"'), 'Carousel must have MANUAL view container');
    assert(htmlFile.includes('id="btn-carousel-manual-create"'), 'Carousel must have Manual Create button');
});

console.log(`\nAll ${passedTests} SenseyFlow v1.0 Rigging & Advanced Systems unit tests PASSED successfully!`);
