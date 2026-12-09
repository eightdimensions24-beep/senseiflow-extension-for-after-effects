/**
 * SenseyFlow Feature Router - Null Reactor System
 * @module SenseyFlowHost.Features.Reactor
 * 
 * SENSEIFLOW v1.0 — NULL REACTOR SYSTEM
 * Professional Proximity & Effector Engine backed by Shared Spatial Engine:
 * - Mathematical distance-based proximity and falloff modeling
 * - Supports 5 standard falloff curves: Linear, Smooth, Ease In, Ease Out, Exponential
 * - True 2D (toComp) and 3D (toWorld) Euclidean distance calculations
 * - Preserves existing keyframes, animations, anchor points, and parent hierarchies
 * - Does NOT arbitrarily rearrange layers; applies non-destructive reactive expressions
 * - Directional Repel/Attract and Controller-delta Position modulation
 * - Master Reactor Null placed at true visual center (or comp / custom center)
 * - Single undo group with try...finally error resilience
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    var Spatial = (Host.Core && Host.Core.Spatial) ? Host.Core.Spatial : null;

    var REACTOR_NULL_NAME = 'SF • Reactor';

    /**
     * Generate unique layer name within composition
     * @param {CompItem} comp 
     * @param {string} baseName 
     * @returns {string}
     */
    function getUniqueLayerName(comp, baseName) {
        var existingNames = {};
        for (var i = 1; i <= comp.numLayers; i++) {
            existingNames[comp.layer(i).name] = true;
        }

        if (!existingNames[baseName]) {
            return baseName;
        }

        var counter = 2;
        while (existingNames[baseName + '_' + counter] && counter < 10000) {
            counter++;
        }
        return baseName + '_' + counter;
    }

    /**
     * Add or retrieve an existing Slider Control on a layer
     * @param {Layer} layer 
     * @param {string} effectName 
     * @param {number} defaultValue 
     * @returns {Property} The Slider property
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
     * @param {Layer} layer 
     * @param {string} effectName 
     * @param {number|boolean} defaultValue 
     * @returns {Property} The Checkbox property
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
     * Compute visual center of layers
     * @param {CompItem} comp 
     * @param {Array<Layer>} layers 
     * @param {boolean} is3D 
     * @param {Object} params 
     * @returns {Array<number>} [x, y] or [x, y, z]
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
     * CREATE NULL REACTOR SYSTEM
     */
    function executeCreateReactor(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Please select at least one layer to control with Null Reactor.', 'NO_LAYERS_SELECTED');
        }

        var affectPos = params.pos !== undefined ? Boolean(params.pos) : (params.position !== undefined ? Boolean(params.position) : true);
        var affectScale = params.scale !== undefined ? Boolean(params.scale) : true;
        var affectRot = Boolean(params.rot || params.rotation);
        var affectOpacity = Boolean(params.opacity);

        var reactAmount = typeof params.reactAmount === 'number' && !isNaN(params.reactAmount)
            ? params.reactAmount
            : (typeof params.influence === 'number' && !isNaN(params.influence) ? params.influence : (typeof params.strength === 'number' && !isNaN(params.strength) ? params.strength : 100));
        var falloff = typeof params.falloff === 'number' && !isNaN(params.falloff) ? params.falloff : 100;
        var radius = typeof params.radius === 'number' && !isNaN(params.radius) ? Math.abs(params.radius) : 500;
        var falloffTypeStr = String(params.falloffType || params.mode || 'smooth').toLowerCase();
        var falloffTypeNum = 2; // Default smooth
        if (falloffTypeStr === 'linear') falloffTypeNum = 1;
        else if (falloffTypeStr === 'smooth' || falloffTypeStr === 'smoothstep') falloffTypeNum = 2;
        else if (falloffTypeStr === 'sharp' || falloffTypeStr === 'easein' || falloffTypeStr === 'quadin') falloffTypeNum = 3;
        else if (falloffTypeStr === 'easeout' || falloffTypeStr === 'quadout') falloffTypeNum = 4;
        else if (falloffTypeStr === 'exponential' || falloffTypeStr === 'expo') falloffTypeNum = 5;

        var reverseFalloff = Boolean(params.reverse || params.reverseFalloff);
        var overwrite = Boolean(params.overwrite);

        var ctrlNull = null;
        var targets = [];

        // Check if user specifically selected an existing Null controller
        if (selected.length > 1 && (selected[0].nullLayer || selected[0].name.indexOf('Reactor') !== -1 || selected[0].name.indexOf('CTRL') !== -1)) {
            ctrlNull = selected[0];
            for (var s = 1; s < selected.length; s++) {
                targets.push(selected[s]);
            }
        } else {
            for (var t = 0; t < selected.length; t++) {
                if (selected[t].name !== REACTOR_NULL_NAME && selected[t].name !== 'SF Reactor Controller' && selected[t].name.indexOf('SF Reactor') === -1 && selected[t].name.indexOf('SF • Reactor') === -1) {
                    targets.push(selected[t]);
                }
            }
        }

        if (targets.length === 0) {
            return Host.error('Please select layers to apply Null Reactor to.', 'NO_LAYERS_SELECTED');
        }

        // Determine if 3D
        var is3D = Boolean(params.is3D);
        for (var chk = 0; chk < targets.length; chk++) {
            if (targets[chk].threeDLayer) {
                is3D = true;
                break;
            }
        }

        var centerPt = getCenterPoint(comp, targets, is3D, params);

        var layersWithParents = [];
        for (var p = 0; p < targets.length; p++) {
            if (targets[p].parent && (!ctrlNull || targets[p].parent !== ctrlNull)) {
                layersWithParents.push(targets[p].name);
            }
        }

        var undoName = 'SenseyFlow - Null Reactor';
        app.beginUndoGroup(undoName);
        try {
            // 1. Create or configure Master Reactor Null at the true visual center
            if (!ctrlNull) {
                var ctrlName = getUniqueLayerName(comp, REACTOR_NULL_NAME);
                ctrlNull = comp.layers.addNull();
                ctrlNull.name = ctrlName;
                ctrlNull.label = 13; // Royal purple
                if (is3D) {
                    try { ctrlNull.threeDLayer = true; } catch (e) {}
                }
                var ctrlPosProp = ctrlNull.property('ADBE Transform Group').property('ADBE Position');
                if (ctrlPosProp) {
                    ctrlPosProp.setValue(is3D ? [centerPt[0], centerPt[1], centerPt[2] || 0] : [centerPt[0], centerPt[1]]);
                }
            }

            // 2. Add SENSEIFLOW REACTOR Controllers
            addSliderControl(ctrlNull, 'Influence Radius', radius);
            addSliderControl(ctrlNull, 'Falloff', falloff);
            addSliderControl(ctrlNull, 'Strength', reactAmount);
            addSliderControl(ctrlNull, 'Falloff Mode', falloffTypeNum);

            addCheckboxControl(ctrlNull, 'Enable Position', affectPos ? 1 : 0);
            var initPosStrength = (typeof params.positionStrength === 'number') ? params.positionStrength : (typeof params.positionInfluence === 'number' ? params.positionInfluence : 0);
            addSliderControl(ctrlNull, 'Position Strength', initPosStrength);

            addCheckboxControl(ctrlNull, 'Enable Scale', affectScale ? 1 : 0);
            addSliderControl(ctrlNull, 'Scale Strength', (typeof params.scaleInfluence === 'number' ? params.scaleInfluence : 25));

            addCheckboxControl(ctrlNull, 'Enable Rotation', affectRot ? 1 : 0);
            addSliderControl(ctrlNull, 'Rotation Strength', (typeof params.rotationInfluence === 'number' ? params.rotationInfluence : 45));

            addCheckboxControl(ctrlNull, 'Enable Opacity', affectOpacity ? 1 : 0);
            addSliderControl(ctrlNull, 'Opacity Strength', (typeof params.opacityInfluence === 'number' ? params.opacityInfluence : 50));

            // Legacy compatibility sliders for any existing tests
            addSliderControl(ctrlNull, 'React Amount', reactAmount);
            addSliderControl(ctrlNull, 'Radius', radius);
            addSliderControl(ctrlNull, 'Scale Influence', (typeof params.scaleInfluence === 'number' ? params.scaleInfluence : 25));
            addSliderControl(ctrlNull, 'Opacity Influence', (typeof params.opacityInfluence === 'number' ? params.opacityInfluence : 50));
            addSliderControl(ctrlNull, 'Position Influence', (typeof params.positionInfluence === 'number' ? params.positionInfluence : 100));
            addSliderControl(ctrlNull, 'Rotation Influence', (typeof params.rotationInfluence === 'number' ? params.rotationInfluence : 45));
            addSliderControl(ctrlNull, 'Falloff Type', falloffTypeNum);
            addSliderControl(ctrlNull, 'Reverse Falloff', reverseFalloff ? 1 : 0);
            addSliderControl(ctrlNull, 'Influence', reactAmount);
            addSliderControl(ctrlNull, 'Position Factor', 100);
            addSliderControl(ctrlNull, 'Scale Factor', 100);
            addSliderControl(ctrlNull, 'Rotation Factor', 100);
            addSliderControl(ctrlNull, 'Opacity Factor', 100);

            var initCtrlPos = ctrlNull.property('ADBE Transform Group').property('ADBE Position').value;
            var ctrlPosInitX = initCtrlPos[0];
            var ctrlPosInitY = initCtrlPos[1];
            var ctrlPosInitZ = initCtrlPos.length > 2 ? initCtrlPos[2] : 0;

            var processedCount = 0;
            var skippedExprCount = 0;
            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            // Reusable expression core calculating normalized proximity & 5 standard falloff curves
            var proximityCalcLines = [
                'var ctrl = null;',
                'try { ctrl = thisComp.layer("SF • Reactor"); } catch (e) {}',
                'if (!ctrl) { try { ctrl = thisComp.layer("SF Reactor Controller"); } catch (e) {} }',
                'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                'if (ctrl && (ctrl.effect("Influence Radius") || ctrl.effect("Radius"))) {',
                '    var rAmt = (ctrl.effect("Strength") ? ctrl.effect("Strength")("Slider") : (ctrl.effect("React Amount") ? ctrl.effect("React Amount")("Slider") : 100)) / 100;',
                '    var rMax = Math.max(1, ctrl.effect("Influence Radius") ? ctrl.effect("Influence Radius")("Slider") : (ctrl.effect("Radius") ? ctrl.effect("Radius")("Slider") : 500));',
                '    var fOff = Math.max(0.1, (ctrl.effect("Falloff") ? ctrl.effect("Falloff")("Slider") : 100) / 50);',
                '    var is3D = (value.length > 2 && ctrl.transform.position.value.length > 2);',
                '    var p1 = is3D ? toWorld([anchorPoint[0], anchorPoint[1], anchorPoint[2] || 0]) : toComp([anchorPoint[0], anchorPoint[1]]);',
                '    var p2 = is3D ? ctrl.toWorld([ctrl.anchorPoint[0], ctrl.anchorPoint[1], ctrl.anchorPoint[2] || 0]) : ctrl.toComp([ctrl.anchorPoint[0], ctrl.anchorPoint[1]]);',
                '    var dX = p1[0] - p2[0], dY = p1[1] - p2[1];',
                '    var dZ = (is3D && p1.length > 2 && p2.length > 2) ? (p1[2] - p2[2]) : 0;',
                '    var dist = Math.sqrt(dX * dX + dY * dY + dZ * dZ);',
                '    var u = Math.min(1, Math.max(0, dist / rMax));',
                '    var rev = ctrl.effect("Reverse Falloff") ? (ctrl.effect("Reverse Falloff")("Slider") > 0.5) : ' + (reverseFalloff ? 'true' : 'false') + ';',
                '    var t = rev ? u : (1 - u);',
                '    var fType = ctrl.effect("Falloff Mode") ? Math.round(ctrl.effect("Falloff Mode")("Slider")) : (ctrl.effect("Falloff Type") ? Math.round(ctrl.effect("Falloff Type")("Slider")) : ' + falloffTypeNum + ');',
                '    var curveInf = t;',
                '    if (fType === 1) {',
                '        curveInf = t;', // Linear
                '    } else if (fType === 2) {',
                '        curveInf = t * t * (3 - 2 * t);', // Smoothstep Hermite
                '    } else if (fType === 3) {',
                '        curveInf = Math.pow(Math.max(0, t), fOff);', // Sharp
                '    } else if (fType === 4) {',
                '        curveInf = t * (2 - t);', // Ease Out Quadratic
                '    } else if (fType === 5) {',
                '        curveInf = Math.pow(Math.max(0, t), fOff * 2);', // Exponential
                '    } else {',
                '        curveInf = t * t * (3 - 2 * t);',
                '    }',
                '    var pInf = Math.min(1, Math.max(0, curveInf)) * rAmt;'
            ];

            // 3. Rig target layers non-destructively
            for (var f = 0; f < targets.length; f++) {
                var target = targets[f];
                if (target === ctrlNull) continue;

                var transform = target.property('ADBE Transform Group');
                if (!transform) continue;

                var targetProcessed = false;

                // Scale Reaction Expression
                if (affectScale) {
                    var scaleProp = transform.property('ADBE Scale');
                    if (scaleProp) {
                        if (scaleProp.expression && scaleProp.expression !== '' && !overwrite) {
                            skippedExprCount++;
                        } else {
                            var scaleExpr = proximityCalcLines.concat([
                                '    var enScale = ctrl.effect("Enable Scale") ? (ctrl.effect("Enable Scale")("Checkbox") > 0.5) : true;',
                                '    if (enScale && pInf > 0) {',
                                '        var sInf = ctrl.effect("Scale Strength") ? ctrl.effect("Scale Strength")("Slider") : (ctrl.effect("Scale Influence") ? ctrl.effect("Scale Influence")("Slider") : 25);',
                                '        var mult = 1 + (sInf / 100) * pInf;',
                                '        (value.length > 2) ? [value[0] * mult, value[1] * mult, value[2] * mult] : [value[0] * mult, value[1] * mult];',
                                '    } else {',
                                '        value;',
                                '    }',
                                '} else {',
                                '    value;',
                                '}'
                            ]).join('\n');
                            scaleProp.expression = scaleExpr;
                            targetProcessed = true;
                        }
                    }
                }

                // Opacity Reaction Expression
                if (affectOpacity) {
                    var opProp = transform.property('ADBE Opacity');
                    if (opProp) {
                        if (opProp.expression && opProp.expression !== '' && !overwrite) {
                            skippedExprCount++;
                        } else {
                            var opExpr = proximityCalcLines.concat([
                                '    var enOp = ctrl.effect("Enable Opacity") ? (ctrl.effect("Enable Opacity")("Checkbox") > 0.5) : true;',
                                '    if (enOp) {',
                                '        var oInf = ctrl.effect("Opacity Strength") ? ctrl.effect("Opacity Strength")("Slider") : (ctrl.effect("Opacity Influence") ? ctrl.effect("Opacity Influence")("Slider") : 50);',
                                '        var drop = (oInf / 100) * (1 - pInf);',
                                '        Math.min(100, Math.max(0, value * (1 - drop)));',
                                '    } else {',
                                '        value;',
                                '    }',
                                '} else {',
                                '    value;',
                                '}'
                            ]).join('\n');
                            opProp.expression = opExpr;
                            targetProcessed = true;
                        }
                    }
                }

                // Position Reaction Expression (Directional Repel + Controller Delta tracking with PARENT TRANSFORM PRESERVATION)
                if (affectPos) {
                    var posProp = transform.property('ADBE Position');
                    if (posProp) {
                        if (posProp.expression && posProp.expression !== '' && !overwrite) {
                            skippedExprCount++;
                        } else {
                            var posExpr = proximityCalcLines.concat([
                                '    var enPos = ctrl.effect("Enable Position") ? (ctrl.effect("Enable Position")("Checkbox") > 0.5) : true;',
                                '    if (enPos && pInf > 0) {',
                                '        var posInf = ctrl.effect("Position Strength") ? ctrl.effect("Position Strength")("Slider") : (ctrl.effect("Position Influence") ? ctrl.effect("Position Influence")("Slider") : 0);',
                                '        var pushDir = (dist > 1) ? [dX / dist, dY / dist, (is3D ? dZ / dist : 0)] : [0, 0, 0];',
                                '        var offX = pushDir[0] * posInf * pInf;',
                                '        var offY = pushDir[1] * posInf * pInf;',
                                '        var offZ = pushDir[2] * posInf * pInf;',
                                '        var hasParent = false;',
                                '        try { hasParent = (parent != null); } catch (ep) {}',
                                '        if (hasParent) {',
                                '            if (is3D) {',
                                '                parent.fromWorld([p1[0] + offX, p1[1] + offY, (p1.length > 2 ? p1[2] : 0) + offZ]);',
                                '            } else {',
                                '                var pLocal = parent.fromComp([p1[0] + offX, p1[1] + offY]);',
                                '                (value.length > 2) ? [pLocal[0], pLocal[1], value[2]] : pLocal;',
                                '            }',
                                '        } else {',
                                '            (value.length > 2) ? [value[0] + offX, value[1] + offY, value[2] + offZ] : [value[0] + offX, value[1] + offY];',
                                '        }',
                                '    } else {',
                                '        value;',
                                '    }',
                                '} else {',
                                '    value;',
                                '}'
                            ]).join('\n');
                            posProp.expression = posExpr;
                            targetProcessed = true;
                        }
                    }
                }

                // Rotation Reaction Expression
                if (affectRot) {
                    var rotProp = transform.property('ADBE Rotate Z') || transform.property('ADBE Rotation');
                    if (rotProp) {
                        if (rotProp.expression && rotProp.expression !== '' && !overwrite) {
                            skippedExprCount++;
                        } else {
                            var rotExpr = proximityCalcLines.concat([
                                '    var enRot = ctrl.effect("Enable Rotation") ? (ctrl.effect("Enable Rotation")("Checkbox") > 0.5) : true;',
                                '    if (enRot && pInf > 0) {',
                                '        var rotInf = ctrl.effect("Rotation Strength") ? ctrl.effect("Rotation Strength")("Slider") : (ctrl.effect("Rotation Influence") ? ctrl.effect("Rotation Influence")("Slider") : 45);',
                                '        value + rotInf * pInf;',
                                '    } else {',
                                '        value;',
                                '    }',
                                '} else {',
                                '    value;',
                                '}'
                            ]).join('\n');
                            rotProp.expression = rotExpr;
                            targetProcessed = true;
                        }
                    }
                }

                if (targetProcessed) {
                    processedCount++;
                }
            }

            var resMsg = 'Created Null Reactor with ' + processedCount + ' target layer(s) centered on controller (' + ctrlNull.name + ').';
            if (layersWithParents.length > 0) {
                resMsg += ' (' + layersWithParents.length + ' layer(s) have existing parents safely preserved via fromWorld/fromComp coordinate transforms)';
            }

            return Host.success(resMsg, {
                controller: ctrlNull.name,
                targetsCount: processedCount,
                layersWithParents: layersWithParents,
                skippedExpressions: skippedExprCount,
                center: centerPt
            });
        } catch (err) {
            return Host.error('Failed to create Null Reactor: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * Feature Router
     */
    function handleAction(action, params) {
        params = params || {};
        switch (action) {
            case 'ping':
                return Host.success('Null Reactor router ready.', { feature: 'reactor', status: 'ready' });

            case 'create':
            case 'createReactor':
                return executeCreateReactor(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Null Reactor.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('reactor', handleAction);
})($.global);
