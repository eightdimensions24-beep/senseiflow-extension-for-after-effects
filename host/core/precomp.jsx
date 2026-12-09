/**
 * SenseyFlow Core Precomp
 * @namespace SenseyFlowHost.Core.Precomp
 * 
 * Shared pre-composition calculation, unique naming, deep recursive duplication,
 * and coordinate/timing layer extraction utilities.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var PrecompCore = {
        /**
         * Extract 1-based layer indices array from layer list
         * @param {Array<Layer>} layers 
         * @returns {Array<number>}
         */
        getLayerIndices: function (layers) {
            var indices = [];
            if (!layers) return indices;
            for (var i = 0; i < layers.length; i++) {
                indices.push(layers[i].index);
            }
            return indices;
        },

        /**
         * Generate a unique copy name (e.g. "Name Copy", "Name Copy 2")
         * without overwriting existing project items.
         * @param {string} origName 
         * @returns {string} Unique name
         */
        generateUniqueCopyName: function (origName) {
            origName = (origName || 'Precomp').replace(/^\s+|\s+$/g, '');
            if (!origName) origName = 'Precomp';

            // Gather all existing item names in project
            var existingNames = {};
            if (app.project && app.project.items) {
                for (var i = 1; i <= app.project.items.length; i++) {
                    var item = app.project.items[i];
                    if (item && item.name) {
                        existingNames[item.name] = true;
                    }
                }
            }

            // Extract base name if it already ends with Copy or Copy N
            var baseName = origName.replace(/ Copy( \d+)?$/, '');
            var candidate = baseName + ' Copy';

            if (!existingNames[candidate]) {
                return candidate;
            }

            var counter = 2;
            while (existingNames[baseName + ' Copy ' + counter] && counter < 10000) {
                counter++;
            }

            return baseName + ' Copy ' + counter;
        },

        /**
         * Deeply duplicate a composition recursively.
         * Clones all nested sub-compositions so editing the duplicate does not affect the original.
         * Reuses footage, solids, images, audio without duplicating files.
         * Cycle-safe using item ID mapping.
         * @param {CompItem} sourceComp 
         * @param {Object} [compMap={}] Mapping of origId -> newComp
         * @param {number} [depth=0] Recursion depth guard
         * @returns {CompItem} Duplicated independent composition
         */
        deepDuplicateComp: function (sourceComp, compMap, depth) {
            if (!sourceComp || !(sourceComp instanceof CompItem)) {
                return null;
            }

            depth = depth || 0;
            if (depth > 50) {
                return null;
            }

            compMap = compMap || {};
            var sourceId = sourceComp.id;

            // If already duplicated in this hierarchy, return cached clone
            if (compMap[sourceId]) {
                return compMap[sourceId];
            }

            // Native AE clone of the composition and all its layer contents
            var newComp = sourceComp.duplicate();
            newComp.name = this.generateUniqueCopyName(sourceComp.name);
            compMap[sourceId] = newComp;

            // Inspect internal layers for nested compositions
            for (var i = 1; i <= newComp.numLayers; i++) {
                var lyr = newComp.layer(i);
                if (lyr.source && (lyr.source instanceof CompItem)) {
                    var nestedSourceComp = lyr.source;
                    // Recursively duplicate nested comp
                    var nestedNewComp = this.deepDuplicateComp(nestedSourceComp, compMap, depth + 1);
                    if (nestedNewComp) {
                        lyr.replaceSource(nestedNewComp, false);
                    }
                }
            }

            return newComp;
        },

        /**
         * Extract layers from a precomposition into its parent composition.
         * Preserves layer stacking order, transforms, timing offsets, and internal parenting.
         * @param {AVLayer} precompLayer Layer referencing a CompItem
         * @param {CompItem} parentComp Active composition
         * @returns {{success: boolean, message: string, count: number, warnings: Array<string>}}
         */
        extractLayersFromPrecomp: function (precompLayer, parentComp) {
            if (!precompLayer || !parentComp) {
                return { success: false, message: 'Missing precomp layer or parent composition.', count: 0, warnings: [] };
            }

            var sourceComp = precompLayer.source;
            if (!sourceComp || !(sourceComp instanceof CompItem)) {
                return { success: false, message: 'Selected layer is not a precomp.', count: 0, warnings: [] };
            }

            var numInternal = sourceComp.numLayers;
            if (numInternal === 0) {
                try {
                    precompLayer.remove();
                } catch (eRem) {}
                return { success: true, message: 'Precomp was empty; layer removed.', count: 0, warnings: [] };
            }

            var warnings = [];

            // Guard against internal Camera or Light layers which would disrupt parent composition rendering
            for (var c = 1; c <= numInternal; c++) {
                var checkLyr = sourceComp.layer(c);
                var isCamOrLight = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                    ? (Host.Core.Layers.isCameraLayer(checkLyr) || Host.Core.Layers.isLightLayer(checkLyr))
                    : ((checkLyr.matchName === 'ADBE Camera Layer') || (checkLyr.matchName === 'ADBE Light Layer') ||
                       (typeof CameraLayer !== 'undefined' && checkLyr instanceof CameraLayer) ||
                       (typeof LightLayer !== 'undefined' && checkLyr instanceof LightLayer));
                if (checkLyr && isCamOrLight) {
                    return {
                        success: false,
                        message: 'Cannot unprecomp "' + precompLayer.name + '": Contains Camera or Light layers which would disrupt parent scene rendering.',
                        count: 0,
                        warnings: ['Camera or Light layer detected inside precomp']
                    };
                }
            }

            // Cache precomp layer properties upfront before creating or modifying layers
            var precompStartTime = precompLayer.startTime;
            var precompInPoint = precompLayer.inPoint;
            var precompOutPoint = precompLayer.outPoint;
            var precompStretch = (typeof precompLayer.stretch === 'number' && precompLayer.stretch !== 0) ? precompLayer.stretch : 100;
            var stretchFactor = (Math.abs(precompStretch - 100) < 0.001) ? 1.0 : (precompStretch / 100);
            var hasTimeRemap = Boolean(precompLayer.timeRemapEnabled);
            var precompParent = precompLayer.parent;
            var precompIs3D = Boolean(precompLayer.threeDLayer);
            var frameDuration = parentComp.frameDuration || (1 / parentComp.frameRate);
            var parentDispStart = (typeof parentComp.displayStartTime === 'number') ? parentComp.displayStartTime : 0;
            var sourceDispStart = (typeof sourceComp.displayStartTime === 'number') ? sourceComp.displayStartTime : 0;

            // Time Remapping Handling:
            // Check if Time Remapping is linear/uniform (default 2 keys or no custom keys)
            if (hasTimeRemap) {
                var trProp = precompLayer.property("ADBE Time Remapping") || precompLayer.property("Time Remap");
                if (trProp) {
                    if (trProp.numKeys === 2) {
                        var t1 = trProp.keyTime(1), v1 = trProp.keyValue(1);
                        var t2 = trProp.keyTime(2), v2 = trProp.keyValue(2);
                        if (Math.abs(t2 - t1) > 0.0001 && Math.abs(v2 - v1) > 0.0001) {
                            var trScale = (t2 - t1) / (v2 - v1);
                            if (Math.abs(trScale - 1) < 0.001) {
                                trScale = 1.0;
                            }
                            var trStart = t1 - (v1 * trScale);
                            stretchFactor = stretchFactor * trScale;
                            precompStartTime = trStart;
                            if (Math.abs(trScale - 1) >= 0.001) {
                                warnings.push('Mapped linear Time Remapping stretch (' + (Math.round(trScale * 1000) / 10) + '%) to timeline.');
                            }
                        }
                    } else if (trProp.numKeys === 0) {
                        warnings.push('Time Remapping enabled without keyframes; restored to layer timeline placement.');
                    } else {
                        warnings.push('Time Remapping contains non-linear keyframes; outer envelope mapped to timeline.');
                    }
                }
            }

            // Collapse Transformations check
            if (precompLayer.collapseTransformation) {
                warnings.push('Precomp had Collapse Transformations enabled; verify layer blending and 3D interactions.');
            }

            // Check for precomp layer non-identity transforms
            var precompScale = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getScaleValue(precompLayer) : (precompLayer.transform && precompLayer.transform.scale ? precompLayer.transform.scale.value : [100, 100, 100]);
            var precompRot = 0;
            try {
                var pRotProp = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getRotationProp(precompLayer) : null;
                precompRot = pRotProp ? pRotProp.value : (precompLayer.transform && precompLayer.transform.rotation ? precompLayer.transform.rotation.value : 0);
            } catch (eRot) {}

            var compW = parentComp.width;
            var compH = parentComp.height;
            var srcW = sourceComp.width;
            var srcH = sourceComp.height;

            var precompPos = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getPositionValue(precompLayer) : [compW / 2, compH / 2];
            var precompAnchor = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getAnchorPointValue(precompLayer) : [srcW / 2, srcH / 2];

            var isStandardTransform = (!precompParent &&
                !precompIs3D &&
                Math.abs(precompScale[0] - 100) < 0.001 &&
                Math.abs(precompScale[1] - 100) < 0.001 &&
                Math.abs(precompRot) < 0.001 &&
                Math.abs(precompPos[0] - (compW / 2)) < 0.001 &&
                Math.abs(precompPos[1] - (compH / 2)) < 0.001 &&
                Math.abs(precompAnchor[0] - (srcW / 2)) < 0.001 &&
                Math.abs(precompAnchor[1] - (srcH / 2)) < 0.001 &&
                compW === srcW && compH === srcH);

            var internalMap = {}; // originalIndex -> copiedLayerId
            var extractedList = [];
            var createdLayerIds = [];

            // Helper to retrieve layer reliably by immutable layer ID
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

            try {
                // Step 1: Copy internal layers from bottom to top (numInternal down to 1).
                // In AE ExtendScript, srcLyr.copyToComp(parentComp) prepends the layer to index 1.
                // By copying in reverse (D, then C, then B, then A), the layers arrive in parentComp
                // at indices 1 to numInternal already in the exact top-to-bottom order (A, B, C, D)!
                for (var idx = numInternal; idx >= 1; idx--) {
                    var srcLyr = sourceComp.layer(idx);
                    if (!srcLyr) continue;

                    var wasLocked = Boolean(srcLyr.locked);

                    srcLyr.copyToComp(parentComp);
                    var copiedLyr = parentComp.layer(1);
                    if (!copiedLyr) {
                        throw new Error('Failed to retrieve copied layer from parent composition.');
                    }

                    var copiedId = copiedLyr.id;
                    createdLayerIds.push(copiedId);

                    // Unlock during transformation and timing adjustments
                    try {
                        if (copiedLyr.locked) {
                            copiedLyr.locked = false;
                        }
                    } catch (lockErr) {}

                    internalMap[srcLyr.index] = copiedId;
                    extractedList.unshift({
                        original: srcLyr,
                        origIndex: srcLyr.index,
                        copiedId: copiedId,
                        wasLocked: wasLocked
                    });
                }

                // Step 2: Restore exact internal stacking order (A, B, C, D) directly above precompLayer
                // Because layers were copied in reverse order, extractedList[0] is Layer 1 (top),
                // and extractedList[extractedList.length - 1] is Layer numInternal (bottom).
                // We move the bottom-most extracted layer directly above precompLayer,
                // and then each preceding layer directly above the one below it.
                if (extractedList.length > 0) {
                    for (var r = 0; r < extractedList.length; r++) {
                        var curCopied = getLayerById(parentComp, extractedList[r].copiedId);
                        if (curCopied && precompLayer) {
                            try {
                                curCopied.moveBefore(precompLayer);
                            } catch (reorderErr) {}
                        }
                    }
                }

                // Helper to set layer timing safely avoiding AE inPoint >= outPoint exceptions
                function setSafeTiming(lyr, targetStart, targetIn, targetOut) {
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
                        try {
                            lyr.outPoint = Math.max(targetOut, lyr.outPoint) + 10.0;
                            lyr.inPoint = targetIn;
                            lyr.outPoint = targetOut;
                        } catch (eFallback) {}
                    }
                }

                // Spatial mapping helpers for restoring nested coordinates to parent coordinate space
                function mapPrecompPointToParent(pVal) {
                    var vx = (pVal[0] !== undefined ? pVal[0] : 0) - precompAnchor[0];
                    var vy = (pVal[1] !== undefined ? pVal[1] : 0) - precompAnchor[1];
                    var vz = (pVal[2] !== undefined ? pVal[2] : 0) - (precompAnchor[2] || 0);

                    var sx = (precompScale[0] !== undefined ? precompScale[0] : 100) / 100;
                    var sy = (precompScale[1] !== undefined ? precompScale[1] : 100) / 100;
                    var sz = (precompScale.length > 2 && precompScale[2] !== undefined ? precompScale[2] : 100) / 100;

                    var scaledX = vx * sx;
                    var scaledY = vy * sy;
                    var scaledZ = vz * sz;

                    var rotated;
                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.rotateVector === 'function') {
                        rotated = Host.Core.Transforms.rotateVector(precompLayer, [scaledX, scaledY, scaledZ]);
                    } else {
                        var rad = precompRot * (Math.PI / 180);
                        var cosA = Math.cos(rad);
                        var sinA = Math.sin(rad);
                        rotated = [
                            scaledX * cosA - scaledY * sinA,
                            scaledX * sinA + scaledY * cosA,
                            scaledZ
                        ];
                    }

                    return [
                        precompPos[0] + rotated[0],
                        precompPos[1] + rotated[1],
                        (precompPos.length > 2 ? precompPos[2] : 0) + (rotated[2] || 0)
                    ];
                }

                function mapPrecompDeltaToParent(vec) {
                    var sx = (precompScale[0] !== undefined ? precompScale[0] : 100) / 100;
                    var sy = (precompScale[1] !== undefined ? precompScale[1] : 100) / 100;
                    var sz = (precompScale.length > 2 && precompScale[2] !== undefined ? precompScale[2] : 100) / 100;

                    var scaled = [
                        (vec[0] || 0) * sx,
                        (vec[1] || 0) * sy,
                        (vec[2] || 0) * sz
                    ];

                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.rotateVector === 'function') {
                        return Host.Core.Transforms.rotateVector(precompLayer, scaled);
                    }
                    var rad = precompRot * (Math.PI / 180);
                    return [
                        scaled[0] * Math.cos(rad) - scaled[1] * Math.sin(rad),
                        scaled[0] * Math.sin(rad) + scaled[1] * Math.cos(rad),
                        scaled[2]
                    ];
                }

                // Step 3: Apply timing, keyframe mapping, transform adjustments, and coordinate spaces
                for (var k = 0; k < extractedList.length; k++) {
                    var item = extractedList[k];
                    var orig = item.original;
                    var copied = getLayerById(parentComp, item.copiedId);
                    if (!copied) continue;

                    // 1. Time Stretch: transfer compounded stretch factor ONLY if precomp itself has non-identity stretch
                    var stretchApplied = false;
                    if (Math.abs(stretchFactor - 1) > 0.001) {
                        try {
                            var origStretch = (typeof orig.stretch === 'number') ? orig.stretch : 100;
                            var targetStretch = origStretch * stretchFactor;
                            if (Math.abs(copied.stretch - targetStretch) > 0.001) {
                                copied.stretch = targetStretch;
                                stretchApplied = true;
                            }
                        } catch (eStr) {
                            stretchApplied = false;
                        }
                    }

                    // 2. Timeline Placement: compute restored timing in parent comp coordinates
                    var relStart = (orig.startTime - sourceDispStart) * stretchFactor;
                    var relIn = (orig.inPoint - sourceDispStart) * stretchFactor;
                    var relOut = (orig.outPoint - sourceDispStart) * stretchFactor;

                    var targetStart = precompStartTime + relStart;
                    var targetIn, targetOut;

                    if (stretchFactor >= 0) {
                        targetIn = precompStartTime + relIn;
                        targetOut = precompStartTime + relOut;
                    } else {
                        targetIn = precompStartTime + relOut;
                        targetOut = precompStartTime + relIn;
                    }

                    // Clamp to visible precomp window bounds ONLY if the precomp was explicitly trimmed in parent comp
                    var isTrimmedIn = (precompInPoint > precompStartTime + 0.001);
                    var naturalOut = precompStartTime + (sourceComp.duration * Math.abs(stretchFactor));
                    var isTrimmedOut = (precompOutPoint < naturalOut - 0.001);

                    if (isTrimmedIn && targetIn < precompInPoint) {
                        targetIn = precompInPoint;
                    }
                    if (isTrimmedOut && targetOut > precompOutPoint) {
                        targetOut = precompOutPoint;
                    }

                    // Ensure minimum frame duration
                    if (targetOut - targetIn < frameDuration) {
                        targetOut = targetIn + frameDuration;
                    }

                    // 3. Apply Safe Layer Timing
                    setSafeTiming(copied, targetStart, targetIn, targetOut);

                    // 4. Keyframe Preservation:
                    // In After Effects ExtendScript, layer.stretch does NOT scale property keyframes.
                    // Scale keyframe timing when precomp has non-identity stretch (stretchFactor !== 1).
                    // When stretchFactor == 1, setSafeTiming shifts keyframes automatically.
                    if (Math.abs(stretchFactor - 1) > 0.001) {
                        if (Host.Core && Host.Core.Keyframes && typeof Host.Core.Keyframes.findAnimatedProperties === 'function') {
                            try {
                                var animProps = Host.Core.Keyframes.findAnimatedProperties(copied, false);
                                for (var ap = 0; ap < animProps.length; ap++) {
                                    var animP = animProps[ap];
                                    var allK = Host.Core.Keyframes.getAllKeyframes(animP);
                                    if (allK && allK.length > 0) {
                                        for (var ki = 0; ki < allK.length; ki++) {
                                            allK[ki].time = targetStart + ((allK[ki].time - targetStart) * stretchFactor);
                                        }
                                        Host.Core.Keyframes.replacePropertyKeyframes(animP, allK);
                                    }
                                }
                            } catch (eKShift) {}
                        }
                    }

                    // Preserve layer properties
                    try { copied.blendingMode = orig.blendingMode; } catch (eB) {}
                    try { copied.enabled = orig.enabled; } catch (eEn) {}
                    try { copied.solo = orig.solo; } catch (eSolo) {}
                    try { copied.quality = orig.quality; } catch (eQ) {}
                    try { copied.motionBlur = orig.motionBlur; } catch (eMb) {}
                    try { copied.adjustmentLayer = orig.adjustmentLayer; } catch (eAdj) {}
                    try { copied.guideLayer = orig.guideLayer; } catch (eGuide) {}
                    try { if (orig.threeDLayer || precompIs3D) copied.threeDLayer = true; } catch (e3D) {}
                    try { if (orig.collapseTransformation) copied.collapseTransformation = true; } catch (eCt) {}

                    // 5. Spatial Coordinate Conversion for root (unparented) layers when precomp has non-standard transform
                    if (!isStandardTransform && !orig.parent && Host.Core && Host.Core.Transforms) {
                        try {
                            if (precompIs3D) {
                                copied.threeDLayer = true;
                            }

                            var trGroup = copied.property("ADBE Transform Group") || copied.property("Transform");
                            var posProp = Host.Core.Transforms ? Host.Core.Transforms.getPositionProp(copied) : (trGroup ? (trGroup.property("ADBE Position") || trGroup.position) : copied.property("Position"));

                            // Position mapping (handles separated and unseparated dimensions)
                            var isSeparated = false;
                            try {
                                isSeparated = Boolean(posProp && posProp.dimensionsSeparated);
                            } catch (eSep) {
                                isSeparated = false;
                            }

                            if (isSeparated && trGroup) {
                                var xProp = trGroup.property("ADBE Position_0") || trGroup.xPosition;
                                var yProp = trGroup.property("ADBE Position_1") || trGroup.yPosition;
                                var zProp = copied.threeDLayer ? (trGroup.property("ADBE Position_2") || trGroup.zPosition) : null;

                                if (xProp && yProp) {
                                    var hasKeys = (xProp.numKeys > 0) || (yProp.numKeys > 0) || (zProp && zProp.numKeys > 0);
                                    if (hasKeys) {
                                        // Snapshot original values before writing any key to avoid cross-talk corruption
                                        var xKeys = [], yKeys = [], zKeys = [];
                                        for (var xk = 1; xk <= xProp.numKeys; xk++) {
                                            var xkt = xProp.keyTime(xk);
                                            var pValX = [xProp.keyValue(xk), yProp.valueAtTime(xkt, false), zProp ? zProp.valueAtTime(xkt, false) : 0];
                                            xKeys.push({ index: xk, val: mapPrecompPointToParent(pValX)[0] });
                                        }
                                        for (var yk = 1; yk <= yProp.numKeys; yk++) {
                                            var ykt = yProp.keyTime(yk);
                                            var pValY = [xProp.valueAtTime(ykt, false), yProp.keyValue(yk), zProp ? zProp.valueAtTime(ykt, false) : 0];
                                            yKeys.push({ index: yk, val: mapPrecompPointToParent(pValY)[1] });
                                        }
                                        if (zProp && zProp.numKeys > 0) {
                                            for (var zk = 1; zk <= zProp.numKeys; zk++) {
                                                var zkt = zProp.keyTime(zk);
                                                var pValZ = [xProp.valueAtTime(zkt, false), yProp.valueAtTime(zkt, false), zProp.keyValue(zk)];
                                                zKeys.push({ index: zk, val: mapPrecompPointToParent(pValZ)[2] || 0 });
                                            }
                                        }
                                        // Apply mapped values
                                        for (var xi = 0; xi < xKeys.length; xi++) {
                                            xProp.setValueAtKey(xKeys[xi].index, xKeys[xi].val);
                                        }
                                        for (var yi = 0; yi < yKeys.length; yi++) {
                                            yProp.setValueAtKey(yKeys[yi].index, yKeys[yi].val);
                                        }
                                        if (zProp) {
                                            for (var zi = 0; zi < zKeys.length; zi++) {
                                                zProp.setValueAtKey(zKeys[zi].index, zKeys[zi].val);
                                            }
                                        }
                                        // If any dimension was static without keys, update its static base value
                                        if (xProp.numKeys === 0) {
                                            var curXVal = [xProp.value, yProp.value, zProp ? zProp.value : 0];
                                            xProp.setValue(mapPrecompPointToParent(curXVal)[0]);
                                        }
                                        if (yProp.numKeys === 0) {
                                            var curYVal = [xProp.value, yProp.value, zProp ? zProp.value : 0];
                                            yProp.setValue(mapPrecompPointToParent(curYVal)[1]);
                                        }
                                        if (zProp && zProp.numKeys === 0) {
                                            var curZVal = [xProp.value, yProp.value, zProp.value];
                                            zProp.setValue(mapPrecompPointToParent(curZVal)[2] || 0);
                                        }
                                    } else {
                                        var curP = [xProp.value, yProp.value, zProp ? zProp.value : 0];
                                        var targetP = mapPrecompPointToParent(curP);
                                        xProp.setValue(targetP[0]);
                                        yProp.setValue(targetP[1]);
                                        if (zProp && targetP.length > 2) zProp.setValue(targetP[2]);
                                    }
                                }
                            } else if (posProp) {
                                if (posProp.numKeys > 0) {
                                    for (var pk = 1; pk <= posProp.numKeys; pk++) {
                                        var origKv = posProp.keyValue(pk);
                                        var targetPos = mapPrecompPointToParent(origKv);
                                        var updatedKv = copied.threeDLayer
                                            ? [targetPos[0], targetPos[1], targetPos[2] || 0]
                                            : [targetPos[0], targetPos[1]];
                                        posProp.setValueAtKey(pk, updatedKv);

                                        try {
                                            if (posProp.isSpatial) {
                                                var inTan = posProp.keyInSpatialTangent(pk);
                                                var outTan = posProp.keyOutSpatialTangent(pk);
                                                if (inTan && outTan) {
                                                    var newIn = mapPrecompDeltaToParent(inTan);
                                                    var newOut = mapPrecompDeltaToParent(outTan);
                                                    posProp.setSpatialTangentsAtKey(pk,
                                                        copied.threeDLayer ? [newIn[0], newIn[1], newIn[2] || 0] : [newIn[0], newIn[1]],
                                                        copied.threeDLayer ? [newOut[0], newOut[1], newOut[2] || 0] : [newOut[0], newOut[1]]
                                                    );
                                                }
                                            }
                                        } catch (eTan) {}
                                    }
                                } else {
                                    var curVal = posProp.value;
                                    var targetPos2 = mapPrecompPointToParent(curVal);
                                    var finalPos = copied.threeDLayer
                                        ? [targetPos2[0], targetPos2[1], targetPos2[2] || 0]
                                        : [targetPos2[0], targetPos2[1]];
                                    posProp.setValue(finalPos);
                                }
                            }

                            // Scale adjustments
                            var scaleProp = Host.Core.Transforms ? Host.Core.Transforms.getScaleProp(copied) : (trGroup ? (trGroup.property("ADBE Scale") || trGroup.scale) : copied.property("Scale"));
                            if (scaleProp && (Math.abs(precompScale[0] - 100) > 0.001 || Math.abs(precompScale[1] - 100) > 0.001 || (precompScale.length > 2 && Math.abs(precompScale[2] - 100) > 0.001))) {
                                var sMultX = precompScale[0] / 100;
                                var sMultY = precompScale[1] / 100;
                                var sMultZ = (precompScale.length > 2 ? precompScale[2] : 100) / 100;

                                if (scaleProp.numKeys > 0) {
                                    for (var sk = 1; sk <= scaleProp.numKeys; sk++) {
                                        var skv = scaleProp.keyValue(sk);
                                        var newSkv = copied.threeDLayer
                                            ? [skv[0] * sMultX, skv[1] * sMultY, (skv.length > 2 ? skv[2] : 100) * sMultZ]
                                            : [skv[0] * sMultX, skv[1] * sMultY];
                                        scaleProp.setValueAtKey(sk, newSkv);
                                    }
                                } else {
                                    var curS = scaleProp.value;
                                    var newS = copied.threeDLayer
                                        ? [curS[0] * sMultX, curS[1] * sMultY, (curS.length > 2 ? curS[2] : 100) * sMultZ]
                                        : [curS[0] * sMultX, curS[1] * sMultY];
                                    scaleProp.setValue(newS);
                                }
                            }

                            // Rotation adjustments
                            if (Math.abs(precompRot) > 0.001) {
                                var rotProp = Host.Core.Transforms ? Host.Core.Transforms.getRotationProp(copied) : (trGroup ? (trGroup.property("ADBE Rotate Z") || trGroup.property("ADBE Rotation") || trGroup.rotation) : copied.property("Rotation"));
                                if (rotProp) {
                                    if (rotProp.numKeys > 0) {
                                        for (var rk = 1; rk <= rotProp.numKeys; rk++) {
                                            rotProp.setValueAtKey(rk, rotProp.keyValue(rk) + precompRot);
                                        }
                                    } else {
                                        rotProp.setValue(rotProp.value + precompRot);
                                    }
                                }
                            }

                            // 3D Rotation adjustments for 3D precomps
                            if (copied.threeDLayer && precompIs3D && trGroup) {
                                try {
                                    var pTr = precompLayer.transform || precompLayer.property("ADBE Transform Group");
                                    if (pTr) {
                                        var rxProp = trGroup.property("ADBE Rotate X") || trGroup.xRotation;
                                        var pRx = pTr.property("ADBE Rotate X") || pTr.xRotation;
                                        if (rxProp && pRx && Math.abs(pRx.value) > 0.001) {
                                            if (rxProp.numKeys > 0) {
                                                for (var rxk = 1; rxk <= rxProp.numKeys; rxk++) rxProp.setValueAtKey(rxk, rxProp.keyValue(rxk) + pRx.value);
                                            } else {
                                                rxProp.setValue(rxProp.value + pRx.value);
                                            }
                                        }
                                        var ryProp = trGroup.property("ADBE Rotate Y") || trGroup.yRotation;
                                        var pRy = pTr.property("ADBE Rotate Y") || pTr.yRotation;
                                        if (ryProp && pRy && Math.abs(pRy.value) > 0.001) {
                                            if (ryProp.numKeys > 0) {
                                                for (var ryk = 1; ryk <= ryProp.numKeys; ryk++) ryProp.setValueAtKey(ryk, ryProp.keyValue(ryk) + pRy.value);
                                            } else {
                                                ryProp.setValue(ryProp.value + pRy.value);
                                            }
                                        }
                                    }
                                } catch (e3DRot) {}
                            }

                            // Opacity adjustments
                            try {
                                var precompOpProp = Host.Core.Transforms ? Host.Core.Transforms.getOpacityProp(precompLayer) : (precompLayer.property("ADBE Opacity") || precompLayer.property("Opacity"));
                                var precompOpVal = (precompOpProp && typeof precompOpProp.value === 'number') ? precompOpProp.value : 100;
                                if (Math.abs(precompOpVal - 100) > 0.001) {
                                    var opProp = Host.Core.Transforms ? Host.Core.Transforms.getOpacityProp(copied) : (trGroup ? (trGroup.property("ADBE Opacity") || trGroup.opacity) : copied.property("Opacity"));
                                    if (opProp) {
                                        var oMult = precompOpVal / 100;
                                        if (opProp.numKeys > 0) {
                                            for (var ok = 1; ok <= opProp.numKeys; ok++) {
                                                opProp.setValueAtKey(ok, opProp.keyValue(ok) * oMult);
                                            }
                                        } else {
                                            opProp.setValue(opProp.value * oMult);
                                        }
                                    }
                                }
                            } catch (eOp) {}
                        } catch (xfErr) {}
                    }
                }

                // 4. Restore internal parenting trees, parent inheritance, and track mattes
                for (var p = 0; p < extractedList.length; p++) {
                    var pItem = extractedList[p];
                    var pCopied = getLayerById(parentComp, pItem.copiedId);
                    if (!pCopied) continue;

                    if (pItem.original.parent) {
                        var pOrigParentIdx = pItem.original.parent.index;
                        var pExtractedParentId = internalMap[pOrigParentIdx];
                        var pExtractedParent = getLayerById(parentComp, pExtractedParentId);
                        if (pExtractedParent && pExtractedParent !== pCopied) {
                            try {
                                pCopied.parent = pExtractedParent;
                            } catch (parentErr) {}
                        }
                    } else if (precompParent) {
                        // Root layers inherit precompLayer's parent
                        try {
                            pCopied.parent = precompParent;
                        } catch (pInheritErr) {}
                    }

                    // Restore track matte relationships if supported in AE version
                    try {
                        if (pItem.original.hasTrackMatte && pItem.original.trackMatteLayer) {
                            var matteOrigIdx = pItem.original.trackMatteLayer.index;
                            var copiedMatteLyrId = internalMap[matteOrigIdx];
                            var copiedMatteLyr = getLayerById(parentComp, copiedMatteLyrId);
                            if (copiedMatteLyr) {
                                if (typeof pCopied.setTrackMatte === 'function') {
                                    pCopied.setTrackMatte(copiedMatteLyr, pItem.original.trackMatteType);
                                } else {
                                    pCopied.trackMatteType = pItem.original.trackMatteType;
                                }
                            }
                        }
                    } catch (matteErr) {}

                    // Restore lock state
                    if (pItem.wasLocked) {
                        try {
                            pCopied.locked = true;
                        } catch (reLockErr) {}
                    }
                }

                // Select extracted unlocked layers
                for (var s = 0; s < extractedList.length; s++) {
                    try {
                        var sCopied = getLayerById(parentComp, extractedList[s].copiedId);
                        if (sCopied && !extractedList[s].wasLocked) {
                            sCopied.selected = true;
                        }
                    } catch (eSel) {}
                }

                // 5. Remove original precomp layer safely
                try {
                    precompLayer.remove();
                } catch (remErr) {}

                return {
                    success: true,
                    message: numInternal + ' layers extracted from precomp.',
                    count: numInternal,
                    warnings: warnings
                };
            } catch (err) {
                // Transactional rollback: clean up partially extracted layers so comp is not corrupted
                for (var cl = 0; cl < createdLayerIds.length; cl++) {
                    try {
                        var clLyr = getLayerById(parentComp, createdLayerIds[cl]);
                        if (clLyr) {
                            clLyr.remove();
                        }
                    } catch (eClean) {}
                }
                return {
                    success: false,
                    message: 'Unprecomp failed: ' + err.message,
                    count: 0,
                    warnings: warnings
                };
            }
        }
    };

    Host.Core.Precomp = PrecompCore;
})($.global);
