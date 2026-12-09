/**
 * SenseyFlow Feature Router - Transform Tools (Flip Horizontal/Vertical, Match Transform)
 * @module SenseyFlowHost.Features.TransformTools
 * 
 * STEP 4: Flip layer around visual center and match transform properties with parent-space safety.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Execute Flip Horizontal or Vertical on selected layers
     * @param {string} axis 'horizontal' | 'vertical'
     * @returns {Object} Structured response
     */
    function executeFlip(axis) {
        var selCheck = Host.Core.Validation.requireSelectedLayers(1);
        if (!selCheck.valid) {
            return Host.error(selCheck.error);
        }

        var filter = Host.Core.Validation.filterTransformableLayers(selCheck.layers);
        if (!filter.valid) {
            return Host.error(filter.error);
        }

        var layers = filter.transformable;
        var processedCount = 0;
        var errors = [];

        var undoName = (axis === 'horizontal') ? 'SenseyFlow - Flip Horizontal' : 'SenseyFlow - Flip Vertical';

        Host.Core.Helpers.withUndo(undoName, function () {
            for (var i = 0; i < layers.length; i++) {
                var layer = layers[i];
                var res = Host.Core.Transforms.flipLayer(layer, axis);
                if (res.success) {
                    processedCount++;
                } else {
                    errors.push(layer.name + ': ' + res.message);
                }
            }
        });

        if (processedCount === 0) {
            return Host.error(errors.length > 0 ? errors.join('; ') : 'Failed to flip layers.');
        }

        var noun = (processedCount === 1) ? '1 layer' : (processedCount + ' layers');
        var msg = noun + ' flipped ' + axis + '.';
        if (filter.lockedCount > 0) {
            msg += ' (' + filter.lockedCount + ' locked layer(s) skipped)';
        }

        return Host.success(msg, {
            processedCount: processedCount,
            lockedSkipped: filter.lockedCount,
            axis: axis
        });
    }

    /**
     * Execute Match Transform from source (1st selected) to targets (subsequent selected)
     * @param {Object} params 
     * @returns {Object} Structured response
     */
    /**
     * Match complete transform state from Source layer to Target layers
     * 1st selected layer in comp.selectedLayers is designated as the SOURCE.
     * All subsequently selected layers are TARGETS (or matching params.sourceIndex / params.sourceName).
     * Copies Anchor Point, Position (unified or separated), Scale, Rotation / 3D Rotations,
     * Orientation, and Opacity.
     */
    function executeMatchTransform(params) {
        var selCheck = Host.Core.Validation.requireSelectedLayers(2);
        if (!selCheck.valid) {
            return Host.error('Select at least two layers (1st = Source, rest = Targets).');
        }

        // Deterministic Source Selection Strategy:
        // In Adobe After Effects ExtendScript DOM, comp.selectedLayers provides the active selection array.
        // comp.selectedLayers[0] is designated as the Source layer; comp.selectedLayers[1..n] are the Target layers.
        // If an explicit sourceIndex or sourceName is provided via params, it is used to designate the Source.
        var allSelected = selCheck.layers;
        var sourceLayer = allSelected[0];
        var rawTargets = [];

        var explicitSourceFound = false;
        if (params && (typeof params.sourceIndex === 'number' || typeof params.sourceName === 'string')) {
            for (var s = 0; s < allSelected.length; s++) {
                var cand = allSelected[s];
                if ((typeof params.sourceIndex === 'number' && cand.index === params.sourceIndex) ||
                    (typeof params.sourceName === 'string' && cand.name === params.sourceName)) {
                    sourceLayer = cand;
                    explicitSourceFound = true;
                    break;
                }
            }
        }

        if (explicitSourceFound) {
            for (var e = 0; e < allSelected.length; e++) {
                if (allSelected[e] !== sourceLayer) {
                    rawTargets.push(allSelected[e]);
                }
            }
        } else {
            // Default: 1st in selection array is source, allSelected[1..n] are targets
            sourceLayer = allSelected[0];
            for (var i = 1; i < allSelected.length; i++) {
                rawTargets.push(allSelected[i]);
            }
        }

        var filter = Host.Core.Validation.filterTransformableLayers(rawTargets);
        if (!filter.valid) {
            return Host.error('No valid target layers available: ' + filter.error);
        }

        var targetLayers = filter.transformable;

        var userOpts = (params && params.options) ? params.options : {};
        var options = {
            anchorPoint: userOpts.anchorPoint !== false,
            position: userOpts.position !== false,
            scale: userOpts.scale !== false,
            rotation: userOpts.rotation !== false,
            orientation: userOpts.orientation !== false,
            opacity: userOpts.opacity !== false,
            copyKeyframes: Boolean(userOpts.copyKeyframes)
        };

        var processedCount = 0;
        var allWarnings = [];
        var errors = [];
        var processedTargetNames = [];

        Host.Core.Helpers.withUndo('SenseyFlow - Match Transform', function () {
            for (var t = 0; t < targetLayers.length; t++) {
                var tgt = targetLayers[t];
                var res = Host.Core.Transforms.matchTransformProperties(sourceLayer, tgt, options);
                if (res.success) {
                    processedCount++;
                    processedTargetNames.push(tgt.name);
                    if (res.warnings && res.warnings.length > 0) {
                        for (var w = 0; w < res.warnings.length; w++) {
                            if (allWarnings.indexOf(res.warnings[w]) === -1) {
                                allWarnings.push(res.warnings[w]);
                            }
                        }
                    }
                } else {
                    errors.push(res.message || (tgt.name + ': Failed to apply transform.'));
                }
            }
        });

        if (processedCount === 0) {
            return Host.error(errors.length > 0 ? errors.join('; ') : 'Failed to match transform.');
        }

        var msg = (processedCount === 1)
            ? ('Transform matched from Source "' + sourceLayer.name + '" (Layer ' + sourceLayer.index + ') to "' + targetLayers[0].name + '".')
            : ('Transform matched from Source "' + sourceLayer.name + '" (Layer ' + sourceLayer.index + ') to ' + processedCount + ' target layers.');

        if (filter.lockedCount > 0) {
            msg += ' (' + filter.lockedCount + ' locked target(s) skipped)';
        }

        if (errors.length > 0) {
            msg += ' Notice: ' + errors.join('; ');
        }

        if (allWarnings.length > 0) {
            msg += ' Note: ' + allWarnings.join('; ');
        }

        return Host.success(msg, {
            processedCount: processedCount,
            sourceName: sourceLayer.name,
            sourceIndex: sourceLayer.index,
            targetCount: targetLayers.length,
            targetNames: processedTargetNames,
            lockedSkipped: filter.lockedCount,
            errors: errors,
            warnings: allWarnings
        });
    }

    /**
     * Toggle or set 2D / 3D on selected layers
     */
    function executeToggle3D(params) {
        var selCheck = Host.Core.Validation.requireSelectedLayers(1);
        if (!selCheck.valid) return Host.error(selCheck.error);
        var layers = selCheck.layers;
        var count = 0;
        Host.Core.Helpers.withUndo('SenseyFlow - Toggle 3D Layer', function () {
            for (var i = 0; i < layers.length; i++) {
                var l = layers[i];
                if (l.locked) continue;
                if (params && params.state !== undefined) {
                    l.threeDLayer = Boolean(params.state);
                } else {
                    l.threeDLayer = !l.threeDLayer;
                }
                count++;
            }
        });
        return Host.success('Updated 3D state for ' + count + ' layer(s).', { count: count });
    }

    /**
     * Enable, disable, or toggle layer visibility on selected layers
     */
    function executeSetEnabled(state) {
        var selCheck = Host.Core.Validation.requireSelectedLayers(1);
        if (!selCheck.valid) return Host.error(selCheck.error);
        var layers = selCheck.layers;
        var count = 0;
        var undoName = (state === null) ? 'SenseyFlow - Toggle Layer Visibility' : (state ? 'SenseyFlow - Enable Layer' : 'SenseyFlow - Disable Layer');
        Host.Core.Helpers.withUndo(undoName, function () {
            for (var i = 0; i < layers.length; i++) {
                var l = layers[i];
                if (l.locked) continue;
                l.enabled = (state === null) ? !l.enabled : Boolean(state);
                count++;
            }
        });
        var label = (state === null) ? 'Toggled visibility for ' : (state ? 'Enabled ' : 'Disabled ');
        return Host.success(label + count + ' layer(s).', { count: count });
    }

    /**
     * Fit selected layers to match the composition dimensions
     */
    function executeFitToComp() {
        var selCheck = Host.Core.Validation.requireSelectedLayers(1);
        if (!selCheck.valid) {
            return Host.error(selCheck.error);
        }

        var filter = Host.Core.Validation.filterTransformableLayers(selCheck.layers);
        if (!filter.valid) {
            return Host.error(filter.error);
        }

        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var layers = filter.transformable;
        var processedCount = 0;
        var errors = [];

        Host.Core.Helpers.withUndo('SenseyFlow - Fit to Comp', function () {
            for (var i = 0; i < layers.length; i++) {
                var layer = layers[i];
                var res = Host.Core.Transforms.fitLayerToComp(layer, comp);
                if (res.success) {
                    processedCount++;
                } else if (res.message) {
                    errors.push(layer.name + ': ' + res.message);
                }
            }
        });

        if (processedCount === 0) {
            return Host.error(errors.length > 0 ? errors.join('; ') : 'Could not fit selected layer(s) to comp.');
        }

        var noun = (processedCount === 1) ? '1 layer' : (processedCount + ' layers');
        var msg = noun + ' fitted to comp dimensions.';
        if (filter.lockedCount > 0) {
            msg += ' (' + filter.lockedCount + ' locked layer(s) skipped)';
        }

        return Host.success(msg, { count: processedCount, lockedSkipped: filter.lockedCount });
    }

    /**
     * Main Transforms router handler
     */
    function handleAction(action, params) {
        if (action === 'ping') {
            return Host.success('Transform Tools router ready.', { feature: 'transforms', status: 'ready' });
        }

        var a = String(action || (params && params.action) || '').toLowerCase().replace(/[\s\-_]/g, '');

        if (a === 'fliph' || a === 'fliphorizontal' || a === 'horizontal') {
            return executeFlip('horizontal');
        }

        if (a === 'flipv' || a === 'flipvertical' || a === 'vertical') {
            return executeFlip('vertical');
        }

        if (a === 'fittocomp' || a === 'fitcomp' || a === 'fit') {
            return executeFitToComp();
        }

        if (a === 'resettransform' || a === 'reset') {
            if (Host.features && typeof Host.features.utilities === 'function') {
                return Host.features.utilities('resetTransform', params);
            }
        }

        if (a === 'match' || a === 'matchtransform') {
            return executeMatchTransform(params);
        }

        if (a === 'toggle3d' || a === '3d' || a === 'threed' || a === 'set3d') {
            return executeToggle3D(params);
        }

        if (a === 'enable' || a === 'enablelayer') {
            return executeSetEnabled(true);
        }

        if (a === 'disable' || a === 'disablelayer') {
            return executeSetEnabled(false);
        }

        if (a === 'toggle' || a === 'togglelayer') {
            return executeSetEnabled(null);
        }

        return Host.error('Unknown transform action: ' + action, 'ACTION_NOT_FOUND');
    }

    Host.registerFeature('transforms', handleAction);
})($.global);
