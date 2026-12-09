/**
 * SenseyFlow Feature Router - Chain Rig System
 * @module SenseyFlowHost.Features.Chain
 * 
 * SENSEIFLOW v1.0 — ADVANCED CHAIN RIGGING SYSTEM
 * Procedural scale falloff chain controller:
 * - Determines center / middle layer with strongest influence.
 * - Smoothly propagates scale falloff outward along the chain.
 * - Central Controller Null: "SF • Chain" positioned at the true visual center of selected layers.
 * - Keyframeable controls on controller Null:
 *     - Enable Chain (Checkbox)
 *     - Center Scale (Slider, default: 150%)
 *     - Side Scale (Slider, default: 70%)
 *     - Falloff (Slider, default: 50)
 *     - Spread (Slider, default: 1.0)
 *     - Direction (Slider, 1: Both, 2: Left, 3: Right)
 *     - Strength (Slider, default: 100%)
 *     - Center Influence (Slider, default: 100%)
 * - 100% Non-destructive: expressions modulate relative to original transform 'value'.
 * - Preserves layer structure, hierarchy, effects, and timing.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    var Spatial = Host.Core && Host.Core.Spatial;

    /**
     * Add or retrieve an existing Slider Control on a layer
     */
    function addSliderControl(layer, effectName, defaultValue) {
        var effectsGroup = layer.property('ADBE Effect Parade');
        if (!effectsGroup) return null;

        var existingEffect = null;
        for (var i = 1; i <= effectsGroup.numProperties; i++) {
            var eff = effectsGroup.property(i);
            if (eff.name === effectName && eff.matchName === 'ADBE Slider Control') {
                existingEffect = eff;
                break;
            }
        }

        if (!existingEffect) {
            existingEffect = effectsGroup.addProperty('ADBE Slider Control');
            existingEffect.name = effectName;
        }

        var sliderProp = existingEffect.property('ADBE Slider Control-0001');
        if (sliderProp && defaultValue !== undefined) {
            sliderProp.setValue(defaultValue);
        }
        return sliderProp;
    }

    /**
     * Add or retrieve an existing Checkbox Control on a layer
     */
    function addCheckboxControl(layer, effectName, defaultValue) {
        var effectsGroup = layer.property('ADBE Effect Parade');
        if (!effectsGroup) return null;

        var existingEffect = null;
        for (var i = 1; i <= effectsGroup.numProperties; i++) {
            var eff = effectsGroup.property(i);
            if (eff.name === effectName && eff.matchName === 'ADBE Checkbox Control') {
                existingEffect = eff;
                break;
            }
        }

        if (!existingEffect) {
            existingEffect = effectsGroup.addProperty('ADBE Checkbox Control');
            existingEffect.name = effectName;
        }

        var cbProp = existingEffect.property('ADBE Checkbox Control-0001');
        if (cbProp && defaultValue !== undefined) {
            cbProp.setValue(defaultValue ? 1 : 0);
        }
        return cbProp;
    }

    /**
     * Resolve collision-free unique name in comp
     */
    function resolveUniqueName(comp, baseName) {
        if (!comp || comp.numLayers === 0) return baseName;
        var exists = false;
        var maxIndex = 1;
        var escaped = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var pattern = new RegExp('^' + escaped + '(?:\\s+(\\d+))?$', 'i');

        for (var i = 1; i <= comp.numLayers; i++) {
            var lName = comp.layer(i).name;
            if (lName.toLowerCase() === baseName.toLowerCase()) {
                exists = true;
            }
            var m = lName.match(pattern);
            if (m) {
                exists = true;
                if (m[1]) {
                    var n = parseInt(m[1], 10);
                    if (!isNaN(n) && n >= maxIndex) maxIndex = n + 1;
                } else if (maxIndex === 1) {
                    maxIndex = 2;
                }
            }
        }
        if (!exists) return baseName;
        return baseName + ' ' + maxIndex;
    }

    /**
     * Calculate visual center of selected layers
     */
    function getCenterPoint(comp, layers, is3D, params) {
        if (Spatial && typeof Spatial.computeVisualCenter === 'function') {
            return Spatial.computeVisualCenter(comp, layers, is3D, params);
        }
        var compW = comp ? comp.width : 1920;
        var compH = comp ? comp.height : 1080;
        return is3D ? [compW / 2, compH / 2, 0] : [compW / 2, compH / 2];
    }

    /**
     * Generate non-destructive chain scale expression
     */
    function generateChainScaleExpression(ctrlName, indexInChain, totalCount) {
        return [
            '// SenseiFlow • Chain Rig Scale (Non-Destructive)',
            'try {',
            '    var ctrl = thisComp.layer("' + ctrlName + '");',
            '    var enableProp = ctrl.effect("Enable Chain")("Checkbox");',
            '    var isEnabled = enableProp ? (enableProp.value > 0.5) : true;',
            '    if (!isEnabled) {',
            '        value;',
            '    } else {',
            '        var centerScale = ctrl.effect("Center Scale")("Slider").value;',
            '        var sideScale = ctrl.effect("Side Scale")("Slider").value;',
            '        var falloff = ctrl.effect("Falloff")("Slider").value;',
            '        var spread = Math.max(0.01, ctrl.effect("Spread")("Slider").value);',
            '        var direction = Math.round(ctrl.effect("Direction")("Slider").value);',
            '        var strength = ctrl.effect("Strength")("Slider").value / 100.0;',
            '        var centerInf = ctrl.effect("Center Influence")("Slider").value / 100.0;',
            '',
            '        var k = ' + indexInChain + ';',
            '        var N = ' + totalCount + ';',
            '        var c = (N - 1) / 2.0;',
            '        var d = 0;',
            '        var maxD = 1;',
            '',
            '        if (direction === 2) {',
            '            // Left -> Right (strongest at index 0)',
            '            d = k;',
            '            maxD = Math.max(1, N - 1);',
            '        } else if (direction === 3) {',
            '            // Right -> Left (strongest at last index)',
            '            d = (N - 1) - k;',
            '            maxD = Math.max(1, N - 1);',
            '        } else {',
            '            // Both (center outward: strongest at middle c)',
            '            d = Math.abs(k - c);',
            '            maxD = Math.max(0.5, c);',
            '        }',
            '',
            '        var normD = Math.min(1.0, Math.max(0.0, (d / maxD) / spread));',
            '        var p = Math.pow(2.0, (50.0 - falloff) / 25.0);',
            '        var w = Math.pow(1.0 - normD, p);',
            '',
            '        var targetFactor = sideScale + (centerScale - sideScale) * w * centerInf;',
            '        var multiplier = 1.0 + ((targetFactor / 100.0) - 1.0) * strength;',
            '',
            '        if (value instanceof Array) {',
            '            var res = [];',
            '            for (var idx = 0; idx < value.length; idx++) {',
            '                res.push(value[idx] * multiplier);',
            '            }',
            '            res;',
            '        } else {',
            '            value * multiplier;',
            '        }',
            '    }',
            '} catch (err) {',
            '    value;',
            '}'
        ].join('\n');
    }

    /**
     * CREATE CHAIN RIG SYSTEM
     * @param {Object} params
     * @returns {Object} Result object
     */
    function executeCreateChain(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length < 2) {
            return Host.error('Select at least 2 layers to create a Chain Rig.', 'INSUFFICIENT_LAYERS');
        }

        // Filter out existing chain or controller nulls
        var targetLayers = [];
        var any3D = false;

        for (var s = 0; s < selected.length; s++) {
            var lyr = selected[s];
            if (lyr.name.indexOf('SF • Chain') === 0 || lyr.name.indexOf('SF • Reactor') === 0 || lyr.name.indexOf('SF • Carousel') === 0) {
                continue;
            }
            targetLayers.push(lyr);
            if (lyr.threeDLayer) any3D = true;
        }

        if (targetLayers.length < 2) {
            return Host.error('Select at least 2 non-controller layers for the Chain Rig.', 'INSUFFICIENT_LAYERS');
        }

        var is3D = (params.is3D !== undefined) ? Boolean(params.is3D) : any3D;

        // Sort layers spatially along dominant axis (X or Y) so Left/Right/Both direction is visual
        try {
            var posList = [];
            var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            for (var p = 0; p < targetLayers.length; p++) {
                var l = targetLayers[p];
                var pos = [0, 0];
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.getPositionValue === 'function') {
                    pos = Host.Core.Transforms.getPositionValue(l);
                } else if (l.transform && l.transform.position) {
                    pos = l.transform.position.value;
                }
                posList.push({ layer: l, x: pos[0], y: pos[1] });
                if (pos[0] < minX) minX = pos[0];
                if (pos[0] > maxX) maxX = pos[0];
                if (pos[1] < minY) minY = pos[1];
                if (pos[1] > maxY) maxY = pos[1];
            }

            var spanX = maxX - minX;
            var spanY = maxY - minY;
            if (spanX >= spanY && spanX > 10) {
                posList.sort(function (a, b) { return a.x - b.x; });
                targetLayers = [];
                for (var si = 0; si < posList.length; si++) targetLayers.push(posList[si].layer);
            } else if (spanY > spanX && spanY > 10) {
                posList.sort(function (a, b) { return a.y - b.y; });
                targetLayers = [];
                for (var sj = 0; sj < posList.length; sj++) targetLayers.push(posList[sj].layer);
            }
        } catch (sortErr) {
            // Keep original selection order if sorting encounters edge case
        }

        var centerPos = getCenterPoint(comp, targetLayers, is3D, params);

        return Host.Core.Helpers.withUndo('SenseyFlow - Create Chain', function () {
            // 1. Create Chain Controller Null
            var ctrlNull = comp.layers.addNull(comp.duration);
            var ctrlName = resolveUniqueName(comp, 'SF • Chain');
            ctrlNull.name = ctrlName;
            ctrlNull.label = 11; // Orange

            if (is3D) {
                try { ctrlNull.threeDLayer = true; } catch (e3) {}
            }

            // Position Controller at visual center
            try {
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(ctrlNull, centerPos);
                } else if (ctrlNull.transform && ctrlNull.transform.position) {
                    ctrlNull.transform.position.setValue(centerPos);
                }
            } catch (posErr) {}

            // Move controller before first target layer
            try {
                ctrlNull.moveBefore(targetLayers[0]);
            } catch (mvErr) {}

            // 2. Add Keyframeable Controller Effects
            var centerScale = (params.centerScale !== undefined) ? Number(params.centerScale) : 150;
            var sideScale = (params.sideScale !== undefined) ? Number(params.sideScale) : 70;
            var falloff = (params.falloff !== undefined) ? Number(params.falloff) : 50;
            var spread = (params.spread !== undefined) ? Number(params.spread) : 1.0;
            var direction = (params.direction !== undefined) ? Number(params.direction) : 1; // 1: Both, 2: Left, 3: Right
            var strength = (params.strength !== undefined) ? Number(params.strength) : 100;
            var centerInf = (params.centerInfluence !== undefined) ? Number(params.centerInfluence) : 100;

            addCheckboxControl(ctrlNull, 'Enable Chain', true);
            addSliderControl(ctrlNull, 'Center Scale', centerScale);
            addSliderControl(ctrlNull, 'Side Scale', sideScale);
            addSliderControl(ctrlNull, 'Falloff', falloff);
            addSliderControl(ctrlNull, 'Spread', spread);
            addSliderControl(ctrlNull, 'Direction', direction);
            addSliderControl(ctrlNull, 'Strength', strength);
            addSliderControl(ctrlNull, 'Center Influence', centerInf);

            // 3. Apply Scale Expressions to Target Layers
            var totalCount = targetLayers.length;
            var configuredCount = 0;

            for (var idx = 0; idx < totalCount; idx++) {
                var lyrItem = targetLayers[idx];
                try {
                    var scaleProp = lyrItem.transform ? lyrItem.transform.scale : lyrItem.property('Scale');
                    if (scaleProp) {
                        scaleProp.expression = generateChainScaleExpression(ctrlName, idx, totalCount);
                        configuredCount++;
                    }
                } catch (expErr) {}
            }

            return Host.success('Chain Rig created with ' + configuredCount + ' layers.', {
                controller: ctrlName,
                layerCount: configuredCount,
                is3D: is3D
            });
        });
    }

    /**
     * Main feature action router
     */
    function handleAction(action, params) {
        if (action === 'ping') {
            return Host.success('Chain Rig router ready.', { feature: 'chain', status: 'ready' });
        }

        var a = String(action || (params && params.action) || 'create').toLowerCase().replace(/[\s\-_]/g, '');

        switch (a) {
            case 'create':
            case 'createchain':
            case 'chain':
            case 'default':
                return executeCreateChain(params);

            default:
                return Host.error('Unknown Chain Rig action: ' + action, 'UNKNOWN_ACTION');
        }
    }

    Host.registerFeature('chain', handleAction);

    // Export internal methods
    Host.Features = Host.Features || {};
    Host.Features.Chain = {
        executeCreateChain: executeCreateChain,
        handleAction: handleAction
    };

})($.global);
