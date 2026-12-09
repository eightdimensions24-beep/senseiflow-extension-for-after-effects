/**
 * SenseyFlow Feature Router - Layer Arrangements / Shapes Engine
 * @module SenseyFlowHost.Features.Arrangements
 * 
 * SENSEIFLOW v1.0 — LAYER ARRANGEMENTS / SHAPES SYSTEM
 * Professional geometric layout engine backed by Shared Spatial Engine:
 * - Circle Arrangement (2D & 3D equidistant radial distribution)
 * - Arc Arrangement (True start/end angular span, constant distribution)
 * - Spiral Arrangement (Archimedean multi-turn expanding spiral)
 * - Helix Arrangement (3D cylindrical spiral with longitudinal progression)
 * - Cylinder Arrangement (Genuinely 3D surface ring/column along X, Y, Z axes)
 * - Grid Arrangement (2D balanced rows and columns with uneven row handling)
 * - Sphere Arrangement (Fibonacci uniform distribution without polar clustering)
 * - Clone / Arrange (Duplicate and arrange layers procedurally)
 * - Master Layout Null placed at true visual center (or Comp / Custom center)
 * - Orientation modes: None, Face Center, Tangent, Radial Outward, Follow Rotation
 * - Zero double-offsetting bugs; rock-solid parenting and transform preservation
 * - Single undo groups with try...finally error resilience
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    var Spatial = (Host.Core && Host.Core.Spatial) ? Host.Core.Spatial : null;

    var LAYOUT_NULL_NAME = 'SF • Arrange';

    /**
     * Generate unique layer name within composition to prevent collisions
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
     * Compute visual center of layers based on centerMode.
     * Supports: 'selection' (default), 'comp', 'controller', 'custom'.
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
     * Filter selected layers to ignore any existing Layout Controller Nulls
     * @param {Array<Layer>} selected 
     * @returns {Array<Layer>}
     */
    function filterTargetLayers(selected) {
        var targets = [];
        if (!selected) return targets;
        for (var s = 0; s < selected.length; s++) {
            var cand = selected[s];
            if (cand && cand.name.indexOf(LAYOUT_NULL_NAME) === -1 && cand.name.indexOf('Layout Controller') === -1 && cand.name.indexOf('SF • Arrange') === -1 && cand.name.indexOf('SF Arrange') === -1) {
                targets.push(cand);
            }
        }
        return targets;
    }

    /**
     * Detect if all target layers share a common parent layer
     * @param {Array<Layer>} targets
     * @returns {Layer|null}
     */
    function getCommonParent(targets) {
        if (!targets || targets.length === 0) return null;
        var common = targets[0].parent;
        for (var i = 1; i < targets.length; i++) {
            if (targets[i].parent !== common) {
                return null;
            }
        }
        return common;
    }

    // =========================================================================
    // 1. CIRCLE ARRANGEMENT (2D & 3D)
    // =========================================================================
    function executeCircleArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a circle.', 'INSUFFICIENT_LAYERS');
        }

        var radius = typeof params.radius === 'number' && !isNaN(params.radius) ? Math.abs(params.radius) : 400;
        var angleOffset = typeof params.angleOffset === 'number' && !isNaN(params.angleOffset)
            ? params.angleOffset
            : (typeof params.offset === 'number' ? params.offset : 0);
        var axis = String(params.axis || (params.is3D ? 'Y' : 'Z')).toUpperCase();
        var is3D = Boolean(params.is3D || axis === 'Y' || axis === 'X');
        var orientation = String(params.orientation || (params.rotate !== false ? 'tangent' : 'none')).toLowerCase();
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, is3D, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Circle Arrangement';
        app.beginUndoGroup(undoName);
        try {
            // 1. Create ONE Master Layout Null at true center
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11; // Orange
            if (is3D) {
                try { ctrlNull.threeDLayer = true; } catch (e3) {}
            }

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            var ctrlPos = ctrlNull.property('ADBE Transform Group').property('ADBE Position');
            if (ctrlPos) {
                ctrlPos.setValue(is3D ? [centerPt[0], centerPt[1], centerPt[2] || 0] : [centerPt[0], centerPt[1]]);
            }

            // 2. Add Slider Controls to Null
            addSliderControl(ctrlNull, 'Radius', radius);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Progress', 0);
            addSliderControl(ctrlNull, 'Spacing', numLayers > 1 ? (360 / numLayers) : 360);
            addSliderControl(ctrlNull, 'Offset', angleOffset);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);
            var spacingDeg = numLayers > 1 ? (360 / numLayers) : 0;

            // 3. Arrange layers
            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                if (is3D && !layer.threeDLayer) {
                    try { layer.threeDLayer = true; } catch (e) {}
                }

                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                // Parent layer to Master Null
                layer.parent = ctrlNull;

                // Compute exact mathematical position via Shared Spatial Engine
                var pt = Spatial
                    ? Spatial.getCirclePoint(i, numLayers, radius, angleOffset, axis, reverseOrder)
                    : { x: radius * Math.cos((i * spacingDeg) * Math.PI / 180), y: radius * Math.sin((i * spacingDeg) * Math.PI / 180), z: 0, angleDeg: i * spacingDeg };

                // Set static local position directly (NO double-offsetting!)
                var staticPos = is3D ? [pt.x, pt.y, pt.z] : [pt.x, pt.y];
                posProp.setValue(staticPos);

                // Expression coordinate calculation according to axis
                var exprCoordMath = '';
                if (axis === 'Y') {
                    exprCoordMath = '    var x = r * Math.sin(a); var y = 0; var z = r * Math.cos(a);';
                } else if (axis === 'X') {
                    exprCoordMath = '    var x = 0; var y = r * Math.sin(a); var z = r * Math.cos(a);';
                } else {
                    exprCoordMath = '    var x = r * Math.cos(a); var y = r * Math.sin(a); var z = 0;';
                }

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;

                // Live procedural Position expression
                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Radius")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Radius")) {',
                    '    var r = ctrl.effect("Radius")("Slider");',
                    '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                    '    var prog = ctrl.effect("Progress") ? ctrl.effect("Progress")("Slider") : 0;',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var sp = (N > 1) ? (ctrl.effect("Spacing") ? ctrl.effect("Spacing")("Slider") : 360 / N) : 0;',
                    '    var a = (off + rot + (prog / 100) * 360 + ' + logicalIdx + ' * sp) * (Math.PI / 180);',
                    exprCoordMath,
                    '    (value.length > 2) ? [x, y, z] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }

                // Handle Orientation / Rotation
                if (orientation !== 'none') {
                    if (orientation === 'facecenter') {
                        if (is3D) {
                            var orientProp = tr.property('ADBE Orientation');
                            if (orientProp && (!orientProp.expression || overwrite)) {
                                if (axis === 'Y') {
                                    orientProp.expression = 'lookAt(toWorld(anchorPoint), parent ? parent.toWorld([0, transform.position[1], 0]) : [thisComp.width/2, toWorld(anchorPoint)[1], 0]);';
                                } else if (axis === 'X') {
                                    orientProp.expression = 'lookAt(toWorld(anchorPoint), parent ? parent.toWorld([transform.position[0], 0, 0]) : [toWorld(anchorPoint)[0], thisComp.height/2, 0]);';
                                } else {
                                    orientProp.expression = 'lookAt(toWorld(anchorPoint), parent ? parent.toWorld([0, 0, transform.position[2]]) : [thisComp.width/2, thisComp.height/2, toWorld(anchorPoint)[2]]);';
                                }
                            }
                        } else {
                            var rotProp2D = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation');
                            if (rotProp2D && (!rotProp2D.expression || overwrite)) {
                                rotProp2D.expression = [
                                    'var p = transform.position;',
                                    'Math.atan2(-p[1], -p[0]) * (180 / Math.PI);'
                                ].join('\n');
                            }
                        }
                    } else if (orientation === 'tangent' || orientation === 'radial') {
                        var angleBonus = (orientation === 'tangent') ? 90 : 0;
                        var rProp = is3D ? (axis === 'Y' ? tr.property('ADBE Rotate Y') : (axis === 'X' ? tr.property('ADBE Rotate X') : tr.property('ADBE Rotate Z'))) : (tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation'));
                        if (rProp && (!rProp.expression || overwrite)) {
                            var rExpr = [
                                'var ctrl = null;',
                                'try { ctrl = parent; } catch (e) {}',
                                'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                                'if (ctrl) {',
                                '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                                '    var prog = ctrl.effect("Progress") ? ctrl.effect("Progress")("Slider") : 0;',
                                '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                                '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                                '    var sp = (N > 1) ? (ctrl.effect("Spacing") ? ctrl.effect("Spacing")("Slider") : 360 / N) : 0;',
                                '    off + rot + (prog / 100) * 360 + ' + logicalIdx + ' * sp + ' + angleBonus + ';',
                                '} else {',
                                '    value;',
                                '}'
                            ].join('\n');
                            rProp.expression = rExpr;
                        }
                    } else if (orientation === 'followrotation') {
                        var rotFollowProp = is3D ? (axis === 'Y' ? tr.property('ADBE Rotate Y') : tr.property('ADBE Rotate Z')) : (tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation'));
                        if (rotFollowProp && (!rotFollowProp.expression || overwrite)) {
                            rotFollowProp.expression = [
                                'var ctrl = null;',
                                'try { ctrl = parent; } catch (e) {}',
                                'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                                'ctrl && ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : value;'
                            ].join('\n');
                        }
                    }
                }
            }

            return Host.success('Arranged ' + numLayers + ' layer(s) in a Circle centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                layerCount: numLayers,
                shape: 'Circle',
                center: centerPt
            });
        } catch (err) {
            return Host.error('Failed to create Circle Arrangement: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 2. CYLINDER ARRANGEMENT (3D)
    // =========================================================================
    function executeCylinderArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a cylinder.', 'INSUFFICIENT_LAYERS');
        }

        var radius = typeof params.radius === 'number' && !isNaN(params.radius) ? Math.abs(params.radius) : 500;
        var heightSpread = typeof params.heightSpread === 'number' && !isNaN(params.heightSpread)
            ? params.heightSpread
            : (typeof params.spacing === 'number' ? params.spacing * (numLayers - 1) : 400);
        var turns = typeof params.turns === 'number' && params.turns > 0 ? params.turns : 1;
        var angleOffset = typeof params.angleOffset === 'number' ? params.angleOffset : (params.offset || 0);
        var axis = String(params.axis || 'Y').toUpperCase();
        var orientation = String(params.orientation || 'tangent').toLowerCase();
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, true, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Cylinder Arrangement';
        app.beginUndoGroup(undoName);
        try {
            // 1. Create ONE 3D Master Layout Null at true visual center
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.threeDLayer = true;
            ctrlNull.label = 11; // Orange

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            ctrlNull.property('ADBE Transform Group').property('ADBE Position').setValue([centerPt[0], centerPt[1], centerPt[2] || 0]);

            // 2. Add Slider Controls
            addSliderControl(ctrlNull, 'Radius', radius);
            addSliderControl(ctrlNull, 'Height Spread', heightSpread);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Progress', 0);
            addSliderControl(ctrlNull, 'Spacing', numLayers > 1 ? (360 * turns / numLayers) : 360);
            addSliderControl(ctrlNull, 'Offset', angleOffset);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            // 3. Arrange layers
            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                if (!layer.threeDLayer) {
                    try { layer.threeDLayer = true; } catch (e) {}
                }

                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getCylinderPoint(i, numLayers, radius, heightSpread, turns, angleOffset, axis, reverseOrder)
                    : { x: radius * Math.sin((i * 360 / numLayers) * Math.PI / 180), y: (i - (numLayers - 1) / 2) * 50, z: radius * Math.cos((i * 360 / numLayers) * Math.PI / 180), angleDeg: i * 360 / numLayers };

                posProp.setValue([pt.x, pt.y, pt.z]);

                var exprCoordMath = '';
                if (axis === 'Y') {
                    exprCoordMath = '    var x = r * Math.sin(a); var y = longOff; var z = r * Math.cos(a);';
                } else if (axis === 'X') {
                    exprCoordMath = '    var x = longOff; var y = r * Math.sin(a); var z = r * Math.cos(a);';
                } else {
                    exprCoordMath = '    var x = r * Math.cos(a); var y = r * Math.sin(a); var z = longOff;';
                }

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;

                // Live Cylinder Position Expression
                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Radius")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Radius")) {',
                    '    var r = ctrl.effect("Radius")("Slider");',
                    '    var hSpread = ctrl.effect("Height Spread") ? ctrl.effect("Height Spread")("Slider") : 0;',
                    '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                    '    var prog = ctrl.effect("Progress") ? ctrl.effect("Progress")("Slider") : 0;',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var frac = (N > 1) ? (' + logicalIdx + ' / (N - 1)) : 0.5;',
                    '    var longOff = (frac - 0.5) * hSpread;',
                    '    var sp = (N > 1) ? (ctrl.effect("Spacing") ? ctrl.effect("Spacing")("Slider") : (360 * ' + turns + ' / N)) : 0;',
                    '    var a = (off + rot + (prog / 100) * 360 + ' + logicalIdx + ' * sp) * (Math.PI / 180);',
                    exprCoordMath,
                    '    (value.length > 2) ? [x, y, z] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }

                // Handle 3D Orientation (Fix hourglass/cone distortion: orient toward cylinder central axis at layer height!)
                if (orientation === 'facecenter') {
                    var oProp = tr.property('ADBE Orientation');
                    if (oProp && (!oProp.expression || overwrite)) {
                        if (axis === 'Y') {
                            // Point toward central cylinder axis at layer's own height (eliminates cone/hourglass tilt)
                            oProp.expression = 'lookAt(toWorld(anchorPoint), parent ? parent.toWorld([0, transform.position[1], 0]) : [thisComp.width/2, toWorld(anchorPoint)[1], 0]);';
                        } else if (axis === 'X') {
                            oProp.expression = 'lookAt(toWorld(anchorPoint), parent ? parent.toWorld([transform.position[0], 0, 0]) : [toWorld(anchorPoint)[0], thisComp.height/2, 0]);';
                        } else {
                            oProp.expression = 'lookAt(toWorld(anchorPoint), parent ? parent.toWorld([0, 0, transform.position[2]]) : [thisComp.width/2, thisComp.height/2, toWorld(anchorPoint)[2]]);';
                        }
                    }
                } else if (orientation === 'tangent') {
                    var rotProp = (axis === 'X') ? tr.property('ADBE Rotate X') : (axis === 'Z' ? tr.property('ADBE Rotate Z') : tr.property('ADBE Rotate Y'));
                    if (rotProp && (!rotProp.expression || overwrite)) {
                        var rotExpr = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                            'if (ctrl) {',
                            '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                            '    var prog = ctrl.effect("Progress") ? ctrl.effect("Progress")("Slider") : 0;',
                            '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                            '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                            '    var sp = (N > 1) ? (ctrl.effect("Spacing") ? ctrl.effect("Spacing")("Slider") : (360 * ' + turns + ' / N)) : 0;',
                            '    off + rot + (prog / 100) * 360 + ' + logicalIdx + ' * sp + 90;',
                            '} else {',
                            '    value;',
                            '}'
                        ].join('\n');
                        rotProp.expression = rotExpr;
                    }
                } else if (orientation === 'followrotation') {
                    var rotFollow = (axis === 'X') ? tr.property('ADBE Rotate X') : (axis === 'Z' ? tr.property('ADBE Rotate Z') : tr.property('ADBE Rotate Y'));
                    if (rotFollow && (!rotFollow.expression || overwrite)) {
                        rotFollow.expression = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                            'ctrl && ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : value;'
                        ].join('\n');
                    }
                }
            }

            return Host.success('Arranged ' + numLayers + ' layer(s) in a 3D Cylinder centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                layerCount: numLayers,
                shape: 'Cylinder',
                center: centerPt
            });
        } catch (err) {
            return Host.error('Failed to create Cylinder Arrangement: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 3. GRID ARRANGEMENT (2D)
    // =========================================================================
    function executeGridArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a grid.', 'INSUFFICIENT_LAYERS');
        }

        var cols = typeof params.columns === 'number' && params.columns > 0 ? Math.floor(params.columns) : Math.ceil(Math.sqrt(numLayers));
        cols = Math.max(1, cols);
        var rows = Math.ceil(numLayers / cols);
        var spacingX = typeof params.spacingX === 'number' && !isNaN(params.spacingX) ? params.spacingX : (typeof params.spacing === 'number' ? params.spacing : 150);
        var spacingY = typeof params.spacingY === 'number' && !isNaN(params.spacingY) ? params.spacingY : spacingX;
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, false, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Grid Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11;

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            ctrlNull.property('ADBE Transform Group').property('ADBE Position').setValue([centerPt[0], centerPt[1]]);

            addSliderControl(ctrlNull, 'Spacing X', spacingX);
            addSliderControl(ctrlNull, 'Spacing Y', spacingY);
            addSliderControl(ctrlNull, 'Columns', cols);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;
                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getGridPoint(i, numLayers, cols, spacingX, spacingY, reverseOrder)
                    : { x: (i % cols - (cols - 1) / 2) * spacingX, y: (Math.floor(i / cols) - (rows - 1) / 2) * spacingY };

                posProp.setValue([pt.x, pt.y]);

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;

                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Spacing X")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Spacing X")) {',
                    '    var spX = ctrl.effect("Spacing X")("Slider");',
                    '    var spY = ctrl.effect("Spacing Y") ? ctrl.effect("Spacing Y")("Slider") : spX;',
                    '    var cCount = ctrl.effect("Columns") ? Math.max(1, Math.round(ctrl.effect("Columns")("Slider"))) : ' + cols + ';',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var rCount = Math.ceil(N / cCount);',
                    '    var idx = ' + logicalIdx + ';',
                    '    var col = idx % cCount;',
                    '    var row = Math.floor(idx / cCount);',
                    '    var x = (col - (cCount - 1) / 2) * spX;',
                    '    var y = (row - (rCount - 1) / 2) * spY;',
                    '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }
            }

            return Host.success('Arranged ' + numLayers + ' layer(s) in a ' + cols + 'x' + rows + ' Grid centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                layerCount: numLayers,
                shape: 'Grid',
                center: centerPt
            });
        } catch (err) {
            return Host.error('Failed to create Grid Arrangement: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 4. ARC ARRANGEMENT (2D)
    // =========================================================================
    function executeArcArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in an arc.', 'INSUFFICIENT_LAYERS');
        }

        var radius = typeof params.radius === 'number' && !isNaN(params.radius) ? Math.abs(params.radius) : 500;
        var arcAngle = typeof params.arcAngle === 'number' && !isNaN(params.arcAngle) ? params.arcAngle : 120;
        var startAngle = typeof params.startAngle === 'number' ? params.startAngle : (-arcAngle / 2);
        var endAngle = typeof params.endAngle === 'number' ? params.endAngle : (arcAngle / 2);
        var angleOffset = typeof params.offset === 'number' ? params.offset : 0;
        var orientation = String(params.orientation || (params.rotate !== false ? 'tangent' : 'none')).toLowerCase();
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, false, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Arc Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11;

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            ctrlNull.property('ADBE Transform Group').property('ADBE Position').setValue([centerPt[0], centerPt[1]]);

            addSliderControl(ctrlNull, 'Radius', radius);
            addSliderControl(ctrlNull, 'Start Angle', startAngle);
            addSliderControl(ctrlNull, 'End Angle', endAngle);
            addSliderControl(ctrlNull, 'Arc Angle', arcAngle);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Offset', angleOffset);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;
                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                // Static calculation matches expressions identically (Zero 90-degree jump!)
                var pt = Spatial
                    ? Spatial.getArcPoint(i, numLayers, radius, startAngle, endAngle, angleOffset, 'Z', reverseOrder)
                    : { x: radius * Math.cos(((startAngle + (numLayers > 1 ? (i / (numLayers - 1)) : 0.5) * (endAngle - startAngle) + angleOffset) * Math.PI / 180)), y: radius * Math.sin(((startAngle + (numLayers > 1 ? (i / (numLayers - 1)) : 0.5) * (endAngle - startAngle) + angleOffset) * Math.PI / 180)), angleDeg: 0 };

                posProp.setValue([pt.x, pt.y]);

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;

                // Live Arc Position Expression (Unified angular model matching static coordinates)
                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Radius")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Radius")) {',
                    '    var r = ctrl.effect("Radius")("Slider");',
                    '    var sAng = ctrl.effect("Start Angle") ? ctrl.effect("Start Angle")("Slider") : ' + startAngle + ';',
                    '    var eAng = ctrl.effect("End Angle") ? ctrl.effect("End Angle")("Slider") : ' + endAngle + ';',
                    '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var frac = (N > 1) ? (' + logicalIdx + ' / (N - 1)) : 0.5;',
                    '    var aDeg = sAng + frac * (eAng - sAng) + rot + off;',
                    '    var aRad = aDeg * (Math.PI / 180);',
                    '    var x = r * Math.cos(aRad);',
                    '    var y = r * Math.sin(aRad);',
                    '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }

                if (orientation === 'tangent' || orientation === 'radial') {
                    var rotProp = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation');
                    if (rotProp && (!rotProp.expression || overwrite)) {
                        var bonus = (orientation === 'tangent') ? 90 : 0;
                        var rotExpr = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                            'if (ctrl) {',
                            '    var sAng = ctrl.effect("Start Angle") ? ctrl.effect("Start Angle")("Slider") : ' + startAngle + ';',
                            '    var eAng = ctrl.effect("End Angle") ? ctrl.effect("End Angle")("Slider") : ' + endAngle + ';',
                            '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                            '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                            '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                            '    var frac = (N > 1) ? (' + logicalIdx + ' / (N - 1)) : 0.5;',
                            '    sAng + frac * (eAng - sAng) + rot + off + ' + bonus + ';',
                            '} else {',
                            '    value;',
                            '}'
                        ].join('\n');
                        rotProp.expression = rotExpr;
                    }
                } else if (orientation === 'facecenter') {
                    var rotPropFace = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation');
                    if (rotPropFace && (!rotPropFace.expression || overwrite)) {
                        rotPropFace.expression = 'var p = transform.position; Math.atan2(-p[1], -p[0]) * (180 / Math.PI);';
                    }
                } else if (orientation === 'followrotation') {
                    var rotFollow = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation');
                    if (rotFollow && (!rotFollow.expression || overwrite)) {
                        rotFollow.expression = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                            'ctrl && ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : value;'
                        ].join('\n');
                    }
                }
            }

            return Host.success('Arranged ' + numLayers + ' layer(s) in an Arc centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                layerCount: numLayers,
                shape: 'Arc',
                center: centerPt
            });
        } catch (err) {
            return Host.error('Failed to create Arc Arrangement: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 5. SPIRAL ARRANGEMENT (2D / 3D)
    // =========================================================================
    function executeSpiralArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a spiral.', 'INSUFFICIENT_LAYERS');
        }

        var startRadius = typeof params.startRadius === 'number' ? Math.abs(params.startRadius) : 80;
        var endRadius = typeof params.endRadius === 'number' ? Math.abs(params.endRadius) : (typeof params.radius === 'number' ? params.radius : 600);
        var turns = typeof params.turns === 'number' && params.turns > 0 ? params.turns : 2;
        var direction = (params.direction === -1 || params.direction === 'ccw') ? -1 : 1;
        var angleOffset = typeof params.offset === 'number' ? params.offset : 0;
        var depthSpread = typeof params.depthSpread === 'number' ? params.depthSpread : 0;
        var axis = String(params.axis || (depthSpread > 0 ? 'Y' : 'Z')).toUpperCase();
        var is3D = Boolean(depthSpread > 0 || params.is3D);
        var orientation = String(params.orientation || 'none').toLowerCase();
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, is3D, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Spiral Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11;
            if (is3D) {
                try { ctrlNull.threeDLayer = true; } catch (e3) {}
            }

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            ctrlNull.property('ADBE Transform Group').property('ADBE Position').setValue(is3D ? [centerPt[0], centerPt[1], centerPt[2] || 0] : [centerPt[0], centerPt[1]]);

            addSliderControl(ctrlNull, 'Start Radius', startRadius);
            addSliderControl(ctrlNull, 'End Radius', endRadius);
            addSliderControl(ctrlNull, 'Turns', turns);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Offset', angleOffset);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                if (is3D && !layer.threeDLayer) {
                    try { layer.threeDLayer = true; } catch (e) {}
                }

                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;
                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getSpiralPoint(i, numLayers, startRadius, endRadius, turns, direction, angleOffset, depthSpread, axis, reverseOrder)
                    : { x: startRadius * Math.cos(i * 0.5), y: startRadius * Math.sin(i * 0.5), z: 0, angleDeg: 0 };

                posProp.setValue(is3D ? [pt.x, pt.y, pt.z] : [pt.x, pt.y]);

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;

                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("End Radius")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("End Radius")) {',
                    '    var r0 = ctrl.effect("Start Radius") ? ctrl.effect("Start Radius")("Slider") : ' + startRadius + ';',
                    '    var r1 = ctrl.effect("End Radius")("Slider");',
                    '    var tCount = ctrl.effect("Turns") ? ctrl.effect("Turns")("Slider") : ' + turns + ';',
                    '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var frac = (N > 1) ? (' + logicalIdx + ' / (N - 1)) : 0;',
                    '    var r = r0 + frac * (r1 - r0);',
                    '    var a = (off + rot + ' + direction + ' * frac * tCount * 360) * (Math.PI / 180);',
                    '    var x = r * Math.cos(a);',
                    '    var y = r * Math.sin(a);',
                    '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }

                if (orientation === 'facecenter') {
                    var rotPropFace = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation');
                    if (rotPropFace && (!rotPropFace.expression || overwrite)) {
                        rotPropFace.expression = 'var p = transform.position; Math.atan2(-p[1], -p[0]) * (180 / Math.PI);';
                    }
                } else if (orientation === 'tangent') {
                    var rotPropTan = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation');
                    if (rotPropTan && (!rotPropTan.expression || overwrite)) {
                        rotPropTan.expression = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                            'if (ctrl) {',
                            '    var tCount = ctrl.effect("Turns") ? ctrl.effect("Turns")("Slider") : ' + turns + ';',
                            '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                            '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                            '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                            '    var frac = (N > 1) ? (' + logicalIdx + ' / (N - 1)) : 0;',
                            '    off + rot + ' + direction + ' * frac * tCount * 360 + 90;',
                            '} else {',
                            '    value;',
                            '}'
                        ].join('\n');
                    }
                }
            }

            return Host.success('Arranged ' + numLayers + ' layer(s) in a Spiral centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                layerCount: numLayers,
                shape: 'Spiral',
                center: centerPt
            });
        } catch (err) {
            return Host.error('Failed to create Spiral Arrangement: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 6. SPHERE ARRANGEMENT (3D Uniform Fibonacci)
    // =========================================================================
    function executeSphereArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a sphere.', 'INSUFFICIENT_LAYERS');
        }

        var radius = typeof params.radius === 'number' && !isNaN(params.radius) ? Math.abs(params.radius) : 500;
        var rotation = typeof params.rotation === 'number' ? params.rotation : 0;
        var orientation = String(params.orientation || 'facecenter').toLowerCase();
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, true, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Sphere Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.threeDLayer = true;
            ctrlNull.label = 11;

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            ctrlNull.property('ADBE Transform Group').property('ADBE Position').setValue([centerPt[0], centerPt[1], centerPt[2] || 0]);

            addSliderControl(ctrlNull, 'Radius', radius);
            addSliderControl(ctrlNull, 'Rotation', rotation);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                if (!layer.threeDLayer) {
                    try { layer.threeDLayer = true; } catch (e) {}
                }

                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;
                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getSpherePoint(i, numLayers, radius, rotation)
                    : { x: radius * Math.cos(i), y: radius * Math.sin(i), z: 0 };

                posProp.setValue([pt.x, pt.y, pt.z]);

                if (orientation === 'facecenter') {
                    var oProp = tr.property('ADBE Orientation');
                    if (oProp && (!oProp.expression || overwrite)) {
                        oProp.expression = 'lookAt(toWorld(anchorPoint), parent ? parent.toWorld(parent.anchorPoint) : [thisComp.width/2, thisComp.height/2, 0]);';
                    }
                }
            }

            return Host.success('Arranged ' + numLayers + ' layer(s) on a 3D Sphere centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                layerCount: numLayers,
                shape: 'Sphere',
                center: centerPt
            });
        } catch (err) {
            return Host.error('Failed to create Sphere Arrangement: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 7. CLONE AND ARRANGE
    // =========================================================================
    function executeCloneArrange(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Please select a layer to clone and arrange.', 'NO_LAYERS_SELECTED');
        }

        var sourceLayer = selected[0];
        var cloneCount = typeof params.count === 'number' && params.count > 0 ? Math.floor(params.count) : 6;
        var shape = String(params.shape || 'circle').toLowerCase();

        var undoName = 'SenseyFlow - Clone and Arrange';
        app.beginUndoGroup(undoName);
        try {
            var newLayers = [sourceLayer];
            for (var c = 1; c < cloneCount; c++) {
                var dup = sourceLayer.duplicate();
                dup.name = sourceLayer.name + ' ' + (c + 1);
                newLayers.push(dup);
            }

            // Select all cloned layers
            for (var s = 0; s < comp.layers.length; s++) {
                comp.layers[s + 1].selected = false;
            }
            for (var k = 0; k < newLayers.length; k++) {
                newLayers[k].selected = true;
            }

            // Apply arrangement directly while still inside the undo group
            switch (shape) {
                case 'cylinder':
                case '3dcylinder':
                    return executeCylinderArrangement(params);
                case 'grid':
                    return executeGridArrangement(params);
                case 'arc':
                    return executeArcArrangement(params);
                case 'spiral':
                    return executeSpiralArrangement(params);
                case 'sphere':
                    return executeSphereArrangement(params);
                case 'circle':
                default:
                    return executeCircleArrangement(params);
            }
        } catch (err) {
            return Host.error('Failed to clone and arrange layers: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * SQUARE ARRANGEMENT (Perimeter-balanced 4-sided distribution)
     */
    function executeSquareArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a square.', 'INSUFFICIENT_LAYERS');
        }

        var size = typeof params.size === 'number' && !isNaN(params.size) ? Math.abs(params.size) : (typeof params.radius === 'number' ? params.radius * 1.5 : 500);
        var offset = typeof params.offset === 'number' ? params.offset : 0;
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, false, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Square Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11;

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            var ctrlPos = ctrlNull.property('ADBE Transform Group').property('ADBE Position');
            if (ctrlPos) {
                ctrlPos.setValue([centerPt[0], centerPt[1]]);
            }

            addSliderControl(ctrlNull, 'Size', size);
            addSliderControl(ctrlNull, 'Offset', offset);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getSquarePoint(i, numLayers, size, offset, reverseOrder)
                    : { x: 0, y: 0 };

                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(layer, [pt.x, pt.y]);
                } else {
                    posProp.setValue([pt.x, pt.y]);
                }

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;
                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Size")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Size")) {',
                    '    var s = ctrl.effect("Size")("Slider");',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var perim = 4 * s;',
                    '    var d = ((' + logicalIdx + ' / N) * perim + off) % perim;',
                    '    if (d < 0) d += perim;',
                    '    var h = s / 2;',
                    '    var x = 0, y = 0;',
                    '    if (d < s) {',
                    '        x = -h + d; y = -h;',
                    '    } else if (d < 2 * s) {',
                    '        x = h; y = -h + (d - s);',
                    '    } else if (d < 3 * s) {',
                    '        x = h - (d - 2 * s); y = h;',
                    '    } else {',
                    '        x = -h; y = h - (d - 3 * s);',
                    '    }',
                    '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }
            }

            return Host.success('Arranged ' + numLayers + ' layers in a Square centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                count: numLayers,
                shape: 'square'
            });
        } catch (err) {
            return Host.error('Failed to arrange layers in a square: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * RECTANGLE ARRANGEMENT (Perimeter-balanced 4-sided distribution with independent W & H)
     */
    function executeRectangleArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a rectangle.', 'INSUFFICIENT_LAYERS');
        }

        var width = typeof params.width === 'number' && !isNaN(params.width) ? Math.abs(params.width) : (typeof params.radius === 'number' ? params.radius * 2 : 600);
        var height = typeof params.height === 'number' && !isNaN(params.height) ? Math.abs(params.height) : (typeof params.radius === 'number' ? params.radius * 1.2 : 400);
        var offset = typeof params.offset === 'number' ? params.offset : 0;
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, false, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Rectangle Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11;

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            var ctrlPos = ctrlNull.property('ADBE Transform Group').property('ADBE Position');
            if (ctrlPos) {
                ctrlPos.setValue([centerPt[0], centerPt[1]]);
            }

            addSliderControl(ctrlNull, 'Width', width);
            addSliderControl(ctrlNull, 'Height', height);
            addSliderControl(ctrlNull, 'Offset', offset);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getRectanglePoint(i, numLayers, width, height, offset, reverseOrder)
                    : { x: 0, y: 0 };

                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(layer, [pt.x, pt.y]);
                } else {
                    posProp.setValue([pt.x, pt.y]);
                }

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;
                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Width")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Width") && ctrl.effect("Height")) {',
                    '    var w = ctrl.effect("Width")("Slider");',
                    '    var h = ctrl.effect("Height")("Slider");',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var perim = 2 * (w + h);',
                    '    var d = ((' + logicalIdx + ' / N) * perim + off) % perim;',
                    '    if (d < 0) d += perim;',
                    '    var halfW = w / 2, halfH = h / 2;',
                    '    var x = 0, y = 0;',
                    '    if (d < w) {',
                    '        x = -halfW + d; y = -halfH;',
                    '    } else if (d < w + h) {',
                    '        x = halfW; y = -halfH + (d - w);',
                    '    } else if (d < 2 * w + h) {',
                    '        x = halfW - (d - (w + h)); y = halfH;',
                    '    } else {',
                    '        x = -halfW; y = halfH - (d - (2 * w + h));',
                    '    }',
                    '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }
            }

            return Host.success('Arranged ' + numLayers + ' layers in a Rectangle centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                count: numLayers,
                shape: 'rectangle'
            });
        } catch (err) {
            return Host.error('Failed to arrange layers in a rectangle: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * LINE ARRANGEMENT (Horizontal or Vertical equidistant layout centered on Master Null)
     */
    function executeLineArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in a line.', 'INSUFFICIENT_LAYERS');
        }

        var spacing = typeof params.spacing === 'number' && !isNaN(params.spacing) ? params.spacing : 150;
        var isVertical = (params.axis === 'vertical' || params.axis === 'V' || params.isVertical);
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, false, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Line Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11;

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            var ctrlPos = ctrlNull.property('ADBE Transform Group').property('ADBE Position');
            if (ctrlPos) {
                ctrlPos.setValue([centerPt[0], centerPt[1]]);
            }

            addSliderControl(ctrlNull, 'Spacing', spacing);
            addSliderControl(ctrlNull, 'Offset', 0);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getLinePoint(i, numLayers, spacing, isVertical, reverseOrder)
                    : { x: isVertical ? 0 : (i - (numLayers - 1) / 2) * spacing, y: isVertical ? (i - (numLayers - 1) / 2) * spacing : 0 };

                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(layer, [pt.x, pt.y]);
                } else {
                    posProp.setValue([pt.x, pt.y]);
                }

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;
                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Spacing")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Spacing")) {',
                    '    var sp = ctrl.effect("Spacing")("Slider");',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var d = (' + logicalIdx + ' - (N - 1) / 2) * sp + off;',
                    '    var x = ' + (isVertical ? '0' : 'd') + ';',
                    '    var y = ' + (isVertical ? 'd' : '0') + ';',
                    '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }
            }

            return Host.success('Arranged ' + numLayers + ' layers in a ' + (isVertical ? 'Vertical' : 'Horizontal') + ' Line centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                count: numLayers,
                shape: 'line'
            });
        } catch (err) {
            return Host.error('Failed to arrange layers in a line: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * ELLIPSE ARRANGEMENT (Independent X and Y radii)
     */
    function executeEllipseArrangement(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targets = filterTargetLayers(comp.selectedLayers);
        var numLayers = targets.length;
        if (numLayers < 1) {
            return Host.error('Please select at least 1 layer to arrange in an ellipse.', 'INSUFFICIENT_LAYERS');
        }

        var radiusX = typeof params.radiusX === 'number' && !isNaN(params.radiusX) ? Math.abs(params.radiusX) : (typeof params.radius === 'number' ? params.radius : 500);
        var radiusY = typeof params.radiusY === 'number' && !isNaN(params.radiusY) ? Math.abs(params.radiusY) : (typeof params.radius === 'number' ? params.radius * 0.6 : 300);
        var offset = typeof params.offset === 'number' ? params.offset : 0;
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);
        var overwrite = Boolean(params.overwrite);

        var centerPt = getCenterPoint(comp, targets, false, params);
        var commonParent = getCommonParent(targets);

        var undoName = 'SenseyFlow - Ellipse Arrangement';
        app.beginUndoGroup(undoName);
        try {
            var ctrlNull = comp.layers.addNull();
            ctrlNull.name = getUniqueLayerName(comp, LAYOUT_NULL_NAME);
            ctrlNull.label = 11;

            if (commonParent) {
                ctrlNull.parent = commonParent;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                    centerPt = Host.Core.Transforms.compToLayerSpace(commonParent, centerPt);
                }
            }

            var ctrlPos = ctrlNull.property('ADBE Transform Group').property('ADBE Position');
            if (ctrlPos) {
                ctrlPos.setValue([centerPt[0], centerPt[1]]);
            }

            addSliderControl(ctrlNull, 'Radius X', radiusX);
            addSliderControl(ctrlNull, 'Radius Y', radiusY);
            addSliderControl(ctrlNull, 'Offset', offset);
            addSliderControl(ctrlNull, 'Rotation', 0);
            addSliderControl(ctrlNull, 'Layer Count', numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlNull.name);

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                layer.parent = ctrlNull;

                var pt = Spatial
                    ? Spatial.getEllipsePoint(i, numLayers, radiusX, radiusY, offset, reverseOrder)
                    : { x: 0, y: 0 };

                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(layer, [pt.x, pt.y]);
                } else {
                    posProp.setValue([pt.x, pt.y]);
                }

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;
                var posExpr = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Radius X")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Radius X") && ctrl.effect("Radius Y")) {',
                    '    var rx = ctrl.effect("Radius X")("Slider");',
                    '    var ry = ctrl.effect("Radius Y")("Slider");',
                    '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var a = (off + rot + (' + logicalIdx + ' * 360 / N)) * (Math.PI / 180);',
                    '    var x = rx * Math.cos(a);',
                    '    var y = ry * Math.sin(a);',
                    '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ].join('\n');

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExpr;
                }
            }

            return Host.success('Arranged ' + numLayers + ' layers in an Ellipse centered on Master Null (' + ctrlNull.name + ').', {
                controller: ctrlNull.name,
                count: numLayers,
                shape: 'ellipse'
            });
        } catch (err) {
            return Host.error('Failed to arrange layers in an ellipse: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * Unified Arrangement Handler
     */
    function executeApplyArrangement(params) {
        params = params || {};
        var shape = String(params.shape || params.type || 'circle').toLowerCase();
        switch (shape) {
            case 'square':
                return executeSquareArrangement(params);
            case 'rectangle':
            case 'rect':
                return executeRectangleArrangement(params);
            case 'line':
            case 'linear':
                return executeLineArrangement(params);
            case 'ellipse':
                return executeEllipseArrangement(params);
            case 'cylinder':
            case '3dcylinder':
                return executeCylinderArrangement(params);
            case 'grid':
                return executeGridArrangement(params);
            case 'arc':
                return executeArcArrangement(params);
            case 'spiral':
                return executeSpiralArrangement(params);
            case 'helix':
                var helixParams = {};
                if (params) {
                    for (var hp in params) {
                        if (params.hasOwnProperty(hp)) helixParams[hp] = params[hp];
                    }
                }
                helixParams.turns = 3;
                helixParams.is3D = true;
                return executeCylinderArrangement(helixParams);
            case 'sphere':
                return executeSphereArrangement(params);
            case 'clone':
                return executeCloneArrange(params);
            case 'circle':
            default:
                return executeCircleArrangement(params);
        }
    }

    /**
     * Feature Router
     */
    function handleAction(action, params) {
        params = params || {};
        switch (action) {
            case 'ping':
                return Host.success('Arrangements router ready.', { feature: 'arrangements', status: 'ready' });

            case 'circle':
            case 'createCircle':
                return executeCircleArrangement(params);

            case 'square':
            case 'createSquare':
                return executeSquareArrangement(params);

            case 'rectangle':
            case 'createRectangle':
                return executeRectangleArrangement(params);

            case 'line':
            case 'createLine':
                return executeLineArrangement(params);

            case 'ellipse':
            case 'createEllipse':
                return executeEllipseArrangement(params);

            case 'cylinder':
            case 'createCylinder':
                return executeCylinderArrangement(params);

            case 'grid':
            case 'createGrid':
                return executeGridArrangement(params);

            case 'arc':
            case 'createArc':
                return executeArcArrangement(params);

            case 'spiral':
            case 'createSpiral':
                return executeSpiralArrangement(params);

            case 'sphere':
            case 'createSphere':
                return executeSphereArrangement(params);

            case 'clone':
            case 'cloneArrange':
                return executeCloneArrange(params);

            case 'apply':
            case 'arrange':
            case 'applyArrangement':
                return executeApplyArrangement(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Arrangements.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('arrangements', handleAction);
    Host.registerFeature('layout', handleAction);
})($.global);
