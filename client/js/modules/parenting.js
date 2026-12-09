/**
 * SenseyFlow Frontend Module - Parenting & Auto-Orientation Tools
 * @namespace SenseyFlow.Modules.Parenting
 * 
 * STEP 12: Parenting tools UI integration:
 * - Parent Chain: A -> B -> C -> D with cycle protection
 * - Auto-Orientation: Along Path, Toward Camera, Disable
 * - Dispatches actions through Bridge to ExtendScript host
 */

(function (global) {
    'use strict';

    var Parenting = {
        id: 'parenting',
        name: 'Parenting Tools',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize module and bind UI events
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('parenting', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Create Parent Chain
         */
        createParentChain: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;
            var params = Object.assign({ order: 'selection' }, options || {});

            if (!bridge) return;

            bridge.execute('parenting.parentChain', params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to create Parent Chain.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Set Auto-Orientation mode
         * @param {string} mode 'path' | 'camera' | 'disable'
         */
        setAutoOrientation: function (mode) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;

            if (!bridge) return;

            bridge.execute('parenting.autoOrientation', { mode: mode })
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to set Auto-Orientation.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Generic UI action handler
         */
        handleUIAction: function (action, payload) {
            switch (action) {
                case 'parentChain':
                case 'chain':
                    this.createParentChain(payload);
                    break;
                case 'autoOrientation':
                case 'orient':
                    this.setAutoOrientation(payload && payload.mode ? payload.mode : 'path');
                    break;
                default:
                    break;
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Parenting = Parenting;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Parenting;
    }
})(typeof window !== 'undefined' ? window : this);
