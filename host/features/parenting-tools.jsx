/**
 * SenseyFlow Feature Router - Parenting Tools & Auto-Orientation
 * @module SenseyFlowHost.Features.ParentingTools
 * 
 * STEP 12: Parenting Tools:
 * - Parent Chain: A -> B -> C -> D with robust cycle detection, self-parenting guards, and locked layer checks
 * - Auto-Orientation: Native AE settings for Along Path, Toward Camera, and Disable
 * - Single undo groups with try...finally error resilience
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Check if assigning newParent to child would introduce a circular hierarchy
     * @param {Layer} child 
     * @param {Layer} newParent 
     * @returns {boolean} True if cycle would occur
     */
    function wouldCreateCycle(child, newParent) {
        if (!child || !newParent) return false;
        if (child === newParent) return true;

        var curr = newParent;
        var depth = 0;
        while (curr && depth++ < 100) {
            if (curr === child) {
                return true;
            }
            curr = curr.parent;
        }
        return false;
    }

    /**
     * 1. PARENT CHAIN
     */
    function executeParentChain(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length < 2) {
            return Host.error('Please select at least 2 layers to create a Parent Chain.', 'INSUFFICIENT_LAYERS');
        }

        var layers = [];
        var order = params.order || 'selection';

        if (order === 'index') {
            // Sort by timeline index ascending (top layer to bottom layer)
            layers = selected.slice(0).sort(function (a, b) {
                return a.index - b.index;
            });
        } else {
            // Respect selection order
            layers = selected.slice(0);
        }

        // 1. Check for locked layers
        for (var l = 0; l < layers.length; l++) {
            if (layers[l].locked) {
                return Host.error('Layer "' + layers[l].name + '" is locked. Please unlock it before chaining.', 'LOCKED_LAYER');
            }
        }

        // 2. Strict Cycle Detection before modifying any layer
        var layerMap = {};
        for (var k = 0; k < layers.length; k++) {
            if (layerMap[layers[k].index]) {
                return Host.error('Duplicate layer "' + layers[k].name + '" in selection list. Cannot create self-referencing chain.', 'DUPLICATE_LAYER_CYCLE');
            }
            layerMap[layers[k].index] = true;
        }

        for (var i = 0; i < layers.length - 1; i++) {
            var child = layers[i];
            var proposedParent = layers[i + 1];

            if (wouldCreateCycle(child, proposedParent)) {
                return Host.error('Circular parenting detected between "' + child.name + '" and "' + proposedParent.name + '". Operation aborted safely.', 'CIRCULAR_PARENT_DETECTED');
            }
        }

        var undoName = 'SenseyFlow - Parent Chain';
        app.beginUndoGroup(undoName);
        try {
            var chainNames = [];
            for (var c = 0; c < layers.length; c++) {
                chainNames.push(layers[c].name);
            }

            // Apply parenting from first to last: A -> B -> C -> D
            for (var j = 0; j < layers.length - 1; j++) {
                layers[j].parent = layers[j + 1];
            }

            return Host.success('Parent chain established: ' + chainNames.join(' \u2192 '), {
                chain: chainNames,
                count: layers.length,
                root: layers[layers.length - 1].name
            });
        } catch (err) {
            return Host.error('Failed to create Parent Chain: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 2. AUTO-ORIENTATION
     */
    function executeAutoOrientation(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Please select at least one layer to adjust auto-orientation.', 'NO_LAYERS_SELECTED');
        }

        var mode = (params.mode || 'path').toLowerCase();
        var targetEnum = null;
        var modeName = '';

        if (mode === 'path' || mode === 'alongpath' || mode === 'along_path') {
            targetEnum = AutoOrientType.ALONG_PATH;
            modeName = 'Along Path';
        } else if (mode === 'camera' || mode === 'camera_or_point_of_interest' || mode === 'towardcamera') {
            targetEnum = AutoOrientType.CAMERA_OR_POINT_OF_INTEREST;
            modeName = 'Toward Camera / Point of Interest';
        } else if (mode === 'disable' || mode === 'off' || mode === 'no_auto_orient') {
            targetEnum = AutoOrientType.NO_AUTO_ORIENT;
            modeName = 'Disabled';
        } else {
            return Host.error('Unknown auto-orientation mode: ' + mode + '. Use "path", "camera", or "disable".', 'INVALID_MODE');
        }

        var undoName = 'SenseyFlow - Auto Orientation';
        app.beginUndoGroup(undoName);
        try {
            var appliedCount = 0;
            var skippedCount = 0;

            for (var i = 0; i < selected.length; i++) {
                var layer = selected[i];

                // If orienting towards camera, ensure layer is 3D
                if (targetEnum === AutoOrientType.CAMERA_OR_POINT_OF_INTEREST && !layer.threeDLayer) {
                    try {
                        layer.threeDLayer = true;
                    } catch (e3d) {}
                }

                try {
                    layer.autoOrient = targetEnum;
                    appliedCount++;
                } catch (eOrient) {
                    skippedCount++;
                }
            }

            return Host.success('Auto-Orientation set to "' + modeName + '" on ' + appliedCount + ' layer(s).', {
                mode: mode,
                appliedCount: appliedCount,
                skippedCount: skippedCount
            });
        } catch (err) {
            return Host.error('Failed to set Auto-Orientation: ' + err.message, err.toString());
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
                return Host.success('Parenting Tools router ready.', { feature: 'parenting', status: 'ready' });

            case 'parentChain':
            case 'chain':
                return executeParentChain(params);

            case 'autoOrientation':
            case 'orient':
                return executeAutoOrientation(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Parenting Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('parenting', handleAction);
})($.global);
