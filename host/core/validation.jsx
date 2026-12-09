/**
 * SenseyFlow Core Validation
 * @namespace SenseyFlowHost.Core.Validation
 * 
 * Guards and preconditions for After Effects state (project presence,
 * active composition, selected layers, locked layers, and layer type compatibility).
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var Validation = {
        /**
         * Ensure an active project exists
         * @returns {{valid: boolean, error?: string}}
         */
        requireProject: function () {
            if (!app.project) {
                return { valid: false, error: 'No active project found in After Effects.' };
            }
            return { valid: true };
        },

        /**
         * Ensure an active composition is open and selected
         * @returns {{valid: boolean, comp?: CompItem, error?: string}}
         */
        requireActiveComp: function () {
            var projCheck = this.requireProject();
            if (!projCheck.valid) return projCheck;

            var comp = app.project.activeItem;
            if (!comp || !(comp instanceof CompItem)) {
                return { valid: false, error: 'No active composition.' };
            }
            return { valid: true, comp: comp };
        },

        /**
         * Ensure at least N layers are selected in the active comp
         * @param {number} [minCount=1] 
         * @returns {{valid: boolean, layers?: Array, comp?: CompItem, error?: string}}
         */
        requireSelectedLayers: function (minCount) {
            minCount = minCount || 1;
            var compCheck = this.requireActiveComp();
            if (!compCheck.valid) return compCheck;

            var selected = compCheck.comp.selectedLayers;
            if (!selected || selected.length < minCount) {
                var msg = (minCount <= 1) ? 'Select at least one layer.' : ('Please select at least ' + minCount + ' layers.');
                return { valid: false, error: msg };
            }
            return { valid: true, layers: selected, comp: compCheck.comp };
        },

        /**
         * Filter a list of layers into transformable, locked, and incompatible layers
         * @param {Array<Layer>} layers
         * @param {boolean} [allow3DOnly=false]
         * @returns {{
         *   valid: boolean,
         *   transformable: Array<Layer>,
         *   lockedCount: number,
         *   lockedNames: Array<string>,
         *   incompatibleCount: number,
         *   incompatibleNames: Array<string>,
         *   error?: string
         * }}
         */
        filterTransformableLayers: function (layers) {
            var transformable = [];
            var locked = [];
            var incompatible = [];

            for (var i = 0; i < layers.length; i++) {
                var l = layers[i];
                if (l.locked) {
                    locked.push(l.name);
                    continue;
                }
                var isCam = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                    ? Host.Core.Layers.isCameraLayer(l)
                    : ((l.matchName === 'ADBE Camera Layer') || (typeof CameraLayer !== 'undefined' && l instanceof CameraLayer));
                var isLight = (Host.Core.Layers && typeof Host.Core.Layers.isLightLayer === 'function')
                    ? Host.Core.Layers.isLightLayer(l)
                    : ((l.matchName === 'ADBE Light Layer') || (typeof LightLayer !== 'undefined' && l instanceof LightLayer));
                if (isCam || isLight) {
                    incompatible.push(l.name);
                    continue;
                }
                transformable.push(l);
            }

            if (transformable.length === 0) {
                if (locked.length > 0 && incompatible.length === 0) {
                    return {
                        valid: false,
                        error: 'Selected layer is locked.',
                        transformable: [],
                        lockedCount: locked.length,
                        lockedNames: locked,
                        incompatibleCount: 0,
                        incompatibleNames: []
                    };
                }
                if (incompatible.length > 0) {
                    return {
                        valid: false,
                        error: 'Transform operation is not applicable to Camera or Light layers.',
                        transformable: [],
                        lockedCount: locked.length,
                        lockedNames: locked,
                        incompatibleCount: incompatible.length,
                        incompatibleNames: incompatible
                    };
                }
                return {
                    valid: false,
                    error: 'Select at least one layer.',
                    transformable: [],
                    lockedCount: 0,
                    lockedNames: [],
                    incompatibleCount: 0,
                    incompatibleNames: []
                };
            }

            return {
                valid: true,
                transformable: transformable,
                lockedCount: locked.length,
                lockedNames: locked,
                incompatibleCount: incompatible.length,
                incompatibleNames: incompatible
            };
        }
    };

    Host.Core.Validation = Validation;
})($.global);
