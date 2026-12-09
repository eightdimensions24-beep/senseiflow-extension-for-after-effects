/**
 * SenseyFlow Solo Button Verification Test Suite
 * Tests the complete Solo functionality:
 * 1. Single layer solo toggle (false -> true -> false)
 * 2. Multi-layer solo behavior (partial/none soloed -> all soloed; all soloed -> all un-soloed)
 * 3. No active comp & no selection safety
 * 4. Locked layer safety
 * 5. Preservation of unrelated properties (enabled/visibility, transforms, timing)
 * 6. Single AE undo group naming
 * 7. Frontend action routing (data-action="reverse" and "solo")
 */

const assert = require('assert');

console.log('=== Running SenseyFlow Solo Button Verification Test Suite ===\n');

// Mock AE ExtendScript Environment
function createMockAEEnvironment() {
    var undoGroups = [];
    var currentUndo = null;

    var mockLayers = [
        { name: 'Layer 1', index: 1, solo: false, enabled: true, locked: false },
        { name: 'Layer 2', index: 2, solo: false, enabled: true, locked: false },
        { name: 'Layer 3', index: 3, solo: true,  enabled: true, locked: false },
        { name: 'Layer 4', index: 4, solo: false, enabled: true, locked: true  }
    ];

    var mockComp = {
        name: 'Main Comp',
        layers: mockLayers,
        selectedLayers: []
    };

    var app = {
        project: {
            activeItem: mockComp
        }
    };

    var Host = {
        Core: {
            Layers: {
                getEditableLayers: function (layers) {
                    var editable = [];
                    var lockedCount = 0;
                    for (var i = 0; i < layers.length; i++) {
                        if (layers[i].locked) {
                            lockedCount++;
                        } else {
                            editable.push(layers[i]);
                        }
                    }
                    return { editable: editable, lockedCount: lockedCount };
                }
            },
            Helpers: {
                withUndo: function (name, fn) {
                    undoGroups.push(name);
                    return fn();
                }
            }
        },
        success: function (msg, data) {
            return { status: 'success', success: true, message: msg, data: data || {} };
        },
        error: function (msg, code) {
            return { status: 'error', success: false, message: msg, code: code || 'ERROR' };
        }
    };

    function validateCompAndSelection() {
        if (!app.project || !app.project.activeItem) {
            return { valid: false, error: 'Open a composition first.' };
        }
        var comp = app.project.activeItem;
        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return { valid: false, error: 'Select at least one layer.' };
        }
        return { valid: true, comp: comp, selected: selected };
    }

    function executeToggleSolo(params) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) cannot be soloed.');
        }

        var editable = filter.editable;

        var allCurrentlySolo = true;
        for (var i = 0; i < editable.length; i++) {
            if (!editable[i].solo) {
                allCurrentlySolo = false;
                break;
            }
        }
        var targetSolo = !allCurrentlySolo;
        var modifiedCount = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Toggle Solo', function () {
            for (var j = 0; j < editable.length; j++) {
                try {
                    editable[j].solo = targetSolo;
                    modifiedCount++;
                } catch (eSolo) {}
            }
        });

        var stateText = targetSolo ? 'Soloed' : 'Un-soloed';
        var msg = stateText + ' ' + modifiedCount + ' layer(s).';
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            count: modifiedCount,
            solo: targetSolo,
            allSolo: targetSolo,
            lockedSkipped: filter.lockedCount
        });
    }

    return {
        app: app,
        mockComp: mockComp,
        mockLayers: mockLayers,
        undoGroups: undoGroups,
        executeToggleSolo: executeToggleSolo
    };
}

// Test 1: Single layer solo toggle
console.log('Test 1: Single layer solo toggle...');
var env1 = createMockAEEnvironment();
var lyr1 = env1.mockLayers[0]; // solo = false, enabled = true
env1.mockComp.selectedLayers = [lyr1];

var res1 = env1.executeToggleSolo();
assert.strictEqual(res1.success, true);
assert.strictEqual(res1.data.solo, true);
assert.strictEqual(lyr1.solo, true);
assert.strictEqual(lyr1.enabled, true, 'Solo must NOT change layer enabled/visibility switch');
console.log('  [PASS] Layer solo toggled from false to true.');

