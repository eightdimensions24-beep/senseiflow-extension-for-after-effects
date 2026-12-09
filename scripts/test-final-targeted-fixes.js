/**
 * SenseyFlow v1.0 - Final Targeted Fix Pass Validation Test Suite
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');

function test(name, fn) {
    try {
        fn();
        console.log('  [PASS] ' + name);
    } catch (err) {
        console.error('  [FAIL] ' + name + ': ' + err.message);
        process.exit(1);
    }
}

console.log('\n=== Running SenseyFlow v1.0 Final Targeted Fixes Test Suite ===\n');

const qlJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/quick-layers.jsx'), 'utf8');
const tlJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/timeline-tools.jsx'), 'utf8');
const kfCoreJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/core/keyframes.jsx'), 'utf8');
const propCoreJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/core/properties.jsx'), 'utf8');
const easeJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/easing-tools.jsx'), 'utf8');
const kfToolsJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/keyframe-tools.jsx'), 'utf8');

const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
const basicCss = fs.readFileSync(path.join(ROOT_DIR, 'client/css/basic.css'), 'utf8');
const uiJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/ui.js'), 'utf8');
const timelineJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/timeline.js'), 'utf8');
const basicJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/basic.js'), 'utf8');

// 1. Normal Null vs Linked Null
test('Fix 1: Normal Null does NOT parent layers; only Linked Null mode parents layers', () => {
    assert(qlJsx.includes("var isLinkedMode = (nullMode === 'linked' || nullMode === 'parent');"), 'Must check isLinkedMode');
    assert(qlJsx.includes("if (isLinkedMode && context.hasSelection && context.layers.length > 0)"), 'Parenting must be guarded by isLinkedMode');
    assert(qlJsx.includes("executeNullLink"), 'Must have executeNullLink function');
    assert(qlJsx.includes("isInternalChild"), 'executeNullLink must preserve internal child hierarchy');
});

// 2. Sequence Direction Control
test('Fix 2: Sequence detects Shift modifier for First->Last and normal click for Last->First', () => {
    assert(uiJs.includes("shiftKey: Boolean(e.shiftKey)"), 'ui.js must pass shiftKey in action payload');
    assert(timelineJs.includes("params.shiftKey ? 'first-last' : 'last-first'"), 'timeline.js must sequence first-last on Shift and last-first on normal click');
    assert(indexHtml.includes('Click: Last → First, Shift+Click: First → Last'), 'index.html sequence button tooltip must explain directions');
});

// 3. Trim Left / Trim Right AE Logic
test('Fix 3: Trim Left and Trim Right properly handle CTI boundaries without zero/negative durations', () => {
    assert(tlJsx.includes("var trimmedCount = 0;"), 'trimmedCount variable must be declared inside executeTrimPlayhead');
    assert(tlJsx.includes("if (targetIn >= lyr.outPoint - 0.0001)"), 'Trim Left must adjust outPoint if CTI is past outPoint');
    assert(tlJsx.includes("if (targetOut <= lyr.inPoint + 0.0001)"), 'Trim Right must adjust inPoint if CTI is before inPoint');
    assert(tlJsx.includes("Math.max(fd, cti)"), 'Trim Right must prevent duration <= 0 when CTI <= 0');
});

// 4. Ripple Offset
test('Fix 4: Ripple Offset processes all timeline layers in active comp and ripples cumulatively', () => {
    assert(tlJsx.includes("editable.sort(function (a, b) {"), 'executeRippleMove must sort timeline layers');
    assert(tlJsx.includes("a.inPoint - b.inPoint"), 'executeRippleMove must sort by chronological inPoint timeline order');
    assert(tlJsx.includes("var shift = (i + 1) * delta;"), 'executeRippleMove must ripple cumulatively across sequence');
    assert(tlJsx.includes("comp.numLayers"), 'executeRippleMove must process all timeline layers in active comp');
});

// 5. Stagger + Offset Common Value Input
test('Fix 5: Single common timing input exists and is read by Stagger, Offset, and Ripple', () => {
    assert(indexHtml.includes('id="timeline-common-val"'), 'index.html must include common timing value input');
    assert(indexHtml.includes('id="timeline-common-unit"'), 'index.html must include common timing unit select');
    assert(timelineJs.includes("document.getElementById('timeline-common-val')"), 'timeline.js must read common timing value');
    assert(timelineJs.includes("document.getElementById('timeline-common-unit')"), 'timeline.js must read common timing unit');
    assert(basicJs.includes("initTimelineCommonInputs"), 'basic.js must sync common timing inputs with legacy controls');
    assert(basicCss.includes(".sf-timing-control-compact"), 'basic.css must contain styles for common timing control');
});

// 6. Separate Dimensions & Graph Editor
test('Fix 6: Keyframe inspection and Easing tools support separated X/Y/Z Position dimensions', () => {
    assert(kfCoreJsx.includes("tr.property('ADBE Position_0') || tr.property('X Position')"), 'keyframes.jsx must inspect ADBE Position_0 / X Position');
    assert(propCoreJsx.includes("case 'ADBE Position_0':"), 'properties.jsx must support ADBE Position_0');
    assert(easeJsx.includes("p.dimensionsSeparated && p.parentProperty"), 'easing-tools.jsx must inspect separated dimensions container');
    assert(kfToolsJsx.includes("tr.property('ADBE Position_0') || tr.property('X Position')"), 'keyframe-tools.jsx must support separated dimensions');
});

// 7. Quick Shape Options
test('Fix 7: Quick Shape dropdown includes native procedural Line, Triangle, Square, Rectangle, Circle', () => {
    assert(indexHtml.includes('id="quick-shape-type"'), 'index.html must include quick-shape-type select');
    assert(indexHtml.includes('value="line"'), 'quick-shape-type must include line option');
    assert(indexHtml.includes('value="triangle"'), 'quick-shape-type must include triangle option');
    assert(indexHtml.includes('value="square"'), 'quick-shape-type must include square option');
    assert(indexHtml.includes('value="rectangle"'), 'quick-shape-type must include rectangle option');
    assert(indexHtml.includes('value="circle"'), 'quick-shape-type must include circle option');
    assert(qlJsx.includes("'triangle': 'Triangle'"), 'quick-layers.jsx must map triangle shape name');
    assert(qlJsx.includes("shapeType === 'triangle'"), 'quick-layers.jsx must generate triangle vector geometry');
    assert(basicCss.includes(".sf-shape-combo-cell"), 'basic.css must include shape combo cell styles');
});

console.log('\nAll 7 final targeted fix validation tests PASSED!\n');
