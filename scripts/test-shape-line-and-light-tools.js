/**
 * Verification test suite for Shape Line Crash Fix, Simplified Shape Dropdown,
 * and Light Type Selection feature.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
const qlJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/quick-layers.js'), 'utf8');
const qlJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/quick-layers.jsx'), 'utf8');
const compCss = fs.readFileSync(path.join(ROOT_DIR, 'client/css/components.css'), 'utf8');

console.log('=== Running Shape Line Crash Fix + Shape & Light Tools Test Suite ===\n');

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

// -------------------------------------------------------------
// Suite 1: Shape Line Crash Fix & Procedural Geometry
// -------------------------------------------------------------
console.log('--- Suite 1: Shape Line Crash Fix & Procedural Geometry ---');

test('Line: Uses ADBE Vector Shape - Group container (prevents fatal AE crash)', () => {
    assert(qlJsx.includes("linePathGroup = groupContents.addProperty('ADBE Vector Shape - Group');"), 
        'Line must add ADBE Vector Shape - Group to groupContents');
});

test('Line: Uses Shape() object with 2 endpoints, 0 tangents, and open path (closed = false)', () => {
    assert(qlJsx.includes('lineObj.vertices = [[-150, 0], [150, 0]];'), 'Line vertices must have 2 endpoints');
    assert(qlJsx.includes('lineObj.inTangents = [[0, 0], [0, 0]];'), 'Line inTangents must match vertex count');
    assert(qlJsx.includes('lineObj.outTangents = [[0, 0], [0, 0]];'), 'Line outTangents must match vertex count');
    assert(qlJsx.includes('lineObj.closed = false;'), 'Line path must be open (closed = false)');
});

test('Line: Adds visible stroke and avoids unwanted fill', () => {
    // Check line branch
    const lineBranchMatch = qlJsx.match(/shapeType === 'line'[\s\S]*?(?=else if|function)/);
    assert(lineBranchMatch, 'Line branch must exist in quick-layers.jsx');
    const lineBranch = lineBranchMatch[0];

    assert(lineBranch.includes("groupContents.addProperty('ADBE Vector Graphic - Stroke')"), 'Line must add Stroke');
    assert(lineBranch.includes("property('ADBE Vector Stroke Color')"), 'Line stroke must set color');
    assert(lineBranch.includes("property('ADBE Vector Stroke Width')"), 'Line stroke must set width');
    assert(!lineBranch.includes("groupContents.addProperty('ADBE Vector Graphic - Fill')"), 'Line must NOT add fill');
});

test('Line: Composition validation and safe error cleanup', () => {
    assert(qlJsx.includes("if (!comp || !(comp instanceof CompItem))"), 'createShapeLayer must check active comp');
    assert(qlJsx.includes("try { layer.remove(); } catch (eRem) {}"), 'Must clean up partial layer on error');
});

// -------------------------------------------------------------
// Suite 2: Simplified Shape Dropdown (Exactly 5 Options)
// -------------------------------------------------------------
console.log('\n--- Suite 2: Simplified Shape Dropdown (Exactly 5 Options) ---');

test('Dropdown: HTML contains exactly 5 options: Line, Triangle, Square, Rectangle, Circle', () => {
    const selectMatch = html.match(/<select id="quick-shape-type"[^>]*>([\s\S]*?)<\/select>/);
    assert(selectMatch, 'quick-shape-type select must exist');
    const selectContent = selectMatch[1];

    const options = [...selectContent.matchAll(/<option[^>]*value="([^"]+)"[^>]*>([^<]+)<\/option>/g)].map(m => ({
        value: m[1],
        label: m[2].trim()
    }));

    assert.strictEqual(options.length, 5, 'Must contain exactly 5 options');
    assert.strictEqual(options[0].value, 'line');
    assert.strictEqual(options[1].value, 'triangle');
    assert.strictEqual(options[2].value, 'square');
    assert.strictEqual(options[3].value, 'rectangle');
    assert.strictEqual(options[4].value, 'circle');
});

test('Triangle: Generates a valid closed three-point vector path with fill', () => {
    const triBranchMatch = qlJsx.match(/shapeType === 'triangle'[\s\S]*?(?=else if)/);
    assert(triBranchMatch, 'Triangle branch must exist');
    const triBranch = triBranchMatch[0];

    assert(triBranch.includes("groupContents.addProperty('ADBE Vector Shape - Group')"), 'Triangle must add vector shape group');
    assert(triBranch.includes('triObj.vertices = [[0, -100], [86.6, 50], [-86.6, 50]];'), 'Triangle must define 3 closed vertices');
    assert(triBranch.includes('triObj.closed = true;'), 'Triangle path must be closed');
    assert(triBranch.includes("groupContents.addProperty('ADBE Vector Graphic - Fill')"), 'Triangle must add fill');
});

test('Square: Generates a valid closed square (equal dimensions) with fill', () => {
    const sqBranchMatch = qlJsx.match(/shapeType === 'square'[\s\S]*?(?=else if)/);
    assert(sqBranchMatch, 'Square branch must exist');
    const sqBranch = sqBranchMatch[0];

    assert(sqBranch.includes("groupContents.addProperty('ADBE Vector Shape - Rect')"), 'Square must use Rect geometry');
    assert(sqBranch.includes('.setValue([200, 200])'), 'Square must have equal width and height');
    assert(sqBranch.includes("groupContents.addProperty('ADBE Vector Graphic - Fill')"), 'Square must add fill');
});

test('Rectangle & Circle: Generate valid native shapes with fill', () => {
    const rectBranchMatch = qlJsx.match(/shapeType === 'rect'[\s\S]*?(?=else if)/);
    assert(rectBranchMatch, 'Rectangle branch must exist');
    assert(rectBranchMatch[0].includes('.setValue([300, 200])'), 'Rectangle dimensions');

    const circBranchMatch = qlJsx.match(/shapeType === 'circle'[\s\S]*?(?=else if)/);
    assert(circBranchMatch, 'Circle branch must exist');
    assert(circBranchMatch[0].includes("groupContents.addProperty('ADBE Vector Shape - Ellipse')"), 'Circle must use Ellipse');
});

// -------------------------------------------------------------
// Suite 3: Light Type Selection
// -------------------------------------------------------------
console.log('\n--- Suite 3: Light Type Selection ---');

test('Light: Button preserved with original id, feature, action, styling', () => {
    assert(html.includes('id="btn-create-light"'), 'btn-create-light must exist');
    assert(html.includes('data-feature="quickLayers"'), 'btn-create-light must route to quickLayers');
    assert(html.includes('data-action="light"'), 'btn-create-light action must be light');
});

test('Light: Selector modal in index.html with Parallel, Spot, Point, Ambient, and Cancel', () => {
    assert(html.includes('id="light-type-modal"'), 'light-type-modal must exist');
    assert(html.includes('data-light-type="point"'), 'Must have point light button');
    assert(html.includes('data-light-type="spot"'), 'Must have spot light button');
    assert(html.includes('data-light-type="parallel"'), 'Must have parallel light button');
    assert(html.includes('data-light-type="ambient"'), 'Must have ambient light button');
    assert(html.includes('id="btn-cancel-light-modal"'), 'Must have cancel button');
    assert(html.includes('id="btn-close-light-modal"'), 'Must have close button');
});

test('Light: CSS styling includes compact dark purple selector card and grid', () => {
    assert(compCss.includes('.sf-light-selector-card'), 'components.css must style .sf-light-selector-card');
    assert(compCss.includes('.sf-light-grid'), 'components.css must style .sf-light-grid');
    assert(compCss.includes('.sf-light-opt-btn'), 'components.css must style .sf-light-opt-btn');
});

test('Light: Client JS opens selector modal and forwards selected lightType', () => {
    assert(qlJs.includes('openLightTypeSelector: function'), 'QuickLayers must implement openLightTypeSelector');
    assert(qlJs.includes('closeLightTypeSelector: function'), 'QuickLayers must implement closeLightTypeSelector');
    assert(qlJs.includes('bindLightModalControls: function'), 'QuickLayers must implement bindLightModalControls');
    assert(qlJs.includes("this.openLightTypeSelector(payload);"), 'Clicking light without type must open selector');
});

test('Light: ExtendScript maps all 4 standard light types using native LightType enum', () => {
    assert(qlJsx.includes('LightType.PARALLEL'), 'quick-layers.jsx must support LightType.PARALLEL');
    assert(qlJsx.includes('LightType.SPOT'), 'quick-layers.jsx must support LightType.SPOT');
    assert(qlJsx.includes('LightType.POINT'), 'quick-layers.jsx must support LightType.POINT');
    assert(qlJsx.includes('LightType.AMBIENT'), 'quick-layers.jsx must support LightType.AMBIENT');
    assert(qlJsx.includes('applyLightDefaults'), 'quick-layers.jsx must configure sensible light defaults');
});

console.log('\n====================================');
console.log(`RESULTS: ${passedTests}/${passedTests} tests passed. (Failures: 0)`);
console.log('====================================\n');
