/**
 * SenseyFlow Feature Router - Anchor Point
 * @module SenseyFlowHost.Features.Anchor
 * 
 * STEP 4: Complete 3x3 anchor point system with position compensation.
 * Modifies anchor points without shifting the layer's visual position.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Map position action or token to normalized position code
     * @param {string} action 
     * @param {Object} params 
     * @returns {string} TL, TC, TR, ML, C, MR, BL, BC, BR
     */
    function resolvePositionCode(action, params) {
        var p = (params && (params.position || params.param || params.point)) || action;
        if (!p) return 'C';
        p = String(p).toLowerCase().replace(/[\s\-_]/g, '');

        if (p === 'tl' || p === 'topleft') return 'TL';
        if (p === 'tc' || p === 'topcenter' || p === 'topmiddle') return 'TC';
        if (p === 'tr' || p === 'topright') return 'TR';
        if (p === 'ml' || p === 'middleleft' || p === 'centerleft') return 'ML';
        if (p === 'c' || p === 'center' || p === 'middle' || p === 'middlecenter') return 'C';
        if (p === 'mr' || p === 'middleright' || p === 'centerright') return 'MR';
        if (p === 'bl' || p === 'bottomleft') return 'BL';
        if (p === 'bc' || p === 'bottomcenter' || p === 'bottommiddle') return 'BC';
        if (p === 'centercomp' || p === 'movetocenter' || p === 'centerincomp') return 'centerComp';
        if (p === 'br' || p === 'bottomright') return 'BR';

        return 'C';
    }

    /**
     * Calculate target anchor coordinates from layer bounds and position code
     * @param {{top: number, left: number, width: number, height: number}} bounds 
     * @param {string} posCode 
     * @returns {Array<number>} [x, y]
     */
    function calculateAnchor(bounds, posCode) {
        var x = bounds.left + (bounds.width / 2);
        var y = bounds.top + (bounds.height / 2);

        switch (posCode) {
            case 'TL':
                x = bounds.left;
                y = bounds.top;
                break;
            case 'TC':
                x = bounds.left + (bounds.width / 2);
                y = bounds.top;
                break;
            case 'TR':
                x = bounds.left + bounds.width;
                y = bounds.top;
                break;
            case 'ML':
                x = bounds.left;
                y = bounds.top + (bounds.height / 2);
                break;
            case 'C':
                x = bounds.left + (bounds.width / 2);
                y = bounds.top + (bounds.height / 2);
                break;
            case 'MR':
                x = bounds.left + bounds.width;
                y = bounds.top + (bounds.height / 2);
                break;
            case 'BL':
                x = bounds.left;
                y = bounds.top + bounds.height;
                break;
            case 'BC':
                x = bounds.left + (bounds.width / 2);
                y = bounds.top + bounds.height;
                break;
            case 'BR':
                x = bounds.left + bounds.width;
                y = bounds.top + bounds.height;
                break;
        }

        return [x, y];
    }

    /**
     * Execute anchor point setting on selected layers with undo group
     * @param {string} posCode 
     * @returns {Object} Structured response
     */
    function executeAnchorPoint(posCode) {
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

        Host.Core.Helpers.withUndo('SenseyFlow - Anchor Point', function () {
            for (var i = 0; i < layers.length; i++) {
                var layer = layers[i];
                var bounds = Host.Core.Transforms.getLayerBounds(layer);
                if (!bounds) {
                    errors.push('Could not determine bounds for layer: ' + layer.name);
                    continue;
                }

                var targetPosCode = (posCode === 'centerComp') ? 'C' : posCode;
                var target2D = calculateAnchor(bounds, targetPosCode);
                var currentAnchor = Host.Core.Transforms.getAnchorPointValue(layer);
                var targetAnchor = layer.threeDLayer
                    ? [target2D[0], target2D[1], currentAnchor.length > 2 ? currentAnchor[2] : 0]
                    : target2D;

                var res = Host.Core.Transforms.setAnchorPointPreservingVisual(layer, targetAnchor);
                if (posCode === 'centerComp') {
                    try {
                        var comp = selCheck.comp;
                        var cW = comp ? comp.width / 2 : 960;
                        var cH = comp ? comp.height / 2 : 540;
                        var cPos = layer.threeDLayer ? [cW, cH, 0] : [cW, cH];
                        Host.Core.Transforms.setPositionValueSafe(layer, cPos);
                    } catch (e) {}
                }
                if (res.success) {
                    processedCount++;
                } else {
                    errors.push(layer.name + ': ' + res.message);
                }
            }
        });

        if (processedCount === 0) {
            return Host.error(errors.length > 0 ? errors.join('; ') : 'Failed to update anchor point.');
        }

        var msg = (processedCount === 1) ? 'Anchor point updated.' : (processedCount + ' layers anchor point updated.');
        if (filter.lockedCount > 0) {
            msg += ' (' + filter.lockedCount + ' locked layer(s) skipped)';
        }

        return Host.success(msg, {
            processedCount: processedCount,
            lockedSkipped: filter.lockedCount,
            position: posCode
        });
    }

    /**
     * Main Anchor router handler
     */
    function handleAction(action, params) {
        if (action === 'ping') {
            return Host.success('Anchor Point router ready.', { feature: 'anchor', status: 'ready' });
        }

        var posCode = resolvePositionCode(action, params);
        return executeAnchorPoint(posCode);
    }

    Host.registerFeature('anchor', handleAction);
})($.global);
