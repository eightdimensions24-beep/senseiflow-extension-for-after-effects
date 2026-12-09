/**
 * SenseyFlow Frontend Module - Mask Splitter
 * @namespace SenseyFlow.Modules.MaskSplitter
 * 
 * Splits layer with multiple masks into separate layers preserving
 * positions, transforms, timing, and mask properties.
 */
(function (global) {
    'use strict';

    var MaskSplitter = {
        id: 'maskSplitter',
        name: 'Mask Splitter',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize module and bind with UI router
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('maskSplitter', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Handle action from UI button
         */
        handleUIAction: function (action, payload) {
            this.split(payload);
        },

        /**
         * Execute mask split via bridge
         */
        split: function (params) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge communication unavailable.');
                return Promise.resolve({ success: false });
            }

            return bridge.call('maskSplitter.split', params || {})
                .then(function (res) {
                    if (!notifications) return res;
                    if (res && res.success) {
                        notifications.success(res.message || 'Masks split into independent layers.');
                    } else if (res && res.warning) {
                        (notifications.warn || notifications.warning).call(notifications, res.message);
                    } else {
                        notifications.error((res && res.message) ? res.message : 'Failed to split masks.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Mask Splitter error: ' + (err.message || String(err)));
                    }
                });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.MaskSplitter = MaskSplitter;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = MaskSplitter;
    }
})(typeof window !== 'undefined' ? window : this);
