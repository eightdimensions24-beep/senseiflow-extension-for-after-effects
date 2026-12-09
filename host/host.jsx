/**
 * SenseyFlow Main ExtendScript Host Entry Point
 * @namespace SenseyFlowHost
 * 
 * Adobe After Effects ExtendScript backend router and core coordinator.
 * STEP 2: Safe communication foundation, controlled dispatcher, and read-only diagnostics.
 */

#target aftereffects

(function (global) {
    'use strict';

    // Global namespace initialization
    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    // Feature router registry for future steps
    Host.features = Host.features || {};

    // Core module namespace
    Host.Core = Host.Core || {};
    Host.DEBUG_MODE = false;

    /**
     * ExtendScript JSON polyfill (ES3 compatible)
     * Handles strings, numbers, booleans, arrays, objects, null safely.
     * Strips undefined and converts non-finite numbers to null.
     */
    Host.JSON = {
        parse: function (str) {
            if (typeof str !== 'string' || str === '') return {};
            try {
                return eval('(' + str + ')');
            } catch (e) {
                throw new Error('ExtendScript JSON parse error: ' + e.message);
            }
        },
        stringify: function (rootObj) {
            var seen = [];
            var maxDepth = 10;

            function isAEObject(val) {
                if (!val || typeof val !== 'object') return false;
                try {
                    if (val.containingComp !== undefined || val.propertyGroup !== undefined) return true;
                    if (val.parentProperty !== undefined) return true;
                    var c = val.constructor;
                    if (c && (c === Layer || c === CompItem || c === FootageItem || c === FolderItem || c === Property)) return true;
                    var s = String(val);
                    if (s.indexOf('[object ') === 0 && c !== Object && c !== Array) return true;
                } catch (e) {
                    return true;
                }
                return false;
            }

            function escapeStr(s) {
                return '"' + s
                    .replace(/\\/g, '\\\\')
                    .replace(/"/g, '\\"')
                    .replace(/\r/g, '\\r')
                    .replace(/\n/g, '\\n')
                    .replace(/\t/g, '\\t')
                    .replace(/\f/g, '\\f')
                    .replace(/[\b]/g, '\\b')
                    .replace(/\u2028/g, '\\u2028')
                    .replace(/\u2029/g, '\\u2029')
                    .replace(/[\x00-\x1f]/g, function (ch) {
                        var hex = ch.charCodeAt(0).toString(16);
                        return '\\u' + ('0000' + hex).slice(-4);
                    }) + '"';
            }

            function serialize(obj, depth) {
                if (obj === undefined || obj === null) {
                    return 'null';
                }
                var type = typeof obj;
                if (type === 'number') {
                    return isFinite(obj) ? String(obj) : 'null';
                }
                if (type === 'boolean') {
                    return String(obj);
                }
                if (type === 'string') {
                    return escapeStr(obj);
                }
                if (type === 'function') {
                    return 'null';
                }
                if (type === 'object') {
                    if (depth > maxDepth) {
                        return '"[MaxDepth]"';
                    }
                    if (isAEObject(obj)) {
                        try {
                            return escapeStr('[AE ' + (obj.name || 'Object') + ']');
                        } catch (e) {
                            return '"[AE Object]"';
                        }
                    }
                    for (var s = 0; s < seen.length; s++) {
                        if (seen[s] === obj) {
                            return '"[Circular]"';
                        }
                    }
                    seen.push(obj);

                    var res = 'null';
                    try {
                        var isArray = (obj.constructor === Array);
                        var items = [];
                        if (isArray) {
                            for (var i = 0; i < obj.length; i++) {
                                var val = obj[i];
                                items.push(val === undefined ? 'null' : serialize(val, depth + 1));
                            }
                            res = '[' + items.join(',') + ']';
                        } else {
                            for (var key in obj) {
                                if (obj.hasOwnProperty(key)) {
                                    var propVal = obj[key];
                                    if (propVal !== undefined && typeof propVal !== 'function') {
                                        items.push(
                                            escapeStr(key) + ':' + serialize(propVal, depth + 1)
                                        );
                                    }
                                }
                            }
                            res = '{' + items.join(',') + '}';
                        }
                    } catch (serErr) {
                        res = '"[SerializeError]"';
                    } finally {
                        seen.pop();
                    }
                    return res;
                }
                return 'null';
            }

            return serialize(rootObj, 0);
        }
    };

    /**
     * Standard structured success response envelope
     * @param {string} message 
     * @param {Object} [data={}] 
     * @returns {Object}
     */
    Host.success = function (message, data) {
        return {
            success: true,
            message: message || 'Operation succeeded.',
            data: data || {}
        };
    };

    /**
     * Standard structured error response envelope
     * @param {string} message 
     * @param {string|Error} [errorDetail=""] 
     * @returns {Object}
     */
    Host.error = function (message, errorDetail) {
        return {
            success: false,
            message: message || 'An error occurred during host execution.',
            error: errorDetail ? String(errorDetail) : 'UNKNOWN_ERROR'
        };
    };

    /**
     * Standard structured warning response envelope
     * @param {string} message 
     * @param {Object} [data={}] 
     * @returns {Object}
     */
    Host.warning = function (message, data) {
        return {
            success: false,
            warning: true,
            message: message || 'Warning.',
            data: data || {}
        };
    };
    Host.warn = Host.warning;

    /**
     * STEP 2 DIAGNOSTIC COMMAND 1: getAEInfo
     * Returns application metadata and scripting readiness.
     * Pure read-only; does NOT create undo entries.
     * @returns {Object} Structured response
     */
    function cmdGetAEInfo() {
        try {
            var appName = 'Adobe After Effects';
            if (app && app.name) {
                appName = app.name;
            }

            var aeVersion = 'Unknown';
            if (app && app.version) {
                aeVersion = String(app.version);
            }

            var buildNum = '';
            if (app && app.buildNumber) {
                buildNum = String(app.buildNumber);
            }

            var lang = '';
            if (app && app.isoLanguage) {
                lang = String(app.isoLanguage);
            }

            return Host.success('After Effects connection verified.', {
                application: appName,
                version: aeVersion,
                build: buildNum,
                language: lang,
                scripting: true
            });
        } catch (err) {
            return Host.error('Failed to retrieve After Effects environment info.', err.message);
        }
    }

    /**
     * STEP 2 DIAGNOSTIC COMMAND 2: getActiveCompInfo
     * Returns active composition dimensions, duration, and frame rate.
     * Pure read-only; does NOT create undo entries.
     * @returns {Object} Structured response
     */
    function cmdGetActiveCompInfo() {
        try {
            if (!app.project) {
                return Host.error('No project currently open.');
            }

            var activeItem = app.project.activeItem;
            if (!activeItem || !(activeItem instanceof CompItem)) {
                return Host.error('No active composition.');
            }

            return Host.success('Active composition details retrieved.', {
                name: String(activeItem.name),
                width: Number(activeItem.width),
                height: Number(activeItem.height),
                duration: Number(activeItem.duration),
                frameRate: Number(activeItem.frameRate),
                currentTime: Number(activeItem.time)
            });
        } catch (err) {
            return Host.error('Failed to read active composition information.', err.message);
        }
    }

    /**
     * STEP 2 DIAGNOSTIC COMMAND 3: getSelectionInfo
     * Returns selected layer count, names, indices, and types.
     * Pure read-only; does NOT create undo entries.
     * @returns {Object} Structured response
     */
    function cmdGetSelectionInfo() {
        try {
            if (!app.project) {
                return Host.error('No project currently open.');
            }

            var activeItem = app.project.activeItem;
            if (!activeItem || !(activeItem instanceof CompItem)) {
                return Host.error('No active composition.');
            }

            var selected = activeItem.selectedLayers;
            var count = selected ? selected.length : 0;
            var names = [];
            var indices = [];
            var types = [];
            var layers = [];

            for (var i = 0; i < count; i++) {
                var layer = selected[i];
                var lName = String(layer.name);
                var lIndex = Number(layer.index);
                var lType = 'unknown';

                if (Host.Core && Host.Core.Layers && typeof Host.Core.Layers.getLayerType === 'function') {
                    lType = Host.Core.Layers.getLayerType(layer);
                }

                names.push(lName);
                indices.push(lIndex);
                types.push(lType);
                layers.push({
                    index: lIndex,
                    name: lName,
                    type: lType
                });
            }

            return Host.success('Selection details retrieved.', {
                selectedCount: count,
                layerNames: names,
                layerIndices: indices,
                layerTypes: types,
                selectedLayers: layers
            });
        } catch (err) {
            return Host.error('Failed to read layer selection information.', err.message);
        }
    }

    /**
     * Controlled ExtendScript Dispatcher
     * Primary entry point invoked by client/js/bridge.js
     * @param {string} command Command identifier (e.g. "getAEInfo", "getActiveCompInfo", "getSelectionInfo")
     * @param {string} payloadJson JSON stringified payload
     * @returns {string} JSON-serialized response string
     */
    Host.dispatch = function (command, payloadJson) {
        try {
            if (!command || typeof command !== 'string') {
                return Host.JSON.stringify(
                    Host.error('Missing or invalid command identifier.', 'INVALID_COMMAND')
                );
            }

            // Safely parse incoming payload
            var payload = {};
            if (payloadJson && typeof payloadJson === 'string') {
                try {
                    payload = Host.JSON.parse(payloadJson);
                } catch (parseErr) {
                    return Host.JSON.stringify(
                        Host.error('Invalid JSON payload sent to host.', parseErr.message)
                    );
                }
            }

            var response;

            var startTime = (new Date()).getTime();

            // Route Step 2 Diagnostic Commands
            switch (command) {
                case 'getAEInfo':
                    response = cmdGetAEInfo();
                    break;

                case 'getActiveCompInfo':
                    response = cmdGetActiveCompInfo();
                    break;

                case 'getSelectionInfo':
                    response = cmdGetSelectionInfo();
                    break;

                default:
                    // Support dot notation commands (e.g. "anchor.topLeft", "align.top", "transform.flipHorizontal")
                    var dotIdx = command.indexOf('.');
                    var featureKey = command;
                    var featureAction = (payload && payload.action) ? payload.action : 'default';

                    if (dotIdx !== -1) {
                        featureKey = command.substring(0, dotIdx);
                        featureAction = command.substring(dotIdx + 1);
                    }

                    // Normalize feature module aliases
                    if (featureKey === 'transform') {
                        featureKey = 'transforms';
                    }
                    if (featureKey === 'quicklayer' || featureKey === 'quicklayers') {
                        featureKey = 'quickLayers';
                    }
                    if (featureKey === 'precomps' || featureKey === 'precompose') {
                        featureKey = 'precomp';
                    }
                    if (featureKey === 'timelines') {
                        featureKey = 'timeline';
                    }
                    if (featureKey === 'keyframe') {
                        featureKey = 'keyframes';
                    }
                    if (featureKey === 'expression') {
                        featureKey = 'expressions';
                    }
                    if (featureKey === 'bounce') {
                        featureKey = 'animation';
                    }
                    if (featureKey === 'cameras') {
                        featureKey = 'camera';
                    }
                    if (featureKey === 'parent' || featureKey === 'parents') {
                        featureKey = 'parenting';
                    }
                    if (featureKey === 'projects') {
                        featureKey = 'project';
                    }
                    if (featureKey === 'backups' || featureKey === 'snapshot' || featureKey === 'snapshots') {
                        featureKey = 'backup';
                    }
                    if (featureKey === 'system' || featureKey === 'layer') {
                        featureKey = 'project';
                    }
                    if (featureKey === 'threeD' || featureKey === '3d' || featureKey === 'threed') {
                        if (featureAction === 'createCarousel2D' || featureAction === 'createCarousel3D' || featureAction === 'updateCarousel' || featureAction.indexOf('Carousel') !== -1) {
                            featureKey = 'carousel';
                        } else if (featureAction === 'createReactor' || featureAction.indexOf('Reactor') !== -1) {
                            featureKey = 'reactor';
                        } else if (featureAction === 'circleArrangement' || featureAction === 'cylinderArrangement' || featureAction === 'gridArrangement' || featureAction === 'arcArrangement' || featureAction === 'applyArrangement') {
                            featureKey = 'arrangements';
                        } else if (featureAction === 'parentChain' || featureAction === 'autoOrientation') {
                            featureKey = 'parenting';
                        } else if (featureAction === 'quickSetup' || featureAction === 'lookAt' || featureAction === 'lookAtLayer' || featureAction === 'quickIn' || featureAction === 'quickOut') {
                            featureKey = 'camera';
                        }
                    }
                    if (featureKey === 'mask' || featureKey === 'masks' || featureKey === 'masksplitter') {
                        featureKey = 'maskSplitter';
                    }
                    if (featureKey === 'text' || featureKey === 'texts' || featureKey === 'textsplitter' || featureKey === 'splittext') {
                        featureKey = 'textSplitter';
                    }
                    if (featureKey === 'arrangement' || featureKey === 'arrangements' || featureKey === 'layouts' || featureKey === 'layout') {
                        featureKey = 'arrangements';
                    }

                    if (Host.features && Host.features[featureKey]) {
                        var handler = Host.features[featureKey];
                        response = handler(featureAction, payload);
                    } else if (Host.features && Host.features[command]) {
                        var directHandler = Host.features[command];
                        response = directHandler(featureAction, payload);
                    } else {
                        response = Host.error('Unknown host command: ' + command, 'COMMAND_NOT_FOUND');
                    }
                    break;
            }

            // Guarantee structured response envelope
            if (!response || typeof response !== 'object') {
                response = Host.success('Command executed.', {});
            }

            // Debug logging if debug mode is active
            var isDebug = Boolean(Host.DEBUG_MODE || (payload && payload.debug) || ($.global && $.global.SF_DEBUG));
            if (isDebug) {
                var duration = (new Date()).getTime() - startTime;
                var selLayers = (app.project && app.project.activeItem && app.project.activeItem.selectedLayers)
                    ? app.project.activeItem.selectedLayers.length
                    : 0;
                $.writeln('[SenseyFlowHost] ' + command + ' completed in ' + duration + 'ms | Selected: ' + selLayers + ' | Success: ' + response.success);
                if (!response.success && response.error) {
                    $.writeln('[SenseyFlowHost Error] ' + response.message + ' (' + response.error + ')');
                }
            }

            return Host.JSON.stringify(response);
        } catch (globalErr) {
            if (Host.Core && Host.Core.Helpers && typeof Host.Core.Helpers.resetUndo === 'function') {
                try { Host.Core.Helpers.resetUndo(); } catch (eRu) {}
            }
            var lineInfo = (globalErr && globalErr.line) ? ' (line ' + globalErr.line + ')' : '';
            return Host.JSON.stringify(
                Host.error('Unhandled host exception for command "' + command + '": ' + globalErr.message + lineInfo, globalErr.toString())
            );
        } finally {
            if (Host.Core && Host.Core.Helpers && typeof Host.Core.Helpers.resetUndo === 'function') {
                try { Host.Core.Helpers.resetUndo(); } catch (eRuFin) {}
            }
        }
    };

    /**
     * Feature router registry for future feature modules
     */
    Host.registerFeature = function (name, handler) {
        if (!name || typeof handler !== 'function') return;
        Host.features[name] = handler;
    };

    /**
     * Backward-compatible router alias
     */
    Host.runFeature = function (featureName, action, paramsJson) {
        var payload = {};
        if (paramsJson && typeof paramsJson === 'string') {
            try {
                payload = Host.JSON.parse(paramsJson);
            } catch (e) {}
        }
        payload.action = action || 'default';
        return Host.dispatch(featureName, Host.JSON.stringify(payload));
    };

    // Alias for commercial product naming consistency
    global.SenseiFlowHost = Host;

})($.global);

// Include Core ExtendScript Utilities
#include "core/helpers.jsx"
#include "core/validation.jsx"
#include "core/transforms.jsx"
#include "core/spatial.jsx"
#include "core/properties.jsx"
#include "core/layers.jsx"
#include "core/keyframes.jsx"
#include "core/expressions.jsx"
#include "core/project.jsx"
#include "core/precomp.jsx"
#include "core/camera.jsx"

// Include Feature Routers
#include "features/anchor.jsx"
#include "features/align.jsx"
#include "features/quick-layers.jsx"
#include "features/precomp-tools.jsx"
#include "features/utility-tools.jsx"
#include "features/timeline-tools.jsx"
#include "features/keyframe-tools.jsx"
#include "features/easing-tools.jsx"
#include "features/graph-tools.jsx"
#include "features/expression-tools.jsx"
#include "features/animation-tools.jsx"
#include "features/carousel.jsx"
#include "features/reactor.jsx"
#include "features/chain.jsx"
#include "features/layout-tools.jsx"
#include "features/camera-tools.jsx"
#include "features/transform-tools.jsx"
#include "features/parenting-tools.jsx"
#include "features/project-tools.jsx"
#include "features/backup-tools.jsx"
#include "features/mask-splitter.jsx"
#include "features/text-splitter.jsx"
