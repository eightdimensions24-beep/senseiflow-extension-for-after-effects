/**
 * SenseyFlow Feature Router - Keyframe & Animation Timing Tools
 * @module SenseyFlowHost.Features.KeyframeTools
 * 
 * STEP 8: High-precision AE keyframe manipulation:
 * 1. Normalize Animation (proportional scaling between layer In/Out)
 * 2. Keyframe Nudge (frame precision using comp.frameDuration)
 * 3. Keyframe Scale (compression/stretch around reference point)
 * 4. Reverse Keyframes (time and curve mirroring)
 * 5. Copy Layer Animation (relative timing, baseline preservation for Copy Position OFF)
 * 6. Separate Dimensions (native AE dimensionsSeparated)
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    var Core = Host.Core || {};
    var Keyframes = Core.Keyframes;
    var Properties = Core.Properties;
    var Layers = Core.Layers;

    /**
     * Diagnostic and debug logger
     */
    function logDebug(cmd, msg, details) {
        var isDebug = Boolean(Host.DEBUG_MODE || ($.global && $.global.SF_DEBUG));
        if (isDebug) {
            var out = '[SenseyFlow Keyframes] [' + cmd + '] ' + msg;
            if (details) {
                out += ' | Details: ' + Host.JSON.stringify(details);
            }
            $.writeln(out);
        }
    }

    /**
     * 1. SET KEYFRAME / NORMALIZE ANIMATION — REAL FUNCTIONALITY (PART 3)
     * For each selected layer:
     * 1. Inspect existing keyframes across all animated properties.
     * 2. If keyframes exist:
     *    - Group keyframes by property.
     *    - Find layer's overall earliest (tMin) and latest (tMax) keyframe times.
     *    - Map and scale animation into layer's valid range (layer.inPoint to layer.outPoint).
     *    - Preserve relative timing ratios between properties and keyframes.
     *    - Preserve all temporal & spatial interpolation, ease influence, ease speed, Bezier curves, hold states.
     *    - Zero duplicate keyframes created.
     * 3. If NO keyframes exist on the layer:
     *    - Retimes the EXISTING keyframes of each selected layer so that the complete existing animation
     *      fits EXACTLY between that layer's In Point and Out Point proportionally.
     *    - Core math: normalized = (keyframe.time - oldStart) / (oldEnd - oldStart)
     *                 newTime = newStart + normalized * (newEnd - newStart)
     *    - Idempotent: repeat runs result in zero duplicate keyframes and zero progressive distortion.
     */
    function executeSetKeyframes(params, undoTitle) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var rawSelected = comp.selectedLayers;
        if (!rawSelected || rawSelected.length === 0) {
            return Host.error('Select at least one layer to set keys.');
        }

        // Deduplicate selected layers by layer index / id
        var selected = [];
        var seenLayerMap = {};
        for (var sl = 0; sl < rawSelected.length; sl++) {
            var sLyr = rawSelected[sl];
            if (!sLyr) continue;
            var sId = sLyr.id || sLyr.index;
            if (seenLayerMap[sId]) continue;
            seenLayerMap[sId] = true;
            selected.push(sLyr);
        }

        var fd = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1 / 30);
        var tolerance = Math.max(0.0005, fd * 0.25);

        // Helper: Validate property can safely receive keyframes
        function isKeyableProperty(p) {
            if (!p) return false;
            try {
                if (p.propertyType !== PropertyType.PROPERTY) return false;
                if (!p.canVaryOverTime) return false;
                if (p.isReadOnly) return false;
                if (p.elided) return false;
                return true;
            } catch (e) {
                return false;
            }
        }

        // Helper: Unique path key for strict deduplication of properties
        function getPropertyUniqueId(layer, p) {
            if (!p) return '';
            try {
                var keyParts = [];
                var curr = p;
                var depth = 0;
                while (curr && depth < 20) {
                    depth++;
                    var partName = curr.matchName || curr.name || ('idx_' + curr.propertyIndex);
                    var partIdx = (typeof curr.propertyIndex !== 'undefined') ? curr.propertyIndex : 0;
                    keyParts.unshift(partName + ':' + partIdx);
                    if (!curr.parentProperty) break;
                    curr = curr.parentProperty;
                }
                var lyrId = layer.id || layer.index || 0;
                return 'L' + lyrId + '/' + keyParts.join('/');
            } catch (e) {
                var lIdx = layer.index || 0;
                return 'L' + lIdx + '/' + (p.matchName || p.name || 'prop') + ':' + (p.propertyIndex || 0);
            }
        }

        // Helper: Get standard transform properties respecting dimensionsSeparated
        function getTransformProperties(lyr) {
            var props = [];
            var tr = lyr.property('ADBE Transform Group') || lyr.transform;
            if (!tr) return props;

            // Anchor Point
            var anc = tr.property('ADBE Anchor Point') || tr.anchorPoint;
            if (anc && isKeyableProperty(anc)) props.push(anc);

            // Position - handle dimensionsSeparated
            var isSeparated = false;
            try {
                if (tr.position && typeof tr.position.dimensionsSeparated !== 'undefined') {
                    isSeparated = Boolean(tr.position.dimensionsSeparated);
                } else if (typeof lyr.dimensionsSeparated !== 'undefined') {
                    isSeparated = Boolean(lyr.dimensionsSeparated);
                }
            } catch (eDim) {}

            if (isSeparated) {
                var xPos = tr.property('ADBE Position_0') || tr.property('X Position') || tr.xPosition;
                var yPos = tr.property('ADBE Position_1') || tr.property('Y Position') || tr.yPosition;
                var zPos = tr.property('ADBE Position_2') || tr.property('Z Position') || tr.zPosition;
                if (xPos && isKeyableProperty(xPos)) props.push(xPos);
                if (yPos && isKeyableProperty(yPos)) props.push(yPos);
                if (lyr.threeDLayer && zPos && isKeyableProperty(zPos)) props.push(zPos);
            } else {
                var pos = tr.property('ADBE Position') || tr.position;
                if (pos && isKeyableProperty(pos)) props.push(pos);
            }

            // Scale
            var scl = tr.property('ADBE Scale') || tr.scale;
            if (scl && isKeyableProperty(scl)) props.push(scl);

            // Rotation / Orientation
            if (lyr.threeDLayer) {
                var rx = tr.property('ADBE Rotate X') || tr.xRotation;
                var ry = tr.property('ADBE Rotate Y') || tr.yRotation;
                var rz = tr.property('ADBE Rotate Z') || tr.zRotation;
                var ori = tr.property('ADBE Orientation') || tr.orientation;
                if (rx && isKeyableProperty(rx)) props.push(rx);
                if (ry && isKeyableProperty(ry)) props.push(ry);
                if (rz && isKeyableProperty(rz)) props.push(rz);
                if (ori && isKeyableProperty(ori)) props.push(ori);
            } else {
                var rot = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotation') || tr.rotation;
                if (rot && isKeyableProperty(rot)) props.push(rot);
            }

            // Opacity
            var opc = tr.property('ADBE Opacity') || tr.opacity;
            if (opc && isKeyableProperty(opc)) props.push(opc);

            return props;
        }

        var operations = [];
        var totalAnimatedPropsFound = 0;
        var totalKeysCount = 0;
        var skippedCount = 0;
        var skippedReasons = [];

        for (var l = 0; l < selected.length; l++) {
            var layer = selected[l];
            if (layer.locked) {
                skippedCount++;
                skippedReasons.push(layer.name + ' (Locked)');
                continue;
            }

            var layerIn = Number(layer.inPoint);
            var layerOut = Number(layer.outPoint);
            var layerDuration = layerOut - layerIn;

            if (layerDuration <= 0.0001) {
                skippedCount++;
                skippedReasons.push(layer.name + ' (Zero duration)');
                continue;
            }

            var targetProps = [];
            var seenPropMap = {};

            function addTargetProperty(p) {
                if (!isKeyableProperty(p)) return;
                if (p.numKeys < 2) return; // Skip properties with < 2 keyframes (one-keyframe properties: do not duplicate)
                var uid = getPropertyUniqueId(layer, p);
                if (!uid || seenPropMap[uid]) return;
                seenPropMap[uid] = true;
                targetProps.push(p);
            }

            // 1. Check if user explicitly selected properties with keyframes
            if (layer.selectedProperties && layer.selectedProperties.length > 0) {
                for (var sp = 0; sp < layer.selectedProperties.length; sp++) {
                    var selP = layer.selectedProperties[sp];
                    if (!selP) continue;
                    if (selP.propertyType === PropertyType.PROPERTY) {
                        addTargetProperty(selP);
                    }
                }
            }

            // 2. If no explicit animated properties selected, find all animated properties on layer
            if (targetProps.length === 0) {
                var animProps = [];
                if (Host.Core && Host.Core.Keyframes && typeof Host.Core.Keyframes.findAnimatedProperties === 'function') {
                    animProps = Host.Core.Keyframes.findAnimatedProperties(layer, false);
                }
                for (var ap = 0; ap < animProps.length; ap++) {
                    addTargetProperty(animProps[ap]);
                }
            }

            for (var tp = 0; tp < targetProps.length; tp++) {
                var prop = targetProps[tp];
                totalAnimatedPropsFound++;

                var numKeys = prop.numKeys;
                var oldStart = prop.keyTime(1);
                var oldEnd = prop.keyTime(numKeys);
                var oldSpan = oldEnd - oldStart;

                if (oldSpan <= 0.0001) {
                    continue; // Keyframes at identical timestamp
                }

                var newStart = layerIn;
                var newEnd = layerOut;
                var newSpan = layerDuration;

                // IDEMPOTENCE CHECK:
                // Check if all existing keyframes are already proportionally fitted to layer duration
                var alreadyFitted = true;
                for (var k = 1; k <= numKeys; k++) {
                    var kt = prop.keyTime(k);
                    var norm = (kt - oldStart) / oldSpan;
                    var targetT = newStart + norm * newSpan;
                    if (Math.abs(kt - targetT) > tolerance) {
                        alreadyFitted = false;
                        break;
                    }
                }

                if (alreadyFitted) {
                    continue; // Already retimed, no action needed
                }

                // Extract all existing keyframes data safely
                var keysData = Host.Core.Keyframes.getAllKeyframes(prop);
                if (!keysData || keysData.length < 2) continue;

                // Proportionally redistribute keyframe times:
                // oldStart -> layer.inPoint, oldEnd -> layer.outPoint
                for (var ki = 0; ki < keysData.length; ki++) {
                    var kObj = keysData[ki];
                    var kNorm = (kObj.time - oldStart) / oldSpan;
                    kObj.time = newStart + kNorm * newSpan;
                }

                operations.push({
                    layer: layer,
                    prop: prop,
                    newKeys: keysData
                });
                totalKeysCount += keysData.length;
            }
        }

        if (operations.length === 0) {
            if (totalAnimatedPropsFound === 0) {
                return {
                    success: false,
                    warning: true,
                    message: 'No animated properties found on selected layer(s).'
                };
            }
            return Host.success('Keyframes already fit layer In/Out boundaries without changes.', {
                layersProcessed: selected.length - skippedCount,
                propertiesRetimed: 0,
                keyframesRetimed: 0,
                unchanged: true
            });
        }

        // BATCHED JSX OPERATION with single AE undo step
        app.beginUndoGroup(undoTitle || 'SenseyFlow - Set Keys');
        var retimedPropsCount = 0;
        var retimedKeysCount = 0;
        try {
            for (var op = 0; op < operations.length; op++) {
                var item = operations[op];
                var pTarget = item.prop;

                var hadExpr = false;
                try {
                    if (pTarget.canSetExpression && pTarget.expressionEnabled) {
                        hadExpr = true;
                        pTarget.expressionEnabled = false;
                    }
                } catch (eExprOff) {}

                try {
                    var ok = Host.Core.Keyframes.replacePropertyKeyframes(pTarget, item.newKeys);
                    if (ok) {
                        retimedPropsCount++;
                        retimedKeysCount += item.newKeys.length;
                    }
                } catch (eReplace) {
                } finally {
                    if (hadExpr) {
                        try { pTarget.expressionEnabled = true; } catch (eExprOn) {}
                    }
                }
            }
        } catch (err) {
            return Host.error('Failed to set keys: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        var msgSuccess = 'Set Keys: Retimed ' + retimedKeysCount + ' keyframe(s) across ' + retimedPropsCount + ' property(s) to layer duration.';
        if (skippedCount > 0) {
            msgSuccess += ' (' + skippedCount + ' skipped: ' + skippedReasons.join(', ') + ')';
        }

        return Host.success(msgSuccess, {
            layersProcessed: selected.length - skippedCount,
            propertiesRetimed: retimedPropsCount,
            keyframesRetimed: retimedKeysCount,
            skipped: skippedReasons
        });
    }

    /**
     * Backward-compatible executeNormalize (shares normalization scaling)
     */
    function executeNormalize(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select at least one layer to normalize.');
        }

        app.beginUndoGroup('SenseyFlow - Normalize Keyframes');
        try {
            for (var l = 0; l < selected.length; l++) {
                var layer = selected[l];
                if (layer.locked) continue;
                var layerIn = Number(layer.inPoint);
                var layerOut = Number(layer.outPoint);
                var layerDuration = layerOut - layerIn;
                if (layerDuration <= 0) continue;

                var animProps = Keyframes.findAnimatedProperties(layer, false);
                var tMin = Infinity, tMax = -Infinity;
                var validProps = [];
                for (var p = 0; p < animProps.length; p++) {
                    var prop = animProps[p];
                    if (Keyframes.hasKeyframes(prop)) {
                        validProps.push(prop);
                        var fT = prop.keyTime(1), lT = prop.keyTime(prop.numKeys);
                        if (fT < tMin) tMin = fT;
                        if (lT > tMax) tMax = lT;
                    }
                }
                var animSpan = tMax - tMin;
                if (animSpan > 0.0001) {
                    for (var vp = 0; vp < validProps.length; vp++) {
                        var vProp = validProps[vp];
                        var allKeys = Keyframes.getAllKeyframes(vProp);
                        if (!allKeys || allKeys.length === 0) continue;
                        for (var k = 0; k < allKeys.length; k++) {
                            var oldT = allKeys[k].time;
                            var progress = (oldT - tMin) / animSpan;
                            allKeys[k].time = layerIn + (progress * layerDuration);
                        }
                        Keyframes.replacePropertyKeyframes(vProp, allKeys);
                    }
                }
            }
            return Host.success('Keyframes normalized across layer duration.');
        } catch (normErr) {
            return Host.error('Failed to normalize keyframes: ' + normErr.message);
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 1B. FIT KEYFRAMES
     * If keyframes extend outside the layer's In/Out points:
     * - Only outside beginning: shift full set forward so earliest aligns with inPoint
     * - Only outside end: shift full set backward so latest aligns with outPoint
     * - Outside both ends or span > layer duration: proportionally scale/compress into layer duration
     * - Preserves easing, values, temporal/spatial tangents, expressions, and sequence rhythm.
     * - Zero duplicate keyframes.
     * - If no keyframes found, returns non-intrusive warning notification.
     */
    function executeFitKeyframes(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select at least one layer to fit keyframes.');
        }

        // 1. First pass: check if ANY keyframes exist across all selected layers
        var totalKeyframesFound = 0;
        for (var s = 0; s < selected.length; s++) {
            var sLayer = selected[s];
            if (sLayer.locked) continue;
            var sProps = Keyframes.findAnimatedProperties(sLayer, false);
            for (var sp = 0; sp < sProps.length; sp++) {
                if (Keyframes.hasKeyframes(sProps[sp])) {
                    totalKeyframesFound += sProps[sp].numKeys;
                }
            }
        }

        if (totalKeyframesFound === 0) {
            return {
                success: false,
                warning: true,
                message: 'No keyframes found.'
            };
        }

        var totalLayersProcessed = 0;
        var totalPropsFitted = 0;
        var totalKeysFitted = 0;
        var skippedCount = 0;
        var skippedReasons = [];

        app.beginUndoGroup('SenseyFlow - Fit Keys');
        try {
            var fd = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1 / 30);
            var tolerance = Math.max(0.001, fd * 0.4);

            for (var l = 0; l < selected.length; l++) {
                var layer = selected[l];
                if (layer.locked) {
                    skippedCount++;
                    skippedReasons.push(layer.name + ' (Locked)');
                    continue;
                }

                var layerIn = layer.inPoint;
                var layerOut = layer.outPoint;
                var layerDuration = layerOut - layerIn;

                if (layerDuration <= 0) {
                    skippedCount++;
                    skippedReasons.push(layer.name + ' (Zero duration)');
                    continue;
                }

                var animProps = Keyframes.findAnimatedProperties(layer, false);
                var validProps = [];
                var tMin = Infinity;
                var tMax = -Infinity;
                var layerKeyCount = 0;

                for (var p = 0; p < animProps.length; p++) {
                    var prop = animProps[p];
                    if (Keyframes.hasKeyframes(prop)) {
                        validProps.push(prop);
                        layerKeyCount += prop.numKeys;
                        var firstT = prop.keyTime(1);
                        var lastT = prop.keyTime(prop.numKeys);
                        if (firstT < tMin) tMin = firstT;
                        if (lastT > tMax) tMax = lastT;
                    }
                }

                if (validProps.length === 0 || layerKeyCount === 0) {
                    continue;
                }

                var animSpan = tMax - tMin;
                var outsideStart = (tMin < layerIn - tolerance);
                var outsideEnd = (tMax > layerOut + tolerance);

                // If all keyframes are already inside the layer duration, leave them intact
                if (!outsideStart && !outsideEnd) {
                    totalLayersProcessed++;
                    continue;
                }

                var canFitByShift = (animSpan <= layerDuration + tolerance);

                if (outsideStart && !outsideEnd && canFitByShift) {
                    // Shift entire set forward so earliest keyframe aligns with inPoint
                    var shiftFwd = layerIn - tMin;
                    for (var vp = 0; vp < validProps.length; vp++) {
                        var vProp = validProps[vp];
                        var allKeys = Keyframes.getAllKeyframes(vProp);
                        if (!allKeys || allKeys.length === 0) continue;

                        for (var k = 0; k < allKeys.length; k++) {
                            allKeys[k].time += shiftFwd;
                        }

                        Keyframes.replacePropertyKeyframes(vProp, allKeys);
                        totalPropsFitted++;
                        totalKeysFitted += allKeys.length;
                    }
                    totalLayersProcessed++;
                } else if (outsideEnd && !outsideStart && canFitByShift) {
                    // Shift entire set backward so latest keyframe aligns with outPoint
                    var shiftBwd = layerOut - tMax;
                    for (var vp2 = 0; vp2 < validProps.length; vp2++) {
                        var vProp2 = validProps[vp2];
                        var allKeys2 = Keyframes.getAllKeyframes(vProp2);
                        if (!allKeys2 || allKeys2.length === 0) continue;

                        for (var k2 = 0; k2 < allKeys2.length; k2++) {
                            allKeys2[k2].time += shiftBwd;
                        }

                        Keyframes.replacePropertyKeyframes(vProp2, allKeys2);
                        totalPropsFitted++;
                        totalKeysFitted += allKeys2.length;
                    }
                    totalLayersProcessed++;
                } else {
                    // Both ends outside OR keyframe span is larger than layer duration:
                    // Proportionally compress timing into [layerIn, layerOut]
                    if (animSpan > 0.0001) {
                        for (var vp3 = 0; vp3 < validProps.length; vp3++) {
                            var vProp3 = validProps[vp3];
                            var allKeys3 = Keyframes.getAllKeyframes(vProp3);
                            if (!allKeys3 || allKeys3.length === 0) continue;

                            for (var k3 = 0; k3 < allKeys3.length; k3++) {
                                var oldT = allKeys3[k3].time;
                                var progress = (oldT - tMin) / animSpan;
                                allKeys3[k3].time = layerIn + (progress * layerDuration);
                            }

                            Keyframes.replacePropertyKeyframes(vProp3, allKeys3);
                            totalPropsFitted++;
                            totalKeysFitted += allKeys3.length;
                        }
                    } else {
                        // Single keyframe or all keyframes at same instant outside layer
                        for (var vp4 = 0; vp4 < validProps.length; vp4++) {
                            var vProp4 = validProps[vp4];
                            var allKeys4 = Keyframes.getAllKeyframes(vProp4);
                            if (!allKeys4 || allKeys4.length === 0) continue;

                            for (var k4 = 0; k4 < allKeys4.length; k4++) {
                                allKeys4[k4].time = layerIn;
                            }

                            Keyframes.replacePropertyKeyframes(vProp4, allKeys4);
                            totalPropsFitted++;
                            totalKeysFitted += allKeys4.length;
                        }
                    }
                    totalLayersProcessed++;
                }
            }

            var msg = '';
            if (totalKeysFitted > 0) {
                msg = 'Fit ' + totalKeysFitted + ' keyframe(s) across ' + totalPropsFitted + ' property/ies into layer duration.';
            } else {
                msg = 'All keyframes on selected layer(s) are already within layer bounds.';
            }

            return Host.success(msg, {
                layersProcessed: totalLayersProcessed,
                propertiesFitted: totalPropsFitted,
                keyframesFitted: totalKeysFitted,
                skipped: skippedReasons
            });
        } catch (err) {
            return Host.error('Failed to fit keyframes: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 2. KEYFRAME NUDGE
     * Moves selected keyframes in time by frames * comp.frameDuration.
     * Supports positive and negative frame counts.
     */
    function executeNudge(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('No keyframes selected. Select keyframes in the Timeline.');
        }

        var frameAmount = 1;
        if (params && params.frames !== undefined) {
            frameAmount = Number(params.frames);
        } else if (params && params.amount !== undefined) {
            frameAmount = Number(params.amount);
        }
        if (isNaN(frameAmount) || frameAmount === 0) {
            return Host.error('Invalid frame amount for keyframe nudge.');
        }

        var deltaTime = frameAmount * comp.frameDuration;
        var totalNudgedKeys = 0;
        var propertiesModified = 0;

        app.beginUndoGroup('SenseyFlow - Nudge Keyframes');
        try {
            for (var l = 0; l < selected.length; l++) {
                var layer = selected[l];
                if (layer.locked) continue;

                var animProps = Keyframes.findAnimatedProperties(layer, true);
                for (var p = 0; p < animProps.length; p++) {
                    var prop = animProps[p];
                    var selIndices = Keyframes.getSelectedKeyframeIndices(prop);
                    if (!selIndices || selIndices.length === 0) continue;

                    var allKeys = Keyframes.getAllKeyframes(prop);
                    var selIndexMap = {};
                    for (var s = 0; s < selIndices.length; s++) {
                        selIndexMap[selIndices[s]] = true;
                    }

                    // Calculate proposed times and validate
                    var valid = true;
                    for (var k = 0; k < allKeys.length; k++) {
                        var kIdx = k + 1;
                        if (selIndexMap[kIdx]) {
                            var newT = allKeys[k].time + deltaTime;
                            if (newT < 0) {
                                newT = 0; // Boundary safety
                            }
                            allKeys[k].time = newT;
                            totalNudgedKeys++;
                        }
                    }

                    Keyframes.replacePropertyKeyframes(prop, allKeys);
                    propertiesModified++;

                    // Reselect the nudged keys
                    for (var r = 0; r < allKeys.length; r++) {
                        var rIdx = r + 1;
                        if (selIndexMap[rIdx] && prop.setSelectedAtKey) {
                            try { prop.setSelectedAtKey(rIdx, true); } catch (e) {}
                        }
                    }

                    logDebug('nudge', 'Nudged keys on ' + prop.name, {
                        layer: layer.name,
                        nudgedCount: selIndices.length,
                        deltaTime: deltaTime
                    });
                }
            }

            if (totalNudgedKeys === 0) {
                return Host.error('No keyframes selected. Select keyframes in the Timeline.');
            }

            var msg = totalNudgedKeys + (totalNudgedKeys === 1 ? ' keyframe nudged.' : ' keyframes nudged.');
            return Host.success(msg, {
                totalNudged: totalNudgedKeys,
                propertiesModified: propertiesModified,
                frameAmount: frameAmount,
                deltaTime: deltaTime
            });
        } catch (err) {
            return Host.error('Failed to nudge keyframes: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 3. KEYFRAME SCALE
     * Compresses or stretches selected keyframes in time around the first selected keyframe.
     */
    function executeScale(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('No keyframes selected. Select keyframes in the Timeline.');
        }

        // Parse scale factor (e.g. 0.5, 2.0, or 50 for 50%, 200 for 200%)
        var scaleFactor = 1.0;
        if (params && params.scale !== undefined) {
            scaleFactor = Number(params.scale);
        } else if (params && params.percent !== undefined) {
            scaleFactor = Number(params.percent) / 100;
        } else if (params && params.factor !== undefined) {
            scaleFactor = Number(params.factor);
        }

        // If user passed 50 instead of 0.5
        if (scaleFactor > 5.0 && scaleFactor <= 1000) {
            scaleFactor = scaleFactor / 100;
        }

        if (isNaN(scaleFactor) || scaleFactor <= 0) {
            return Host.error('Invalid scale factor. Scale must be greater than 0.');
        }

        var totalScaledKeys = 0;
        var propertiesModified = 0;

        app.beginUndoGroup('SenseyFlow - Scale Keyframes');
        try {
            for (var l = 0; l < selected.length; l++) {
                var layer = selected[l];
                if (layer.locked) continue;

                var animProps = Keyframes.findAnimatedProperties(layer, true);
                for (var p = 0; p < animProps.length; p++) {
                    var prop = animProps[p];
                    var selIndices = Keyframes.getSelectedKeyframeIndices(prop);
                    if (!selIndices || selIndices.length < 2) continue; // Need at least 2 keys to scale range

                    var allKeys = Keyframes.getAllKeyframes(prop);
                    var selIndexMap = {};
                    for (var s = 0; s < selIndices.length; s++) {
                        selIndexMap[selIndices[s]] = true;
                    }

                    // Reference point: first selected keyframe
                    var refTime = prop.keyTime(selIndices[0]);

                    for (var k = 0; k < allKeys.length; k++) {
                        var kIdx = k + 1;
                        if (selIndexMap[kIdx]) {
                            var oldT = allKeys[k].time;
                            var newT = refTime + ((oldT - refTime) * scaleFactor);
                            if (newT < 0) newT = 0;
                            allKeys[k].time = newT;
                            totalScaledKeys++;
                        }
                    }

                    Keyframes.replacePropertyKeyframes(prop, allKeys);
                    propertiesModified++;

                    // Reselect scaled keys
                    for (var r = 0; r < allKeys.length; r++) {
                        var rIdx = r + 1;
                        if (selIndexMap[rIdx] && prop.setSelectedAtKey) {
                            try { prop.setSelectedAtKey(rIdx, true); } catch (e) {}
                        }
                    }

                    logDebug('scaleTiming', 'Scaled keys on ' + prop.name, {
                        layer: layer.name,
                        keysScaled: selIndices.length,
                        scaleFactor: scaleFactor,
                        refTime: refTime
                    });
                }
            }

            if (totalScaledKeys === 0) {
                return Host.error('No keyframes selected. Select at least two keyframes in the Timeline to scale timing.');
            }

            var pctStr = Math.round(scaleFactor * 100) + '%';
            var msg = 'Keyframe timing scaled to ' + pctStr + ' (' + totalScaledKeys + ' keys).';
            return Host.success(msg, {
                totalScaled: totalScaledKeys,
                propertiesModified: propertiesModified,
                scaleFactor: scaleFactor
            });
        } catch (err) {
            return Host.error('Failed to scale keyframes: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 4. REVERSE KEYFRAMES
     * Mirrors the order, timing, temporal easing, and spatial tangents of selected keyframes across their span:
     * newTime = firstTime + lastTime - oldTime.
     */
    function executeReverse(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('No keyframes selected. Select keyframes in the Timeline.');
        }

        var totalReversedProps = 0;
        var totalReversedKeys = 0;

        app.beginUndoGroup('SenseyFlow - Reverse Keyframes');
        try {
            for (var l = 0; l < selected.length; l++) {
                var layer = selected[l];
                if (layer.locked) continue;

                // First look for selected keyframes; if none selected, fall back to layer animated properties
                var animProps = Keyframes.findAnimatedProperties(layer, true);
                if (!animProps || animProps.length === 0) {
                    animProps = Keyframes.findAnimatedProperties(layer, false);
                }

                for (var p = 0; p < animProps.length; p++) {
                    var prop = animProps[p];
                    if (!Keyframes.hasKeyframes(prop) || prop.numKeys < 2) continue;

                    var selIndices = Keyframes.getSelectedKeyframeIndices(prop);
                    var operateOnAll = (!selIndices || selIndices.length < 2);

                    var allKeys = Keyframes.getAllKeyframes(prop);
                    var targetIndices = [];

                    if (operateOnAll) {
                        for (var a = 1; a <= allKeys.length; a++) {
                            targetIndices.push(a);
                        }
                    } else {
                        targetIndices = selIndices;
                    }

                    if (targetIndices.length < 2) continue;

                    // Extract the targeted subset
                    var subset = [];
                    for (var s = 0; s < targetIndices.length; s++) {
                        var origIdx = targetIndices[s];
                        subset.push(allKeys[origIdx - 1]);
                    }

                    var firstTime = subset[0].time;
                    var lastTime = subset[subset.length - 1].time;
                    var N = subset.length;

                    // For each targeted key, mirror its time: newTime = firstTime + lastTime - oldTime
                    // and swap in/out temporal easing and spatial tangents
                    for (var i = 0; i < N; i++) {
                        var kObj = subset[i];
                        var mirroredTime = firstTime + lastTime - kObj.time;

                        var mirroredInEase = kObj.outTemporalEase ? Keyframes.cloneEaseArray(kObj.outTemporalEase) : null;
                        var mirroredOutEase = kObj.inTemporalEase ? Keyframes.cloneEaseArray(kObj.inTemporalEase) : null;

                        var mirroredInTangent = null;
                        var mirroredOutTangent = null;

                        if (kObj.outSpatialTangent) {
                            mirroredInTangent = [];
                            for (var t = 0; t < kObj.outSpatialTangent.length; t++) {
                                mirroredInTangent.push(-kObj.outSpatialTangent[t]);
                            }
                        }
                        if (kObj.inSpatialTangent) {
                            mirroredOutTangent = [];
                            for (var t2 = 0; t2 < kObj.inSpatialTangent.length; t2++) {
                                mirroredOutTangent.push(-kObj.inSpatialTangent[t2]);
                            }
                        }

                        // Update the key in subset
                        kObj.time = mirroredTime;
                        kObj.inTemporalEase = mirroredInEase;
                        kObj.outTemporalEase = mirroredOutEase;
                        kObj.inSpatialTangent = mirroredInTangent;
                        kObj.outSpatialTangent = mirroredOutTangent;

                        var tempInType = kObj.inInterpolationType;
                        kObj.inInterpolationType = kObj.outInterpolationType;
                        kObj.outInterpolationType = tempInType;
                    }

                    // Replace in allKeys
                    for (var u = 0; u < targetIndices.length; u++) {
                        var targetSlot = targetIndices[u] - 1;
                        allKeys[targetSlot] = subset[u];
                    }

                    Keyframes.replacePropertyKeyframes(prop, allKeys);
                    totalReversedProps++;
                    totalReversedKeys += N;

                    logDebug('reverse', 'Reversed ' + prop.name, {
                        layer: layer.name,
                        keyCount: N,
                        span: [firstTime, lastTime]
                    });
                }
            }

            if (totalReversedProps === 0) {
                return Host.error('No keyframes selected. Select keyframes in the Timeline to reverse.');
            }

            return Host.success('Animation reversed.', {
                propertiesReversed: totalReversedProps,
                keysReversed: totalReversedKeys
            });
        } catch (err) {
            return Host.error('Failed to reverse keyframes: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 5. COPY LAYER ANIMATION
     * Copies animation from the first selected layer (source) to subsequent selected layers (targets).
     * Maps timing relative to layer In-points (targetIn + delta).
     * Honors Copy Position toggle:
     * ON: replaces position keys directly.
     * OFF: preserves target baseline position, applying relative delta animation.
     */
    function executeCopyAnimation(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select a source layer to copy animation from.');
        }

        var sourceLayer = selected[0];

        var transformMatchNames = [
            'ADBE Anchor Point',
            'ADBE Position',
            'ADBE Scale',
            'ADBE Rotate Z',
            'ADBE Rotate X',
            'ADBE Rotate Y',
            'ADBE Orientation',
            'ADBE Opacity'
        ];

        // Gather all animated properties from source layer
        var extractedProps = [];
        for (var m = 0; m < transformMatchNames.length; m++) {
            var matchName = transformMatchNames[m];
            var srcProp = Properties.getTransformPropertyByMatchName(sourceLayer, matchName);
            if (!srcProp || !Keyframes.hasKeyframes(srcProp)) continue;
            if (Properties.hasActiveExpression(srcProp)) continue;

            var keys = Keyframes.getAllKeyframes(srcProp);
            if (keys && keys.length > 0) {
                extractedProps.push({
                    matchName: matchName,
                    name: srcProp.name,
                    isPosition: (matchName === 'ADBE Position'),
                    isSpatial: Boolean(srcProp.isSpatial),
                    keys: keys
                });
            }
        }

        // If two-step copy requested OR only 1 layer selected: return animation data
        if ((params && params.copyOnly) || selected.length === 1) {
            if (extractedProps.length === 0) {
                return {
                    success: false,
                    warning: true,
                    message: 'Selected layer "' + sourceLayer.name + '" has no keyframed animation to copy.'
                };
            }

            return Host.success('Animation copied from "' + sourceLayer.name + '".', {
                copiedAnimation: {
                    sourceInPoint: sourceLayer.inPoint,
                    layerName: sourceLayer.name,
                    properties: extractedProps
                }
            });
        }

        // Legacy simultaneous workflow: 1st selected = source, remainder = targets
        var targetLayers = [];
        for (var s = 1; s < selected.length; s++) {
            targetLayers.push(selected[s]);
        }

        var copyPosition = true;
        if (params && params.copyPosition !== undefined) {
            copyPosition = Boolean(params.copyPosition);
        }

        var skippedProperties = [];
        var copiedPropertyCount = 0;

        app.beginUndoGroup('SenseyFlow - Copy Layer Animation');
        try {
            for (var t = 0; t < targetLayers.length; t++) {
                var targetLayer = targetLayers[t];
                if (targetLayer.locked) {
                    skippedProperties.push(targetLayer.name + ' (Target layer locked)');
                    continue;
                }

                for (var m2 = 0; m2 < transformMatchNames.length; m2++) {
                    var matchName2 = transformMatchNames[m2];
                    var isPos2 = (matchName2 === 'ADBE Position');
                    var srcProp2 = Properties.getTransformPropertyByMatchName(sourceLayer, matchName2);
                    if (!srcProp2 || !Keyframes.hasKeyframes(srcProp2)) continue;
                    if (Properties.hasActiveExpression(srcProp2)) continue;

                    var tgtProp = Properties.getTransformPropertyByMatchName(targetLayer, matchName2);
                    if (!tgtProp) continue;

                    if (Properties.hasActiveExpression(tgtProp) && !(params && params.overwrite)) {
                        skippedProperties.push(tgtProp.name + ' on ' + targetLayer.name + ' (Expression detected)');
                        continue;
                    }

                    if (!Properties.isCompatibleProperty(srcProp2, tgtProp)) continue;

                    var srcKeys = Keyframes.getAllKeyframes(srcProp2);
                    if (srcKeys.length === 0) continue;

                    var timeOffset = targetLayer.inPoint - sourceLayer.inPoint;
                    if (params && params.alignMode === 'playhead') {
                        timeOffset = comp.time - srcKeys[0].time;
                    } else if (params && params.alignMode === 'absolute') {
                        timeOffset = 0;
                    }
                    var newTargetKeys = [];

                    if (isPos2 && !copyPosition) {
                        var srcBaseVal = srcKeys[0].value;
                        var tgtBaseVal = tgtProp.value;
                        var srcIsArr = (srcBaseVal instanceof Array);
                        var tgtIsArr = (tgtBaseVal instanceof Array);

                        if (srcIsArr && tgtIsArr && srcBaseVal.length === tgtBaseVal.length) {
                            for (var ki = 0; ki < srcKeys.length; ki++) {
                                var sk = srcKeys[ki];
                                var newPosVal = [];
                                for (var dim = 0; dim < tgtBaseVal.length; dim++) {
                                    var delta = sk.value[dim] - srcBaseVal[dim];
                                    newPosVal.push(tgtBaseVal[dim] + delta);
                                }

                                var clonedKey = Keyframes.cloneValue(sk);
                                clonedKey.time = sk.time + timeOffset;
                                clonedKey.value = newPosVal;
                                newTargetKeys.push(clonedKey);
                            }
                        } else {
                            continue;
                        }
                    } else {
                        for (var kj = 0; kj < srcKeys.length; kj++) {
                            var sk2 = srcKeys[kj];
                            var clonedKey2 = Keyframes.cloneValue(sk2);
                            clonedKey2.time = sk2.time + timeOffset;
                            newTargetKeys.push(clonedKey2);
                        }
                    }

                    Keyframes.replacePropertyKeyframes(tgtProp, newTargetKeys);
                    copiedPropertyCount++;
                }
            }

            if (copiedPropertyCount === 0) {
                var reason = skippedProperties.length > 0 ? (' Skipped: ' + skippedProperties.join(', ')) : '';
                return Host.error('No animated transform properties could be copied.' + reason);
            }

            var targetWord = targetLayers.length === 1 ? ' layer.' : ' layers.';
            var msg = 'Animation copied to ' + targetLayers.length + targetWord;

            return Host.success(msg, {
                copiedProperties: copiedPropertyCount,
                targetLayersCount: targetLayers.length,
                copyPosition: copyPosition,
                skippedProperties: skippedProperties
            });
        } catch (err) {
            return Host.error('Failed to copy layer animation: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * PASTE LAYER ANIMATION (Two-step workflow)
     * Applies animation data previously copied into memory/clipboard onto all selected target layers.
     */
    function executePasteAnimation(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'Select at least one target layer to paste animation.'
            };
        }

        var animData = params && params.animationData;
        if (!animData || !animData.properties || animData.properties.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'Nothing copied yet. Select a source layer and click Copy Animation first.'
            };
        }

        var copyPosition = (params && params.copyPosition !== undefined) ? Boolean(params.copyPosition) : true;
        var alignMode = (params && params.alignMode) || 'inPoint';
        var overwrite = Boolean(params && params.overwrite);
        var sourceInPoint = (animData.sourceInPoint !== undefined) ? animData.sourceInPoint : 0;

        var pastedLayersCount = 0;
        var skippedProperties = [];

        app.beginUndoGroup('SenseyFlow - Paste Animation');
        try {
            for (var t = 0; t < selected.length; t++) {
                var targetLayer = selected[t];
                if (targetLayer.locked) {
                    skippedProperties.push(targetLayer.name + ' (Locked)');
                    continue;
                }

                var layerHadPastedProp = false;

                for (var p = 0; p < animData.properties.length; p++) {
                    var propData = animData.properties[p];
                    var matchName = propData.matchName;
                    var isPos = Boolean(propData.isPosition);
                    var srcKeys = propData.keys;
                    if (!srcKeys || srcKeys.length === 0) continue;

                    var tgtProp = Properties.getTransformPropertyByMatchName(targetLayer, matchName);
                    if (!tgtProp && targetLayer.transform && targetLayer.transform[propData.name]) {
                        tgtProp = targetLayer.transform[propData.name];
                    }
                    if (!tgtProp) continue;

                    if (Properties.hasActiveExpression(tgtProp) && !overwrite) {
                        skippedProperties.push(tgtProp.name + ' on ' + targetLayer.name + ' (Expression exists)');
                        continue;
                    }

                    var timeOffset = targetLayer.inPoint - sourceInPoint;
                    if (alignMode === 'playhead') {
                        timeOffset = comp.time - srcKeys[0].time;
                    } else if (alignMode === 'absolute') {
                        timeOffset = 0;
                    }

                    var newTargetKeys = [];

                    if (isPos && !copyPosition) {
                        var srcBaseVal = srcKeys[0].value;
                        var tgtBaseVal = tgtProp.value;
                        var srcIsArr = (srcBaseVal instanceof Array);
                        var tgtIsArr = (tgtBaseVal instanceof Array);

                        if (srcIsArr && tgtIsArr && srcBaseVal.length === tgtBaseVal.length) {
                            for (var ki = 0; ki < srcKeys.length; ki++) {
                                var sk = srcKeys[ki];
                                var newPosVal = [];
                                for (var dim = 0; dim < tgtBaseVal.length; dim++) {
                                    var delta = sk.value[dim] - srcBaseVal[dim];
                                    newPosVal.push(tgtBaseVal[dim] + delta);
                                }
                                var clonedKey = Keyframes.cloneValue(sk);
                                clonedKey.time = sk.time + timeOffset;
                                clonedKey.value = newPosVal;
                                newTargetKeys.push(clonedKey);
                            }
                        } else {
                            for (var kj = 0; kj < srcKeys.length; kj++) {
                                var sk3 = srcKeys[kj];
                                var clonedKey3 = Keyframes.cloneValue(sk3);
                                clonedKey3.time = sk3.time + timeOffset;
                                newTargetKeys.push(clonedKey3);
                            }
                        }
                    } else {
                        for (var kj2 = 0; kj2 < srcKeys.length; kj2++) {
                            var sk2 = srcKeys[kj2];
                            var clonedKey2 = Keyframes.cloneValue(sk2);
                            clonedKey2.time = sk2.time + timeOffset;
                            newTargetKeys.push(clonedKey2);
                        }
                    }

                    Keyframes.replacePropertyKeyframes(tgtProp, newTargetKeys);
                    layerHadPastedProp = true;
                }

                if (layerHadPastedProp) {
                    pastedLayersCount++;
                }
            }

            if (pastedLayersCount === 0) {
                return {
                    success: false,
                    warning: true,
                    message: 'No compatible properties found to paste onto selected target layer(s).'
                };
            }

            var msg = 'Animation pasted to ' + pastedLayersCount + (pastedLayersCount === 1 ? ' layer.' : ' layers.');
            return Host.success(msg, { pastedCount: pastedLayersCount });
        } catch (err) {
            return Host.error('Failed to paste animation: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 6. SEPARATE DIMENSIONS
     * Uses native After Effects dimensionsSeparated API on Position properties.
     */
    function executeSeparateDimensions(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select at least one layer with a Position property.');
        }

        var separatedCount = 0;
        var unsupportedCount = 0;

        app.beginUndoGroup('SenseyFlow - Separate Dimensions');
        try {
            for (var l = 0; l < selected.length; l++) {
                var layer = selected[l];
                if (layer.locked) continue;

                var pos = null;
                try {
                    pos = layer.transform.position;
                } catch (e) {}

                if (!pos) {
                    unsupportedCount++;
                    continue;
                }

                // Check if dimensionsSeparated is supported
                if (pos.dimensionsSeparated !== undefined) {
                    // Toggle or enforce separation
                    if (!pos.dimensionsSeparated) {
                        pos.dimensionsSeparated = true;
                        separatedCount++;
                    } else {
                        // Already separated, or toggle back
                        if (params && params.toggle) {
                            pos.dimensionsSeparated = false;
                            separatedCount++;
                        } else {
                            separatedCount++;
                        }
                    }
                } else {
                    unsupportedCount++;
                }
            }

            if (separatedCount === 0) {
                return Host.error('Separate Dimensions is not available for this property.');
            }

            return Host.success('Position separated into dimensions.', {
                separatedCount: separatedCount,
                unsupportedCount: unsupportedCount
            });
        } catch (err) {
            return Host.error('Failed to separate dimensions: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 7. DELETE KEYFRAMES
     * Deletes all keyframes from selected properties or all animated properties of selected layers.
     */
    function executeDeleteKeyframes(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selProps = comp.selectedProperties;
        var selectedLayers = comp.selectedLayers;
        var totalDeleted = 0;

        app.beginUndoGroup('SenseyFlow - Delete Keyframes');
        try {
            if (selProps && selProps.length > 0) {
                for (var sp = 0; sp < selProps.length; sp++) {
                    var p = selProps[sp];
                    if (p && p.propertyType === PropertyType.PROPERTY && p.numKeys > 0) {
                        var selIndices = [];
                        try {
                            if (p.selectedKeys && p.selectedKeys.length > 0) {
                                for (var ski = 0; ski < p.selectedKeys.length; ski++) {
                                    selIndices.push(p.selectedKeys[ski]);
                                }
                            }
                        } catch (eSel) {}

                        if (selIndices.length > 0) {
                            selIndices.sort(function (a, b) { return b - a; });
                            for (var si = 0; si < selIndices.length; si++) {
                                try {
                                    p.removeKey(selIndices[si]);
                                    totalDeleted++;
                                } catch (eRem) {}
                            }
                        } else {
                            var kCount = p.numKeys;
                            for (var rkp = p.numKeys; rkp >= 1; rkp--) {
                                try { p.removeKey(rkp); } catch (e) { break; }
                            }
                            totalDeleted += kCount;
                        }
                    }
                }
            } else if (selectedLayers && selectedLayers.length > 0) {
                for (var l = 0; l < selectedLayers.length; l++) {
                    var lyr = selectedLayers[l];
                    if (lyr.locked) continue;
                    var animProps = Keyframes.findAnimatedProperties(lyr, false);
                    if (animProps && animProps.length > 0) {
                        for (var ap = 0; ap < animProps.length; ap++) {
                            var prop = animProps[ap];
                            if (prop.numKeys > 0) {
                                var lSelIndices = [];
                                try {
                                    if (prop.selectedKeys && prop.selectedKeys.length > 0) {
                                        for (var lski = 0; lski < prop.selectedKeys.length; lski++) {
                                            lSelIndices.push(prop.selectedKeys[lski]);
                                        }
                                    }
                                } catch (eLSel) {}

                                if (lSelIndices.length > 0) {
                                    lSelIndices.sort(function (a, b) { return b - a; });
                                    for (var lsi = 0; lsi < lSelIndices.length; lsi++) {
                                        try {
                                            prop.removeKey(lSelIndices[lsi]);
                                            totalDeleted++;
                                        } catch (eRem2) {}
                                    }
                                } else {
                                    var kc = prop.numKeys;
                                    for (var rkProp = prop.numKeys; rkProp >= 1; rkProp--) {
                                        try { prop.removeKey(rkProp); } catch (e2) { break; }
                                    }
                                    totalDeleted += kc;
                                }
                            }
                        }
                    }
                }
            } else {
                return Host.error('Select at least one layer or property.');
            }

            if (totalDeleted === 0) {
                return Host.success('No keyframes found on selected item(s).', { count: 0 });
            }

            return Host.success('Deleted ' + totalDeleted + ' keyframe(s).', { count: totalDeleted });
        } catch (err) {
            return Host.error('Failed to delete keyframes: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 8. RESET KEYFRAMES
     * Resets keyframe easing and interpolation to default Linear on animated properties.
     */
    function executeResetKeyframes(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return Host.error('Select at least one layer.');
        }

        var resetProps = 0;
        app.beginUndoGroup('SenseyFlow - Reset Keyframes');
        try {
            for (var l = 0; l < selectedLayers.length; l++) {
                var lyr = selectedLayers[l];
                if (lyr.locked) continue;
                var animProps = Keyframes.findAnimatedProperties(lyr, false);
                if (animProps && animProps.length > 0) {
                    for (var ap = 0; ap < animProps.length; ap++) {
                        var prop = animProps[ap];
                        if (prop.numKeys > 0) {
                            for (var k = 1; k <= prop.numKeys; k++) {
                                try {
                                    prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                                } catch (e) {}
                            }
                            resetProps++;
                        }
                    }
                }
            }

            return Host.success('Reset keyframe interpolation on ' + resetProps + ' property/properties to Linear.', { count: resetProps });
        } catch (err) {
            return Host.error('Failed to reset keyframes: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * COPY EFFECTS + KEYFRAMES (New Feature)
     * Copies all effects, effect properties, settings, keyframes, and relative timing from source layer.
     * Computes sourceAnimationStart as the earliest keyframe time across copied effects.
     */
    function executeCopyEffects(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select a source layer to copy effects from.');
        }

        var sourceLayer = selected[0];
        var fxGroup = sourceLayer.property('ADBE Effect Parade') || sourceLayer.property('Effects');
        if (!fxGroup || fxGroup.numProperties === 0) {
            return {
                success: false,
                warning: true,
                message: 'Selected layer "' + sourceLayer.name + '" has no effects to copy.'
            };
        }

        var copiedEffects = [];
        var totalKeyframeCount = 0;
        var earliestKeyTime = Infinity;

        function extractProps(group) {
            var list = [];
            for (var p = 1; p <= group.numProperties; p++) {
                var prop = group.property(p);
                if (!prop) continue;

                if (prop.propertyType === PropertyType.PROPERTY) {
                    var pData = {
                        name: prop.name,
                        matchName: prop.matchName,
                        propertyIndex: prop.propertyIndex,
                        canVaryOverTime: Boolean(prop.canVaryOverTime),
                        hasKeyframes: Boolean(prop.canVaryOverTime && prop.numKeys > 0),
                        value: null,
                        expression: '',
                        expressionEnabled: false,
                        keys: []
                    };

                    try {
                        if (prop.canSetExpression && prop.expressionEnabled && prop.expression !== '') {
                            pData.expression = prop.expression;
                            pData.expressionEnabled = true;
                        }
                    } catch (eExpr) {}

                    try {
                        if (pData.hasKeyframes) {
                            pData.keys = Host.Core.Keyframes.getAllKeyframes(prop);
                            totalKeyframeCount += pData.keys.length;
                            for (var k = 0; k < pData.keys.length; k++) {
                                if (pData.keys[k].time < earliestKeyTime) {
                                    earliestKeyTime = pData.keys[k].time;
                                }
                            }
                        } else {
                            pData.value = Host.Core.Keyframes.cloneValue(prop.value);
                        }
                    } catch (errVal) {}

                    list.push(pData);
                } else if (prop.propertyType === PropertyType.INDEXED_GROUP || prop.propertyType === PropertyType.NAMED_GROUP) {
                    var subGroupData = {
                        isGroup: true,
                        name: prop.name,
                        matchName: prop.matchName,
                        propertyIndex: prop.propertyIndex,
                        children: extractProps(prop)
                    };
                    list.push(subGroupData);
                }
            }
            return list;
        }

        for (var e = 1; e <= fxGroup.numProperties; e++) {
            var fx = fxGroup.property(e);
            if (!fx) continue;

            var fxData = {
                index: e,
                matchName: fx.matchName,
                name: fx.name,
                enabled: fx.enabled !== undefined ? fx.enabled : true,
                properties: extractProps(fx)
            };

            copiedEffects.push(fxData);
        }

        if (copiedEffects.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'No readable effects found on "' + sourceLayer.name + '".'
            };
        }

        var sourceAnimStart = (earliestKeyTime !== Infinity) ? earliestKeyTime : Number(sourceLayer.inPoint);

        var clipboardData = {
            sourceLayerName: sourceLayer.name,
            sourceInPoint: Number(sourceLayer.inPoint),
            sourceAnimationStart: sourceAnimStart,
            effects: copiedEffects,
            totalKeyframes: totalKeyframeCount,
            timestamp: (new Date()).getTime()
        };

        Host._effectClipboard = clipboardData;

        var fxCount = copiedEffects.length;
        var msg = 'Copied ' + fxCount + ' effect(s)' + (totalKeyframeCount > 0 ? (' with ' + totalKeyframeCount + ' keyframe(s)') : '') + ' from "' + sourceLayer.name + '".';

        return Host.success(msg, {
            effectClipboard: clipboardData,
            effectCount: fxCount,
            totalKeyframes: totalKeyframeCount,
            sourceLayer: sourceLayer.name,
            sourceAnimationStart: sourceAnimStart
        });
    }

    /**
     * PASTE EFFECTS + KEYFRAMES
     * Pastes copied effects and keyframes onto selected target layer(s).
     * CRITICAL RULE: First copied keyframe aligns relative to the TARGET LAYER'S IN POINT.
     * targetKeyTime = targetLayer.inPoint + (sourceKeyTime - sourceAnimationStart)
     * Preserves effect order, parameters, interpolation, easing, hold state, and values.
     * Prevents unnecessary duplicate effects if paste operation is repeated.
     */
    function executePasteEffects(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var rawSelected = comp.selectedLayers;
        if (!rawSelected || rawSelected.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'Select at least one target layer to paste effects.'
            };
        }

        // Deduplicate target layers
        var selected = [];
        var seenMap = {};
        for (var sl = 0; sl < rawSelected.length; sl++) {
            var sL = rawSelected[sl];
            if (!sL) continue;
            var sId = sL.id || sL.index;
            if (seenMap[sId]) continue;
            seenMap[sId] = true;
            selected.push(sL);
        }

        var clipData = Host._effectClipboard || (params && params.effectClipboard);
        if (!clipData || !clipData.effects || clipData.effects.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'No effects copied yet. Select a source layer and click Copy FX first.'
            };
        }

        var copiedEffects = clipData.effects;

        // CORE TIMING RULE:
        // sourceStart = first copied effect keyframe time
        // If the source effect animation does not start exactly at the source layer's In Point,
        // still use the FIRST COPIED EFFECT KEYFRAME as the animation's timing origin.
        var firstCopiedKeyTime = Infinity;
        function findEarliestCopiedKey(propList) {
            if (!propList) return;
            for (var p = 0; p < propList.length; p++) {
                var pItem = propList[p];
                if (pItem.isGroup && pItem.children) {
                    findEarliestCopiedKey(pItem.children);
                } else if (pItem.hasKeyframes && pItem.keys && pItem.keys.length > 0) {
                    for (var k = 0; k < pItem.keys.length; k++) {
                        var kTime = pItem.keys[k].time;
                        if (typeof kTime === 'number' && !isNaN(kTime) && kTime < firstCopiedKeyTime) {
                            firstCopiedKeyTime = kTime;
                        }
                    }
                }
            }
        }
        for (var eIdx = 0; eIdx < copiedEffects.length; eIdx++) {
            if (copiedEffects[eIdx] && copiedEffects[eIdx].properties) {
                findEarliestCopiedKey(copiedEffects[eIdx].properties);
            }
        }

        var sourceStart = (firstCopiedKeyTime !== Infinity)
            ? firstCopiedKeyTime
            : ((clipData.sourceAnimationStart !== undefined && !isNaN(clipData.sourceAnimationStart))
                ? Number(clipData.sourceAnimationStart)
                : (clipData.sourceInPoint !== undefined ? Number(clipData.sourceInPoint) : 0));
        var sourceAnimationStart = sourceStart;

        var pastedLayersCount = 0;
        var totalEffectsApplied = 0;
        var totalKeyframesPasted = 0;
        var skippedEffects = [];

        function applyProps(group, propList, targetLayerIn) {
            if (!group || !propList) return;
            for (var p = 0; p < propList.length; p++) {
                var item = propList[p];
                if (item.isGroup) {
                    var subGroup = group.property(item.matchName) || group.property(item.name) || group.property(item.propertyIndex);
                    if (subGroup && item.children) {
                        applyProps(subGroup, item.children, targetLayerIn);
                    }
                } else {
                    var targetProp = group.property(item.matchName) || group.property(item.name) || group.property(item.propertyIndex);
                    if (!targetProp || targetProp.propertyType !== PropertyType.PROPERTY) continue;

                    if (item.hasKeyframes && item.keys && item.keys.length > 0) {
                        var remappedKeys = [];
                        for (var k = 0; k < item.keys.length; k++) {
                            var srcK = item.keys[k];
                            var clonedK = Host.Core.Keyframes.cloneValue(srcK);
                            // CORE TIMING RULE:
                            // sourceStart = first copied effect keyframe time
                            // relativeTime = sourceKeyframeTime - sourceStart
                            // targetKeyframeTime = targetLayer.inPoint + relativeTime
                            // Playhead / CTI has ZERO influence on where animation starts.
                            var relativeTime = srcK.time - sourceStart;
                            clonedK.time = targetLayerIn + (srcK.time - sourceAnimationStart);
                            clonedK.value = Host.Core.Keyframes.cloneValue(srcK.value);
                            if (srcK.inInterpolationType !== undefined) clonedK.inInterpolationType = srcK.inInterpolationType;
                            if (srcK.outInterpolationType !== undefined) clonedK.outInterpolationType = srcK.outInterpolationType;
                            if (srcK.inTemporalEase) clonedK.inTemporalEase = Host.Core.Keyframes.cloneEaseArray(srcK.inTemporalEase);
                            if (srcK.outTemporalEase) clonedK.outTemporalEase = Host.Core.Keyframes.cloneEaseArray(srcK.outTemporalEase);
                            if (srcK.inSpatialTangent) clonedK.inSpatialTangent = Host.Core.Keyframes.cloneValue(srcK.inSpatialTangent);
                            if (srcK.outSpatialTangent) clonedK.outSpatialTangent = Host.Core.Keyframes.cloneValue(srcK.outSpatialTangent);
                            if (srcK.spatialContinuous !== undefined) clonedK.spatialContinuous = srcK.spatialContinuous;
                            if (srcK.spatialAutoBezier !== undefined) clonedK.spatialAutoBezier = srcK.spatialAutoBezier;
                            if (srcK.temporalContinuous !== undefined) clonedK.temporalContinuous = srcK.temporalContinuous;
                            if (srcK.roving !== undefined) clonedK.roving = srcK.roving;
                            remappedKeys.push(clonedK);
                        }

                        Host.Core.Keyframes.replacePropertyKeyframes(targetProp, remappedKeys);
                        totalKeyframesPasted += remappedKeys.length;
                    } else if (item.value !== null && item.value !== undefined) {
                        try {
                            if (targetProp.numKeys && targetProp.numKeys > 0) {
                                for (var rk = targetProp.numKeys; rk >= 1; rk--) {
                                    try { targetProp.removeKey(rk); } catch (eRk) {}
                                }
                            }
                            targetProp.setValue(item.value);
                        } catch (eVal) {}
                    }

                    // Apply expression if source had safe expression
                    if (item.expression && item.expressionEnabled) {
                        try {
                            targetProp.expression = item.expression;
                            targetProp.expressionEnabled = true;
                        } catch (eExprSet) {}
                    }
                }
            }
        }

        app.beginUndoGroup('SenseyFlow - Paste FX');
        try {
            for (var l = 0; l < selected.length; l++) {
                var targetLayer = selected[l];
                if (targetLayer.locked) {
                    skippedEffects.push(targetLayer.name + ' (Locked)');
                    continue;
                }

                var targetFxGroup = targetLayer.property('ADBE Effect Parade') || targetLayer.property('Effects');
                if (!targetFxGroup) {
                    skippedEffects.push(targetLayer.name + ' (Effects unsupported)');
                    continue;
                }

                var targetLayerIn = Number(targetLayer.inPoint);
                var layerEffectsApplied = 0;

                for (var e = 0; e < copiedEffects.length; e++) {
                    var fxData = copiedEffects[e];
                    var targetFx = null;

                    // Reuse existing effect on target layer if already present to prevent duplicate effects
                    for (var ef = 1; ef <= targetFxGroup.numProperties; ef++) {
                        var exFx = targetFxGroup.property(ef);
                        if (!exFx) continue;
                        if ((fxData.matchName && exFx.matchName === fxData.matchName) ||
                            (fxData.name && exFx.name === fxData.name)) {
                            targetFx = exFx;
                            break;
                        }
                    }

                    if (!targetFx) {
                        // Add effect by matchName, fallback to name
                        try {
                            if (fxData.matchName) {
                                targetFx = targetFxGroup.addProperty(fxData.matchName);
                            }
                        } catch (eAdd1) {
                            targetFx = null;
                        }

                        if (!targetFx && fxData.name) {
                            try {
                                targetFx = targetFxGroup.addProperty(fxData.name);
                            } catch (eAdd2) {
                                targetFx = null;
                            }
                        }
                    }

                    if (!targetFx) {
                        skippedEffects.push('Effect "' + (fxData.name || fxData.matchName) + '" unavailable — skipped.');
                        continue;
                    }

                    try {
                        if (fxData.name) targetFx.name = fxData.name;
                        if (fxData.enabled !== undefined) targetFx.enabled = fxData.enabled;
                    } catch (eMeta) {}

                    applyProps(targetFx, fxData.properties, targetLayerIn);
                    layerEffectsApplied++;
                    totalEffectsApplied++;
                }

                if (layerEffectsApplied > 0) {
                    pastedLayersCount++;
                }
            }

            if (totalEffectsApplied === 0) {
                var reason = skippedEffects.length > 0 ? skippedEffects.join(' ') : 'No effects applied.';
                return {
                    success: false,
                    warning: true,
                    message: reason
                };
            }

            var msg = 'Pasted ' + totalEffectsApplied + ' effect(s)' + (totalKeyframesPasted > 0 ? (' with ' + totalKeyframesPasted + ' keyframe(s)') : '') + ' across ' + pastedLayersCount + ' layer(s).';
            if (skippedEffects.length > 0) {
                msg += ' (' + skippedEffects.join(' ') + ')';
            }

            return Host.success(msg, {
                effectsPasted: totalEffectsApplied,
                keyframesPasted: totalKeyframesPasted,
                layersCount: pastedLayersCount,
                skipped: skippedEffects
            });
        } catch (err) {
            return Host.error('Failed to paste effects: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * Copy selected keyframes (or all keyframes on selected properties / layers).
     * Stores keyframe data in Host._keyframeClipboard with times relative to the first keyframe (t0).
     */
    function executeCopyKeys(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var selProps = comp.selectedProperties;
        var selected = comp.selectedLayers;
        var targetProps = [];

        // 1. If properties are explicitly selected, gather those
        if (selProps && selProps.length > 0) {
            for (var sp = 0; sp < selProps.length; sp++) {
                var p = selProps[sp];
                if (p && p.propertyType === PropertyType.PROPERTY && Keyframes.hasKeyframes(p)) {
                    targetProps.push(p);
                }
            }
        }

        // 2. If no properties selected, gather all animated properties from selected layers
        if (targetProps.length === 0 && selected && selected.length > 0) {
            for (var l = 0; l < selected.length; l++) {
                var lyr = selected[l];
                var animP = Keyframes.findAnimatedProperties(lyr, false);
                for (var ap = 0; ap < animP.length; ap++) {
                    targetProps.push(animP[ap]);
                }
            }
        }

        if (targetProps.length === 0) {
            return Host.error('No keyframes found on selection to copy.');
        }

        // Find earliest keyframe time t0 across all collected keyframes
        var t0 = Infinity;
        var totalKeyCount = 0;
        var propsData = [];

        for (var tp = 0; tp < targetProps.length; tp++) {
            var prop = targetProps[tp];
            var keys = [];
            // If user selected specific keys on property, copy only those
            if (prop.selectedKeys && prop.selectedKeys.length > 0) {
                keys = Keyframes.getSelectedKeyframes(prop);
            } else {
                keys = Keyframes.getAllKeyframes(prop);
            }

            if (keys && keys.length > 0) {
                for (var k = 0; k < keys.length; k++) {
                    if (keys[k].time < t0) t0 = keys[k].time;
                    totalKeyCount++;
                }
                propsData.push({
                    name: prop.name,
                    matchName: prop.matchName,
                    propertyType: prop.propertyType,
                    isSpatial: Boolean(prop.isSpatial),
                    keys: keys
                });
            }
        }

        if (totalKeyCount === 0 || !isFinite(t0)) {
            return Host.error('No keyframes found on selected properties to copy.');
        }

        // Compute relative time for each keyframe (relTime = time - t0)
        for (var pd = 0; pd < propsData.length; pd++) {
            for (var ki = 0; ki < propsData[pd].keys.length; ki++) {
                var kItem = propsData[pd].keys[ki];
                kItem.relTime = kItem.time - t0;
            }
        }

        Host._keyframeClipboard = {
            t0: t0,
            properties: propsData,
            totalKeys: totalKeyCount,
            copiedAt: comp.time
        };

        return Host.success('Copied ' + totalKeyCount + ' keyframe(s) across ' + propsData.length + ' property/properties.', {
            count: totalKeyCount,
            propertiesCount: propsData.length
        });
    }

    /**
     * Paste keyframes from Host._keyframeClipboard onto target layer(s) / properties.
     * Pastes relative to current playhead CTI (comp.time + key.relTime).
     * Replaces existing keyframe if within tolerance to avoid duplicates; preserves easing/curves.
     */
    function executePasteKeys(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var clipboard = Host._keyframeClipboard;
        if (!clipboard || !clipboard.properties || clipboard.properties.length === 0) {
            return Host.error('No keyframes copied. Select keyframes and click COPY KEYS first.');
        }

        var selProps = comp.selectedProperties;
        var selected = comp.selectedLayers;

        if ((!selProps || selProps.length === 0) && (!selected || selected.length === 0)) {
            return Host.error('Select target layer(s) or property/properties to paste keyframes.');
        }

        var cti = comp.time;
        var fd = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1 / 30);
        var tolerance = Math.max(0.001, fd * 0.35);

        var pastedKeysCount = 0;
        var targetPropsPasted = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Paste Keyframes', function () {
            function pasteOntoProperty(targetProp, propData) {
                if (!targetProp || !targetProp.canVaryOverTime) return 0;
                var count = 0;
                for (var ki = 0; ki < propData.keys.length; ki++) {
                    var kData = propData.keys[ki];
                    var destTime = cti + (kData.relTime !== undefined ? kData.relTime : 0);

                    // Check if key already exists within tolerance
                    var targetKeyIdx = -1;
                    if (targetProp.numKeys > 0) {
                        var nIdx = targetProp.nearestKeyIndex(destTime);
                        if (nIdx > 0 && Math.abs(targetProp.keyTime(nIdx) - destTime) <= tolerance) {
                            targetKeyIdx = nIdx;
                        }
                    }

                    if (targetKeyIdx > 0) {
                        targetProp.setValueAtKey(targetKeyIdx, kData.value);
                        Keyframes.applyKeyframeAttributes(targetProp, targetKeyIdx, kData);
                        // Clean duplicate keys within tolerance
                        for (var dk = targetProp.numKeys; dk >= 1; dk--) {
                            if (dk !== targetKeyIdx && Math.abs(targetProp.keyTime(dk) - destTime) <= tolerance) {
                                try { targetProp.removeKey(dk); } catch (eRem) {}
                            }
                        }
                    } else {
                        targetProp.setValueAtTime(destTime, kData.value);
                        var newIdx = targetProp.nearestKeyIndex(destTime);
                        if (newIdx > 0) {
                            Keyframes.applyKeyframeAttributes(targetProp, newIdx, kData);
                        }
                    }
                    count++;
                }
                return count;
            }

            // Priority 1: User explicitly selected target properties in timeline
            if (selProps && selProps.length > 0) {
                for (var sp = 0; sp < selProps.length; sp++) {
                    var targetP = selProps[sp];
                    if (targetP && targetP.propertyType === PropertyType.PROPERTY && targetP.canVaryOverTime) {
                        var matchedData = null;
                        for (var cp = 0; cp < clipboard.properties.length; cp++) {
                            if (clipboard.properties[cp].matchName === targetP.matchName || clipboard.properties[cp].name === targetP.name) {
                                matchedData = clipboard.properties[cp];
                                break;
                            }
                        }
                        if (!matchedData && clipboard.properties.length === 1) {
                            matchedData = clipboard.properties[0];
                        }

                        if (matchedData) {
                            var pCount = pasteOntoProperty(targetP, matchedData);
                            if (pCount > 0) {
                                pastedKeysCount += pCount;
                                targetPropsPasted++;
                            }
                        }
                    }
                }
                return;
            }

            // Priority 2: User selected target layer(s)
            if (selected && selected.length > 0) {
                for (var l = 0; l < selected.length; l++) {
                    var lyr = selected[l];
                    if (lyr.locked) continue;

                    for (var cp2 = 0; cp2 < clipboard.properties.length; cp2++) {
                        var pData = clipboard.properties[cp2];
                        var tgtProp = Properties.getTransformPropertyByMatchName(lyr, pData.matchName);
                        if (!tgtProp && lyr.transform && lyr.transform[pData.name]) {
                            tgtProp = lyr.transform[pData.name];
                        }
                        // Also check effects if the copied property was an effect
                        if (!tgtProp) {
                            var fxParade = lyr.property('ADBE Effect Parade');
                            if (fxParade) {
                                for (var fxi = 1; fxi <= fxParade.numProperties; fxi++) {
                                    var eff = fxParade.property(fxi);
                                    if (eff) {
                                        var ep = eff.property(pData.matchName) || eff.property(pData.name);
                                        if (ep && ep.propertyType === PropertyType.PROPERTY) {
                                            tgtProp = ep;
                                            break;
                                        }
                                    }
                                }
                            }
                        }

                        if (tgtProp && tgtProp.canVaryOverTime) {
                            var kAdded = pasteOntoProperty(tgtProp, pData);
                            if (kAdded > 0) {
                                pastedKeysCount += kAdded;
                                targetPropsPasted++;
                            }
                        }
                    }
                }
            }
        });

        if (pastedKeysCount === 0) {
            return Host.error('Could not paste keyframes. Ensure target layer(s) or compatible properties are selected.');
        }

        return Host.success('Pasted ' + pastedKeysCount + ' keyframe(s) starting at playhead across ' + targetPropsPasted + ' property/properties.', {
            pastedCount: pastedKeysCount,
            propertiesCount: targetPropsPasted
        });
    }

    /**
     * Router dispatcher for Keyframe Tools
     */
    function handleAction(action, params) {
        var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (cleanAction) {
            case 'normalize':
                return executeNormalize(params);

            case 'fitkeys':
            case 'fitkeyframes':
                return executeFitKeyframes(params);

            case 'setkeyframes':
            case 'addkeyframes':
            case 'setkeys':
                return executeSetKeyframes(params);

            case 'deletekeyframes':
            case 'deletekeys':
            case 'removekeys':
            case 'delkeys':
                return executeDeleteKeyframes(params);

            case 'resetkeyframes':
            case 'resetkeys':
            case 'reset':
                return executeResetKeyframes(params);

            case 'nudge':
            case 'nudgeforward':
                if (cleanAction === 'nudgeforward' && (!params || params.frames === undefined)) {
                    params = params || {};
                    params.frames = 1;
                }
                return executeNudge(params);

            case 'nudgebackward':
                params = params || {};
                params.frames = (params.frames !== undefined) ? -Math.abs(Number(params.frames)) : -1;
                return executeNudge(params);

            case 'scaletiming':
            case 'scale':
                return executeScale(params);

            case 'reverse':
            case 'reversekeyframes':
                return executeReverse(params);

            case 'copykeys':
            case 'copykeyframes':
                return executeCopyKeys(params);

            case 'pastekeys':
            case 'pastekeyframes':
                return executePasteKeys(params);

            case 'copy':
            case 'copyanimation':
            case 'copylayeranimation':
                return executeCopyAnimation(params);

            case 'paste':
            case 'pasteanimation':
            case 'pastelayeranimation':
                return executePasteAnimation(params);

            case 'copyeffects':
            case 'copyfx':
                return executeCopyEffects(params);

            case 'pasteeffects':
            case 'pastefx':
                return executePasteEffects(params);

            case 'separatedimensions':
            case 'separate':
                return executeSeparateDimensions(params);

            case 'ping':
                return Host.success('Keyframe Tools router ready.', { feature: 'keyframes', status: 'ready' });

            default:
                return Host.error('Action "' + action + '" is not implemented for Keyframe Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    // Expose handlers globally on SenseyFlowHost for direct delegation
    Host.Features = Host.Features || {};
    Host.Features.KeyframeTools = {
        fitKeyframes: executeFitKeyframes,
        fitKeys: executeFitKeyframes,
        setKeyframes: executeSetKeyframes,
        setKeys: executeSetKeyframes,
        normalize: executeNormalize,
        nudge: executeNudge,
        scaleTiming: executeScale,
        reverse: executeReverse,
        copyKeys: executeCopyKeys,
        pasteKeys: executePasteKeys,
        copyLayerAnimation: executeCopyAnimation,
        pasteLayerAnimation: executePasteAnimation,
        copyEffects: executeCopyEffects,
        pasteEffects: executePasteEffects,
        separateDimensions: executeSeparateDimensions,
        deleteKeyframes: executeDeleteKeyframes,
        resetKeyframes: executeResetKeyframes,
        handleAction: handleAction
    };

    Host.registerFeature('keyframes', handleAction);
    Host.registerFeature('keyframe', handleAction);
})($.global);
