/**
 * SenseyFlow Feature Router - Carousel System (2D & 3D)
 * @module SenseyFlowHost.Features.Carousel
 * 
 * SENSEIFLOW v1.0 — CAROUSEL SYSTEM
 * Production-grade Carousel engine backed by Shared Spatial Engine:
 * - 2D Horizontal, Vertical & Circular Carousel
 * - 3D Circular Carousel along X, Y, or Z axis
 * - Master Null ('SF Carousel Controller') placed at true visual center
 * - Seamless periodicity over Progress (0% -> 100% full continuous cycle)
 * - Zero double-offsetting and zero double-rotation bugs
 * - Orientation modes: Face Center (via lookAt), Tangent, None
 * - Robust slider parameter controls: Carousel Progress, Spacing, Radius, Rotation, Offset
 * - Single undo groups with try...finally error resilience
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    var Spatial = (Host.Core && Host.Core.Spatial) ? Host.Core.Spatial : null;

    var CAROUSEL_NULL_NAME = 'SF • Carousel';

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
     * Find or retrieve existing Carousel Controller in comp
     * @param {CompItem} comp 
     * @returns {Layer|null}
     */
    function findExistingCarouselNull(comp) {
        if (!comp) return null;
        var candidateNames = [
            CAROUSEL_NULL_NAME,
            'SF Carousel Controller',
            'SenseiFlow Carousel',
            'SF_Carousel_CTRL'
        ];

        // 1. Check selected layers first if user specifically selected controller
        if (comp.selectedLayers && comp.selectedLayers.length > 0) {
            for (var s = 0; s < comp.selectedLayers.length; s++) {
                var selL = comp.selectedLayers[s];
                if (selL.nullLayer) {
                    for (var c = 0; c < candidateNames.length; c++) {
                        if (selL.name === candidateNames[c] || selL.name.indexOf('SF Carousel') !== -1 || selL.name.indexOf('SF • Carousel') !== -1) {
                            return selL;
                        }
                    }
                }
            }
        }

        // 2. Search all layers in comp
        for (var i = 1; i <= comp.numLayers; i++) {
            var lyr = comp.layer(i);
            if (lyr.nullLayer) {
                for (var j = 0; j < candidateNames.length; j++) {
                    if (lyr.name === candidateNames[j] || lyr.name.indexOf('SF Carousel') !== -1 || lyr.name.indexOf('SF • Carousel') !== -1) {
                        return lyr;
                    }
                }
            }
        }
        return null;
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
     * Get or create Master Carousel Null Controller
     * @param {CompItem} comp 
     * @param {boolean} is3D 
     * @param {Array<number>} centerPt 
     * @param {Layer|null} [parentLayer]
     * @returns {{nullLayer: Layer, isNew: boolean}}
     */
    function getOrCreateCarouselNull(comp, is3D, centerPt, parentLayer) {
        var existing = findExistingCarouselNull(comp);
        if (existing) {
            if (is3D && !existing.threeDLayer) {
                try { existing.threeDLayer = true; } catch (e3) {}
            }
            return { nullLayer: existing, isNew: false };
        }

        var ctrlNull = comp.layers.addNull();
        ctrlNull.name = getUniqueLayerName(comp, CAROUSEL_NULL_NAME);
        ctrlNull.label = 13; // Royal purple
        if (is3D) {
            try { ctrlNull.threeDLayer = true; } catch (e) {}
        }

        if (parentLayer) {
            ctrlNull.parent = parentLayer;
            if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToLayerSpace === 'function') {
                centerPt = Host.Core.Transforms.compToLayerSpace(parentLayer, centerPt);
            }
        }

        var posProp = ctrlNull.property('ADBE Transform Group').property('ADBE Position');
        if (posProp && centerPt) {
            posProp.setValue(is3D ? [centerPt[0], centerPt[1], centerPt[2] || 0] : [centerPt[0], centerPt[1]]);
        }

        return { nullLayer: ctrlNull, isNew: true };
    }

    /**
     * Ensure all Carousel slider controls exist on the controller
     * @param {Layer} ctrlNull 
     * @param {Object} params 
     * @param {boolean} is3D 
     * @param {number} numLayers 
     */
    function ensureCarouselSliders(ctrlNull, params, is3D, numLayers) {
        params = params || {};
        var defaultSpacing = (is3D && numLayers && numLayers > 0) ? (360 / numLayers) : 120;
        var spVal = (typeof params.spacing === 'number' && !isNaN(params.spacing)) ? params.spacing : defaultSpacing;
        var radVal = (typeof params.radius === 'number' && !isNaN(params.radius)) ? Math.abs(params.radius) : 500;
        var progVal = (typeof params.progress === 'number' && !isNaN(params.progress)) ? params.progress : 0;
        var rotVal = (typeof params.rotation === 'number' && !isNaN(params.rotation)) ? params.rotation : 0;
        var offVal = (typeof params.offset === 'number' && !isNaN(params.offset)) ? params.offset : 0;
        var vOffVal = (typeof params.verticalOffset === 'number' && !isNaN(params.verticalOffset)) ? params.verticalOffset : 0;

        addSliderControl(ctrlNull, 'Carousel Progress', progVal);
        addSliderControl(ctrlNull, 'Spacing', spVal);
        addSliderControl(ctrlNull, 'Radius', radVal);
        addSliderControl(ctrlNull, 'Rotation', rotVal);
        addSliderControl(ctrlNull, 'Offset', offVal);
        addSliderControl(ctrlNull, 'Vertical Offset', vOffVal);
        addSliderControl(ctrlNull, 'Depth', vOffVal);
        addSliderControl(ctrlNull, 'Layer Count', numLayers || 1);
    }

    // =========================================================================
    // 1. CREATE 2D CAROUSEL (Horizontal, Vertical, or Circular)
    // =========================================================================
    function executeCreateCarousel2D(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found. Please open or select a comp.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Please select at least 1 layer to create a 2D Carousel.', 'NO_LAYERS_SELECTED');
        }

        var targets = [];
        for (var s = 0; s < selected.length; s++) {
            var cand = selected[s];
            if (cand.name !== CAROUSEL_NULL_NAME && cand.name !== 'SF Carousel Controller' && cand.name.indexOf('SF Carousel') === -1 && cand.name.indexOf('SF • Carousel') === -1) {
                targets.push(cand);
            }
        }

        if (targets.length === 0) {
            return Host.error('Please select layers to include in the 2D Carousel.', 'INSUFFICIENT_LAYERS');
        }

        var commonParent = targets[0].parent;
        for (var cp = 1; cp < targets.length; cp++) {
            if (targets[cp].parent !== commonParent) {
                commonParent = null;
                break;
            }
        }

        var isVertical = (params.axis === 'vertical' || params.axis === 'V' || params.mode === 'vertical' || params.mode === '2D_V');
        var isCircular = (params.mode === 'circular' || params.mode === '2D_C' || params.isCircular);
        var doAnimate = Boolean(params.animate);
        var animDuration = typeof params.duration === 'number' && params.duration > 0 ? params.duration : (comp.duration || 5.0);
        var overwrite = Boolean(params.overwrite);
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);

        var numLayers = targets.length;
        var spacing = (typeof params.spacing === 'number' && !isNaN(params.spacing) && params.spacing > 0)
            ? params.spacing
            : 120;
        var radius = typeof params.radius === 'number' && !isNaN(params.radius) ? Math.abs(params.radius) : 500;

        var centerPt = getCenterPoint(comp, targets, false, params);

        var undoName = 'SenseyFlow - Create 2D Carousel';
        app.beginUndoGroup(undoName);
        try {
            var masterResult = getOrCreateCarouselNull(comp, false, centerPt, commonParent);
            var ctrlNull = masterResult.nullLayer;
            var ctrlName = ctrlNull.name;

            ensureCarouselSliders(ctrlNull, {
                spacing: spacing,
                radius: radius,
                progress: typeof params.progress === 'number' ? params.progress : 0,
                rotation: params.rotation,
                offset: params.offset,
                verticalOffset: params.verticalOffset
            }, false, numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlName);
            var processed = 0;
            var skippedExpressions = 0;

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];
                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                // Parent to Master Null
                layer.parent = ctrlNull;

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;

                // Compute exact local static position (NO double-offsetting!)
                var pt;
                if (isCircular) {
                    pt = Spatial
                        ? Spatial.getCirclePoint(logicalIdx, numLayers, radius, params.offset || 0, 'Z', false)
                        : { x: radius * Math.cos((logicalIdx * 360 / Math.max(1, numLayers)) * Math.PI / 180), y: radius * Math.sin((logicalIdx * 360 / Math.max(1, numLayers)) * Math.PI / 180), z: 0 };
                } else {
                    pt = Spatial
                        ? Spatial.get2DCarouselLinearPoint(logicalIdx, numLayers, spacing, 0, isVertical)
                        : { x: isVertical ? 0 : (logicalIdx - (numLayers - 1) / 2) * spacing, y: isVertical ? (logicalIdx - (numLayers - 1) / 2) * spacing : 0 };
                }

                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(layer, [pt.x, pt.y]);
                } else {
                    posProp.setValue([pt.x, pt.y]);
                }

                // Live Procedural Carousel Position Expression
                var posExprLines;
                if (isCircular) {
                    posExprLines = [
                        'var ctrl = null;',
                        'try { ctrl = parent; } catch (e) {}',
                        'if (!ctrl || !ctrl.effect("Radius")) {',
                        '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                        '}',
                        'if (ctrl && ctrl.effect("Radius")) {',
                        '    var r = ctrl.effect("Radius")("Slider");',
                        '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                        '    var sp = (N > 1) ? (ctrl.effect("Spacing") ? ctrl.effect("Spacing")("Slider") : (360 / N)) : 0;',
                        '    var prog = ctrl.effect("Carousel Progress") ? ctrl.effect("Carousel Progress")("Slider") : 0;',
                        '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                        '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                        '    var idx = ' + logicalIdx + ';',
                        '    var a = (off + rot + (prog / 100) * 360 + idx * sp) * (Math.PI / 180);',
                        '    var x = r * Math.cos(a);',
                        '    var y = r * Math.sin(a);',
                        '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                        '} else {',
                        '    value;',
                        '}'
                    ];
                } else {
                    posExprLines = [
                        'var ctrl = null;',
                        'try { ctrl = parent; } catch (e) {}',
                        'if (!ctrl || !ctrl.effect("Spacing")) {',
                        '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                        '}',
                        'if (ctrl && ctrl.effect("Spacing")) {',
                        '    var sp = ctrl.effect("Spacing")("Slider");',
                        '    var prog = ctrl.effect("Carousel Progress") ? ctrl.effect("Carousel Progress")("Slider") : 0;',
                        '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                        '    var idx = ' + logicalIdx + ';',
                        '    var offset = (idx - (N - 1) / 2) * sp + (prog / 100) * (N * sp);',
                        '    var x = ' + (isVertical ? '0' : 'offset') + ';',
                        '    var y = ' + (isVertical ? 'offset' : '0') + ';',
                        '    (value.length > 2) ? [x, y, value[2]] : [x, y];',
                        '} else {',
                        '    value;',
                        '}'
                    ];
                }

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExprLines.join('\n');
                } else {
                    skippedExpressions++;
                }

                processed++;
            }

            if (doAnimate) {
                var progSlider = ctrlNull.effect('Carousel Progress') ? ctrlNull.effect('Carousel Progress').property('ADBE Slider Control-0001') : null;
                if (progSlider) {
                    progSlider.setValueAtTime(0, 0);
                    progSlider.setValueAtTime(animDuration, 100);
                }
            }

            var axisName = isCircular ? 'Circular' : (isVertical ? 'Vertical' : 'Horizontal');
            var msg = 'Created 2D ' + axisName + ' Carousel with ' + processed + ' layers centered on Master Null (' + ctrlName + ').';

            return Host.success(msg, {
                controller: ctrlName,
                layerCount: processed,
                skipped: skippedExpressions,
                axis: axisName,
                spacing: spacing,
                radius: radius,
                center: centerPt,
                mode: '2D'
            });
        } catch (err) {
            return Host.error('Failed to create 2D Carousel: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 2. CREATE 3D CIRCULAR CAROUSEL
    // =========================================================================
    function executeCreateCarousel3D(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found. Please open or select a comp.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Please select at least 1 layer to create a 3D Carousel.', 'NO_LAYERS_SELECTED');
        }

        var targets = [];
        for (var s = 0; s < selected.length; s++) {
            var cand = selected[s];
            if (cand.name !== CAROUSEL_NULL_NAME && cand.name !== 'SF Carousel Controller' && cand.name.indexOf('SF Carousel') === -1 && cand.name.indexOf('SF • Carousel') === -1) {
                targets.push(cand);
            }
        }

        if (targets.length === 0) {
            return Host.error('Please select layers to include in the 3D Carousel.', 'INSUFFICIENT_LAYERS');
        }

        var commonParent3D = targets[0].parent;
        for (var cp3 = 1; cp3 < targets.length; cp3++) {
            if (targets[cp3].parent !== commonParent3D) {
                commonParent3D = null;
                break;
            }
        }

        var radius = typeof params.radius === 'number' && !isNaN(params.radius) ? Math.abs(params.radius) : 500;
        var offsetDeg = typeof params.offset === 'number' && !isNaN(params.offset) ? params.offset : 0;
        var verticalOffset = typeof params.verticalOffset === 'number' && !isNaN(params.verticalOffset) ? params.verticalOffset : 0;
        var axis = (params.axis === 'X' || params.axis === 'x') ? 'X' : ((params.axis === 'Z' || params.axis === 'z') ? 'Z' : 'Y');
        var orientToCenter = params.orient !== false;
        var orientationMode = String(params.orientation || (orientToCenter ? 'facecenter' : 'none')).toLowerCase();
        var doAnimate = Boolean(params.animate);
        var animDuration = typeof params.duration === 'number' && params.duration > 0 ? params.duration : (comp.duration || 5.0);
        var overwrite = Boolean(params.overwrite);
        var reverseOrder = Boolean(params.reverse || params.reverseOrder);

        var numLayers = targets.length;
        var spacingDeg = (typeof params.spacing === 'number' && !isNaN(params.spacing) && params.spacing > 0)
            ? params.spacing
            : (numLayers > 1 ? (360 / numLayers) : 360);

        var centerPt = getCenterPoint(comp, targets, true, params);

        var undoName = 'SenseyFlow - Create 3D Carousel';
        app.beginUndoGroup(undoName);
        try {
            var masterResult = getOrCreateCarouselNull(comp, true, centerPt, commonParent3D);
            var ctrlNull = masterResult.nullLayer;
            var ctrlName = ctrlNull.name;

            ensureCarouselSliders(ctrlNull, {
                spacing: spacingDeg,
                radius: radius,
                progress: typeof params.progress === 'number' ? params.progress : 0,
                rotation: params.rotation,
                offset: offsetDeg,
                verticalOffset: verticalOffset
            }, true, numLayers);

            var safeCtrlName = Host.JSON.stringify(ctrlName);
            var processed = 0;
            var skippedExpressions = 0;

            for (var i = 0; i < numLayers; i++) {
                var layer = targets[i];

                if (!layer.threeDLayer) {
                    try { layer.threeDLayer = true; } catch (e3d) {}
                }

                var tr = layer.property('ADBE Transform Group');
                if (!tr) continue;

                var posProp = tr.property('ADBE Position');
                if (!posProp) continue;

                // Parent to Master Null
                layer.parent = ctrlNull;

                var logicalIdx = reverseOrder ? (numLayers - 1 - i) : i;

                // Compute exact 3D coordinates via Shared Spatial Engine
                var pt = Spatial
                    ? Spatial.getCirclePoint(logicalIdx, numLayers, radius, offsetDeg, axis, false)
                    : { x: radius * Math.sin((offsetDeg + logicalIdx * spacingDeg) * Math.PI / 180), y: 0, z: radius * Math.cos((offsetDeg + logicalIdx * spacingDeg) * Math.PI / 180), angleDeg: offsetDeg + logicalIdx * spacingDeg };

                var vOffsetLocal = (numLayers > 1) ? ((logicalIdx - (numLayers - 1) / 2) * verticalOffset) : 0;
                var staticPos;
                if (axis === 'Y') {
                    staticPos = [pt.x, vOffsetLocal, pt.z];
                } else if (axis === 'X') {
                    staticPos = [vOffsetLocal, pt.y, pt.z];
                } else {
                    staticPos = [pt.x, pt.y, vOffsetLocal];
                }

                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(layer, staticPos);
                } else {
                    posProp.setValue(staticPos);
                }

                var exprCoordFormula = '';
                if (axis === 'Y') {
                    exprCoordFormula = '    var x = r * Math.sin(a); var y = (idx - (N - 1) / 2) * vOff; var z = r * Math.cos(a);';
                } else if (axis === 'X') {
                    exprCoordFormula = '    var x = (idx - (N - 1) / 2) * vOff; var y = r * Math.sin(a); var z = r * Math.cos(a);';
                } else {
                    exprCoordFormula = '    var x = r * Math.cos(a); var y = r * Math.sin(a); var z = (idx - (N - 1) / 2) * vOff;';
                }

                // Live Procedural 3D Position Expression
                var posExprLines3D = [
                    'var ctrl = null;',
                    'try { ctrl = parent; } catch (e) {}',
                    'if (!ctrl || !ctrl.effect("Radius")) {',
                    '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                    '}',
                    'if (ctrl && ctrl.effect("Radius")) {',
                    '    var r = ctrl.effect("Radius")("Slider");',
                    '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                    '    var sp = (N > 1) ? (ctrl.effect("Spacing") ? ctrl.effect("Spacing")("Slider") : (360 / N)) : 0;',
                    '    var prog = ctrl.effect("Carousel Progress") ? ctrl.effect("Carousel Progress")("Slider") : 0;',
                    '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                    '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                    '    var vOff = ctrl.effect("Vertical Offset") ? ctrl.effect("Vertical Offset")("Slider") : 0;',
                    '    var idx = ' + logicalIdx + ';',
                    '    var a = (off + rot + (prog / 100) * 360 + idx * sp) * (Math.PI / 180);',
                    exprCoordFormula,
                    '    (value.length > 2) ? [x, y, z] : [x, y];',
                    '} else {',
                    '    value;',
                    '}'
                ];

                if (!posProp.expression || posProp.expression === '' || overwrite) {
                    posProp.expression = posExprLines3D.join('\n');
                } else {
                    skippedExpressions++;
                }

                // 3D Orientation (facecenter, tangent, followrotation, none, manual)
                if (orientationMode === 'facecenter') {
                    var rPropFC = (axis === 'X') ? tr.property('ADBE Rotate X') : ((axis === 'Z') ? (tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation')) : tr.property('ADBE Rotate Y'));
                    if (rPropFC && (!rPropFC.expression || overwrite)) {
                        var fcLines = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                            'if (ctrl) {',
                            '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                            '    var sp = (N > 1) ? (ctrl.effect("Spacing") ? ctrl.effect("Spacing")("Slider") : (360 / N)) : 0;',
                            '    var prog = ctrl.effect("Carousel Progress") ? ctrl.effect("Carousel Progress")("Slider") : 0;',
                            '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                            '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                            '    var idx = ' + logicalIdx + ';',
                            '    off + rot + (prog / 100) * 360 + idx * sp;',
                            '} else {',
                            '    value;',
                            '}'
                        ];
                        rPropFC.expression = fcLines.join('\n');
                    }
                } else if (orientationMode === 'tangent' || orientToCenter) {
                    var rotProp = (axis === 'X')
                        ? tr.property('ADBE Rotate X')
                        : ((axis === 'Z')
                            ? (tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation'))
                            : tr.property('ADBE Rotate Y'));

                    if (rotProp && (!rotProp.expression || overwrite)) {
                        var orientLines = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl || !ctrl.effect("Spacing")) {',
                            '    try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {}',
                            '}',
                            'if (ctrl && ctrl.effect("Spacing")) {',
                            '    var N = ctrl.effect("Layer Count") ? Math.max(1, Math.round(ctrl.effect("Layer Count")("Slider"))) : ' + numLayers + ';',
                            '    var sp = (N > 1) ? ctrl.effect("Spacing")("Slider") : (360 / N);',
                            '    var prog = ctrl.effect("Carousel Progress") ? ctrl.effect("Carousel Progress")("Slider") : 0;',
                            '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                            '    var off = ctrl.effect("Offset") ? ctrl.effect("Offset")("Slider") : 0;',
                            '    var idx = ' + logicalIdx + ';',
                            '    off + rot + (prog / 100) * 360 + idx * sp + 90;',
                            '} else {',
                            '    value;',
                            '}'
                        ];
                        rotProp.expression = orientLines.join('\n');
                    }
                } else if (orientationMode === 'followrotation') {
                    var rotPropFR = (axis === 'X') ? tr.property('ADBE Rotate X') : ((axis === 'Z') ? (tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation')) : tr.property('ADBE Rotate Y'));
                    if (rotPropFR && (!rotPropFR.expression || overwrite)) {
                        var frLines = [
                            'var ctrl = null;',
                            'try { ctrl = parent; } catch (e) {}',
                            'if (!ctrl) { try { ctrl = thisComp.layer(' + safeCtrlName + '); } catch (e) {} }',
                            'if (ctrl) {',
                            '    var rot = ctrl.effect("Rotation") ? ctrl.effect("Rotation")("Slider") : 0;',
                            '    var prog = ctrl.effect("Carousel Progress") ? ctrl.effect("Carousel Progress")("Slider") : 0;',
                            '    value + rot + (prog / 100) * 360;',
                            '} else {',
                            '    value;',
                            '}'
                        ];
                        rotPropFR.expression = frLines.join('\n');
                    }
                }

                processed++;
            }

            if (doAnimate) {
                var progSlider3D = ctrlNull.effect('Carousel Progress') ? ctrlNull.effect('Carousel Progress').property('ADBE Slider Control-0001') : null;
                if (progSlider3D) {
                    progSlider3D.setValueAtTime(0, 0);
                    progSlider3D.setValueAtTime(animDuration, 100);
                }
            }

            var msg3d = 'Created 3D Carousel with ' + processed + ' layers on ' + axis + '-axis centered on Master Null (' + ctrlName + ').';

            return Host.success(msg3d, {
                controller: ctrlName,
                layerCount: processed,
                skipped: skippedExpressions,
                axis: axis,
                radius: radius,
                spacing: spacingDeg,
                center: centerPt,
                mode: '3D'
            });
        } catch (err) {
            return Host.error('Failed to create 3D Carousel: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    // =========================================================================
    // 3. UPDATE CAROUSEL
    // =========================================================================
    function executeUpdateCarousel(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var targetCtrl = findExistingCarouselNull(comp);
        if (!targetCtrl) {
            return Host.error('No Master Carousel Controller found to update.', 'CONTROLLER_NOT_FOUND');
        }

        var undoName = 'SenseyFlow - Update Carousel';
        app.beginUndoGroup(undoName);
        try {
            var updatedProps = [];
            if (typeof params.progress === 'number' && !isNaN(params.progress)) {
                addSliderControl(targetCtrl, 'Carousel Progress', params.progress);
                updatedProps.push('Progress: ' + params.progress);
            }
            if (typeof params.radius === 'number' && !isNaN(params.radius)) {
                addSliderControl(targetCtrl, 'Radius', Math.abs(params.radius));
                updatedProps.push('Radius: ' + params.radius);
            }
            if (typeof params.spacing === 'number' && !isNaN(params.spacing)) {
                addSliderControl(targetCtrl, 'Spacing', params.spacing);
                updatedProps.push('Spacing: ' + params.spacing);
            }
            if (typeof params.rotation === 'number' && !isNaN(params.rotation)) {
                addSliderControl(targetCtrl, 'Rotation', params.rotation);
                updatedProps.push('Rotation: ' + params.rotation);
            }
            if (typeof params.offset === 'number' && !isNaN(params.offset)) {
                addSliderControl(targetCtrl, 'Offset', params.offset);
                updatedProps.push('Offset: ' + params.offset);
            }
            if (typeof params.verticalOffset === 'number' && !isNaN(params.verticalOffset)) {
                addSliderControl(targetCtrl, 'Vertical Offset', params.verticalOffset);
                updatedProps.push('Vertical Offset: ' + params.verticalOffset);
            }
            if (typeof params.layerCount === 'number' && !isNaN(params.layerCount)) {
                addSliderControl(targetCtrl, 'Layer Count', Math.max(1, Math.round(params.layerCount)));
                updatedProps.push('Layer Count: ' + params.layerCount);
            }

            return Host.success('Carousel updated (' + updatedProps.join(', ') + ').', {
                controller: targetCtrl.name,
                updated: updatedProps
            });
        } catch (err) {
            return Host.error('Failed to update Carousel: ' + err.message, err.toString());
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
                return Host.success('Carousel router ready.', { feature: 'carousel', status: 'ready' });

            case 'create2D':
            case 'createCarousel2D':
            case 'buildCarousel2D':
                return executeCreateCarousel2D(params);

            case 'create3D':
            case 'createCarousel3D':
            case 'buildCarousel':
            case 'buildCarousel3D':
                return executeCreateCarousel3D(params);

            case 'create':
            case 'createCarousel':
                if (params.mode === '3D' || params.is3D) {
                    return executeCreateCarousel3D(params);
                }
                return executeCreateCarousel2D(params);

            case 'update':
            case 'updateCarousel':
                return executeUpdateCarousel(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Carousel.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('carousel', handleAction);
})($.global);
