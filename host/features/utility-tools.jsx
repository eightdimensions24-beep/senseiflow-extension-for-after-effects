/**
 * SenseyFlow Feature Router - Utility Tools
 * @module SenseyFlowHost.Features.UtilityTools
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    function getActiveComp() {
        return app.project ? app.project.activeItem : null;
    }

    /**
     * Delete all effects from selected layers
     */
    function executeDeleteEffects() {
        var comp = getActiveComp();
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select at least one layer.');
        }

        var totalEffectsRemoved = 0;
        var layersAffected = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Delete Effects', function () {
            for (var i = 0; i < selected.length; i++) {
                var lyr = selected[i];
                if (lyr.locked) continue;

                var fxGroup = lyr.property('ADBE Effect Parade') || lyr.property('Effects');
                if (fxGroup && fxGroup.numProperties > 0) {
                    var fxCount = fxGroup.numProperties;
                    for (var e = fxCount; e >= 1; e--) {
                        try {
                            fxGroup.property(e).remove();
                            totalEffectsRemoved++;
                        } catch (err) {}
                    }
                    layersAffected++;
                }
            }
        });

        if (totalEffectsRemoved === 0) {
            return Host.success('No effects found on selected layer(s).', { count: 0 });
        }

        return Host.success('Removed ' + totalEffectsRemoved + ' effect(s) across ' + layersAffected + ' layer(s).', {
            effectsRemoved: totalEffectsRemoved,
            layersAffected: layersAffected
        });
    }

    /**
     * Recursively remove expressions from a PropertyGroup or Layer
     * @param {PropertyGroup|Layer} group 
     * @param {{ count: number }} counter 
     */
    function removeExpressionsFromGroup(group, counter) {
        if (!group) return;
        var numProps = 0;
        try {
            numProps = group.numProperties || 0;
        } catch (eNum) {
            numProps = 0;
        }
        if (!numProps) return;

        for (var i = 1; i <= numProps; i++) {
            var prop = null;
            try {
                prop = group.property(i);
            } catch (eProp) {
                continue;
            }
            if (!prop) continue;

            try {
                if (prop.propertyType === PropertyType.PROPERTY) {
                    var canExpr = false;
                    try {
                        canExpr = Boolean(prop.canSetExpression);
                    } catch (eCan) {
                        canExpr = false;
                    }

                    if (canExpr) {
                        var hadExpr = false;
                        try {
                            hadExpr = Boolean(prop.expressionEnabled) || (prop.expression && prop.expression !== '');
                        } catch (eCheck) {
                            hadExpr = false;
                        }

                        if (hadExpr) {
                            try { prop.expressionEnabled = false; } catch (eDis1) {}
                            try { prop.expression = ''; } catch (eClr) {}
                            try { prop.expressionEnabled = false; } catch (eDis2) {}
                            counter.count++;
                        }
                    }
                } else if (prop.propertyType === PropertyType.INDEXED_GROUP || prop.propertyType === PropertyType.NAMED_GROUP) {
                    removeExpressionsFromGroup(prop, counter);
                }
            } catch (eScan) {}
        }
    }

    /**
     * Safely remove expressions from all expression-enabled properties on selected layer(s) recursively
     * Preserves all keyframes, values, and timing intact.
     * Single undo group: "SenseyFlow - Remove Expressions"
     */
    function executeRemoveExpressions(params) {
        var comp = getActiveComp();
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select at least one layer to remove expressions.');
        }

        var totalRemoved = 0;
        var layersAffected = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Remove Expressions', function () {
            for (var i = 0; i < selected.length; i++) {
                var layer = selected[i];
                if (layer.locked) continue;

                var counter = { count: 0 };
                removeExpressionsFromGroup(layer, counter);

                if (counter.count > 0) {
                    totalRemoved += counter.count;
                    layersAffected++;
                }
            }
        });

        if (totalRemoved === 0) {
            return Host.success('No active expressions found on selected layer(s).', { count: 0 });
        }

        return Host.success('Removed ' + totalRemoved + ' expression(s) across ' + layersAffected + ' layer(s).', {
            expressionsRemoved: totalRemoved,
            layersAffected: layersAffected
        });
    }

    /**
     * Reset layer transforms (Anchor, Position, Scale, Rotation, Opacity)
     * Deletes existing keyframes on transform properties so no old animation remains,
     * explicitly disables and clears expressions, and restores intended default transform values.
     */
    function executeResetTransform() {
        var comp = getActiveComp();
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select at least one layer to reset.');
        }

        var resetCount = 0;

        function clearPropertyKeys(prop) {
            if (!prop || !prop.canVaryOverTime) return;
            try {
                for (var rk = prop.numKeys; rk >= 1; rk--) {
                    try {
                        prop.removeKey(rk);
                    } catch (eRk) {}
                }
            } catch (eKeys) {}
        }

        function clearPropertyExpression(prop) {
            if (!prop) return;
            var canExpr = false;
            try {
                canExpr = Boolean(prop.canSetExpression);
            } catch (eCan) {
                canExpr = false;
            }
            if (!canExpr) return;

            // 1. Explicitly disable expression first to prevent active evaluation errors
            try {
                if (prop.expressionEnabled) {
                    prop.expressionEnabled = false;
                }
            } catch (eDis1) {}

            // 2. Clear expression text
            try {
                if (prop.expression && prop.expression !== '') {
                    prop.expression = '';
                }
            } catch (eClr1) {
                // Retry after forcing disable
                try { prop.expressionEnabled = false; } catch (eDisRetry) {}
                try { prop.expression = ''; } catch (eClrRetry) {}
            }

            // 3. Ensure expression remains disabled
            try {
                if (prop.expressionEnabled) {
                    prop.expressionEnabled = false;
                }
            } catch (eDis2) {}
        }

        function resetProperty(prop, val) {
            if (!prop) return;

            // Step 1: Remove all existing keyframes
            clearPropertyKeys(prop);

            // Step 2: Explicitly disable and clear expressions before setting default value
            clearPropertyExpression(prop);

            // Step 3: Set default value
            if (val !== undefined && val !== null) {
                try {
                    prop.setValue(val);
                } catch (eVal) {
                    try {
                        var curTime = (comp && typeof comp.time === 'number') ? comp.time : 0;
                        prop.setValueAtTime(curTime, val);
                    } catch (eValTime) {}
                }
            }

            // Step 4: Re-verify expression is cleared & disabled after setting value
            clearPropertyExpression(prop);
        }

        Host.Core.Helpers.withUndo('SenseyFlow - Reset Transform', function () {
            for (var i = 0; i < selected.length; i++) {
                var lyr = selected[i];
                if (lyr.locked) continue;

                var tr = lyr.property('ADBE Transform Group') || lyr.property('Transform');
                if (!tr) continue;

                try {
                    var is3D = Boolean(lyr.threeDLayer);
                    var isShape = Boolean((typeof ShapeLayer !== 'undefined' && lyr instanceof ShapeLayer) || lyr.property('ADBE Root Vectors Group'));
                    var isText = Boolean((typeof TextLayer !== 'undefined' && lyr instanceof TextLayer) || lyr.property('ADBE Text Properties'));
                    var isCamera = Boolean((typeof CameraLayer !== 'undefined' && lyr instanceof CameraLayer) || (lyr.matchName === 'ADBE Camera Layer'));
                    var isLight = Boolean((typeof LightLayer !== 'undefined' && lyr instanceof LightLayer) || (lyr.matchName === 'ADBE Light Layer'));

                    // Determine dimensions
                    var w = Number(comp.width);
                    var h = Number(comp.height);
                    try {
                        if (lyr.source && typeof lyr.source.width === 'number' && typeof lyr.source.height === 'number') {
                            w = Number(lyr.source.width);
                            h = Number(lyr.source.height);
                        } else if (typeof lyr.width === 'number' && typeof lyr.height === 'number') {
                            w = Number(lyr.width);
                            h = Number(lyr.height);
                        }
                    } catch (dimErr) {}

                    // 1. Reset Anchor Point (cameras and lights do not have anchor point)
                    if (!isCamera && !isLight) {
                        var anchorProp = tr.property('ADBE Anchor Point') || tr.property('Anchor Point');
                        if (anchorProp) {
                            if (isShape || isText) {
                                resetProperty(anchorProp, is3D ? [0, 0, 0] : [0, 0]);
                            } else {
                                resetProperty(anchorProp, is3D ? [w / 2, h / 2, 0] : [w / 2, h / 2]);
                            }
                        }
                    }

                    // 2. Reset Position (handle separated and unified dimensions)
                    var posProp = tr.property('ADBE Position') || tr.property('Position');
                    var isSeparated = false;
                    try {
                        isSeparated = Boolean(lyr.dimensionsSeparated || (posProp && posProp.dimensionsSeparated));
                    } catch (eSep) {
                        isSeparated = false;
                    }

                    var xPos = tr.property('ADBE Position_0') || tr.xPosition;
                    var yPos = tr.property('ADBE Position_1') || tr.yPosition;
                    var zPos = (is3D || tr.zPosition || tr.property('ADBE Position_2')) ? (tr.zPosition || tr.property('ADBE Position_2')) : null;

                    if (isSeparated) {
                        if (xPos) resetProperty(xPos, Number(comp.width) / 2);
                        if (yPos) resetProperty(yPos, Number(comp.height) / 2);
                        if (zPos) resetProperty(zPos, 0);
                        if (posProp) {
                            clearPropertyKeys(posProp);
                            clearPropertyExpression(posProp);
                        }
                    } else {
                        if (posProp) {
                            if (isCamera) {
                                var camDist = (Host.Core && Host.Core.Camera && typeof Host.Core.Camera.getNeutralCameraDistance === 'function')
                                    ? Host.Core.Camera.getNeutralCameraDistance(comp, lyr)
                                    : (Number(comp.width) * (50 / 36));
                                resetProperty(posProp, [Number(comp.width) / 2, Number(comp.height) / 2, -camDist]);
                            } else if (isLight) {
                                resetProperty(posProp, [Number(comp.width) / 2 - 300, Number(comp.height) / 2 - 400, -800]);
                            } else {
                                resetProperty(posProp, is3D ? [Number(comp.width) / 2, Number(comp.height) / 2, 0] : [Number(comp.width) / 2, Number(comp.height) / 2]);
                            }
                        }
                        if (xPos) { clearPropertyKeys(xPos); clearPropertyExpression(xPos); }
                        if (yPos) { clearPropertyKeys(yPos); clearPropertyExpression(yPos); }
                        if (zPos) { clearPropertyKeys(zPos); clearPropertyExpression(zPos); }
                    }

                    // 3. Camera / Light Point of Interest
                    if (isCamera || isLight) {
                        var poiProp = tr.property('ADBE Point of Interest') || tr.property('Point of Interest');
                        if (poiProp) {
                            resetProperty(poiProp, [Number(comp.width) / 2, Number(comp.height) / 2, 0]);
                        }
                    }

                    // 4. Reset Scale
                    var scaleProp = tr.property('ADBE Scale') || tr.property('Scale');
                    if (scaleProp) {
                        resetProperty(scaleProp, is3D ? [100, 100, 100] : [100, 100]);
                    }

                    // 5. Reset Rotation / 3D Rotations / Orientation
                    var rotProp = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotate') || tr.property('Rotation');
                    if (rotProp) {
                        resetProperty(rotProp, 0);
                    }

                    var xRot = tr.property('ADBE Rotate X') || tr.xRotation;
                    var yRot = tr.property('ADBE Rotate Y') || tr.yRotation;
                    var zRot = tr.property('ADBE Rotate Z') || tr.zRotation;
                    var orient = tr.property('ADBE Orientation') || tr.orientation;

                    if (is3D) {
                        if (xRot) resetProperty(xRot, 0);
                        if (yRot) resetProperty(yRot, 0);
                        if (zRot) resetProperty(zRot, 0);
                        if (tr.zRotation && tr.zRotation !== zRot) resetProperty(tr.zRotation, 0);
                        if (orient) resetProperty(orient, [0, 0, 0]);
                    } else {
                        if (xRot) { clearPropertyKeys(xRot); clearPropertyExpression(xRot); }
                        if (yRot) { clearPropertyKeys(yRot); clearPropertyExpression(yRot); }
                        if (orient) { clearPropertyKeys(orient); clearPropertyExpression(orient); }
                    }

                    // 6. Reset Opacity
                    var opacityProp = tr.property('ADBE Opacity') || tr.property('Opacity');
                    if (opacityProp) {
                        resetProperty(opacityProp, 100);
                    }

                    resetCount++;
                } catch (layerErr) {}
            }
        });

        if (resetCount === 0) {
            return Host.error('Could not reset transforms (selected layers may be locked or unsupported).');
        }

        return Host.success('Reset transforms & removed keyframes for ' + resetCount + ' layer(s).', { count: resetCount });
    }

    /**
     * Delete keyframes on selected properties or selected layers' properties.
     * Captures baseline value at layer inPoint before deleting, and restores it
     * so layer baseline values remain intact.
     */
    function executeDeleteKeyframes() {
        var comp = getActiveComp();
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var deletedCount = 0;
        var propsAffected = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Delete Keyframes', function () {
            // Priority 1: Specifically selected properties in timeline
            var selProps = comp.selectedProperties;
            if (selProps && selProps.length > 0) {
                for (var sp = 0; sp < selProps.length; sp++) {
                    var p = selProps[sp];
                    if (p && p.propertyType === PropertyType.PROPERTY && p.numKeys > 0) {
                        var kCount = p.numKeys;
                        var startVal = p.value;
                        try {
                            var grp = p;
                            var grpDepth = 0;
                            while (grp.parentProperty && grpDepth++ < 30) { grp = grp.parentProperty; }
                            if (grp && grp.inPoint !== undefined) {
                                startVal = p.valueAtTime(grp.inPoint, false);
                            }
                        } catch (eVal) {}

                        for (var rk = p.numKeys; rk >= 1; rk--) {
                            try { p.removeKey(rk); } catch (eRem) { break; }
                        }
                        try { p.setValue(startVal); } catch (eSet) {}
                        deletedCount += kCount;
                        propsAffected++;
                    }
                }
                return;
            }

            // Priority 2: Selected layers
            var selected = comp.selectedLayers;
            if (!selected || selected.length === 0) return;

            for (var i = 0; i < selected.length; i++) {
                var lyr = selected[i];
                if (lyr.locked) continue;

                var tr = lyr.transform;
                if (!tr) continue;

                for (var tp = 1; tp <= tr.numProperties; tp++) {
                    var prop = tr.property(tp);
                    if (prop && prop.propertyType === PropertyType.PROPERTY && prop.numKeys > 0) {
                        var count = prop.numKeys;
                        var startVal = prop.value;
                        try {
                            startVal = prop.valueAtTime(lyr.inPoint, false);
                        } catch (eVal) {}

                        for (var rkProp = prop.numKeys; rkProp >= 1; rkProp--) {
                            try { prop.removeKey(rkProp); } catch (e) { break; }
                        }
                        try { prop.setValue(startVal); } catch (eSet) {}
                        deletedCount += count;
                        propsAffected++;
                    }
                }
            }
        });

        if (deletedCount === 0) {
            return Host.success('No keyframes found to delete on selection.', { count: 0 });
        }

        return Host.success('Deleted ' + deletedCount + ' keyframe(s) across ' + propsAffected + ' property/properties.', {
            deletedCount: deletedCount,
            propertiesAffected: propsAffected
        });
    }

    /**
     * Set / Fit keyframes:
     * - If layer has existing keyframes (>= 2):
     *   Finds animation range [tMin, tMax].
     *   Proportionally remaps keyframe times into layer active duration [inPoint, outPoint]:
     *   t_new = inPoint + ((t - tMin) / (tMax - tMin)) * (outPoint - inPoint)
     *   Preserves values, interpolation types, temporal ease, and spatial tangents/autoBezier/roving using replacePropertyKeyframes.
     *   Cleans duplicate keys using dt <= max(0.0001, frameDuration * 0.25).
     * - If layer has NO keyframes (or 1 keyframe):
     *   Sets transform keyframes at current CTI (playhead) without creating duplicates.
     */
    function executeAddKeyframes() {
        var comp = getActiveComp();
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var t = comp.time;
        var fd = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1 / 30);
        // Robust floating-point tolerance (handles 4.999999 vs 5.000000, max 1/3 of a frame or 1ms)
        var tolerance = Math.max(0.001, fd * 0.35);

        var selected = comp.selectedLayers;
        var selProps = comp.selectedProperties;

        // Fallback: If only properties are selected (no layers selected)
        if ((!selected || selected.length === 0) && selProps && selProps.length > 0) {
            var propKeysAdded = 0;
            app.beginUndoGroup('SenseyFlow - Set Keyframes');
            try {
                for (var sp = 0; sp < selProps.length; sp++) {
                    var p = selProps[sp];
                    if (p && p.propertyType === PropertyType.PROPERTY && p.canVaryOverTime) {
                        try {
                            var hasKeyAtT = false;
                            var keyIdx = -1;
                            if (p.numKeys > 0) {
                                var nIdx = p.nearestKeyIndex(t);
                                if (nIdx > 0 && Math.abs(p.keyTime(nIdx) - t) <= tolerance) {
                                    hasKeyAtT = true;
                                    keyIdx = nIdx;
                                }
                            }
                            var curVal = p.value;
                            if (hasKeyAtT && keyIdx > 0) {
                                p.setValueAtKey(keyIdx, curVal);
                                for (var dk = p.numKeys; dk >= 1; dk--) {
                                    if (dk !== keyIdx && Math.abs(p.keyTime(dk) - t) <= tolerance) {
                                        try { p.removeKey(dk); } catch (eRem) {}
                                    }
                                }
                            } else {
                                p.setValueAtTime(t, curVal);
                            }
                            propKeysAdded++;
                        } catch (eSp) {}
                    }
                }
            } finally {
                app.endUndoGroup();
            }

            if (propKeysAdded > 0) {
                return Host.success('Set ' + propKeysAdded + ' keyframe(s) at playhead without duplicates.', { count: propKeysAdded });
            }
            return Host.error('Selected properties cannot vary over time.');
        }

        if (!selected || selected.length === 0) {
            return Host.error('Select at least one layer to set keyframes.');
        }

        var keysAdded = 0;
        var layersProcessed = 0;
        var remappedCount = 0;

        app.beginUndoGroup('SenseyFlow - Set Transform Keyframes');
        try {
            for (var i = 0; i < selected.length; i++) {
                var lyr = selected[i];
                if (lyr.locked) continue;

                var tr = lyr.property('ADBE Transform Group') || lyr.property('Transform');
                if (!tr) continue;

                // Check for existing animated properties on layer
                var animProps = [];
                if (Host.Core && Host.Core.Keyframes && typeof Host.Core.Keyframes.findAnimatedProperties === 'function') {
                    animProps = Host.Core.Keyframes.findAnimatedProperties(lyr, false);
                } else {
                    for (var tpCheck = 1; tpCheck <= tr.numProperties; tpCheck++) {
                        var pr = tr.property(tpCheck);
                        if (pr && pr.canVaryOverTime && pr.numKeys > 0) animProps.push(pr);
                    }
                }

                // Calculate layer-wide animation range
                var tMin = Infinity;
                var tMax = -Infinity;
                var totalKeysOnLayer = 0;
                for (var ap = 0; ap < animProps.length; ap++) {
                    var aProp = animProps[ap];
                    for (var k = 1; k <= aProp.numKeys; k++) {
                        var kt = aProp.keyTime(k);
                        if (kt < tMin) tMin = kt;
                        if (kt > tMax) tMax = kt;
                        totalKeysOnLayer++;
                    }
                }

                var layerDur = lyr.outPoint - lyr.inPoint;
                if (totalKeysOnLayer >= 2 && (tMax - tMin) > 0.0001 && layerDur > 0 && Host.Core && Host.Core.Keyframes) {
                    // Proportionally remap keyframe times into layer active duration [inPoint, outPoint]
                    var cleanTolerance = Math.max(0.0001, fd * 0.25);
                    for (var ap2 = 0; ap2 < animProps.length; ap2++) {
                        var propToRemap = animProps[ap2];
                        var allKeys = Host.Core.Keyframes.getAllKeyframes(propToRemap);
                        var remappedKeys = [];

                        for (var ki = 0; ki < allKeys.length; ki++) {
                            var kData = allKeys[ki];
                            var oldT = kData.time;
                            var progress = (oldT - tMin) / (tMax - tMin);
                            var newT = lyr.inPoint + progress * layerDur;
                            kData.time = newT;

                            // Clean duplicate keys within cleanTolerance
                            var isDup = false;
                            for (var ri = 0; ri < remappedKeys.length; ri++) {
                                if (Math.abs(remappedKeys[ri].time - newT) <= cleanTolerance) {
                                    remappedKeys[ri] = kData;
                                    isDup = true;
                                    break;
                                }
                            }
                            if (!isDup) {
                                remappedKeys.push(kData);
                            }
                        }

                        Host.Core.Keyframes.replacePropertyKeyframes(propToRemap, remappedKeys);
                        keysAdded += remappedKeys.length;
                    }
                    remappedCount++;
                    layersProcessed++;
                } else {
                    // Layer has NO multi-keyframe animation: create or update transform keyframes at current CTI
                    var props = [];
                    var anchorProp = tr.property('ADBE Anchor Point') || tr.property('Anchor Point');
                    if (anchorProp && anchorProp.canVaryOverTime) props.push(anchorProp);

                    var isSeparated = false;
                    try { isSeparated = Boolean(lyr.dimensionsSeparated); } catch (e) { isSeparated = false; }

                    if (isSeparated) {
                        var xPos = tr.property('ADBE Position_0');
                        var yPos = tr.property('ADBE Position_1');
                        var zPos = tr.property('ADBE Position_2');
                        if (xPos && xPos.canVaryOverTime) props.push(xPos);
                        if (yPos && yPos.canVaryOverTime) props.push(yPos);
                        if (lyr.threeDLayer && zPos && zPos.canVaryOverTime) props.push(zPos);
                    } else {
                        var posProp = tr.property('ADBE Position') || tr.property('Position');
                        if (posProp && posProp.canVaryOverTime) props.push(posProp);
                    }

                    var scaleProp = tr.property('ADBE Scale') || tr.property('Scale');
                    if (scaleProp && scaleProp.canVaryOverTime) props.push(scaleProp);

                    if (lyr.threeDLayer) {
                        var xRot = tr.property('ADBE Rotate X');
                        var yRot = tr.property('ADBE Rotate Y');
                        var zRot = tr.property('ADBE Rotate Z');
                        var orient = tr.property('ADBE Orientation') || tr.property('Orientation');
                        if (xRot && xRot.canVaryOverTime) props.push(xRot);
                        if (yRot && yRot.canVaryOverTime) props.push(yRot);
                        if (zRot && zRot.canVaryOverTime) props.push(zRot);
                        if (orient && orient.canVaryOverTime) props.push(orient);
                    } else {
                        var rotProp = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotate') || tr.property('Rotation');
                        if (rotProp && rotProp.canVaryOverTime) props.push(rotProp);
                    }

                    var opacityProp = tr.property('ADBE Opacity') || tr.property('Opacity');
                    if (opacityProp && opacityProp.canVaryOverTime) props.push(opacityProp);

                    for (var p = 0; p < props.length; p++) {
                        var prop = props[p];

                        // Set or update keyframe at exact current CTI without creating duplicates
                        try {
                            var hasKey = false;
                            var targetKeyIdx = -1;
                            if (prop.numKeys > 0) {
                                var nearIdx = prop.nearestKeyIndex(t);
                                if (nearIdx > 0 && Math.abs(prop.keyTime(nearIdx) - t) <= tolerance) {
                                    hasKey = true;
                                    targetKeyIdx = nearIdx;
                                }
                            }
                            var val = prop.value;
                            if (hasKey && targetKeyIdx > 0) {
                                prop.setValueAtKey(targetKeyIdx, val);
                                for (var dk2 = prop.numKeys; dk2 >= 1; dk2--) {
                                    if (dk2 !== targetKeyIdx && Math.abs(prop.keyTime(dk2) - t) <= tolerance) {
                                        try { prop.removeKey(dk2); } catch (eRem2) {}
                                    }
                                }
                            } else {
                                prop.setValueAtTime(t, val);
                            }
                            keysAdded++;
                        } catch (eKey) {}
                    }
                    layersProcessed++;
                }
            }
        } finally {
            app.endUndoGroup();
        }

        if (keysAdded === 0) {
            return Host.error('No keyframable properties found on selected layer(s).');
        }

        var resMsg = remappedCount > 0
            ? 'Fitted ' + keysAdded + ' keyframe(s) into active layer duration across ' + layersProcessed + ' layer(s).'
            : 'Set ' + keysAdded + ' transform keyframe(s) across ' + layersProcessed + ' layer(s) at playhead without duplicates.';

        return Host.success(resMsg, {
            keysAdded: keysAdded,
            layers: layersProcessed,
            remappedLayers: remappedCount
        });
    }

    /**
     * Purge all AE memory & caches
     */
    function executePurgeMemory() {
        try {
            if (typeof app.purge === 'function') {
                app.purge(PurgeTarget.ALL_CACHES);
                return Host.success('Purged all memory and disk caches.');
            }
            return Host.error('Purge is not supported in this version of After Effects.');
        } catch (e) {
            return Host.error('Failed to purge cache: ' + e.message);
        }
    }

    /**
     * Organize project items into structured folders
     */
    function executeOrganizeProject() {
        if (!app.project) {
            return Host.error('No project is open.');
        }

        var project = app.project;
        if (project.numItems === 0) {
            return Host.error('Project has no items to organize.');
        }

        var movedCount = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Organize Project', function () {
            // Helper to get or create root folder
            function getOrCreateFolder(name) {
                for (var f = 1; f <= project.numItems; f++) {
                    var it = project.item(f);
                    if (it instanceof FolderItem && it.name === name && it.parentFolder === project.rootFolder) {
                        return it;
                    }
                }
                return project.items.addFolder(name);
            }

            var compsFolder = getOrCreateFolder('_Compositions');
            var solidsFolder = getOrCreateFolder('_Solids');
            var footageFolder = getOrCreateFolder('_Footage');

            for (var i = project.numItems; i >= 1; i--) {
                var item = project.item(i);
                if (item instanceof FolderItem) continue;
                if (item.parentFolder !== project.rootFolder) continue; // already organized

                if (item instanceof CompItem) {
                    item.parentFolder = compsFolder;
                    movedCount++;
                } else if (item instanceof FootageItem) {
                    if (item.mainSource instanceof SolidSource) {
                        item.parentFolder = solidsFolder;
                        movedCount++;
                    } else {
                        item.parentFolder = footageFolder;
                        movedCount++;
                    }
                }
            }
        });

        return Host.success('Organized ' + movedCount + ' item(s) into project folders.', { count: movedCount });
    }

    function handleAction(action, params) {
        var clean = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (clean) {
            case 'ping':
                return Host.success('Utility Tools router ready.', { feature: 'utilities', status: 'ready' });

            case 'deleteeffects':
            case 'deletefx':
            case 'removeeffects':
                return executeDeleteEffects();

            case 'removeexpressions':
            case 'removeexpression':
            case 'deleteexpressions':
            case 'clearexpressions':
                return executeRemoveExpressions(params);

            case 'resettransform':
            case 'resetlayer':
            case 'reset':
                return executeResetTransform();

            case 'addkeyframes':
            case 'setkeyframes':
            case 'addkey':
                if (Host.features && typeof Host.features.keyframes === 'function') {
                    return Host.features.keyframes('setKeyframes', params);
                }
                return executeAddKeyframes();

            case 'deletekeyframes':
            case 'removekeyframes':
            case 'clearkeyframes':
                return executeDeleteKeyframes();

            case 'sequence':
                if (Host.features && typeof Host.features.timeline === 'function') {
                    return Host.features.timeline('sequence', params);
                }
                return Host.error('Timeline module not registered for sequence.');

            case 'solo':
            case 'togglesolo':
                if (Host.features && typeof Host.features.timeline === 'function') {
                    return Host.features.timeline('solo', params);
                }
                return Host.error('Timeline module not registered for solo.');

            case 'reverse':
            case 'timereverse':
                if (Host.features && typeof Host.features.timeline === 'function') {
                    return Host.features.timeline('reverse', params);
                }
                return Host.error('Timeline module not registered for reverse.');

            case 'offset':
                if (Host.features && typeof Host.features.timeline === 'function') {
                    return Host.features.timeline('offset', params);
                }
                return Host.error('Timeline module not registered for offset.');

            case 'stagger':
                if (Host.features && typeof Host.features.timeline === 'function') {
                    params = params || {};
                    params.mode = 'stagger';
                    return Host.features.timeline('offset', params);
                }
                return Host.error('Timeline module not registered for stagger.');

            case 'purgememory':
            case 'purge':
            case 'purgecache':
                return executePurgeMemory();

            case 'organize':
            case 'organizeproject':
                return executeOrganizeProject();

            case 'fittocomp':
            case 'fitcomp':
            case 'fit':
                if (Host.features && typeof Host.features.transforms === 'function') {
                    return Host.features.transforms('fitToComp', params);
                }
                return Host.error('Transforms module not available for fitToComp.');

            default:
                return Host.error('Action "' + action + '" is not implemented for Utility Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.Features = Host.Features || {};
    Host.Features.UtilityTools = {
        addKeyframes: executeAddKeyframes,
        deleteKeyframes: executeDeleteKeyframes,
        deleteEffects: executeDeleteEffects,
        removeExpressions: executeRemoveExpressions,
        resetTransform: executeResetTransform,
        purgeMemory: executePurgeMemory,
        organizeProject: executeOrganizeProject,
        handleAction: handleAction
    };

    Host.registerFeature('utilities', handleAction);
})($.global);
