/**
 * SenseyFlow Feature Router - Align Layer
 * @module SenseyFlowHost.Features.Align
 * 
 * STEP 4: Complete composition-relative alignment system.
 * Aligns layers to comp edges and centers based on transformed visual bounds.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Map alignment action or parameter to normalized align type
     * @param {string} action 
     * @param {Object} params 
     * @returns {string} left, horizontalCenter, right, top, verticalCenter, bottom, distributeHorizontal, distributeVertical
     */
    function resolveAlignType(action, params) {
        var a = (params && (params.align || params.type || params.param)) || action;
        if (!a) return 'horizontalCenter';
        a = String(a).toLowerCase().replace(/[\s\-_]/g, '');

        if (a === 'topleft' || a === 'tl') return 'topLeft';
        if (a === 'topright' || a === 'tr') return 'topRight';
        if (a === 'bottomleft' || a === 'bl') return 'bottomLeft';
        if (a === 'bottomright' || a === 'br') return 'bottomRight';
        if (a === 'top' || a === 'aligntop') return 'top';
        if (a === 'verticalcenter' || a === 'alignvcenter' || a === 'vcenter' || a === 'middle' || a === 'alignmiddle') return 'verticalCenter';
        if (a === 'bottom' || a === 'alignbottom') return 'bottom';
        if (a === 'left' || a === 'alignleft') return 'left';
        if (a === 'bothcenter' || a === 'centerboth' || a === 'centercomp' || a === 'both' || a === 'centerall' || a === 'middlecenter' || a === 'center') return 'bothCenter';
        if (a === 'horizontalcenter' || a === 'alignhcenter' || a === 'hcenter') return 'horizontalCenter';
        if (a === 'right' || a === 'alignright') return 'right';
        if (a === 'distribute' || a === 'distributeauto') return 'distribute';
        if (a === 'distributeh' || a === 'distributehorizontal' || a === 'distributehorizontally') return 'distributeHorizontal';
        if (a === 'distributev' || a === 'distributevertical' || a === 'distributevertically') return 'distributeVertical';

        return 'horizontalCenter';
    }

    /**
     * Helper to apply a delta shift in comp coordinate space to a layer's position property
     * @param {Layer} layer
     * @param {number} deltaX
     * @param {number} deltaY
     */
    function applyLayerShift(layer, deltaX, deltaY) {
        if (deltaX === 0 && deltaY === 0) return true;
        var anchorVal = Host.Core.Transforms.getAnchorPointValue(layer);
        var currAnchorComp = Host.Core.Transforms.localToComp(layer, anchorVal);
        var targetAnchorComp = [
            currAnchorComp[0] + deltaX,
            currAnchorComp[1] + deltaY,
            currAnchorComp[2] || 0
        ];
        var newParentPos = Host.Core.Transforms.compToParentSpace(layer, targetAnchorComp);
        return Host.Core.Transforms.setPositionValueSafe(layer, newParentPos);
    }

    /**
     * Execute alignment or distribution on selected layers relative to comp or selection bounds
     * @param {string} alignType 
     * @param {string} targetMode 'comp' | 'selection'
     * @returns {Object} Structured response
     */
    function executeAlign(alignType, targetMode) {
        var selCheck = Host.Core.Validation.requireSelectedLayers(1);
        if (!selCheck.valid) {
            return Host.error(selCheck.error);
        }

        var comp = selCheck.comp;
        var filter = Host.Core.Validation.filterTransformableLayers(selCheck.layers);
        if (!filter.valid) {
            return Host.error(filter.error);
        }

        var layers = filter.transformable;
        var processedCount = 0;
        var errors = [];

        Host.Core.Helpers.withUndo('SenseyFlow - Align Layers', function () {
            // Auto-distribute based on dominant axis
            if (alignType === 'distribute') {
                if (layers.length < 2) {
                    errors.push('Select at least 2 layers to distribute.');
                    return;
                }
                var sMinX0 = 999999, sMaxX0 = -999999, sMinY0 = 999999, sMaxY0 = -999999;
                for (var d0 = 0; d0 < layers.length; d0++) {
                    var bd0 = Host.Core.Transforms.getTransformedCompBounds(layers[d0]);
                    if (bd0) {
                        if (bd0.minX < sMinX0) sMinX0 = bd0.minX;
                        if (bd0.maxX > sMaxX0) sMaxX0 = bd0.maxX;
                        if (bd0.minY < sMinY0) sMinY0 = bd0.minY;
                        if (bd0.maxY > sMaxY0) sMaxY0 = bd0.maxY;
                    }
                }
                alignType = ((sMaxY0 - sMinY0) > (sMaxX0 - sMinX0)) ? 'distributeVertical' : 'distributeHorizontal';
            }
            // Distribution mode
            if (alignType === 'distributeHorizontal') {
                if (layers.length < 2) {
                    errors.push('Select at least 2 layers to distribute.');
                    return;
                }
                var layerDataH = [];
                for (var h = 0; h < layers.length; h++) {
                    var bh = Host.Core.Transforms.getTransformedCompBounds(layers[h]);
                    if (bh) layerDataH.push({ layer: layers[h], bounds: bh });
                }
                layerDataH.sort(function (a, b) { return a.bounds.centerX - b.bounds.centerX; });
                var nh = layerDataH.length;
                var minH = layerDataH[0].bounds.centerX;
                var maxH = layerDataH[nh - 1].bounds.centerX;
                var stepH = (nh > 1) ? (maxH - minH) / (nh - 1) : 0;
                for (var jh = 0; jh < nh; jh++) {
                    var targetCH = minH + (jh * stepH);
                    var dXH = targetCH - layerDataH[jh].bounds.centerX;
                    applyLayerShift(layerDataH[jh].layer, dXH, 0);
                    processedCount++;
                }
                return;
            }

            if (alignType === 'distributeVertical') {
                if (layers.length < 2) {
                    errors.push('Select at least 2 layers to distribute.');
                    return;
                }
                var layerDataV = [];
                for (var v = 0; v < layers.length; v++) {
                    var bv = Host.Core.Transforms.getTransformedCompBounds(layers[v]);
                    if (bv) layerDataV.push({ layer: layers[v], bounds: bv });
                }
                layerDataV.sort(function (a, b) { return a.bounds.centerY - b.bounds.centerY; });
                var nv = layerDataV.length;
                var minV = layerDataV[0].bounds.centerY;
                var maxV = layerDataV[nv - 1].bounds.centerY;
                var stepV = (nv > 1) ? (maxV - minV) / (nv - 1) : 0;
                for (var jv = 0; jv < nv; jv++) {
                    var targetCV = minV + (jv * stepV);
                    var dYV = targetCV - layerDataV[jv].bounds.centerY;
                    applyLayerShift(layerDataV[jv].layer, 0, dYV);
                    processedCount++;
                }
                return;
            }

            // Normal alignment (Left, Center, Right, Top, Middle, Bottom, Corners)
            var targetBounds = {
                minX: 0,
                maxX: Number(comp.width),
                centerX: Number(comp.width) / 2,
                minY: 0,
                maxY: Number(comp.height),
                centerY: Number(comp.height) / 2
            };

            if (targetMode === 'selection' && layers.length > 1) {
                var sMinX = 999999, sMaxX = -999999, sMinY = 999999, sMaxY = -999999;
                for (var s = 0; s < layers.length; s++) {
                    var sb = Host.Core.Transforms.getTransformedCompBounds(layers[s]);
                    if (sb) {
                        if (sb.minX < sMinX) sMinX = sb.minX;
                        if (sb.maxX > sMaxX) sMaxX = sb.maxX;
                        if (sb.minY < sMinY) sMinY = sb.minY;
                        if (sb.maxY > sMaxY) sMaxY = sb.maxY;
                    }
                }
                targetBounds = {
                    minX: sMinX,
                    maxX: sMaxX,
                    centerX: (sMinX + sMaxX) / 2,
                    minY: sMinY,
                    maxY: sMaxY,
                    centerY: (sMinY + sMaxY) / 2
                };
            }

            for (var i = 0; i < layers.length; i++) {
                var layer = layers[i];
                var compBounds = Host.Core.Transforms.getTransformedCompBounds(layer);
                if (!compBounds) {
                    errors.push('Could not determine bounds for ' + layer.name);
                    continue;
                }

                var deltaX = 0;
                var deltaY = 0;

                switch (alignType) {
                    case 'topLeft':
                        deltaX = targetBounds.minX - compBounds.minX;
                        deltaY = targetBounds.minY - compBounds.minY;
                        break;
                    case 'top':
                        deltaY = targetBounds.minY - compBounds.minY;
                        break;
                    case 'topRight':
                        deltaX = targetBounds.maxX - compBounds.maxX;
                        deltaY = targetBounds.minY - compBounds.minY;
                        break;
                    case 'left':
                        deltaX = targetBounds.minX - compBounds.minX;
                        break;
                    case 'horizontalCenter':
                        deltaX = targetBounds.centerX - compBounds.centerX;
                        break;
                    case 'right':
                        deltaX = targetBounds.maxX - compBounds.maxX;
                        break;
                    case 'bottomLeft':
                        deltaX = targetBounds.minX - compBounds.minX;
                        deltaY = targetBounds.maxY - compBounds.maxY;
                        break;
                    case 'bottom':
                        deltaY = targetBounds.maxY - compBounds.maxY;
                        break;
                    case 'bottomRight':
                        deltaX = targetBounds.maxX - compBounds.maxX;
                        deltaY = targetBounds.maxY - compBounds.maxY;
                        break;
                    case 'verticalCenter':
                        deltaY = targetBounds.centerY - compBounds.centerY;
                        break;
                    case 'bothCenter':
                        deltaX = targetBounds.centerX - compBounds.centerX;
                        deltaY = targetBounds.centerY - compBounds.centerY;
                        break;
                }

                applyLayerShift(layer, deltaX, deltaY);
                processedCount++;
            }
        });

        if (processedCount === 0) {
            return Host.error(errors.length > 0 ? errors.join('; ') : 'Failed to align layers.');
        }

        var noun = (processedCount === 1) ? '1 layer' : (processedCount + ' layers');
        var isDistribution = (alignType.indexOf('distribute') === 0);
        var msg = noun + (isDistribution ? ' distributed.' : ' aligned.');
        if (filter.lockedCount > 0) {
            msg += ' (' + filter.lockedCount + ' locked layer(s) skipped)';
        }

        return Host.success(msg, {
            processedCount: processedCount,
            lockedSkipped: filter.lockedCount,
            alignType: alignType,
            targetMode: targetMode || 'comp'
        });
    }

    /**
     * Main Align router handler
     */
    function handleAction(action, params) {
        if (action === 'ping') {
            return Host.success('Align Layer router ready.', { feature: 'align', status: 'ready' });
        }

        var alignType = resolveAlignType(action, params);
        var targetMode = (params && (params.target || params.targetMode)) || 'comp';
        return executeAlign(alignType, targetMode);
    }

    Host.registerFeature('align', handleAction);
})($.global);
