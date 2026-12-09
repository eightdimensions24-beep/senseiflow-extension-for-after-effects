/**
 * SenseyFlow Frontend Module - Transform Tools
 * @namespace SenseyFlow.Modules.Transforms
 * 
 * STEP 4: Real After Effects transform operations (Flip H/V, Match Transform).
 * Flips layers around visual center and copies selected properties with parent-space safety.
 */
(function (global) {
    'use strict';

    var Transforms = {
        id: 'transforms',
        name: 'Transform Tools',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize module and bind with UI action router
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('transforms', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier ('flipH', 'flipV', 'matchTransform')
         * @param {Object} [payload={}] Optional parameters
         */
        handleUIAction: function (action, payload) {
            switch (action) {
                case 'flipH':
                case 'flipHorizontal':
                    this.flipHorizontal();
                    break;

                case 'flipV':
                case 'flipVertical':
                    this.flipVertical();
                    break;

                case 'fit':
                case 'fitcomp':
                case 'fittocomp':
                case 'fitToComp':
                    this.fitToComp();
                    break;

                case 'matchTransform':
                case 'match':
                    this.matchTransform((payload && payload.options) || this.getMatchOptionsFromUI());
                    break;

                case 'nullLink':
                case 'nulllink':
                case 'linktonull':
                case 'linkToNull':
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.QuickLayers) {
                        return global.SenseyFlow.Modules.QuickLayers.nullLink ? global.SenseyFlow.Modules.QuickLayers.nullLink() : global.SenseyFlow.Modules.QuickLayers.createNull({ nullMode: 'linked' });
                    }
                    return this._callHostAction('quickLayers.null', { nullMode: 'linked' });

                case 'cameraNull':
                case 'cameranull':
                case 'camnull':
                case 'camNull':
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.QuickLayers) {
                        return global.SenseyFlow.Modules.QuickLayers.createCameraNull();
                    }
                    return this._callHostAction('quickLayers.cameraNull', {});

                case 'quick3D':
                case 'quick3d':
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.QuickLayers) {
                        return global.SenseyFlow.Modules.QuickLayers.quick3D();
                    }
                    return this._callHostAction('quickLayers.quick3D', {});

                case 'toggle3D':
                case 'toggle3d':
                case '3d':
                    this.toggle3D(payload);
                    break;

                case 'enableLayer':
                case 'enable':
                    this.enableLayer();
                    break;

                case 'disableLayer':
                case 'disable':
                    this.disableLayer();
                    break;

                case 'toggleLayer':
                case 'toggle':
                    this.toggleLayer();
                    break;

                default:
                    console.warn('[SenseyFlow.Transforms] Unknown action:', action);
                    break;
            }
        },

        /**
         * Toggle 2D / 3D on selected layers
         */
        toggle3D: function (payload) {
            return this._callHostAction('transforms.toggle3D', payload || {});
        },

        /**
         * Enable selected layers
         */
        enableLayer: function () {
            return this._callHostAction('transforms.enable', {});
        },

        /**
         * Disable selected layers
         */
        disableLayer: function () {
            return this._callHostAction('transforms.disable', {});
        },

        /**
         * Toggle visibility of selected layers
         */
        toggleLayer: function () {
            return this._callHostAction('transforms.toggle', {});
        },

        /**
         * Generic helper to call host transform actions
         */
        _callHostAction: function (command, payload) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return Promise.resolve({ success: false });
            }
            return bridge.call(command, payload || {})
                .then(function (res) {
                    if (!notifications) return res;
                    if (res && res.success) {
                        notifications.success(res.message || 'Operation succeeded.');
                    } else if (res && res.message) {
                        (notifications.warn || notifications.warning).call(notifications, res.message);
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) notifications.error('Transform error: ' + (err.message || err));
                });
        },

        /**
         * Match options: Complete transform state (Anchor, Position, Scale, Rotation, Orientation, Opacity)
         * @returns {{anchorPoint: boolean, position: boolean, scale: boolean, rotation: boolean, orientation: boolean, opacity: boolean}}
         */
        getMatchOptionsFromUI: function () {
            function isChecked(id, defaultVal) {
                var el = document.getElementById(id);
                return el ? Boolean(el.checked) : defaultVal;
            }

            return {
                anchorPoint: isChecked('match-opt-anchor', true),
                position: isChecked('match-opt-pos', true),
                scale: isChecked('match-opt-scale', true),
                rotation: isChecked('match-opt-rot', true),
                orientation: isChecked('match-opt-orient', true),
                opacity: isChecked('match-opt-opacity', true)
            };
        },

        /**
         * Flip selected layers horizontally around their visual center
         * @returns {Promise<Object>}
         */
        flipHorizontal: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            return bridge.call('transform.flipHorizontal', { axis: 'horizontal' })
                .then(function (res) {
                    if (!notifications) return res;
                    if (res && res.success) {
                        notifications.success(res.message || 'Layer flipped horizontally.');
                    } else if (res && res.message) {
                        notifications.warning(res.message);
                    } else {
                        notifications.error('Failed to flip layer.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) notifications.error('Flip H error: ' + (err.message || String(err)));
                    return { success: false, message: err.message };
                });
        },

        /**
         * Flip selected layers vertically around their visual center
         * @returns {Promise<Object>}
         */
        flipVertical: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            return bridge.call('transform.flipVertical', { axis: 'vertical' })
                .then(function (res) {
                    if (!notifications) return res;
                    if (res && res.success) {
                        notifications.success(res.message || 'Layer flipped vertically.');
                    } else if (res && res.message) {
                        notifications.warning(res.message);
                    } else {
                        notifications.error('Failed to flip layer.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) notifications.error('Flip V error: ' + (err.message || String(err)));
                    return { success: false, message: err.message };
                });
        },

        /**
         * Fit selected layers to match the composition dimensions
         * @returns {Promise<Object>}
         */
        fitToComp: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            return bridge.call('transforms.fitToComp', {})
                .then(function (res) {
                    if (!notifications) return res;
                    if (res && res.success) {
                        notifications.success(res.message || 'Layer fitted to comp.');
                    } else if (res && res.message) {
                        (notifications.warn || notifications.warning).call(notifications, res.message);
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) notifications.error('Fit to Comp error: ' + (err.message || String(err)));
                    return { success: false, message: err.message };
                });
        },

        /**
         * Match complete transform properties from source layer to target layers
         * @param {Object} [options] Property options
         * @returns {Promise<Object>}
         */
        matchTransform: function (options) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            var opts = options || this.getMatchOptionsFromUI();

            return bridge.call('transform.match', { options: opts })
                .then(function (res) {
                    if (!notifications) return res;
                    if (res && res.success) {
                        notifications.success(res.message || 'Transform matched.');
                        if (res.data && res.data.warnings && res.data.warnings.length > 0) {
                            for (var w = 0; w < res.data.warnings.length; w++) {
                                notifications.info(res.data.warnings[w], 4000);
                            }
                        }
                    } else if (res && res.message) {
                        notifications.warning(res.message);
                    } else {
                        notifications.error('Failed to match transform.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) notifications.error('Match error: ' + (err.message || String(err)));
                    return { success: false, message: err.message };
                });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Transforms = Transforms;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Transforms;
    }
})(typeof window !== 'undefined' ? window : this);