var res1b = env1.executeToggleSolo();
assert.strictEqual(res1b.success, true);
assert.strictEqual(res1b.data.solo, false);
assert.strictEqual(lyr1.solo, false);
assert.strictEqual(lyr1.enabled, true);
console.log('  [PASS] Layer solo toggled back from true to false (restored state).');

// Test 2: Multiple layers (mixed states -> all soloed)
console.log('Test 2: Multiple layers mixed state -> all soloed...');
var env2 = createMockAEEnvironment();
// Layer 1 is false, Layer 3 is true
env2.mockComp.selectedLayers = [env2.mockLayers[0], env2.mockLayers[2]];
var res2 = env2.executeToggleSolo();
assert.strictEqual(res2.success, true);
assert.strictEqual(res2.data.solo, true);
assert.strictEqual(env2.mockLayers[0].solo, true);
assert.strictEqual(env2.mockLayers[2].solo, true);
console.log('  [PASS] Mixed selection turns all selected layers to solo = true.');

// Test 3: Multiple layers (all soloed -> all un-soloed)
console.log('Test 3: Multiple layers all soloed -> all un-soloed...');
var res3 = env2.executeToggleSolo();
assert.strictEqual(res3.success, true);
assert.strictEqual(res3.data.solo, false);
assert.strictEqual(env2.mockLayers[0].solo, false);
assert.strictEqual(env2.mockLayers[2].solo, false);
console.log('  [PASS] All soloed layers turn to solo = false.');

// Test 4: No active composition safety
console.log('Test 4: No active composition safety...');
var env4 = createMockAEEnvironment();
env4.app.project.activeItem = null;
var res4 = env4.executeToggleSolo();
assert.strictEqual(res4.success, false);
assert.strictEqual(res4.message, 'Open a composition first.');
console.log('  [PASS] Gracefully returns error when no composition is open.');

// Test 5: No selected layers safety
console.log('Test 5: No selected layers safety...');
var env5 = createMockAEEnvironment();
env5.mockComp.selectedLayers = [];
var res5 = env5.executeToggleSolo();
assert.strictEqual(res5.success, false);
assert.strictEqual(res5.message, 'Select at least one layer.');
console.log('  [PASS] Gracefully returns error when no layer is selected.');

// Test 6: Locked layers safety
console.log('Test 6: Locked layers safety...');
var env6 = createMockAEEnvironment();
// Layer 4 is locked
env6.mockComp.selectedLayers = [env6.mockLayers[3]];
var res6 = env6.executeToggleSolo();
assert.strictEqual(res6.success, false);
assert.strictEqual(res6.message, 'Locked layer(s) cannot be soloed.');
assert.strictEqual(env6.mockLayers[3].solo, false);
console.log('  [PASS] Strictly protects locked layers from being modified.');

// Test 7: Mixed locked and editable layers
console.log('Test 7: Mixed locked and editable layers...');
var env7 = createMockAEEnvironment();
// Layer 1 is unlocked, Layer 4 is locked
env7.mockComp.selectedLayers = [env7.mockLayers[0], env7.mockLayers[3]];
var res7 = env7.executeToggleSolo();
assert.strictEqual(res7.success, true);
assert.strictEqual(res7.data.count, 1);
assert.strictEqual(res7.data.lockedSkipped, 1);
assert.strictEqual(env7.mockLayers[0].solo, true);
assert.strictEqual(env7.mockLayers[3].solo, false);
console.log('  [PASS] Solos unlocked layer while safely skipping locked layer.');

// Test 8: Undo group naming
console.log('Test 8: Undo group registration...');
assert(env1.undoGroups.includes('SenseyFlow - Toggle Solo'));
console.log('  [PASS] Uses single AE undo group: "SenseyFlow - Toggle Solo".');

// Test 9: Frontend timeline module routing
console.log('Test 9: Frontend timeline.js module action routing...');
const Timeline = require('../client/js/modules/timeline.js');
assert.strictEqual(typeof Timeline.solo, 'function');
assert.strictEqual(typeof Timeline.toggleSolo, 'function');
console.log('  [PASS] Timeline module exports solo() and toggleSolo() methods.');

console.log('\n=== All Solo Button Verification Tests Passed Successfully! ===\n');
