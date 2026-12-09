/**
 * SenseyFlow Feature Router - Mask Splitter
 * @module SenseyFlowHost.Features.MaskSplitter
 * 
 * Commercial-grade Mask Splitting engine for Adobe After Effects:
 * Splits a layer containing multiple masks into independent layers for each mask,
 * preserving all transforms, keyframes, parenting, timing, effects, blend mode,
 * and individual mask properties (shape, feather, expansion, opacity, mode, keyframes).
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Split selected layer's masks into individual layers
     * @param {Object} [params]
     * @returns {Object} Structured response
     */
    function executeSplitMasks(params) {
        if (!app.project) {
            return Host.error('No project open in After Effects.');
        }

        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open an active composition first.');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select a layer containing masks to split.');
        }

        var sourceLayer = selected[0];
        if (sourceLayer.locked) {
            return Host.error('Selected layer "' + sourceLayer.name + '" is locked. Unlock it first.');
        }

        var maskGroup = sourceLayer.property('ADBE Mask Parade') || sourceLayer.property('Masks');
        if (!maskGroup || maskGroup.numProperties === 0) {
            return Host.error('Selected layer "' + sourceLayer.name + '" contains no masks.');
        }

        var totalMasks = maskGroup.numProperties;

        // Collect original mask names and details
        var maskNames = [];
        for (var m = 1; m <= totalMasks; m++) {
            maskNames.push(maskGroup.property(m).name);
        }

        var origName = sourceLayer.name;
        var createdLayers = [];

        app.beginUndoGroup('SenseyFlow - Mask Splitter');
        try {
            // Deselect all layers to prepare clean selection of resulting layers
            var selLayers = comp.selectedLayers;
            for (var d = selLayers.length - 1; d >= 0; d--) {
                try { selLayers[d].selected = false; } catch (eDesel) {}
            }

            for (var i = 1; i <= totalMasks; i++) {
                // Duplicate source layer. Clones all transforms, keyframes, effects, blend mode, and timing
                var dupLayer = sourceLayer.duplicate();

                // Ensure duplicate layer is unlocked
                try { dupLayer.locked = false; } catch (eLock) {}

                var dupMaskGroup = dupLayer.property('ADBE Mask Parade') || dupLayer.property('Masks');
                if (dupMaskGroup) {
                    // Unlock all masks on duplicate so removal never throws a locked-property error
                    for (var u = 1; u <= dupMaskGroup.numProperties; u++) {
                        try { dupMaskGroup.property(u).locked = false; } catch (eU) {}
                    }

                    // Remove all masks except index i
                    for (var k = dupMaskGroup.numProperties; k >= 1; k--) {
                        if (k !== i) {
                            try { dupMaskGroup.property(k).remove(); } catch (eRemove) {}
                        }
                    }

                    // Safety verification: ensure exactly 1 mask remains on this duplicate before precomposing
                    for (var rem = dupMaskGroup.numProperties; rem > 1; rem--) {
                        try { dupMaskGroup.property(rem).remove(); } catch (eTrim) { break; }
                    }
                }

                // Measure mask bounding box on dupLayer in local coordinate space
                var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                var singleMask = (dupMaskGroup && dupMaskGroup.numProperties >= 1) ? dupMaskGroup.property(1) : null;

                if (singleMask) {
                    var pathProp = singleMask.property('ADBE Mask Shape') || singleMask.property('maskShape');
                    var timesToCheck = [comp.time];
                    if (pathProp && pathProp.numKeys > 0) {
                        for (var nk = 1; nk <= pathProp.numKeys; nk++) {
                            timesToCheck.push(pathProp.keyTime(nk));
                        }
                    }

                    for (var tIdx = 0; tIdx < timesToCheck.length; tIdx++) {
                        var chkT = timesToCheck[tIdx];
                        var shp = pathProp ? pathProp.valueAtTime(chkT, false) : null;
                        if (shp && shp.vertices && shp.vertices.length > 0) {
                            for (var vi = 0; vi < shp.vertices.length; vi++) {
                                var vx = shp.vertices[vi][0];
                                var vy = shp.vertices[vi][1];
                                if (vx < minX) minX = vx;
                                if (vx > maxX) maxX = vx;
                                if (vy < minY) minY = vy;
                                if (vy > maxY) maxY = vy;

                                if (shp.outTangents && shp.outTangents[vi]) {
                                    var ox = vx + shp.outTangents[vi][0];
                                    var oy = vy + shp.outTangents[vi][1];
                                    if (ox < minX) minX = ox;
                                    if (ox > maxX) maxX = ox;
                                    if (oy < minY) minY = oy;
                                    if (oy > maxY) maxY = oy;
                                }
                                if (shp.inTangents && shp.inTangents[vi]) {
                                    var ix = vx + shp.inTangents[vi][0];
                                    var iy = vy + shp.inTangents[vi][1];
                                    if (ix < minX) minX = ix;
                                    if (ix > maxX) maxX = ix;
                                    if (iy < minY) minY = iy;
                                    if (iy > maxY) maxY = iy;
                                }
                            }
                        }
                    }

                    // Mask feather & expansion padding
                    var fProp = singleMask.property('ADBE Mask Feather') || singleMask.property('maskFeather');
                    var fVal = [0, 0];
                    try { if (fProp) fVal = fProp.value; } catch (ef) {}
                    var expProp = singleMask.property('ADBE Mask Expansion') || singleMask.property('maskExpansion');
                    var expVal = 0;
                    try { if (expProp) expVal = Number(expProp.value) || 0; } catch (ee) {}

                    var padX = Math.max(0, expVal) + (fVal[0] ? Math.abs(fVal[0]) : 0) + 4;
                    var padY = Math.max(0, expVal) + (fVal[1] ? Math.abs(fVal[1]) : 0) + 4;

                    minX -= padX;
                    maxX += padX;
                    minY -= padY;
                    maxY += padY;
                }

                // Fallback if mask bounds could not be computed
                if (!isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY) || minX >= maxX || minY >= maxY) {
                    var lBounds = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getLayerBounds(dupLayer) : null;
                    if (lBounds) {
                        minX = lBounds.left;
                        minY = lBounds.top;
                        maxX = lBounds.left + lBounds.width;
                        maxY = lBounds.top + lBounds.height;
                    } else {
                        minX = 0; minY = 0;
                        maxX = dupLayer.width || comp.width;
                        maxY = dupLayer.height || comp.height;
                    }
                }

                // Name formatting: e.g. "Layer Name — Mask 01"
                var padIndex = (i < 10 ? '0' + i : String(i));
                var mName = maskNames[i - 1] || ('Mask ' + padIndex);
                if (/^Mask\s+\d+$/i.test(mName)) {
                    var numPart = parseInt(mName.replace(/^Mask\s+/i, ''), 10);
                    mName = 'Mask ' + (numPart < 10 ? '0' + numPart : numPart);
                }
                var finalLayerName = origName + ' — ' + mName;
                var precompName = finalLayerName + ' Comp';

                // Precompose duplicate layer with moveAllAttributes = true
                var precompItem = null;
                var resultingLayer = null;
                try {
                    precompItem = comp.layers.precompose([dupLayer.index], precompName, true);
                    if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                        resultingLayer = comp.selectedLayers[0];
                    } else if (precompItem && (precompItem instanceof CompItem)) {
                        for (var rl = 1; rl <= comp.numLayers; rl++) {
                            if (comp.layer(rl).source === precompItem) {
                                resultingLayer = comp.layer(rl);
                                break;
                            }
                        }
                    }
                } catch (ePrecomp) {
                    resultingLayer = dupLayer;
                }
                if (!resultingLayer) resultingLayer = dupLayer;

                resultingLayer.name = finalLayerName;

                // TIGHT CROPPING & ANCHOR POINT ALIGNMENT
                // Transform the local mask bounding box corners through the internal layer to get coordinates in precomp space
                var maskComp = (resultingLayer.source && (resultingLayer.source instanceof CompItem))
                    ? resultingLayer.source
                    : (precompItem && (precompItem instanceof CompItem) ? precompItem : null);
                if (maskComp && (maskComp instanceof CompItem)) {
                    var internalLyr = (maskComp.numLayers > 0) ? maskComp.layer(1) : null;
                    if (internalLyr && Host.Core && Host.Core.Transforms) {
                        var c1 = Host.Core.Transforms.localToComp(internalLyr, [minX, minY, 0]);
                        var c2 = Host.Core.Transforms.localToComp(internalLyr, [maxX, minY, 0]);
                        var c3 = Host.Core.Transforms.localToComp(internalLyr, [maxX, maxY, 0]);
                        var c4 = Host.Core.Transforms.localToComp(internalLyr, [minX, maxY, 0]);

                        var compBoxMinX = Math.min(c1[0], c2[0], c3[0], c4[0]);
                        var compBoxMaxX = Math.max(c1[0], c2[0], c3[0], c4[0]);
                        var compBoxMinY = Math.min(c1[1], c2[1], c3[1], c4[1]);
                        var compBoxMaxY = Math.max(c1[1], c2[1], c3[1], c4[1]);

                        var cropW = Math.max(4, Math.min(30000, Math.round(compBoxMaxX - compBoxMinX + 4)));
                        if (cropW % 2 !== 0) cropW++;
                        var cropH = Math.max(4, Math.min(30000, Math.round(compBoxMaxY - compBoxMinY + 4)));
                        if (cropH % 2 !== 0) cropH++;
                        var shiftX = Math.round(compBoxMinX - 2);
                        var shiftY = Math.round(compBoxMinY - 2);

                        // 1. Resize precomp to tight mask dimensions
                        maskComp.width = cropW;
                        maskComp.height = cropH;

                        // 2. Shift internal layer inside precomp so content aligns at (0, 0)
                        var intPosProp = internalLyr.property('ADBE Transform Group')
                            ? (internalLyr.property('ADBE Transform Group').property('ADBE Position') || internalLyr.property('Position'))
                            : internalLyr.property('Position');

                        if (intPosProp) {
                            if (intPosProp.numKeys > 0) {
                                for (var ik = 1; ik <= intPosProp.numKeys; ik++) {
                                    var ikv = intPosProp.keyValue(ik);
                                    intPosProp.setValueAtKey(ik, [ikv[0] - shiftX, ikv[1] - shiftY, ikv.length > 2 ? ikv[2] : 0]);
                                }
                            } else {
                                var curIkv = intPosProp.value;
                                intPosProp.setValue([curIkv[0] - shiftX, curIkv[1] - shiftY, curIkv.length > 2 ? curIkv[2] : 0]);
                            }
                        }

                        // 3. Set resultingLayer's Anchor Point to center of cropped precomp
                        var newAnchor = [cropW / 2, cropH / 2, 0];
                        var resAnchorProp = (Host.Core && Host.Core.Transforms)
                            ? Host.Core.Transforms.getAnchorPointProp(resultingLayer)
                            : (resultingLayer.transform && resultingLayer.transform.anchorPoint);
                        if (resAnchorProp) {
                            try { resAnchorProp.setValue(newAnchor); } catch (eA) {}
                        }

                        // 4. Set resultingLayer's Position in parent comp to maintain EXACT visual position with zero jump
                        var newPos = [shiftX + cropW / 2, shiftY + cropH / 2];
                        if (sourceLayer.threeDLayer) {
                            var sPos = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getPositionValue(sourceLayer) : (sourceLayer.transform && sourceLayer.transform.position ? sourceLayer.transform.position.value : [0, 0, 0]);
                            newPos.push(sPos.length > 2 ? sPos[2] : 0);
                        }
                        if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                            try { Host.Core.Transforms.setPositionValueSafe(resultingLayer, newPos); } catch (eP) {}
                        } else {
                            var resPosProp = resultingLayer.property('ADBE Transform Group')
                                ? (resultingLayer.property('ADBE Transform Group').property('ADBE Position') || resultingLayer.property('Position'))
                                : resultingLayer.property('Position');
                            if (resPosProp) {
                                try { resPosProp.setValue(newPos); } catch (eP2) {}
                            }
                        }
                    }
                }

                // Explicitly preserve essential timeline and visual properties
                try { resultingLayer.blendingMode = sourceLayer.blendingMode; } catch (eB) {}
                try { resultingLayer.startTime = sourceLayer.startTime; } catch (eSt) {}
                try { resultingLayer.inPoint = sourceLayer.inPoint; } catch (eIn) {}
                try { resultingLayer.outPoint = sourceLayer.outPoint; } catch (eOut) {}
                try { if (sourceLayer.threeDLayer) resultingLayer.threeDLayer = true; } catch (e3) {}
                try { if (sourceLayer.collapseTransformation) resultingLayer.collapseTransformation = true; } catch (eC) {}
                try {
                    if (sourceLayer.parent && Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.parentWithoutJump === 'function') {
                        Host.Core.Transforms.parentWithoutJump(resultingLayer, sourceLayer.parent);
                    } else if (sourceLayer.parent) {
                        resultingLayer.parent = sourceLayer.parent;
                    }
                } catch (eP) {}

                createdLayers.push(resultingLayer);
            }

            // Safely reparent any external layers that were children of sourceLayer onto the first created layer
            if (createdLayers.length === totalMasks) {
                for (var l = 1; l <= comp.numLayers; l++) {
                    try {
                        var cLyr = comp.layer(l);
                        if (cLyr !== sourceLayer && cLyr.parent === sourceLayer) {
                            cLyr.parent = createdLayers[0];
                        }
                    } catch (eParent) {}
                }

                // Remove original multi-mask source layer
                try {
                    sourceLayer.remove();
                } catch (eRemOrig) {
                    try { sourceLayer.enabled = false; } catch (eHide) {}
                }
            }

            // Select all newly created independent mask layers
            for (var c = 0; c < createdLayers.length; c++) {
                try { createdLayers[c].selected = true; } catch (eSel) {}
            }
        } catch (err) {
            // Clean up any partially created layers/precomps if an exception occurs
            for (var cl = createdLayers.length - 1; cl >= 0; cl--) {
                try {
                    var cL = createdLayers[cl];
                    var cSrc = cL ? cL.source : null;
                    if (cL) cL.remove();
                    if (cSrc && (cSrc instanceof CompItem)) {
                        cSrc.remove();
                    }
                } catch (eCleanup) {}
            }
            try { sourceLayer.selected = true; } catch (eResel) {}
            return Host.error('Failed to split masks: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        return Host.success('Split "' + origName + '" into ' + createdLayers.length + ' independent mask layers.', {
            layerCount: createdLayers.length,
            layerNames: maskNames
        });
    }

    /**
     * Mask Splitter router
     */
    function handleAction(action, params) {
        var a = String(action || (params && params.action) || 'split').toLowerCase().replace(/[\s\-_]/g, '');

        switch (a) {
            case 'ping':
                return Host.success('Mask Splitter router ready.', { feature: 'maskSplitter', status: 'ready' });

            case 'split':
            case 'splitmasks':
            case 'masksplitter':
            default:
                return executeSplitMasks(params);
        }
    }

    Host.Features = Host.Features || {};
    Host.Features.MaskSplitter = {
        split: executeSplitMasks,
        handleAction: handleAction
    };

    Host.registerFeature('maskSplitter', handleAction);
    Host.registerFeature('masksplitter', handleAction);
    Host.registerFeature('mask', handleAction);
    Host.registerFeature('masks', handleAction);
})($.global);
