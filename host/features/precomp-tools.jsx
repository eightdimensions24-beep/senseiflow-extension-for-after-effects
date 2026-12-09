/**
 * SenseyFlow Feature Router - Precomp Tools
 * @module SenseyFlowHost.Features.PrecompTools
 * 
 * STEP 6: Complete After Effects precomp workflow tools:
 * 1. Normal Precomp - precomposes selected layers with proper timing and naming
 * 2. Separate Precomp - precomposes each selected layer into its own comp with zero visual jump
 * 3. Duplicate Precomp - deep recursive duplication of comps and nested sub-comps
 * 4. Unprecomp - extracts internal layers to parent comp preserving stacking order, timing & transforms
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Resolve unique name for newly created compositions
     * @param {string} [requestedName]
     * @param {string} [defaultName]
     * @returns {string} Unique comp name
     */
    function resolveCompName(requestedName, defaultName) {
        var base = (requestedName || '').replace(/^\s+|\s+$/g, '');
        if (!base || base === 'undefined' || base === 'null') {
            base = defaultName || 'Pre-comp';
        }

        var existing = {};
        if (app.project && app.project.items) {
            for (var i = 1; i <= app.project.items.length; i++) {
                var item = app.project.items[i];
                if (item && item.name) {
                    existing[item.name] = true;
                }
            }
        }

        if (!existing[base]) {
            return base;
        }

        var counter = 2;
        var cleanBase = base.replace(/ \d+$/, '');
        while (existing[cleanBase + ' ' + counter] && counter < 10000) {
            counter++;
        }
        return cleanBase + ' ' + counter;
    }

    /**
     * 1. Normal Precomp: Precomposes all selected layers into a single precomp
     * @param {Object} [params]
     * @returns {Object} Structured response
     */
    function executeNormalPrecomp(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return Host.error('Select at least one layer.');
        }

        // Verify locked layers
        var lockedLayers = [];
        for (var i = 0; i < selectedLayers.length; i++) {
            if (selectedLayers[i].locked) {
                lockedLayers.push(selectedLayers[i].name);
            }
        }
        if (lockedLayers.length > 0) {
            return Host.error('Cannot precompose locked layer(s): ' + lockedLayers.join(', ') + '. Please unlock before precomposing.');
        }

        var indices = Host.Core.Precomp.getLayerIndices(selectedLayers);
        if (indices.length === 0) {
            return Host.error('Select at least one layer.');
        }

        // Timing bounds: determine overall active span
        var minIn = selectedLayers[0].inPoint;
        var maxOut = selectedLayers[0].outPoint;
        for (var m = 1; m < selectedLayers.length; m++) {
            if (selectedLayers[m].inPoint < minIn) minIn = selectedLayers[m].inPoint;
            if (selectedLayers[m].outPoint > maxOut) maxOut = selectedLayers[m].outPoint;
        }

        var defaultName = (selectedLayers.length === 1) ? (selectedLayers[0].name + ' Precomp') : 'Precomp';
        var compName = resolveCompName(params && params.name, defaultName);

        var preserveDuration = params && params.preserveDuration !== undefined ? Boolean(params.preserveDuration) : true;
        var preservePosition = params && params.preservePosition !== undefined ? Boolean(params.preservePosition) : true;

        // When multiple layers are selected, AE requires moveAllAttributes = true
        var moveAll = (indices.length > 1) ? true : (params && params.moveAllAttributes !== undefined ? Boolean(params.moveAllAttributes) : true);

        var newComp = null;
        var errMessage = null;

        Host.Core.Helpers.withUndo('SenseyFlow - Normal Precomp', function () {
            try {
                newComp = comp.layers.precompose(indices, compName, moveAll);
                if (newComp) {
                    var precompLyr = null;
                    for (var l = 1; l <= comp.numLayers; l++) {
                        var candL = comp.layer(l);
                        if (candL && candL.source && candL.source.id === newComp.id) {
                            precompLyr = candL;
                            break;
                        }
                    }
                    if (!precompLyr && indices.length > 0 && indices[0] <= comp.numLayers) {
                        precompLyr = comp.layer(indices[0]);
                    }

                    // Preserve Duration: trim internal comp duration to active selection span
                    if (preserveDuration) {
                        var activeDuration = Math.max(maxOut - minIn, 1 / comp.frameRate);
                        try {
                            for (var n = 1; n <= newComp.numLayers; n++) {
                                var innerLyr = newComp.layer(n);
                                if (innerLyr) {
                                    if (Host.Core && Host.Core.Layers && typeof Host.Core.Layers.shiftLayerTiming === 'function') {
                                        Host.Core.Layers.shiftLayerTiming(innerLyr, -minIn);
                                    } else {
                                        innerLyr.startTime -= minIn;
                                    }
                                }
                            }
                            newComp.duration = activeDuration;
                        } catch (eSpan) {}

                        if (precompLyr) {
                            try {
                                precompLyr.startTime = minIn;
                                precompLyr.inPoint = minIn;
                                precompLyr.outPoint = maxOut;
                            } catch (tTrimErr) {}
                        }
                    } else if (precompLyr) {
                        try {
                            precompLyr.inPoint = minIn;
                            precompLyr.outPoint = maxOut;
                        } catch (tTrimErr2) {}
                    }

                    // Preserve Position: ensure precomp layer maintains precise composition alignment
                    if (preservePosition && precompLyr) {
                        try {
                            if (!precompLyr.threeDLayer) {
                                var apProp = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getAnchorPointProp(precompLyr) : (precompLyr.transform && precompLyr.transform.anchorPoint);
                                if (apProp) apProp.setValue([newComp.width / 2, newComp.height / 2]);
                                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                                    Host.Core.Transforms.setPositionValueSafe(precompLyr, [comp.width / 2, comp.height / 2]);
                                } else {
                                    var posP = (precompLyr.transform && precompLyr.transform.position) || precompLyr.property("Position");
                                    if (posP) posP.setValue([comp.width / 2, comp.height / 2]);
                                }
                            }
                        } catch (posErr) {}
                    }
                }
            } catch (err) {
                errMessage = err.message;
            }
        });

        if (errMessage || !newComp) {
            return Host.error('Failed to precompose layers: ' + (errMessage || 'Unknown error'));
        }

        return Host.success('Precomposed ' + indices.length + ' layer(s) into "' + newComp.name + '".', {
            compName: newComp.name,
            layerCount: indices.length
        });
    }

    /**
     * 2. Separate Precomp: Precomposes each selected layer into its own independent precomp.
     * Uses descending index order (bottom to top) to prevent shifting layer indices.
     * @param {Object} [params]
     * @returns {Object} Structured response
     */
    function executeSeparatePrecomp(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return Host.error('Select at least one layer.');
        }

        // Locked layer check
        var lockedLayers = [];
        for (var i = 0; i < selectedLayers.length; i++) {
            if (selectedLayers[i].locked) {
                lockedLayers.push(selectedLayers[i].name);
            }
        }
        if (lockedLayers.length === selectedLayers.length) {
            return Host.error('Locked precomp skipped.');
        }

        // Copy array and sort by layer index DESCENDING (bottom to top)
        var layersToProcess = [];
        for (var s = 0; s < selectedLayers.length; s++) {
            if (!selectedLayers[s].locked) {
                layersToProcess.push(selectedLayers[s]);
            }
        }

        layersToProcess.sort(function (a, b) {
            return b.index - a.index;
        });

        var createdComps = [];
        var errors = [];

        Host.Core.Helpers.withUndo('SenseyFlow - Separate Precomp', function () {
            for (var k = 0; k < layersToProcess.length; k++) {
                var lyr = layersToProcess[k];
                var origName = lyr.name;
                var origIn = lyr.inPoint;
                var origOut = lyr.outPoint;
                var origStart = lyr.startTime;
                var lyrIndex = lyr.index;
                var effectiveDuration = Math.max(origOut - origIn, 1 / comp.frameRate);

                var compName = resolveCompName(null, origName + ' Precomp');

                try {
                    var newComp = comp.layers.precompose([lyrIndex], compName, true);
                    if (newComp) {
                        // Isolate the layer while preserving its original timeline behavior:
                        // 1. Shift inner layer so origIn aligns with 0 in the new comp
                        var innerLayer = newComp.layer(1);
                        if (innerLayer) {
                            try {
                                var shiftDelta = -origIn;
                                if (Host.Core && Host.Core.Layers && typeof Host.Core.Layers.shiftLayerTiming === 'function') {
                                    Host.Core.Layers.shiftLayerTiming(innerLayer, shiftDelta);
                                } else {
                                    innerLayer.startTime = origStart - origIn;
                                    innerLayer.inPoint = 0;
                                    innerLayer.outPoint = effectiveDuration;
                                }
                            } catch (eInner) {}
                        }

                        // 2. Set new comp duration to the layer's effective duration
                        try {
                            newComp.duration = effectiveDuration;
                        } catch (eDur) {}

                        // 3. Resulting precomp layer in parent comp remains positioned at origIn -> origOut
                        var precompLyr = null;
                        if (lyrIndex <= comp.numLayers && comp.layer(lyrIndex).source && comp.layer(lyrIndex).source.id === newComp.id) {
                            precompLyr = comp.layer(lyrIndex);
                        } else {
                            for (var sl = 1; sl <= comp.numLayers; sl++) {
                                var sCand = comp.layer(sl);
                                if (sCand && sCand.source && sCand.source.id === newComp.id) {
                                    precompLyr = sCand;
                                    break;
                                }
                            }
                        }
                        if (precompLyr) {
                            try {
                                precompLyr.startTime = origIn;
                                precompLyr.inPoint = origIn;
                                precompLyr.outPoint = origOut;
                            } catch (tErr) {}
                        }

                        createdComps.push(newComp.name);
                    }
                } catch (sepErr) {
                    errors.push(origName + ': ' + sepErr.message);
                }
            }
        });

        if (createdComps.length === 0) {
            return Host.error('Failed to separate precompose layers: ' + (errors.length > 0 ? errors.join('; ') : 'Unknown error'));
        }

        var msg = 'Separated ' + createdComps.length + ' layer(s) into independent precomps.';
        if (lockedLayers.length > 0) {
            msg += ' (Locked precomp skipped.)';
        }

        return Host.success(msg, {
            count: createdComps.length,
            comps: createdComps,
            lockedSkipped: lockedLayers.length
        });
    }

    /**
     * 3. Duplicate Precomp: Deep recursive duplication of compositions and nested sub-comps.
     * Reuses footage, solids, images, and audio without duplicating asset files.
     * @param {Object} [params]
     * @returns {Object} Structured response
     */
    function executeDuplicatePrecomp(params) {
        var projCheck = Host.Core.Validation.requireProject();
        if (!projCheck.valid) {
            return Host.error(projCheck.error);
        }

        var activeComp = (app.project && app.project.activeItem instanceof CompItem) ? app.project.activeItem : null;
        var duplicatedList = [];
        var compMap = {}; // originalId -> newComp clone (cycle safe)

        // Scenario A: Layer(s) selected in the active composition
        if (activeComp && activeComp.selectedLayers && activeComp.selectedLayers.length > 0) {
            var selLayers = activeComp.selectedLayers;
            var precompLayers = [];

            for (var i = 0; i < selLayers.length; i++) {
                var l = selLayers[i];
                if (l.source && (l.source instanceof CompItem)) {
                    precompLayers.push(l);
                }
            }

            if (precompLayers.length === 0) {
                return Host.error('Selected layer is not a precomposition. Please select a precomp layer in the timeline.');
            }

            Host.Core.Helpers.withUndo('SenseyFlow - Duplicate Precomp', function () {
                for (var j = 0; j < precompLayers.length; j++) {
                    var preLayer = precompLayers[j];
                    var origComp = preLayer.source;

                    // Deep duplicate recursive tree
                    var clonedComp = Host.Core.Precomp.deepDuplicateComp(origComp, compMap);
                    if (clonedComp) {
                        // Duplicate layer in timeline and assign new independent clone source
                        var newLyr = preLayer.duplicate();
                        try {
                            newLyr.replaceSource(clonedComp, false);
                            newLyr.name = clonedComp.name;
                            newLyr.selected = true;
                            preLayer.selected = false;
                        } catch (repErr) {}

                        duplicatedList.push(clonedComp.name);
                    }
                }
            });

            if (duplicatedList.length === 0) {
                return Host.error('Failed to duplicate selected precomposition.');
            }

            return Host.success('Deep duplicated ' + duplicatedList.length + ' precomp(s): ' + duplicatedList.join(', '), {
                count: duplicatedList.length,
                compositions: duplicatedList
            });
        }

        // Scenario B: Composition selected in Project panel
        var projSelection = app.project.selection;
        var selectedComps = [];
        if (projSelection && projSelection.length > 0) {
            for (var p = 0; p < projSelection.length; p++) {
                if (projSelection[p] instanceof CompItem) {
                    selectedComps.push(projSelection[p]);
                }
            }
        }

        if (selectedComps.length > 0) {
            Host.Core.Helpers.withUndo('SenseyFlow - Duplicate Precomp', function () {
                for (var c = 0; c < selectedComps.length; c++) {
                    var srcComp = selectedComps[c];
                    var cloned = Host.Core.Precomp.deepDuplicateComp(srcComp, compMap);
                    if (cloned) {
                        duplicatedList.push(cloned.name);
                    }
                }
            });

            return Host.success('Deep duplicated ' + duplicatedList.length + ' project comp(s): ' + duplicatedList.join(', '), {
                count: duplicatedList.length,
                compositions: duplicatedList
            });
        }

        // Scenario C: Active item itself is a CompItem
        if (activeComp) {
            Host.Core.Helpers.withUndo('SenseyFlow - Duplicate Precomp', function () {
                var cloned = Host.Core.Precomp.deepDuplicateComp(activeComp, compMap);
                if (cloned) {
                    duplicatedList.push(cloned.name);
                }
            });

            if (duplicatedList.length > 0) {
                return Host.success('Deep duplicated active composition "' + duplicatedList[0] + '".', {
                    count: 1,
                    compositions: duplicatedList
                });
            }
        }

        return Host.error('Please select a precomp layer in the timeline or a composition in the Project panel.');
    }

    /**
     * 4. Unprecomp: Extracts internal layers into parent composition, restoring
     * stacking order, timeline timing, coordinate spaces, and internal parenting.
     * @param {Object} [params]
     * @returns {Object} Structured response
     */
    function executeUnprecomp(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return Host.error('Select at least one precomp layer.');
        }

        // Collect persistent targets so layer insertions and deletions do not invalidate layer handles
        var precompTargets = [];
        var lockedCount = 0;

        for (var i = 0; i < selectedLayers.length; i++) {
            var lyr = selectedLayers[i];
            if (lyr.source && (lyr.source instanceof CompItem)) {
                if (lyr.locked) {
                    lockedCount++;
                } else {
                    precompTargets.push({
                        id: lyr.id,
                        sourceId: (lyr.source && lyr.source.id) ? lyr.source.id : null,
                        index: lyr.index,
                        name: lyr.name
                    });
                }
            }
        }

        if (precompTargets.length === 0) {
            if (lockedCount > 0) {
                return Host.error('Locked precomp skipped.');
            }
            return Host.error('Select at least one precomp layer.');
        }

        // Sort descending by initial index so extracting bottom layers first preserves the relative ordering of upper precomps
        precompTargets.sort(function (a, b) {
            return b.index - a.index;
        });

        var totalExtracted = 0;
        var allWarnings = [];
        var errors = [];
        var processedCount = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Unprecomp', function () {
            for (var p = 0; p < precompTargets.length; p++) {
                var target = precompTargets[p];
                
                // Dynamically resolve live layer reference by ID from comp
                var liveLayer = null;
                for (var l = 1; l <= comp.numLayers; l++) {
                    var cand = comp.layer(l);
                    if (cand && cand.source && (cand.source instanceof CompItem)) {
                        if (target.id !== undefined && cand.id !== undefined && cand.id === target.id) {
                            liveLayer = cand;
                            break;
                        }
                        if (target.sourceId !== null && cand.source.id === target.sourceId && cand.name === target.name) {
                            liveLayer = cand;
                            break;
                        }
                    }
                }

                // Fallback search by source id alone or name and source comp if id match is unavailable
                if (!liveLayer) {
                    for (var l2 = 1; l2 <= comp.numLayers; l2++) {
                        var cand2 = comp.layer(l2);
                        if (cand2 && cand2.source && (cand2.source instanceof CompItem)) {
                            if (target.sourceId !== null && cand2.source.id === target.sourceId) {
                                liveLayer = cand2;
                                break;
                            } else if (cand2.name === target.name) {
                                liveLayer = cand2;
                                break;
                            }
                        }
                    }
                }

                if (!liveLayer) {
                    continue;
                }

                var res = Host.Core.Precomp.extractLayersFromPrecomp(liveLayer, comp);
                if (res.success) {
                    totalExtracted += res.count;
                    processedCount++;
                    if (res.warnings && res.warnings.length > 0) {
                        for (var w = 0; w < res.warnings.length; w++) {
                            allWarnings.push(target.name + ': ' + res.warnings[w]);
                        }
                    }
                } else {
                    errors.push(target.name + ': ' + res.message);
                }
            }
        });

        if (totalExtracted === 0 && errors.length > 0) {
            return Host.error('Unprecomp failed: ' + errors.join('; '));
        }

        var msg = 'Unprecomposed ' + processedCount + ' precomp(s); ' + totalExtracted + ' layer(s) extracted.';
        if (lockedCount > 0) {
            msg += ' (Locked precomp skipped.)';
        }
        if (allWarnings.length > 0) {
            msg += ' (Notice: ' + allWarnings.join('; ') + ')';
        }

        return Host.success(msg, {
            precompCount: processedCount,
            extractedCount: totalExtracted,
            lockedSkipped: lockedCount,
            warnings: allWarnings
        });
    }

    /**
     * Action dispatcher for Precomp Tools
     * @param {string} action Action identifier
     * @param {Object} [params={}] Action parameters
     * @returns {Object} Structured response envelope
     */
    function handleAction(action, params) {
        var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (cleanAction) {
            case 'ping':
                return Host.success('Precomp Tools router ready.', { feature: 'precomp', status: 'ready' });

            case 'normal':
            case 'precomp':
            case 'precompose':
                return executeNormalPrecomp(params);

            case 'separate':
            case 'separateprecomp':
                return executeSeparatePrecomp(params);

            case 'duplicate':
            case 'duplicateprecomp':
            case 'deepduplicate':
                return executeDuplicatePrecomp(params);

            case 'unprecomp':
            case 'extract':
                return executeUnprecomp(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Precomp Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('precomp', handleAction);
})($.global);
