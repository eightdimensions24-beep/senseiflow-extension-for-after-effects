/**
 * SenseyFlow Feature Router - Graph Tools
 * @module SenseyFlowHost.Features.GraphTools
 * 
 * STEP 9: Routes Graph Live commands to EasingTools backend.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    function handleAction(action, params) {
        if (Host.Features && Host.Features.EasingTools && typeof Host.Features.EasingTools.handleAction === 'function') {
            return Host.Features.EasingTools.handleAction(action, params);
        }
        return Host.error('EasingTools module not available for Graph action.');
    }

    Host.registerFeature('graph', handleAction);
})($.global);
