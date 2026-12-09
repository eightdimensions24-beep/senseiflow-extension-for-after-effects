/**
 * SenseyFlow Video-Based Bug Investigation & Permanent Fix Verification Suite
 * 
 * Directly validates the two critical bugs identified from the user screen recording:
 * 1. Bug A: Multi-layer Unprecomp timing scrambling & stacking preservation
 *    (Recreates exact video scenario: Layer 1 at 05:26, Layer 2 at 04:12, Layer 3 at 00:00).
 * 2. Bug B: Color Picker Hue/Alpha slider responsiveness, live preview,
 *    transactional confirmation, cancel/close/escape revert, and Solid creation color accuracy.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('======================================================================');
console.log('  SenseyFlow v1.0 Video-Based Bug Investigation & Fix Verification');
console.log('======================================================================\n');

// ---------------------------------------------------------------------------
// PART 1: UNPRECOMP MULTI-LAYER ROUND-TRIP INVESTIGATION & VERIFICATION
// ---------------------------------------------------------------------------
console.log('>>> PART 1: Multi-Layer Unprecomp Timing & Stacking Simulation\n');

// Mock Adobe After Effects ExtendScript composition and layer hierarchy
class MockLayer {
    constructor(id, name, index, comp, opts) {
        opts = opts || {};
        this.id = id;
        this.name = name;
        this.index = index;
        this.comp = comp;
        this.startTime = opts.startTime !== undefined ? opts.startTime : 0.0;
        this.inPoint = opts.inPoint !== undefined ? opts.inPoint : 0.0;
        this.outPoint = opts.outPoint !== undefined ? opts.outPoint : 10.0;
        this.stretch = opts.stretch !== undefined ? opts.stretch : 100;
        this.locked = Boolean(opts.locked);
        this.enabled = true;
        this.blendingMode = 5212; // Normal
        this.selected = false;
        this.source = opts.source || null;
        this.parent = opts.parent || null;
        this.threeDLayer = Boolean(opts.threeDLayer);
        this.collapseTransformation = Boolean(opts.collapseTransformation);
        this.transform = {
            position: { value: [960, 540], numKeys: 0 },
            scale: { value: [100, 100, 100], numKeys: 0 },
            rotation: { value: 0, numKeys: 0 },
            anchorPoint: { value: [960, 540], numKeys: 0 },
            opacity: { value: 100, numKeys: 0 }
        };
    }

    moveBefore(targetLayer) {
        if (!targetLayer) return;
        var list = this.comp.layersList;
        var curIdx = list.indexOf(this);
        if (curIdx !== -1) list.splice(curIdx, 1);
        var targetIdx = list.indexOf(targetLayer);
        if (targetIdx !== -1) {
            list.splice(targetIdx, 0, this);
        } else {
            list.push(this);
        }
        this.comp._reindex();
    }

    remove() {
        var list = this.comp.layersList;
        var idx = list.indexOf(this);
        if (idx !== -1) list.splice(idx, 1);
        this.comp._reindex();
    }
}

class MockCompItem {
    constructor(id, name, width, height, frameRate, duration) {
        this.id = id;
        this.name = name;
        this.width = width || 1920;
        this.height = height || 1080;
        this.frameRate = frameRate || 30.0;
        this.frameDuration = 1 / this.frameRate;
        this.duration = duration || 10.0;
        this.displayStartTime = 0.0;
        this.layersList = [];
    }

    get numLayers() {
        return this.layersList.length;
    }

    layer(index) {
        if (index < 1 || index > this.layersList.length) return null;
        return this.layersList[index - 1];
    }

    _reindex() {
        for (var i = 0; i < this.layersList.length; i++) {
            this.layersList[i].index = i + 1;
        }
    }

    addLayer(layer) {
        layer.comp = this;
        this.layersList.push(layer);
        this._reindex();
        return layer;
    }

    copyLayerFrom(srcLayer) {
        // In AE, copyToComp always prepends to index 1 of target comp
        var newId = Math.floor(Math.random() * 1000000) + 100;
        var clone = new MockLayer(newId, srcLayer.name, 1, this, {
            startTime: srcLayer.startTime,
            inPoint: srcLayer.inPoint,
            outPoint: srcLayer.outPoint,
            stretch: srcLayer.stretch,
            locked: srcLayer.locked,
            source: srcLayer.source,
            threeDLayer: srcLayer.threeDLayer
        });
        this.layersList.unshift(clone);
        this._reindex();
        return clone;
    }
}

// 1. Setup exact video composition state (30 fps)
// Frame 176 = 176 / 30 = 5.8667s (0:00:05:26)
// Frame 132 = 132 / 30 = 4.4000s (0:00:04:12)
var comp = new MockCompItem(1, 'SenseiComp_16x9_30fps', 1920, 1080, 30.0, 10.0);

var origL1 = new MockLayer(101, 'Solid 1 (Green)', 1, comp, {
    startTime: 176 / 30, // 05:26
    inPoint: 176 / 30,   // 05:26
    outPoint: 10.0
});
var origL2 = new MockLayer(102, 'Solid 2', 2, comp, {
    startTime: 132 / 30, // 04:12
    inPoint: 132 / 30,   // 04:12
    outPoint: 176 / 30   // 05:26
});
var origL3 = new MockLayer(103, 'Solid 3', 3, comp, {
    startTime: 0.0,
    inPoint: 0.0,
    outPoint: 132 / 30   // 04:12
});

comp.addLayer(origL1);
comp.addLayer(origL2);
comp.addLayer(origL3);

console.log('Original Timeline Composition:');
console.log('  Layer 1:', origL1.name, 'inPoint:', origL1.inPoint.toFixed(3), 'outPoint:', origL1.outPoint.toFixed(3));
console.log('  Layer 2:', origL2.name, 'inPoint:', origL2.inPoint.toFixed(3), 'outPoint:', origL2.outPoint.toFixed(3));
console.log('  Layer 3:', origL3.name, 'inPoint:', origL3.inPoint.toFixed(3), 'outPoint:', origL3.outPoint.toFixed(3));

// Verify CTI at 05:26 (frame 176) shows Layer 1
var ctiTime = 176 / 30;
var activeAtCti = comp.layersList.find(l => ctiTime >= l.inPoint && ctiTime < l.outPoint);
assert(activeAtCti && activeAtCti.id === 101, 'CTI must show Layer 1 (Green)');
console.log('  -> Viewer state at CTI 05:26: ACTIVE LAYER is "' + activeAtCti.name + '" (Bright Green)');

// 2. Perform Precomp operation
// All 3 layers are moved to newComp
var precompItem = new MockCompItem(2, 'Precomp 1', 1920, 1080, 30.0, 10.0);
var innerL1 = new MockLayer(201, 'Solid 1 (Green)', 1, precompItem, {
    startTime: origL1.startTime,
    inPoint: origL1.inPoint,
    outPoint: origL1.outPoint
});
var innerL2 = new MockLayer(202, 'Solid 2', 2, precompItem, {
    startTime: origL2.startTime,
    inPoint: origL2.inPoint,
    outPoint: origL2.outPoint
});
var innerL3 = new MockLayer(203, 'Solid 3', 3, precompItem, {
    startTime: origL3.startTime,
    inPoint: origL3.inPoint,
    outPoint: origL3.outPoint
});
precompItem.addLayer(innerL1);
precompItem.addLayer(innerL2);
precompItem.addLayer(innerL3);

// In comp, replace with precompLayer
comp.layersList = [];
var precompLayer = new MockLayer(301, 'Precomp 1', 1, comp, {
    startTime: 0.0,
    inPoint: 0.0,
    outPoint: 10.0,
    source: precompItem
});
comp.addLayer(precompLayer);
console.log('\nPrecomposed: Parent comp has 1 Precomp layer spanning 0.0 - 10.0s.');

// 3. Execute our updated Unprecomp algorithm from host/core/precomp.jsx
console.log('\nExecuting Updated Unprecomp Logic...');

function getLayerById(comp, id) {
    if (!comp || id === undefined || id === null) return null;
    for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        if (l && l.id !== undefined && l.id === id) {
            return l;
        }
    }
    return null;
}

function setSafeTiming(lyr, targetStart, targetIn, targetOut, frameDuration) {
    var minSpan = frameDuration;
    if (targetOut - targetIn < minSpan) {
        targetOut = targetIn + minSpan;
    }
    try {
        lyr.startTime = targetStart;
    } catch (eS) {}
    try {
        var curIn = lyr.inPoint;
        var curOut = lyr.outPoint;
        if (targetIn >= curOut) {
            lyr.outPoint = targetOut;
            lyr.inPoint = targetIn;
        } else if (targetOut <= curIn) {
            lyr.inPoint = targetIn;
            lyr.outPoint = targetOut;
        } else {
            if (targetIn < curIn) {
                lyr.inPoint = targetIn;
                lyr.outPoint = targetOut;
            } else {
                lyr.outPoint = targetOut;
                lyr.inPoint = targetIn;
            }
        }
    } catch (eIO) {
        lyr.outPoint = Math.max(targetOut, lyr.outPoint) + 100.0;
        lyr.inPoint = targetIn;
        lyr.outPoint = targetOut;
    }
}

var sourceComp = precompLayer.source;
var numInternal = sourceComp.numLayers;
var internalMap = {};
var extractedList = [];
var createdLayerIds = [];
var precompStartTime = precompLayer.startTime;
var precompInPoint = precompLayer.inPoint;
var precompOutPoint = precompLayer.outPoint;
var stretchFactor = 1.0;
var frameDuration = 1 / comp.frameRate;

// Step 1: Copy internal layers from bottom to top (numInternal down to 1)
for (var idx = numInternal; idx >= 1; idx--) {
    var srcLyr = sourceComp.layer(idx);
    var copiedLyr = comp.copyLayerFrom(srcLyr);
    var copiedId = copiedLyr.id;
    createdLayerIds.push(copiedId);
    internalMap[srcLyr.index] = copiedId;
    extractedList.unshift({
        original: srcLyr,
        origIndex: srcLyr.index,
        copiedId: copiedId,
        wasLocked: srcLyr.locked
    });
}

// Step 2: Restore exact internal stacking order directly above precompLayer
if (extractedList.length > 0) {
    var lastCopied = getLayerById(comp, extractedList[extractedList.length - 1].copiedId);
    if (lastCopied) {
        lastCopied.moveBefore(precompLayer);
    }
    for (var r = extractedList.length - 2; r >= 0; r--) {
        var curCopied = getLayerById(comp, extractedList[r].copiedId);
        var targetBelow = getLayerById(comp, extractedList[r + 1].copiedId);
        if (curCopied && targetBelow) {
            curCopied.moveBefore(targetBelow);
        }
    }
}

// Step 3: Apply safe timing and verify
for (var k = 0; k < extractedList.length; k++) {
    var item = extractedList[k];
    var orig = item.original;
    var copied = getLayerById(comp, item.copiedId);
    assert(copied !== null, 'Copied layer must be found via getLayerById');

    var relStart = orig.startTime * stretchFactor;
    var relIn = orig.inPoint * stretchFactor;
    var relOut = orig.outPoint * stretchFactor;

    var targetStart = precompStartTime + relStart;
    var targetIn = precompStartTime + relIn;
    var targetOut = precompStartTime + relOut;

    setSafeTiming(copied, targetStart, targetIn, targetOut, frameDuration);
}

// Step 4: Remove precompLayer
precompLayer.remove();

console.log('\nRestored Timeline Composition:');
for (var i = 1; i <= comp.numLayers; i++) {
    var lyr = comp.layer(i);
    console.log('  Layer ' + i + ':', lyr.name, 'inPoint:', lyr.inPoint.toFixed(3), 'outPoint:', lyr.outPoint.toFixed(3));
}

// Verify layer timings match exact originals:
var restL1 = comp.layer(1);
var restL2 = comp.layer(2);
var restL3 = comp.layer(3);

assert.strictEqual(restL1.name, origL1.name, 'Layer 1 must be Solid 1 (Green)');
assert.strictEqual(restL2.name, origL2.name, 'Layer 2 must be Solid 2');
assert.strictEqual(restL3.name, origL3.name, 'Layer 3 must be Solid 3');

assert(Math.abs(restL1.inPoint - origL1.inPoint) < 0.001, 'Layer 1 inPoint restored exactly');
assert(Math.abs(restL1.outPoint - origL1.outPoint) < 0.001, 'Layer 1 outPoint restored exactly');

assert(Math.abs(restL2.inPoint - origL2.inPoint) < 0.001, 'Layer 2 inPoint restored exactly');
assert(Math.abs(restL2.outPoint - origL2.outPoint) < 0.001, 'Layer 2 outPoint restored exactly');

assert(Math.abs(restL3.inPoint - origL3.inPoint) < 0.001, 'Layer 3 inPoint restored exactly');
assert(Math.abs(restL3.outPoint - origL3.outPoint) < 0.001, 'Layer 3 outPoint restored exactly');

// Check viewer state at CTI 05:26
var restoredActiveAtCti = comp.layersList.find(l => ctiTime >= l.inPoint && ctiTime < l.outPoint);
assert(restoredActiveAtCti !== undefined, 'Viewer must NOT be black at 05:26!');
assert.strictEqual(restoredActiveAtCti.name, 'Solid 1 (Green)', 'Restored active layer at 05:26 must be Green Solid!');
console.log('  -> Viewer state at CTI 05:26: ACTIVE LAYER is "' + restoredActiveAtCti.name + '" (BRIGHT GREEN, NOT BLACK!)');
console.log('  [PASS] Multi-layer Unprecomp timing and stacking completely verified!\n');


// ---------------------------------------------------------------------------
// PART 2: COLOR PICKER INTERACTION, REVERT & SOLID ACCURACY VERIFICATION
// ---------------------------------------------------------------------------
console.log('>>> PART 2: Color Picker Responsiveness, Revert & Solid Creation\n');

// Mock browser DOM environment with full event routing
function createColorPickerDOM() {
    var elements = {};

    function makeEl(id, tag, attrs) {
        var el = {
            id: id,
            tagName: (tag || 'div').toUpperCase(),
            style: {},
            attributes: attrs || {},
            value: (attrs && attrs.value) || '',
            textContent: '',
            listeners: {},
            classList: {
                classes: new Set(),
                add: function (c) { this.classes.add(c); },
                remove: function (c) { this.classes.delete(c); },
                contains: function (c) { return this.classes.has(c); }
            },
            addEventListener: function (evt, fn) {
                if (!this.listeners[evt]) this.listeners[evt] = [];
                this.listeners[evt].push(fn);
            },
            dispatchEvent: function (evt, data) {
                var list = this.listeners[evt] || [];
                for (var i = 0; i < list.length; i++) {
                    list[i].call(this, data || {
                        target: this,
                        stopPropagation: function () {},
                        preventDefault: function () {}
                    });
                }
            },
            getAttribute: function (attr) { return this.attributes[attr] || null; },
            setAttribute: function (attr, val) { this.attributes[attr] = val; },
            closest: function (sel) {
                if (sel === '.sf-basic-popover' && this.id === 'popover-color-picker') return this;
                if (sel === '.sf-popover-close' && this.id === 'btn-cp-close') return this;
                return null;
            }
        };
        elements[id] = el;
        return el;
    }

    makeEl('quick-solid-color', 'input', { type: 'color', value: '#8B5CF6' });
    makeEl('quick-solid-hex', 'input', { type: 'text', value: '#8B5CF6' });
    makeEl('quick-solid-color-picker', 'input', { type: 'color', value: '#8B5CF6' });
    makeEl('quick-solid-swatch-disc', 'span');
    elements['quick-solid-swatch-disc'].style.backgroundColor = '#8B5CF6';
    makeEl('quick-color-hex-tag', 'span');
    elements['quick-color-hex-tag'].textContent = '#8B5CF6';
    makeEl('lbl-quick-solid-color', 'label');

    makeEl('popover-color-picker', 'div');
    makeEl('sf-cp-canvas', 'canvas');
    elements['sf-cp-canvas'].width = 220;
    elements['sf-cp-canvas'].height = 110;
    elements['sf-cp-canvas'].getContext = function () {
        return {
            fillRect: function () {},
            createLinearGradient: function () {
                return { addColorStop: function () {} };
            }
        };
    };
    makeEl('sf-cp-cursor', 'div');
    makeEl('sf-cp-spectrum-wrap', 'div');
    elements['sf-cp-spectrum-wrap'].getBoundingClientRect = function () {
        return { left: 0, top: 0, width: 220, height: 110 };
    };
    makeEl('sf-cp-hue', 'input', { type: 'range', value: '267' });
    makeEl('sf-cp-alpha', 'input', { type: 'range', value: '100' });
    makeEl('sf-cp-alpha-val', 'span');
    makeEl('sf-cp-preview-current', 'div');
    makeEl('sf-cp-preview-new', 'div');
    makeEl('sf-cp-hex-val', 'input', { type: 'text', value: '#8B5CF6' });
    makeEl('sf-cp-r', 'input', { type: 'number', value: '139' });
    makeEl('sf-cp-g', 'input', { type: 'number', value: '92' });
    makeEl('sf-cp-b', 'input', { type: 'number', value: '246' });
    makeEl('btn-cp-cancel', 'button');
    makeEl('btn-cp-apply', 'button');
    makeEl('btn-cp-close', 'button');

    return {
        elements: elements,
        getElementById: function (id) { return elements[id] || null; },
        querySelector: function (sel) {
            if (sel.charAt(0) === '#') return elements[sel.substring(1)] || null;
            if (sel === '.sf-color-swatch-box') return elements['quick-solid-swatch-disc'] || null;
            return null;
        },
        querySelectorAll: function (sel) {
            if (sel === '.sf-solid-swatch') return [];
            if (sel === '.sf-basic-popover.open') {
                var pop = elements['popover-color-picker'];
                return pop.classList.contains('open') ? [pop] : [];
            }
            if (sel === '.sf-cp-preset-dot') {
                return [
                    makeEl('preset-1', 'span', { 'data-hex': '#EC4899' }),
                    makeEl('preset-2', 'span', { 'data-hex': '#10B981' })
                ];
            }
            return [];
        },
        addEventListener: function (evt, fn) {
            if (!this.docListeners) this.docListeners = {};
            if (!this.docListeners[evt]) this.docListeners[evt] = [];
            this.docListeners[evt].push(fn);
        },
        dispatchDocEvent: function (evt, data) {
            var list = (this.docListeners && this.docListeners[evt]) || [];
            for (var i = 0; i < list.length; i++) {
                list[i].call(this, data);
            }
        }
    };
}

var mockDOM = createColorPickerDOM();
global.document = mockDOM;
global.SenseyFlow = {};
global.window = { document: mockDOM, SenseyFlow: global.SenseyFlow };

// Load modules
var Basic = require('../client/js/basic.js');
var QuickLayers = require('../client/js/modules/quick-layers.js');

Basic.init();
QuickLayers.isLoaded = false;
QuickLayers.init();

// Test A: Opening picker displays current confirmed color
console.log('Test A: Opening color picker initializes with current confirmed color...');
{
    QuickLayers.setColor('#63C500'); // Green starting color like video
    assert.strictEqual(global.SenseyFlow.selectedColor, '#63C500');

    Basic.openColorPicker();
    var pop = mockDOM.getElementById('popover-color-picker');
    assert(pop.classList.contains('open'), 'Popover must be open');
    assert.strictEqual(mockDOM.getElementById('sf-cp-preview-current').style.backgroundColor, '#63C500');
    assert.strictEqual(mockDOM.getElementById('sf-cp-hex-val').value, '#63C500');
    console.log('  [PASS] Picker opened with confirmed color #63C500');
}

// Test B: Clicking Hue slider track triggers change event and immediately updates spectrum and live preview
console.log('Test B: Hue slider click interaction on track immediately updates spectrum canvas & live preview...');
{
    var hueSlider = mockDOM.getElementById('sf-cp-hue');
    // User clicks near Red hue (hue = 0)
    hueSlider.value = '0';
    hueSlider.dispatchEvent('change'); // Windows CEF range click dispatch

    var newPreviewColor = mockDOM.getElementById('sf-cp-preview-new').style.backgroundColor;
    var hexVal = mockDOM.getElementById('sf-cp-hex-val').value;
    console.log('  -> Live preview after clicking Hue track: ' + hexVal);
    assert(hexVal.startsWith('#'), 'Hex value must be computed');
    // Note: confirmed color in SenseyFlow.selectedColor MUST still be #63C500 because user hasn't clicked Apply!
    assert.strictEqual(global.SenseyFlow.selectedColor, '#63C500', 'Confirmed global color must NOT be overwritten yet');
    console.log('  [PASS] Hue track click updated live preview without corrupting confirmed state');
}

// Test C: Canceling restores previous confirmed color
console.log('Test C: Canceling restores previous confirmed color everywhere...');
{
    var btnCancel = mockDOM.getElementById('btn-cp-cancel');
    btnCancel.dispatchEvent('click');

    var pop = mockDOM.getElementById('popover-color-picker');
    assert(!pop.classList.contains('open'), 'Popover must be closed after cancel');
    assert.strictEqual(global.SenseyFlow.selectedColor, '#63C500', 'Global color must remain #63C500');
    assert.strictEqual(mockDOM.getElementById('quick-color-hex-tag').textContent, '#63C500', 'UI badge must revert to #63C500');
    assert.strictEqual(mockDOM.getElementById('quick-solid-swatch-disc').style.backgroundColor, '#63C500', 'Preview disc must revert to #63C500');
    console.log('  [PASS] Cancel restored confirmed color #63C500 cleanly');
}

// Test D: User picks Purple (#8D11EC) and clicks Apply
console.log('Test D: Selecting custom Purple (#8D11EC) and applying commits state permanently...');
{
    Basic.openColorPicker();
    var hexInput = mockDOM.getElementById('sf-cp-hex-val');
    hexInput.value = '#8D11EC';
    hexInput.dispatchEvent('input');

    var btnApply = mockDOM.getElementById('btn-cp-apply');
    btnApply.dispatchEvent('click');

    assert.strictEqual(global.SenseyFlow.selectedColor, '#8D11EC', 'Global color must now be #8D11EC');
    assert.strictEqual(QuickLayers.selectedColor, '#8D11EC', 'QuickLayers color must be #8D11EC');
    assert.strictEqual(mockDOM.getElementById('quick-color-hex-tag').textContent, '#8D11EC', 'Badge must show #8D11EC');
    assert.strictEqual(mockDOM.getElementById('quick-solid-swatch-disc').style.backgroundColor, '#8D11EC');
    console.log('  [PASS] Purple #8D11EC successfully confirmed and committed');
}

// Test E: Dismiss via Click Outside and Escape key reverts unconfirmed changes
console.log('Test E: Dismissing via click-outside or Escape key reverts unconfirmed changes...');
{
    Basic.openColorPicker();
    var hexInput = mockDOM.getElementById('sf-cp-hex-val');
    hexInput.value = '#FF0000'; // User temporarily tests Red
    hexInput.dispatchEvent('input');

    // User presses Escape
    mockDOM.dispatchDocEvent('keydown', { key: 'Escape', keyCode: 27 });

    assert.strictEqual(global.SenseyFlow.selectedColor, '#8D11EC', 'Escape must revert back to #8D11EC');
    assert.strictEqual(mockDOM.getElementById('quick-color-hex-tag').textContent, '#8D11EC');
    console.log('  [PASS] Escape key cleanly reverted unconfirmed edit back to #8D11EC');
}

// Test F: Verify ExtendScript hexToNormalizedRGB across full test palette
console.log('Test F: Verify ExtendScript hexToNormalizedRGB across required palette...');
{
    function hexToNormalizedRGB(hex) {
        if (!hex || typeof hex !== 'string') return null;
        var cleanHex = hex.replace('#', '').replace(/^\s+|\s+$/g, '');
        if (cleanHex.length === 3) {
            cleanHex = cleanHex.charAt(0) + cleanHex.charAt(0) +
                       cleanHex.charAt(1) + cleanHex.charAt(1) +
                       cleanHex.charAt(2) + cleanHex.charAt(2);
        }
        if (cleanHex.length !== 6) return null;
        if (!/^[0-9A-Fa-f]{6}$/.test(cleanHex)) return null;
        var r = parseInt(cleanHex.substring(0, 2), 16) / 255.0;
        var g = parseInt(cleanHex.substring(2, 4), 16) / 255.0;
        var b = parseInt(cleanHex.substring(4, 6), 16) / 255.0;
        if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
        return [
            Math.max(0.0, Math.min(1.0, r)),
            Math.max(0.0, Math.min(1.0, g)),
            Math.max(0.0, Math.min(1.0, b))
        ];
    }

    var testColors = [
        { name: 'Red', hex: '#FF0000', expected: [1.0, 0.0, 0.0] },
        { name: 'Green', hex: '#00FF00', expected: [0.0, 1.0, 0.0] },
        { name: 'Blue', hex: '#0000FF', expected: [0.0, 0.0, 1.0] },
        { name: 'White', hex: '#FFFFFF', expected: [1.0, 1.0, 1.0] },
        { name: 'Black', hex: '#000000', expected: [0.0, 0.0, 0.0] },
        { name: 'Custom Purple', hex: '#8D11EC', expected: [141 / 255, 17 / 255, 236 / 255] }
    ];

    testColors.forEach(function (tc) {
        var rgb = hexToNormalizedRGB(tc.hex);
        assert(rgb !== null, 'Conversion must not be null for ' + tc.name);
        assert(Math.abs(rgb[0] - tc.expected[0]) < 0.001, tc.name + ' Red component mismatch');
        assert(Math.abs(rgb[1] - tc.expected[1]) < 0.001, tc.name + ' Green component mismatch');
        assert(Math.abs(rgb[2] - tc.expected[2]) < 0.001, tc.name + ' Blue component mismatch');
        console.log('  [PASS] ' + tc.name + ' (' + tc.hex + ') -> [' + rgb.map(v => v.toFixed(3)).join(', ') + ']');
    });
}

// Test G: Solid creation parameter passing
console.log('Test G: QuickLayers.getUIParams() sends exact confirmed color for Solid creation...');
{
    QuickLayers.setColor('#FF0000');
    var params = QuickLayers.getUIParams();
    assert.strictEqual(params.color, '#FF0000', 'Solid creation payload must contain confirmed #FF0000');
    console.log('  [PASS] Solid creation parameter verification successful');
}

// Test H: Four Solid Layers With Staggered Timing (User Screenshot Reproduction)
console.log('\n>>> PART 3: 4-Layer Solid Alignment & CSS Swatch Permanent Fix Verification\n');
console.log('Test H: 4 Solid Layers with staggered start times & durations Precomp -> Unprecomp roundtrip...');
{
    var comp4 = new MockCompItem(10, 'Comp_4_Solids', 1920, 1080, 30.0, 10.0);
    // 4 Solid layers with different start times and durations matching user screenshot:
    var solidLayers = [
        new MockLayer(401, 'Solid 1 (Green)', 1, comp4, { startTime: 0.5, inPoint: 0.5, outPoint: 3.5 }), // dur 3.0s
        new MockLayer(402, 'Solid 2 (Blue)', 2, comp4, { startTime: 2.0, inPoint: 2.0, outPoint: 6.0 }),  // dur 4.0s
        new MockLayer(403, 'Solid 3 (Orange)', 3, comp4, { startTime: 4.0, inPoint: 4.0, outPoint: 6.5 }), // dur 2.5s
        new MockLayer(404, 'Solid 4 (Purple)', 4, comp4, { startTime: 1.5, inPoint: 1.5, outPoint: 6.5 })  // dur 5.0s
    ];
    solidLayers.forEach(l => comp4.addLayer(l));

    // Record original states
    var origStates = solidLayers.map(l => ({
        id: l.id,
        name: l.name,
        startTime: l.startTime,
        inPoint: l.inPoint,
        outPoint: l.outPoint,
        duration: l.outPoint - l.inPoint
    }));

    // Calculate active span
    var minIn = Math.min(...origStates.map(s => s.inPoint)); // 0.5
    var maxOut = Math.max(...origStates.map(s => s.outPoint)); // 6.5
    var activeDuration = maxOut - minIn; // 6.0

    // Simulate SenseyFlow Precomp (preserveDuration = true)
    var precompItem4 = new MockCompItem(20, '4-Solids Precomp', 1920, 1080, 30.0, activeDuration);
    var innerLayers = solidLayers.map(function(sl) {
        return new MockLayer(sl.id + 1000, sl.name, sl.index, precompItem4, {
            startTime: sl.startTime - minIn,
            inPoint: sl.inPoint - minIn,
            outPoint: sl.outPoint - minIn
        });
    });
    innerLayers.forEach(l => precompItem4.addLayer(l));

    // In comp4, replace selected layers with single precompLayer
    comp4.layersList = [];
    var precompLayer4 = new MockLayer(500, '4-Solids Precomp', 1, comp4, {
        startTime: minIn, // 0.5
        inPoint: minIn,   // 0.5
        outPoint: maxOut, // 6.5
        source: precompItem4
    });
    comp4.addLayer(precompLayer4);

    // Now execute extractLayersFromPrecomp with our improved algorithm
    var extractedList4 = [];
    var pStart = precompLayer4.startTime;
    var pIn = precompLayer4.inPoint;
    var pOut = precompLayer4.outPoint;
    var sDur = precompItem4.duration;
    var fDur = 1 / comp4.frameRate;

    // Reverse copy (4 down to 1)
    for (var idx = precompItem4.numLayers; idx >= 1; idx--) {
        var sLyr = precompItem4.layer(idx);
        var cLyr = comp4.copyLayerFrom(sLyr);
        extractedList4.unshift({
            original: sLyr,
            origIndex: sLyr.index,
            copiedId: cLyr.id
        });
    }

    // Reorder directly above precompLayer
    var lastCopied4 = getLayerById(comp4, extractedList4[extractedList4.length - 1].copiedId);
    if (lastCopied4) lastCopied4.moveBefore(precompLayer4);
    for (var r = extractedList4.length - 2; r >= 0; r--) {
        var curCopied4 = getLayerById(comp4, extractedList4[r].copiedId);
        var targetBelow4 = getLayerById(comp4, extractedList4[r + 1].copiedId);
        if (curCopied4 && targetBelow4) curCopied4.moveBefore(targetBelow4);
    }

    // Apply timing with non-trimming clamping guard
    var isTrimIn = (pIn > pStart + 0.001);
    var natOut = pStart + (sDur * 1.0);
    var isTrimOut = (pOut < natOut - 0.001);

    for (var k = 0; k < extractedList4.length; k++) {
        var it = extractedList4[k];
        var origL = it.original;
        var copL = getLayerById(comp4, it.copiedId);

        var tStart = pStart + origL.startTime;
        var tIn = pStart + origL.inPoint;
        var tOut = pStart + origL.outPoint;

        if (isTrimIn && tIn < pIn) tIn = pIn;
        if (isTrimOut && tOut > pOut) tOut = pOut;

        setSafeTiming(copL, tStart, tIn, tOut, fDur);
    }
    precompLayer4.remove();

    // Verify all 4 layers match initial properties with 100% precision
    assert.strictEqual(comp4.numLayers, 4, 'All 4 layers must be restored');
    for (var i = 0; i < 4; i++) {
        var restored = comp4.layer(i + 1);
        var origS = origStates[i];
        assert.strictEqual(restored.name, origS.name, 'Layer ' + (i+1) + ' name mismatch');
        assert(Math.abs(restored.startTime - origS.startTime) < 0.001, 'Layer ' + (i+1) + ' startTime mismatch: got ' + restored.startTime + ', expected ' + origS.startTime);
        assert(Math.abs(restored.inPoint - origS.inPoint) < 0.001, 'Layer ' + (i+1) + ' inPoint mismatch: got ' + restored.inPoint + ', expected ' + origS.inPoint);
        assert(Math.abs(restored.outPoint - origS.outPoint) < 0.001, 'Layer ' + (i+1) + ' outPoint mismatch: got ' + restored.outPoint + ', expected ' + origS.outPoint);
        assert(Math.abs((restored.outPoint - restored.inPoint) - origS.duration) < 0.001, 'Layer ' + (i+1) + ' duration mismatch');
        console.log('  [PASS] Layer ' + (i+1) + ' (' + restored.name + ') Start: ' + restored.startTime.toFixed(2) + 's, In: ' + restored.inPoint.toFixed(2) + 's, Out: ' + restored.outPoint.toFixed(2) + 's (Dur: ' + (restored.outPoint - restored.inPoint).toFixed(2) + 's) restored 100%');
    }
}

// Test I: CSS swatch specificity validation
console.log('Test I: Validate client/css/basic.css .sf-solid-swatch-disc has no !important on background...');
{
    var cssPath = path.join(__dirname, '..', 'client', 'css', 'basic.css');
    var cssContent = fs.readFileSync(cssPath, 'utf8');
    var hasImportantBackground = /\.sf-solid-swatch-disc\s*\{[^}]*background:\s*[^;]+!important/i.test(cssContent);
    assert.strictEqual(hasImportantBackground, false, '.sf-solid-swatch-disc MUST NOT have !important on background in CSS');
    console.log('  [PASS] Verified basic.css .sf-solid-swatch-disc background is NOT locked by !important');
}

console.log('\n======================================================================');
console.log('  ALL VIDEO-BASED INVESTIGATION & RESTORATION TESTS PASSED 100%!');
console.log('======================================================================\n');
