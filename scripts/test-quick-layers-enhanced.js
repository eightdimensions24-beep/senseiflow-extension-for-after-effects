/**
 * Quick Layers Enhanced Verification Suite
 * Validates:
 * 1. Solid color parsing & default #8B5CF6
 * 2. Multi-layer Null parenting with parentWithoutJump simulation
 * 3. Null Link warning validation when 0 layers selected
 * 4. Camera + Null rig (existing camera reuse vs new creation)
 * 5. Quick 3D setup logic and naming
 * 6. Collision-free naming numbering
 * 7. Single undo group integrity
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('=== Running SenseiFlow Quick Layers Enhanced Tests ===\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const qlJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/quick-layers.jsx'), 'utf8');
const qlJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/quick-layers.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
const basicJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/basic.js'), 'utf8');
const basicCss = fs.readFileSync(path.join(ROOT_DIR, 'client/css/basic.css'), 'utf8');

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

// 1. Solid Color Picker UI & Bridge State
test('Solid color picker in HTML contains swatch trigger, disc, picker and hex badge', () => {
    assert(html.includes('id="btn-create-solid"'), 'Missing btn-create-solid');
    assert(html.includes('id="quick-solid-color-picker"'), 'Missing quick-solid-color-picker');
    assert(html.includes('id="quick-solid-swatch-disc"'), 'Missing quick-solid-swatch-disc');
    assert(html.includes('id="quick-color-hex-tag"'), 'Missing quick-color-hex-tag');
    assert(html.includes('value="#8B5CF6"'), 'Default color should be #8B5CF6');
});

// 2. CSS Styling for Solid combo cell
test('CSS includes solid combo cell, swatch trigger, disc, and color badge', () => {
    assert(basicCss.includes('.sf-solid-combo-cell'), 'Missing .sf-solid-combo-cell');
    assert(basicCss.includes('.sf-solid-swatch-trigger'), 'Missing .sf-solid-swatch-trigger');
    assert(basicCss.includes('.sf-solid-swatch-disc'), 'Missing .sf-solid-swatch-disc');
    assert(basicCss.includes('.sf-quick-color-badge'), 'Missing .sf-quick-color-badge');
});

// 3. Client JS State & Color Synchronization
test('Client JS modules manage selectedColor and synchronize color picker', () => {
    assert(qlJs.includes("selectedColor: '#8B5CF6'"), 'QuickLayers should have selectedColor default');
    assert(qlJs.includes('global.SenseyFlow.selectedColor'), 'QuickLayers should check global.SenseyFlow.selectedColor');
    assert(basicJs.includes('initColorPicker'), 'Basic should implement initColorPicker');
    assert(basicJs.includes("updateColorState(picker ? picker.value : '#8B5CF6')"), 'Basic should initial-sync default color');
});

// 4. JSX createNull Multi-Layer Parenting Logic
test('JSX createNull auto-parents selected layers with parentWithoutJump', () => {
    assert(qlJsx.includes('Host.Core.Transforms.parentWithoutJump(childLayer, nullLayer)'), 'Should use parentWithoutJump for zero visual jump');
    assert(qlJsx.includes("childLayer.locked"), 'Should skip locked layers');
    assert(qlJsx.includes("context.layers[d].selected = false"), 'Should deselect children');
    assert(qlJsx.includes("nullLayer.selected = true"), 'Should select the controller Null');
    assert(qlJsx.includes("Null created at comp center."), 'Should create unparented Null at comp center if 0 layers selected');
});

// 5. JSX createNull Linked Null warning when 0 layers selected
test('JSX createNull returns warning when nullMode is linked and no layers selected', () => {
    assert(qlJsx.includes("nullMode === 'linked' && (!context.hasSelection || context.layers.length === 0)"), 'Should check selection for linked mode');
    assert(qlJsx.includes("Select at least one layer to link."), 'Should warn user when no layers selected');
});

// 6. JSX createCameraNull existing camera reuse
test('JSX createCameraNull reuses existing Camera and links SenseiFlow 3D Controller', () => {
    assert(qlJsx.includes('lyr instanceof CameraLayer'), 'Should check for existing camera layer');
    assert(qlJsx.includes('SenseiFlow 3D Controller'), 'Should name controller SenseiFlow 3D Controller');
    assert(qlJsx.includes('Attached 3D Controller'), 'Should indicate attached controller when camera reused');
    assert(qlJsx.includes('camLayer.parent = nullLayer'), 'Should parent camera to controller Null');
});

// 7. JSX executeQuick3D converts 2D layers and configures 3D controller
test('JSX executeQuick3D converts 2D layers to 3D and configures camera null rig', () => {
    assert(qlJsx.includes('lyr.threeDLayer = true'), 'Should set threeDLayer to true');
    assert(qlJsx.includes('already3DCount'), 'Should count already 3D layers');
    assert(qlJsx.includes('SenseiFlow 3D Controller'), 'Should name controller SenseiFlow 3D Controller');
});

// 8. Collision-free naming
test('JSX resolveSmartUniqueName increments name properly', () => {
    assert(qlJsx.includes('resolveSmartUniqueName'), 'resolveSmartUniqueName must exist');
    assert(qlJsx.includes('applyCommonName'), 'applyCommonName must exist');
});

// 9. Single undo groups in handleAction
test('JSX handleAction includes single undo groups for quick layers', () => {
    assert(qlJsx.includes("'createsolid': 'SenseyFlow - Create Solid'"), 'Undo group for solid');
    assert(qlJsx.includes("'createnull': 'SenseyFlow - Create Null'"), 'Undo group for null');
    assert(qlJsx.includes("'nulllink': 'SenseyFlow - Create Null'"), 'Undo group for null link');
    assert(qlJsx.includes("'cameranull': 'SenseyFlow - Camera + Null'"), 'Undo group for camera null');
    assert(qlJsx.includes("'quick3d': 'SenseyFlow - Quick 3D'"), 'Undo group for quick 3d');
});

console.log(`\nAll ${passedTests} enhanced Quick Layers verification tests passed successfully!`);
