/**
 * SenseyFlow Feature Router - Easing Tools
 * @module SenseyFlowHost.Features.EasingTools
 * 
 * STEP 9: Comprehensive After Effects Native Temporal Easing System:
 * 1. Built-in Easing Presets (Linear, Ease, Ease In, Ease Out, Ease In Out, Hard In, Hard Out)
 * 2. Ease Copy (captures temporal ease arrays & interpolation)
 * 3. Ease Paste (applies ease with dimension adaptation)
 * 4. Graph Live (syncs and applies custom speed & influence curves)
 * 5. Selection ease reader & dimension adaptation
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    var Core = Host.Core || {};
    var Keyframes = Core.Keyframes;
    var Properties = Core.Properties;

    // Presets definition with normalized influence percentages and speeds
    var PRESET_DEFINITIONS = {
        'linear': {
            isLinear: true,
            inInfluence: 16.666,
            inSpeed: 0,
            outInfluence: 16.666,
            outSpeed: 0
        },
        'ease': {
            inInfluence: 33.333,
            inSpeed: 0,
            outInfluence: 33.333,
            outSpeed: 0
        },
        'easein': {
            inInfluence: 60.0,
            inSpeed: 0,
            outInfluence: 15.0,
            outSpeed: 0
        },
        'easeout': {
            inInfluence: 15.0,
            inSpeed: 0,
            outInfluence: 60.0,
            outSpeed: 0
        },
        'easeinout': {
            inInfluence: 50.0,
            inSpeed: 0,
            outInfluence: 50.0,
            outSpeed: 0
        },
        'hardin': {
            inInfluence: 98.0,
            inSpeed: 0,
            outInfluence: 5.0,
            outSpeed: 0
        },
        'hardout': {
            inInfluence: 5.0,
            inSpeed: 0,
            outInfluence: 98.0,
            outSpeed: 0
        },
        'hardinout': {
            inInfluence: 95.0,
            inSpeed: 0,
            outInfluence: 95.0,
            outSpeed: 0
        },
        'sharpaccel': {
            inInfluence: 15.0,
            inSpeed: 0,
            outInfluence: 95.0,
            outSpeed: 0
        },
        'sharpdecel': {
            inInfluence: 95.0,
            inSpeed: 0,
            outInfluence: 15.0,
            outSpeed: 0
        },
        'quad': {
            inInfluence: 45.0,
            inSpeed: 0,
            outInfluence: 45.0,
            outSpeed: 0
        },
        'cubic': {
            inInfluence: 65.0,
            inSpeed: 0,
            outInfluence: 65.0,
            outSpeed: 0
        },
        'quart': {
            inInfluence: 75.0,
            inSpeed: 0,
            outInfluence: 75.0,
            outSpeed: 0
        },
        'quint': {
            inInfluence: 85.0,
            inSpeed: 0,
            outInfluence: 85.0,
            outSpeed: 0
        },
        'back': {
            inInfluence: 75.0,
            inSpeed: 0,
            outInfluence: 75.0,
            outSpeed: 0
        },
        'bounce': {
            inInfluence: 80.0,
            inSpeed: 0,
            outInfluence: 25.0,
            outSpeed: 0
        },
        'elastic': {
            inInfluence: 85.0,
            inSpeed: 0,
            outInfluence: 35.0,
            outSpeed: 0
        },
        'sinein': {
            inInfluence: 35.0,
            inSpeed: 0,
            outInfluence: 15.0,
            outSpeed: 0
        },
        'sineout': {
            inInfluence: 15.0,
            inSpeed: 0,
            outInfluence: 35.0,
            outSpeed: 0
        },
        'sineinout': {
            inInfluence: 35.0,
            inSpeed: 0,
            outInfluence: 35.0,
            outSpeed: 0
        },
        'expoin': {
            inInfluence: 90.0,
            inSpeed: 0,
            outInfluence: 10.0,
            outSpeed: 0
        },
        'expoout': {
            inInfluence: 10.0,
            inSpeed: 0,
            outInfluence: 90.0,
            outSpeed: 0
        },
        'expoinout': {
            inInfluence: 90.0,
            inSpeed: 0,
            outInfluence: 90.0,
            outSpeed: 0
        },
        'circin': {
            inInfluence: 80.0,
            inSpeed: 0,
            outInfluence: 15.0,
            outSpeed: 0
        },
        'circout': {
            inInfluence: 15.0,
            inSpeed: 0,
            outInfluence: 80.0,
            outSpeed: 0
        },
        'circinout': {
            inInfluence: 80.0,
            inSpeed: 0,
            outInfluence: 80.0,
            outSpeed: 0
        }
    };

    /**
     * Clamp influence strictly between 0.1 and 100% to satisfy AE KeyframeEase requirement
     * @param {number} val 
     * @returns {number}
     */
    function clampInfluence(val) {
        var num = Number(val);
        if (isNaN(num)) return 33.333;
        return Math.max(0.1, Math.min(100.0, num));
    }

    /**
     * Create an array of KeyframeEase matching property dimension count
     * @param {number} speed 
     * @param {number} influence 
     * @param {number} dimensions 
     * @returns {Array<KeyframeEase>}
     */
    function createEaseArray(speed, influence, dimensions) {
        var inf = clampInfluence(influence);
        var spd = Number(speed) || 0;
        var dims = Math.max(1, Math.min(4, dimensions || 1));
        var arr = [];

        for (var d = 0; d < dims; d++) {
            if (typeof KeyframeEase !== 'undefined') {
                try {
                    arr.push(new KeyframeEase(spd, inf));
                } catch (e) {
                    arr.push({ speed: spd, influence: inf });
                }
            } else {
                arr.push({ speed: spd, influence: inf });
            }
        }
        return arr;
    }

    /**
     * Determine property temporal ease dimensions
     * @param {Property} prop 
     * @param {number} keyIndex 
     * @returns {number}
     */
    function getPropertyDimensions(prop, keyIndex) {
        if (!prop || !prop.numKeys) return 1;
        try {
            if (prop.isSpatial) return 1;
        } catch (eSpatial) {}
        try {
            var inE = prop.keyInTemporalEase(keyIndex || 1);
            if (inE && inE.length > 0) return inE.length;
        } catch (e) {}

        try {
            var val = prop.value;
            if (val instanceof Array) return val.length;
        } catch (e) {}

        return 1;
    }

    /**
     * Helper to collect all properties with selected keyframes on selected layers or selected properties
     * @param {CompItem} comp 
     * @returns {Array<{ layer: Layer, prop: Property, selectedIndices: Array<number> }>}
     */
    function getSelectedKeyframeTargets(comp) {
        var results = [];
        if (!comp) return results;

        var seen = {};

        // 1. Check directly selected properties
        var selProps = comp.selectedProperties;
        if (selProps && selProps.length > 0) {
            for (var sp = 0; sp < selProps.length; sp++) {
                var p = selProps[sp];
                if (!p) continue;

                // Handle separated dimensions container
                if (p.dimensionsSeparated && p.parentProperty) {
                    var trP = p.parentProperty;
                    var xSub = trP.property('ADBE Position_0') || trP.property('X Position') || trP.xPosition;
                    var ySub = trP.property('ADBE Position_1') || trP.property('Y Position') || trP.yPosition;
                    var zSub = trP.property('ADBE Position_2') || trP.property('Z Position') || trP.zPosition;
                    var subs = [xSub, ySub, zSub];
                    for (var sb = 0; sb < subs.length; sb++) {
                        var subProp = subs[sb];
                        if (subProp && subProp.numKeys > 0) {
                            var subK = Keyframes.getSelectedKeyframeIndices(subProp);
                            if (subK && subK.length > 0) {
                                var sLayer = null;
                                try { sLayer = subProp.propertyGroup(subProp.propertyDepth); } catch (e) {}
                                var sId = (sLayer ? sLayer.index : 0) + '_' + (subProp.matchName || subProp.name);
                                if (!seen[sId]) {
                                    seen[sId] = true;
                                    results.push({ layer: sLayer, prop: subProp, selectedIndices: subK });
                                }
                            }
                        }
                    }
                }

                if (p.propertyType === PropertyType.PROPERTY && p.numKeys > 0) {
                    var selK = Keyframes.getSelectedKeyframeIndices(p);
                    if (selK && selK.length > 0) {
                        var pLayer = null;
                        try { pLayer = p.propertyGroup(p.propertyDepth); } catch (e) {}
                        var pId = (pLayer ? pLayer.index : 0) + '_' + (p.matchName || p.name);
                        if (!seen[pId]) {
                            seen[pId] = true;
                            results.push({
                                layer: pLayer,
                                prop: p,
                                selectedIndices: selK
                            });
                        }
                    }
                }
            }
        }

        // 2. Also check selectedLayers
        if (comp.selectedLayers && comp.selectedLayers.length > 0) {
            for (var l = 0; l < comp.selectedLayers.length; l++) {
                var layer = comp.selectedLayers[l];
                if (layer.locked) continue;

                var animProps = Keyframes.findAnimatedProperties(layer, true);
                for (var a = 0; a < animProps.length; a++) {
                    var animProp = animProps[a];
                    var selIndices = Keyframes.getSelectedKeyframeIndices(animProp);
                    if (selIndices && selIndices.length > 0) {
                        var aId = layer.index + '_' + animProp.name;
                        if (!seen[aId]) {
                            seen[aId] = true;
                            results.push({
                                layer: layer,
                                prop: animProp,
                                selectedIndices: selIndices
                            });
                        }
                    }
                }
            }
        }
        return results;
    }

    /**
     * Calculate absolute value delta / distance between two keyframe values
     */
    function getKeyValueDistance(v1, v2) {
        if (v1 instanceof Array && v2 instanceof Array) {
            var sum = 0;
            var len = Math.min(v1.length, v2.length);
            for (var i = 0; i < len; i++) {
                var d = v2[i] - v1[i];
                sum += d * d;
            }
            return Math.sqrt(sum);
        }
        return Math.abs(Number(v2) - Number(v1));
    }

    /**
     * 1. GET SELECTED EASE
     * Reads temporal easing from the currently selected AE keyframes for Graph Live inspection.
     */
    function executeGetSelectedEase(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var targets = getSelectedKeyframeTargets(comp);
        if (targets.length === 0) {
            return Host.error('No keyframes selected in Timeline.', 'NO_KEYFRAMES_SELECTED');
        }

        var firstTarget = targets[0];
        var prop = firstTarget.prop;
        var indices = firstTarget.selectedIndices;
        var dims = getPropertyDimensions(prop, indices[0]);

        var result = {
            propertyName: prop.name,
            layerName: firstTarget.layer ? firstTarget.layer.name : '',
            totalSelectedKeys: indices.length,
            dimensions: dims,
            outgoing: { speed: 0, influence: 33.333 },
            incoming: { speed: 0, influence: 33.333 },
            isLinear: false
        };

        try {
            if (indices.length >= 2) {
                var kStart = indices[0];
                var kEnd = indices[1];

                var outEase = prop.keyOutTemporalEase(kStart);
                var inEase = prop.keyInTemporalEase(kEnd);

                if (outEase && outEase.length > 0) {
                    result.outgoing.speed = Math.round(outEase[0].speed * 100) / 100;
                    result.outgoing.influence = Math.round(outEase[0].influence * 10) / 10;
                }
                if (inEase && inEase.length > 0) {
                    result.incoming.speed = Math.round(inEase[0].speed * 100) / 100;
                    result.incoming.influence = Math.round(inEase[0].influence * 10) / 10;
                }

                if (prop.keyOutInterpolationType(kStart) === KeyframeInterpolationType.LINEAR &&
                    prop.keyInInterpolationType(kEnd) === KeyframeInterpolationType.LINEAR) {
                    result.isLinear = true;
                }
            } else {
                var kIdx = indices[0];
                var singleIn = prop.keyInTemporalEase(kIdx);
                var singleOut = prop.keyOutTemporalEase(kIdx);

                if (singleIn && singleIn.length > 0) {
                    result.incoming.speed = Math.round(singleIn[0].speed * 100) / 100;
                    result.incoming.influence = Math.round(singleIn[0].influence * 10) / 10;
                }
                if (singleOut && singleOut.length > 0) {
                    result.outgoing.speed = Math.round(singleOut[0].speed * 100) / 100;
                    result.outgoing.influence = Math.round(singleOut[0].influence * 10) / 10;
                }
            }
        } catch (e) {
            return Host.error('Failed reading keyframe temporal ease: ' + e.message);
        }

        return Host.success('Selected keyframe easing retrieved.', result);
    }

    /**
     * 2. APPLY EASING PRESET
     * Applies standard motion design easing presets to all selected keyframes.
     */
    function executeApplyPreset(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var rawPreset = (params && (params.preset || params.name || params.param)) ? String(params.preset || params.name || params.param) : 'ease';
        var cleanKey = rawPreset.toLowerCase().replace(/[\s\-_]/g, '');

        var presetDef = PRESET_DEFINITIONS[cleanKey];
        if (!presetDef) {
            if (params && params.inInfluence !== undefined && params.outInfluence !== undefined) {
                presetDef = {
                    inInfluence: Number(params.inInfluence),
                    inSpeed: Number(params.inSpeed) || 0,
                    outInfluence: Number(params.outInfluence),
                    outSpeed: Number(params.outSpeed) || 0
                };
            } else {
                return Host.error('Unknown easing preset: ' + rawPreset);
            }
        }

        var targets = getSelectedKeyframeTargets(comp);
        if (targets.length === 0) {
            return Host.error('No keyframes selected in Timeline. Select keyframes to apply easing.');
        }

        var appliedKeyCount = 0;
        var appliedPropCount = 0;

        app.beginUndoGroup('SenseyFlow - Apply Easing Preset');
        try {
            for (var t = 0; t < targets.length; t++) {
                var target = targets[t];
                var prop = target.prop;
                var indices = target.selectedIndices;
                var dims = getPropertyDimensions(prop, indices[0]);

                for (var i = 0; i < indices.length; i++) {
                    var kIdx = indices[i];

                    if (presetDef.isLinear) {
                        try {
                            prop.setInterpolationTypeAtKey(
                                kIdx,
                                KeyframeInterpolationType.LINEAR,
                                KeyframeInterpolationType.LINEAR
                            );
                            appliedKeyCount++;
                        } catch (e) {}
                    } else {
                        try {
                            prop.setInterpolationTypeAtKey(
                                kIdx,
                                KeyframeInterpolationType.BEZIER,
                                KeyframeInterpolationType.BEZIER
                            );

                            var inArr = createEaseArray(presetDef.inSpeed, presetDef.inInfluence, dims);
                            var outArr = createEaseArray(presetDef.outSpeed, presetDef.outInfluence, dims);

                            prop.setTemporalEaseAtKey(kIdx, inArr, outArr);
                            appliedKeyCount++;
                        } catch (e) {}
                    }
                }
                appliedPropCount++;
            }

            if (appliedKeyCount === 0) {
                return Host.error('Failed to apply easing to selected keyframes.');
            }

            var presetNameDisplay = rawPreset.charAt(0).toUpperCase() + rawPreset.slice(1);
            var msg = 'Applied ' + presetNameDisplay + ' easing to ' + appliedKeyCount + (appliedKeyCount === 1 ? ' keyframe.' : ' keyframes.');

            return Host.success(msg, {
                preset: rawPreset,
                appliedKeys: appliedKeyCount,
                appliedProperties: appliedPropCount
            });
        } catch (err) {
            return Host.error('Failed applying easing preset: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 3. EASE COPY
     * Reads temporal easing from selected keyframes and serializes them with normalized velocity data.
     */
    function executeCopy(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var targets = getSelectedKeyframeTargets(comp);
        if (targets.length === 0) {
            return Host.error('No keyframes selected to copy easing from.');
        }

        var copiedData = [];
        var firstKeyTime = null;

        for (var t = 0; t < targets.length; t++) {
            var target = targets[t];
            var prop = target.prop;
            var indices = target.selectedIndices;
            var dims = getPropertyDimensions(prop, indices[0]);

            for (var i = 0; i < indices.length; i++) {
                var kIdx = indices[i];
                var kTime = prop.keyTime(kIdx);
                if (firstKeyTime === null) firstKeyTime = kTime;

                try {
                    var inEaseList = [];
                    var outEaseList = [];

                    var inE = prop.keyInTemporalEase(kIdx);
                    var outE = prop.keyOutTemporalEase(kIdx);

                    // Determine average velocity around this key to normalize speed
                    var avgSpeedContext = 1.0;
                    if (kIdx < prop.numKeys) {
                        var dt = prop.keyTime(kIdx + 1) - kTime;
                        if (dt > 0.001) {
                            var dist = getKeyValueDistance(prop.keyValue(kIdx), prop.keyValue(kIdx + 1));
                            avgSpeedContext = Math.max(0.001, dist / dt);
                        }
                    } else if (kIdx > 1) {
                        var dtPrev = kTime - prop.keyTime(kIdx - 1);
                        if (dtPrev > 0.001) {
                            var distPrev = getKeyValueDistance(prop.keyValue(kIdx - 1), prop.keyValue(kIdx));
                            avgSpeedContext = Math.max(0.001, distPrev / dtPrev);
                        }
                    }

                    if (inE) {
                        for (var ie = 0; ie < inE.length; ie++) {
                            var spdIn = inE[ie].speed;
                            inEaseList.push({
                                speed: spdIn,
                                normalizedSpeed: (Math.abs(spdIn) < 0.001) ? 0 : (spdIn / avgSpeedContext),
                                influence: inE[ie].influence
                            });
                        }
                    }
                    if (outE) {
                        for (var oe = 0; oe < outE.length; oe++) {
                            var spdOut = outE[oe].speed;
                            outEaseList.push({
                                speed: spdOut,
                                normalizedSpeed: (Math.abs(spdOut) < 0.001) ? 0 : (spdOut / avgSpeedContext),
                                influence: outE[oe].influence
                            });
                        }
                    }

                    copiedData.push({
                        propertyName: prop.name,
                        relativeTime: kTime - firstKeyTime,
                        dimensions: dims,
                        inInterpolationType: prop.keyInInterpolationType(kIdx),
                        outInterpolationType: prop.keyOutInterpolationType(kIdx),
                        inTemporalEase: inEaseList,
                        outTemporalEase: outEaseList
                    });
                } catch (e) {}
            }
        }

        if (copiedData.length === 0) {
            return Host.error('Failed to copy temporal ease from selected keyframes.');
        }

        var msg = 'Easing copied (' + copiedData.length + (copiedData.length === 1 ? ' keyframe).' : ' keyframes).');
        return Host.success(msg, {
            copiedKeyframes: copiedData,
            count: copiedData.length
        });
    }

    /**
     * 4. EASE PASTE
     * Applies copied temporal easing to destination keyframes with velocity context adaptation.
     */
    function executePaste(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var copiedData = params ? (params.copiedKeyframes || params.data || params.clipboard) : null;
        if (!copiedData || !(copiedData instanceof Array) || copiedData.length === 0) {
            return Host.error('No easing data on clipboard to paste. Copy easing first.');
        }

        var targets = getSelectedKeyframeTargets(comp);
        if (targets.length === 0) {
            return Host.error('No destination keyframes selected in Timeline.');
        }

        var pastedCount = 0;

        app.beginUndoGroup('SenseyFlow - Ease Paste');
        try {
            var copyLen = copiedData.length;

            for (var t = 0; t < targets.length; t++) {
                var target = targets[t];
                var prop = target.prop;
                var indices = target.selectedIndices;
                var targetDims = getPropertyDimensions(prop, indices[0]);

                for (var i = 0; i < indices.length; i++) {
                    var kIdx = indices[i];
                    var kTime = prop.keyTime(kIdx);

                    // Repeat pattern safely if destination has more keys than source
                    var src = copiedData[i % copyLen];

                    try {
                        // Set interpolation type
                        var inType = (src.inInterpolationType !== undefined) ? src.inInterpolationType : KeyframeInterpolationType.BEZIER;
                        var outType = (src.outInterpolationType !== undefined) ? src.outInterpolationType : KeyframeInterpolationType.BEZIER;
                        prop.setInterpolationTypeAtKey(kIdx, inType, outType);

                        if (inType === KeyframeInterpolationType.LINEAR && outType === KeyframeInterpolationType.LINEAR) {
                            pastedCount++;
                            continue;
                        }

                        // Calculate destination velocity context for value-aware speed scaling
                        var destSpeedContext = 1.0;
                        if (kIdx < prop.numKeys) {
                            var dt = prop.keyTime(kIdx + 1) - kTime;
                            if (dt > 0.001) {
                                var dist = getKeyValueDistance(prop.keyValue(kIdx), prop.keyValue(kIdx + 1));
                                destSpeedContext = Math.max(0.001, dist / dt);
                            }
                        } else if (kIdx > 1) {
                            var dtPrev = kTime - prop.keyTime(kIdx - 1);
                            if (dtPrev > 0.001) {
                                var distPrev = getKeyValueDistance(prop.keyValue(kIdx - 1), prop.keyValue(kIdx));
                                destSpeedContext = Math.max(0.001, distPrev / dtPrev);
                            }
                        }

                        // Dimension adaptation
                        var inArr = [];
                        var outArr = [];

                        for (var d = 0; d < targetDims; d++) {
                            var srcInItem = (src.inTemporalEase && src.inTemporalEase.length > 0)
                                ? (src.inTemporalEase[d] || src.inTemporalEase[0])
                                : { speed: 0, normalizedSpeed: 0, influence: 33.333 };

                            var srcOutItem = (src.outTemporalEase && src.outTemporalEase.length > 0)
                                ? (src.outTemporalEase[d] || src.outTemporalEase[0])
                                : { speed: 0, normalizedSpeed: 0, influence: 33.333 };

                            // Value-aware speed adaptation
                            var finalInSpeed = 0;
                            if (srcInItem.speed !== 0) {
                                finalInSpeed = (srcInItem.normalizedSpeed !== undefined)
                                    ? (srcInItem.normalizedSpeed * destSpeedContext)
                                    : Number(srcInItem.speed);
                            }

                            var finalOutSpeed = 0;
                            if (srcOutItem.speed !== 0) {
                                finalOutSpeed = (srcOutItem.normalizedSpeed !== undefined)
                                    ? (srcOutItem.normalizedSpeed * destSpeedContext)
                                    : Number(srcOutItem.speed);
                            }

                            inArr.push(new KeyframeEase(
                                Number(finalInSpeed) || 0,
                                clampInfluence(srcInItem.influence)
                            ));
                            outArr.push(new KeyframeEase(
                                Number(finalOutSpeed) || 0,
                                clampInfluence(srcOutItem.influence)
                            ));
                        }

                        prop.setTemporalEaseAtKey(kIdx, inArr, outArr);
                        pastedCount++;
                    } catch (e) {}
                }
            }

            if (pastedCount === 0) {
                return Host.error('Failed pasting easing to selected keyframes.');
            }

            var msg = 'Easing pasted to ' + pastedCount + (pastedCount === 1 ? ' keyframe.' : ' keyframes.');
            return Host.success(msg, {
                pastedKeys: pastedCount
            });
        } catch (err) {
            return Host.error('Failed pasting easing: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 5. APPLY GRAPH LIVE
     * Applies custom user-dragged Graph Live parameters (speed and influence) to selected keyframes.
     */
    function executeApplyGraph(params) {
        if (!app.project) return Host.error('No project currently open.');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return Host.error('No active composition.');

        var targets = getSelectedKeyframeTargets(comp);
        if (targets.length === 0) {
            return Host.error('No compatible keyframes selected. Select keyframes in Timeline to apply graph.');
        }

        var inInfluence = clampInfluence(params ? params.inInfluence : 33.333);
        var inSpeed = Number(params ? params.inSpeed : 0) || 0;
        var outInfluence = clampInfluence(params ? params.outInfluence : 33.333);
        var outSpeed = Number(params ? params.outSpeed : 0) || 0;

        var appliedKeys = 0;

        app.beginUndoGroup('SenseyFlow - Apply Graph Easing');
        try {
            for (var t = 0; t < targets.length; t++) {
                var target = targets[t];
                var prop = target.prop;
                var indices = target.selectedIndices;
                var dims = getPropertyDimensions(prop, indices[0]);

                if (indices.length >= 2) {
                    // Start keyframe receives outgoing ease
                    var kStart = indices[0];
                    try {
                        prop.setInterpolationTypeAtKey(kStart, prop.keyInInterpolationType(kStart), KeyframeInterpolationType.BEZIER);
                        var existingIn = prop.keyInTemporalEase(kStart);
                        var newOutArr = createEaseArray(outSpeed, outInfluence, dims);
                        prop.setTemporalEaseAtKey(kStart, existingIn, newOutArr);
                        appliedKeys++;
                    } catch (e) {}

                    // End keyframe receives incoming ease
                    var kEnd = indices[indices.length - 1];
                    try {
                        prop.setInterpolationTypeAtKey(kEnd, KeyframeInterpolationType.BEZIER, prop.keyOutInterpolationType(kEnd));
                        var newInArr = createEaseArray(inSpeed, inInfluence, dims);
                        var existingOut = prop.keyOutTemporalEase(kEnd);
                        prop.setTemporalEaseAtKey(kEnd, newInArr, existingOut);
                        appliedKeys++;
                    } catch (e) {}

                    // Intermediate keyframes receive both
                    for (var m = 1; m < indices.length - 1; m++) {
                        var kMid = indices[m];
                        try {
                            prop.setInterpolationTypeAtKey(kMid, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                            prop.setTemporalEaseAtKey(
                                kMid,
                                createEaseArray(inSpeed, inInfluence, dims),
                                createEaseArray(outSpeed, outInfluence, dims)
                            );
                            appliedKeys++;
                        } catch (e) {}
                    }
                } else {
                    // Single keyframe receives both incoming and outgoing ease
                    var kSingle = indices[0];
                    try {
                        prop.setInterpolationTypeAtKey(kSingle, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                        prop.setTemporalEaseAtKey(
                            kSingle,
                            createEaseArray(inSpeed, inInfluence, dims),
                            createEaseArray(outSpeed, outInfluence, dims)
                        );
                        appliedKeys++;
                    } catch (e) {}
                }
            }

            if (appliedKeys === 0) {
                return Host.error('No compatible keyframes selected.');
            }

            return Host.success('Graph easing applied (' + appliedKeys + ' keys).', {
                appliedKeys: appliedKeys,
                inInfluence: inInfluence,
                inSpeed: inSpeed,
                outInfluence: outInfluence,
                outSpeed: outSpeed
            });
        } catch (err) {
            return Host.error('Failed applying graph easing: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 6. APPLY EASE BIAS
     * Interactively applies Ease Out (-100..0) or Ease In (0..+100) bias across all selected keyframes.
     * Operates live and adapts across multi-keyframe selections.
     */
    function executeApplyEaseBias(params) {
        params = params || {};
        var bias = Number(params.bias) || 0;
        var inInfluence = 33.333;
        var outInfluence = 33.333;

        if (bias > 0) {
            var tIn = Math.min(100.0, bias) / 100.0;
            inInfluence = 33.333 + tIn * (95.0 - 33.333);
            outInfluence = Math.max(5.0, 33.333 - tIn * (33.333 - 5.0));
        } else if (bias < 0) {
            var tOut = Math.min(100.0, Math.abs(bias)) / 100.0;
            outInfluence = 33.333 + tOut * (95.0 - 33.333);
            inInfluence = Math.max(5.0, 33.333 - tOut * (33.333 - 5.0));
        }

        if (params.inInfluence !== undefined) inInfluence = Number(params.inInfluence);
        if (params.outInfluence !== undefined) outInfluence = Number(params.outInfluence);

        return executeApplyGraph({
            inInfluence: inInfluence,
            outInfluence: outInfluence,
            inSpeed: Number(params.inSpeed) || 0,
            outSpeed: Number(params.outSpeed) || 0
        });
    }

    /**
     * Dispatcher router for Easing Tools
     */
    function handleAction(action, params) {
        var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (cleanAction) {
            case 'getselectedease':
            case 'readease':
            case 'getselection':
                return executeGetSelectedEase(params);

            case 'applypreset':
            case 'preset':
                return executeApplyPreset(params);

            case 'copy':
            case 'easecopy':
                return executeCopy(params);

            case 'paste':
            case 'easepaste':
                return executePaste(params);

            case 'applygraph':
            case 'apply':
                return executeApplyGraph(params);

            case 'applyeasebias':
            case 'easebias':
                return executeApplyEaseBias(params);

            case 'ping':
                return Host.success('Easing Tools router ready.', { feature: 'easing', status: 'ready' });

            default:
                // Check if the action name is directly an easing preset name
                if (PRESET_DEFINITIONS[cleanAction]) {
                    params = params || {};
                    params.preset = cleanAction;
                    return executeApplyPreset(params);
                }
                return Host.error('Action "' + action + '" is not implemented for Easing Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    // Expose handlers for feature registration
    Host.Features = Host.Features || {};
    Host.Features.EasingTools = {
        getSelectedEase: executeGetSelectedEase,
        applyPreset: executeApplyPreset,
        copy: executeCopy,
        paste: executePaste,
        applyGraph: executeApplyGraph,
        applyEaseBias: executeApplyEaseBias,
        handleAction: handleAction
    };

    Host.registerFeature('easing', handleAction);
    Host.registerFeature('graph', handleAction);
})($.global);
