/**
 * SenseyFlow Frontend Module - Utility Tools
 * @namespace SenseyFlow.Modules.Utilities
 */
(function (global) {
    'use strict';

    var Utilities = {
        id: 'utilities',
        name: 'Utility Tools',
        version: '1.0.0',
        isLoaded: false,

        init: function () {
            if (this.isLoaded) return;
            var self = this;
            var ui = global.SenseyFlow && global.SenseyFlow.UI;

            if (ui && typeof ui.registerFeature === 'function') {
                ui.registerFeature('utilities', function (action, payload) {
                    self.execute(action, payload);
                });
            }

            this.isLoaded = true;
        },

        execute: function (action, payload) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge not available.');
                return;
            }

            function safeNotify(type, msg) {
                if (!notifications) return;
                try {
                    if (type === 'warn' || type === 'warning') {
                        if (typeof notifications.warn === 'function') notifications.warn(msg);
                        else if (typeof notifications.warning === 'function') notifications.warning(msg);
                    } else if (typeof notifications[type] === 'function') {
                        notifications[type](msg);
                    }
                } catch (ne) {
                    console.warn('[SenseyFlow.Modules.Utilities] Notify error:', ne);
                }
            }

            bridge.callHost('utilities', action, payload || {})
                .then(function (res) {
                    try {
                        if (res && (res.success || res.status === 'success')) {
                            if (res.message) safeNotify('success', res.message);
                        } else if (res && res.message) {
                            if (res.warning) {
                                safeNotify('warn', res.message);
                            } else {
                                safeNotify('error', res.message);
                            }
                        }
                    } catch (e) {
                        console.error('[SenseyFlow.Modules.Utilities] Notification error:', e);
                    }
                })
                .catch(function (err) {
                    try {
                        if (notifications) notifications.error('Utility error: ' + (err.message || err));
                    } catch (e) {
                        console.error('[SenseyFlow.Modules.Utilities] Error:', err);
                    }
                });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Utilities = Utilities;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Utilities;
    }
})(typeof window !== 'undefined' ? window : this);
