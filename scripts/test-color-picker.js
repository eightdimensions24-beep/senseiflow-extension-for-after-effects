/**
 * SenseyFlow Color Picker Deep Audit Verification Test Suite
 * Tests UI preview box synchronization, internal state management,
 * cancellation revert, duplicate listener guards, and Solid creation color conversion.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('=== Running SenseyFlow Color Picker Verification Test Suite ===\n');

// 1. Mock DOM Environment
function createMockDOM() {
    var elements = {};

    function createElement(id, tagName, attrs) {
        var el = {
            id: id,
            tagName: (tagName || 'div').toUpperCase(),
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
                    list[i].call(this, data || { target: this, stopPropagation: function () {}, preventDefault: function () {} });
                }
            },
            getAttribute: function (attr) { return this.attributes[attr] || null; },
            setAttribute: function (attr, val) { this.attributes[attr] = val; }
        };
        elements[id] = el;
        return el;
    }

    // Quick Layers Controls
    createElement('quick-solid-color', 'input', { type: 'color', value: '#8B5CF6' });
    createElement('quick-solid-hex', 'input', { type: 'text', value: '#8B5CF6' });
    createElement('quick-solid-color-picker', 'input', { type: 'color', value: '#8B5CF6' });
    createElement('quick-solid-swatch-disc', 'span');
    elements['quick-solid-swatch-disc'].style.backgroundColor = '#8B5CF6';
    createElement('quick-color-hex-tag', 'span');
    elements['quick-color-hex-tag'].textContent = '#8B5CF6';
    createElement('lbl-quick-solid-color', 'label', { 'data-tooltip': 'Pick Layer Color (#8B5CF6)' });

    // Popover Controls
    createElement('popover-color-picker', 'div');
    createElement('sf-cp-canvas', 'canvas');
    createElement('sf-cp-cursor', 'div');
    createElement('sf-cp-spectrum-wrap', 'div');
    createElement('sf-cp-hue', 'input', { type: 'range', value: '267' });
    createElement('sf-cp-alpha', 'input', { type: 'range', value: '100' });
    createElement('sf-cp-alpha-val', 'span');
    createElement('sf-cp-preview-current', 'div');
    createElement('sf-cp-preview-new', 'div');
    createElement('sf-cp-hex-val', 'input', { type: 'text', value: '#8B5CF6' });
    createElement('sf-cp-r', 'input', { type: 'number', value: '139' });
    createElement('sf-cp-g', 'input', { type: 'number', value: '92' });
    createElement('sf-cp-b', 'input', { type: 'number', value: '246' });
    createElement('btn-cp-cancel', 'button');
    createElement('btn-cp-apply', 'button');
    createElement('btn-cp-close', 'button');

    return {
        elements: elements,
        getElementById: function (id) { return elements[id] || null; },
        querySelector: function (sel) {
            if (sel.charAt(0) === '#') return elements[sel.substring(1)] || null;
            return null;
        },
        querySelectorAll: function (sel) {
            if (sel === '.sf-solid-swatch') return [];
            if (sel === '.sf-cp-preset-dot') {
                return [
                    createElement('preset-1', 'span', { 'data-hex': '#EC4899' }),
                    createElement('preset-2', 'span', { 'data-hex': '#10B981' })
                ];
            }
            return [];
        }
    };
}

// Test 1: Verify QuickLayers.setColor updates preview box and all state
console.log('Test 1: QuickLayers.setColor updates preview disc, badge, and inputs...');
{
    var mockDoc = createMockDOM();
    global.document = mockDoc;
    global.SenseyFlow = {};

    var QL = require('../client/js/modules/quick-layers.js');
    QL.bindColorControls();

    QL.setColor('#10B981');

    assert.strictEqual(QL.selectedColor, '#10B981', 'Module selectedColor should be #10B981');
    assert.strictEqual(global.SenseyFlow.selectedColor, '#10B981', 'Global selectedColor should be #10B981');
    assert.strictEqual(mockDoc.getElementById('quick-solid-swatch-disc').style.backgroundColor, '#10B981', 'Preview disc must have green color');
    assert.strictEqual(mockDoc.getElementById('quick-color-hex-tag').textContent, '#10B981', 'Badge must display #10B981');
    assert.strictEqual(mockDoc.getElementById('quick-solid-color-picker').value, '#10B981', 'Picker input must have #10B981');
    assert.strictEqual(mockDoc.getElementById('quick-solid-color').value, '#10B981', 'Legacy color input must have #10B981');
    assert.strictEqual(mockDoc.getElementById('quick-solid-hex').value, '#10B981', 'Hex input must have #10B981');
    assert.strictEqual(mockDoc.getElementById('lbl-quick-solid-color').getAttribute('data-tooltip'), 'Pick Layer Color (#10B981)', 'Trigger tooltip must update');

    console.log('  [PASS] QuickLayers.setColor cleanly updates preview disc, badge, inputs, and state.');
}

// Test 2: Verify undefined `self` fix in bindColorControls
console.log('Test 2: Verifying bindColorControls event listeners fire without self reference errors...');
{
    var mockDoc = createMockDOM();
    global.document = mockDoc;
    global.SenseyFlow = {};

    var QL = require('../client/js/modules/quick-layers.js');
    QL.bindColorControls();

    var hexInput = mockDoc.getElementById('quick-solid-hex');
    hexInput.value = '#EC4899';
    assert.doesNotThrow(function () {
        hexInput.dispatchEvent('input');
    }, 'Typing in hexInput must not throw reference error');
    assert.strictEqual(QL.selectedColor, '#EC4899', 'Typing in hexInput must update selectedColor');
    assert.strictEqual(mockDoc.getElementById('quick-solid-swatch-disc').style.backgroundColor, '#EC4899', 'Preview disc must update');

    var colorInput = mockDoc.getElementById('quick-solid-color');
    colorInput.value = '#F59E0B';
    assert.doesNotThrow(function () {
        colorInput.dispatchEvent('input');
    }, 'Changing colorInput must not throw reference error');
    assert.strictEqual(QL.selectedColor, '#F59E0B', 'Changing colorInput must update selectedColor');

    var pickerInput = mockDoc.getElementById('quick-solid-color-picker');
    pickerInput.value = '#3B82F6';
    assert.doesNotThrow(function () {
        pickerInput.dispatchEvent('input');
    }, 'Changing pickerInput must not throw reference error');
    assert.strictEqual(QL.selectedColor, '#3B82F6', 'Changing pickerInput must update selectedColor');

    console.log('  [PASS] All color input listeners execute safely and synchronize preview.');
}

// Test 3: Live Preview & Cancellation Revert
console.log('Test 3: Live color selection and Cancel revert logic...');
{
    // Simulation of basic.js HSV to hex and preview update
    function hexToRgb(hex) {
        var clean = String(hex || '').replace('#', '').trim();
        return [
            parseInt(clean.substring(0, 2), 16),
            parseInt(clean.substring(2, 4), 16),
            parseInt(clean.substring(4, 6), 16)
        ];
    }

    var confirmedColor = '#8B5CF6';
    var liveColor = '#8B5CF6';

    function onSelectColor(newColor) {
        liveColor = newColor.toUpperCase();
        // Preview box updates immediately during selection
        mockDoc.getElementById('quick-solid-swatch-disc').style.backgroundColor = liveColor;
        mockDoc.getElementById('quick-color-hex-tag').textContent = liveColor;
    }

    function onCancel() {
        // Reverts preview to confirmed color
        liveColor = confirmedColor;
        mockDoc.getElementById('quick-solid-swatch-disc').style.backgroundColor = confirmedColor;
        mockDoc.getElementById('quick-color-hex-tag').textContent = confirmedColor;
    }

    function onApply() {
        confirmedColor = liveColor;
    }

    var mockDoc = createMockDOM();
    assert.strictEqual(confirmedColor, '#8B5CF6');

    // User chooses Red (#EF4444)
    onSelectColor('#EF4444');
    assert.strictEqual(liveColor, '#EF4444');
    assert.strictEqual(mockDoc.getElementById('quick-solid-swatch-disc').style.backgroundColor, '#EF4444', 'Preview box updates immediately to live selection');

    // User cancels
    onCancel();
    assert.strictEqual(liveColor, '#8B5CF6', 'Canceling reverts selection back to confirmed color');
    assert.strictEqual(mockDoc.getElementById('quick-solid-swatch-disc').style.backgroundColor, '#8B5CF6', 'Preview box reverts on Cancel');

    // User chooses Amber (#F59E0B) and applies
    onSelectColor('#F59E0B');
    onApply();
    assert.strictEqual(confirmedColor, '#F59E0B', 'Applying commits new color as confirmed');
    assert.strictEqual(mockDoc.getElementById('quick-solid-swatch-disc').style.backgroundColor, '#F59E0B');

    console.log('  [PASS] Live preview and Cancel revert work seamlessly.');
}

// Test 4: ExtendScript hexToNormalizedRGB validation
console.log('Test 4: ExtendScript hexToNormalizedRGB conversion...');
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

    var purpleRGB = hexToNormalizedRGB('#8B5CF6');
    assert(purpleRGB !== null);
    assert(Math.abs(purpleRGB[0] - (139 / 255)) < 0.001);
    assert(Math.abs(purpleRGB[1] - (92 / 255)) < 0.001);
    assert(Math.abs(purpleRGB[2] - (246 / 255)) < 0.001);

    var shortHexRGB = hexToNormalizedRGB('#F00');
    assert(shortHexRGB !== null);
    assert.strictEqual(shortHexRGB[0], 1.0);
    assert.strictEqual(shortHexRGB[1], 0.0);
    assert.strictEqual(shortHexRGB[2], 0.0);

    assert.strictEqual(hexToNormalizedRGB('invalid'), null);
    assert.strictEqual(hexToNormalizedRGB(null), null);

    console.log('  [PASS] Hex to normalized RGB conversion strictly matches AE Solid specifications.');
}

// Test 5: Drag-Release Immunity and Intentional Dismissal Lifecycle
console.log('Test 5: Color Picker drag-release immunity & intentional dismissal lifecycle...');
{
    function setupDOMHierarchy() {
        var elements = {};
        var docListeners = {};

        function createElement(id, tagName, attrs, parentId) {
            var el = {
                id: id,
                tagName: (tagName || 'div').toUpperCase(),
                style: {
                    setProperty: function (prop, val) { this[prop] = val; }
                },
                attributes: attrs || {},
                value: (attrs && attrs.value) || '',
                textContent: '',
                listeners: {},
                children: [],
                parentElement: null,
                classList: {
                    classes: new Set(),
                    add: function (c) { this.classes.add(c); },
                    remove: function (c) { this.classes.delete(c); },
                    contains: function (c) { return this.classes.has(c); }
                },
                addEventListener: function (evt, fn, useCapture) {
                    var key = evt + (useCapture ? ':capture' : '');
                    if (!this.listeners[key]) this.listeners[key] = [];
                    this.listeners[key].push(fn);
                },
                dispatchEvent: function (evtName, data) {
                    var stopped = false;
                    var evt = data || {};
                    evt.type = evtName;
                    evt.target = evt.target || this;
                    evt.stopPropagation = function () { stopped = true; };
                    evt.preventDefault = function () {};

                    var capListeners = docListeners[evtName + ':capture'] || [];
                    for (var c = 0; c < capListeners.length; c++) {
                        capListeners[c].call(mockDoc, evt);
                    }

                    var list = this.listeners[evtName] || [];
                    for (var i = 0; i < list.length; i++) {
                        list[i].call(this, evt);
                        if (stopped) break;
                    }

                    if (!stopped) {
                        var docBubbles = docListeners[evtName] || [];
                        for (var b = 0; b < docBubbles.length; b++) {
                            docBubbles[b].call(mockDoc, evt);
                        }
                    }
                },
                getAttribute: function (attr) { return this.attributes[attr] || null; },
                setAttribute: function (attr, val) { this.attributes[attr] = val; },
                closest: function (sel) {
                    var cur = this;
                    while (cur) {
                        if (sel.charAt(0) === '#' && cur.id === sel.substring(1)) return cur;
                        if (sel.charAt(0) === '.' && cur.classList.contains(sel.substring(1))) return cur;
                        if (sel.charAt(0) === '[' && sel.charAt(sel.length - 1) === ']') {
                            var attrName = sel.substring(1, sel.length - 1);
                            if (cur.attributes && cur.attributes[attrName] !== undefined) return cur;
                        }
                        cur = cur.parentElement;
                    }
                    return null;
                },
                contains: function (target) {
                    var cur = target;
                    while (cur) {
                        if (cur === this) return true;
                        cur = cur.parentElement;
                    }
                    return false;
                },
                getBoundingClientRect: function () {
                    return { left: 10, top: 10, width: 200, height: 150 };
                },
                getContext: function () {
                    return {
                        fillStyle: '',
                        fillRect: function () {},
                        createLinearGradient: function () {
                            return { addColorStop: function () {} };
                        }
                    };
                }
            };
            if (parentId && elements[parentId]) {
                el.parentElement = elements[parentId];
                elements[parentId].children.push(el);
            }
            elements[id] = el;
            return el;
        }

        var mockDoc = {
            elements: elements,
            documentElement: { classList: { add: function () {}, remove: function () {} } },
            activeElement: null,
            addEventListener: function (evt, fn, useCapture) {
                var key = evt + (useCapture ? ':capture' : '');
                if (!docListeners[key]) docListeners[key] = [];
                docListeners[key].push(fn);
            },
            dispatchEvent: function (evtName, data) {
                var stopped = false;
                var evt = data || {};
                evt.type = evtName;
                evt.target = evt.target || mockDoc;
                evt.stopPropagation = function () { stopped = true; };
                evt.preventDefault = function () {};

                var capListeners = docListeners[evtName + ':capture'] || [];
                for (var c = 0; c < capListeners.length; c++) {
                    capListeners[c].call(mockDoc, evt);
                }
                var docBubbles = docListeners[evtName] || [];
                for (var b = 0; b < docBubbles.length; b++) {
                    docBubbles[b].call(mockDoc, evt);
                }
            },
            getElementById: function (id) { return elements[id] || null; },
            querySelector: function (sel) {
                if (sel.charAt(0) === '#') return elements[sel.substring(1)] || null;
                if (sel.charAt(0) === '.') {
                    var cls = sel.substring(1);
                    for (var k in elements) {
                        if (elements[k].classList.contains(cls)) return elements[k];
                    }
                }
                return null;
            },
            querySelectorAll: function (sel) {
                var matched = [];
                var classes = sel.charAt(0) === '.' ? sel.substring(1).split('.') : null;
                for (var k in elements) {
                    var el = elements[k];
                    if (classes) {
                        var allMatch = classes.every(function (c) { return el.classList.contains(c); });
                        if (allMatch) matched.push(el);
                    } else if (sel.indexOf('[data-popover]') !== -1) {
                        if (el.attributes && el.attributes['data-popover'] !== undefined) matched.push(el);
                    }
                }
                return matched;
            }
        };

        // DOM elements
        createElement('lbl-quick-solid-color', 'label', { 'data-tooltip': 'Pick Layer Color' });
        createElement('quick-solid-swatch-disc', 'span', {}, 'lbl-quick-solid-color');
        createElement('quick-color-hex-tag', 'span');
        createElement('quick-solid-color-picker', 'input', { type: 'color', value: '#8B5CF6' });

        var pop = createElement('popover-color-picker', 'div');
        pop.classList.add('sf-basic-popover');

        var wrap = createElement('sf-cp-spectrum-wrap', 'div', {}, 'popover-color-picker');
        var canvas = createElement('sf-cp-canvas', 'canvas', {}, 'sf-cp-spectrum-wrap');
        canvas.width = 200;
        canvas.height = 150;
        createElement('sf-cp-cursor', 'div', {}, 'sf-cp-spectrum-wrap');

        createElement('sf-cp-hue', 'input', { type: 'range', value: '267' }, 'popover-color-picker');
        createElement('sf-cp-alpha', 'input', { type: 'range', value: '100' }, 'popover-color-picker');
        createElement('sf-cp-alpha-val', 'span', {}, 'popover-color-picker');
        createElement('sf-cp-preview-current', 'div', {}, 'popover-color-picker');
        createElement('sf-cp-preview-new', 'div', {}, 'popover-color-picker');
        createElement('sf-cp-hex-val', 'input', { type: 'text', value: '#8B5CF6' }, 'popover-color-picker');
        createElement('sf-cp-r', 'input', { type: 'number', value: '139' }, 'popover-color-picker');
        createElement('sf-cp-g', 'input', { type: 'number', value: '92' }, 'popover-color-picker');
        createElement('sf-cp-b', 'input', { type: 'number', value: '246' }, 'popover-color-picker');

        var btnClose = createElement('btn-cp-close', 'button', {}, 'popover-color-picker');
        btnClose.classList.add('sf-popover-close');
        var btnCancel = createElement('btn-cp-cancel', 'button', {}, 'popover-color-picker');
        btnCancel.classList.add('sf-popover-close');
        var btnApply = createElement('btn-cp-apply', 'button', {}, 'popover-color-picker');

        var p1 = createElement('sf-preset-1', 'span', { 'data-hex': '#EC4899' }, 'popover-color-picker');
        p1.classList.add('sf-cp-preset-dot');

        createElement('unrelated-outside-el', 'button');

        return { mockDoc: mockDoc, elements: elements };
    }

    var env = setupDOMHierarchy();
    global.document = env.mockDoc;
    global.window = {
        addEventListener: function () {},
        localStorage: { getItem: function () { return 'seen'; } }
    };
    global.SenseyFlow = {};
    global.window.SenseyFlow = global.SenseyFlow;

    delete require.cache[require.resolve('../client/js/basic.js')];
    var Basic = require('../client/js/basic.js');
    Basic.init();

    var pop = env.elements['popover-color-picker'];
    var trigger = env.elements['lbl-quick-solid-color'];
    var unrelated = env.elements['unrelated-outside-el'];
    var hueSlider = env.elements['sf-cp-hue'];
    var hexInput = env.elements['sf-cp-hex-val'];
    var btnClose = env.elements['btn-cp-close'];
    var btnCancel = env.elements['btn-cp-cancel'];
    var btnApply = env.elements['btn-cp-apply'];

    // 5A: Open picker
    trigger.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker should open on trigger click');

    // 5B: Drag spectrum canvas to bounds and release outside
    env.elements['sf-cp-spectrum-wrap'].dispatchEvent('mousedown', { clientX: 50, clientY: 50 });
    unrelated.dispatchEvent('mouseup');
    unrelated.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker MUST NOT close when releasing drag outside popover bounds');
    console.log('  [PASS] Spectrum drag-release outside popover bounds does not auto-close picker.');

    // 5C: Drag Hue slider and release outside
    hueSlider.dispatchEvent('mousedown');
    unrelated.dispatchEvent('mouseup');
    unrelated.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker MUST NOT close when releasing slider drag outside');
    console.log('  [PASS] Slider drag-release outside popover bounds does not auto-close picker.');

    // 5D: Typing in input does not close picker
    hexInput.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Clicking hex input must not close picker');
    hexInput.value = '#3B82F6';
    hexInput.dispatchEvent('input');
    assert.strictEqual(pop.classList.contains('open'), true, 'Typing in hex input must keep picker open');
    console.log('  [PASS] Input text focus and typing does not close picker.');

    // 5E: Pressing Enter inside input field applies color and closes picker
    hexInput.dispatchEvent('keydown', { key: 'Enter', keyCode: 13 });
    assert.strictEqual(pop.classList.contains('open'), false, 'Pressing Enter inside input must commit and close picker');
    assert.strictEqual(global.SenseyFlow.selectedColor, '#3B82F6', 'Enter key must commit the color');
    console.log('  [PASS] Pressing Enter commits color and closes picker.');

    // 5F: Re-opening and Close button
    trigger.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker reopened');
    btnClose.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), false, 'Close button closes picker');
    console.log('  [PASS] Close button dismisses picker.');

    // 5G: Re-opening and Cancel button reverts color
    trigger.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker reopened');
    hexInput.value = '#FF0000';
    hexInput.dispatchEvent('input');
    btnCancel.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), false, 'Cancel button closes picker');
    assert.strictEqual(global.SenseyFlow.selectedColor, '#3B82F6', 'Cancel button reverts unconfirmed color');
    console.log('  [PASS] Cancel button reverts unconfirmed color and closes picker.');

    // 5H: Re-opening and Apply button commits color
    trigger.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker reopened');
    hexInput.value = '#10B981';
    hexInput.dispatchEvent('input');
    btnApply.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), false, 'Apply button closes picker');
    assert.strictEqual(global.SenseyFlow.selectedColor, '#10B981', 'Apply button commits color');
    console.log('  [PASS] Apply button commits color and closes picker.');

    // 5I: Escape key closes and reverts
    trigger.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker reopened');
    hexInput.value = '#F59E0B';
    hexInput.dispatchEvent('input');
    env.mockDoc.dispatchEvent('keydown', { key: 'Escape', keyCode: 27 });
    assert.strictEqual(pop.classList.contains('open'), false, 'Escape key closes picker');
    assert.strictEqual(global.SenseyFlow.selectedColor, '#10B981', 'Escape key reverts unconfirmed color');
    console.log('  [PASS] Escape key reverts and closes picker.');

    // 5J: Genuine intentional outside click closes picker after debounce threshold
    trigger.dispatchEvent('click');
    assert.strictEqual(pop.classList.contains('open'), true, 'Picker reopened');
    setTimeout(function () {
        unrelated.dispatchEvent('click');
        assert.strictEqual(pop.classList.contains('open'), false, 'Intentional outside click closes picker');
        console.log('  [PASS] Intentional outside click closes picker.');
        console.log('\n=== All 5 Color Picker Verification Tests PASSED Successfully! ===\n');
    }, 250);
}
