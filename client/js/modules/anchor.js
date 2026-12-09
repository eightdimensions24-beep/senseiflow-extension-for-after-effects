/**
 * SenseyFlow Frontend Module - Anchor Point Tools
 * @namespace SenseyFlow.Modules.Anchor
 * 
 * STEP 4: Real After Effects anchor-point repositioning via the ExtendScript bridge.
 * Executes 3x3 grid positioning with automatic position compensation.
 */
(function (global) {
    'use strict';

    var Anchor = {
        id: 'anchor',
        name: 'Anchor Point',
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
                global.SenseyFlow.UI.registerFeature('anchor', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier (e.g. "setPoint", "topLeft", "center")
         * @param {Object} [payload={}] Contains param (e.g. "TL", "TC", "C")
         */
        handleUIAction: function (action, payload) {
            var param = (payload && (payload.point || payload.param || payload.position)) || action;
            if (payload && payload.point) {
                document.querySelectorAll('.sf-anchor-dot').forEach(function (d) {
                    if (d.getAttribute('data-point') === payload.point) {
                        d.classList.add('active');
                    } else {
                        d.classList.remove('active');
                    }
                });
            }
            this.setPosition(param);
        },

        /**
         * Set anchor point to target position with compensation
         * @param {string} posCode Token or name (TL, TC, TR, ML, C, MR, BL, BC, BR)
         * @returns {Promise<Object>} Host response
         */
        setPosition: function (posCode) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            return bridge.call('anchor.setPosition', { position: posCode, param: posCode })
                .then(function (res) {
                    if (!notifications) return res;

                    if (res && res.success) {
                        notifications.success(res.message || 'Anchor point updated.');
                    } else if (res && res.message) {
                        notifications.warning(res.message);
                    } else {
                        notifications.error('Failed to set anchor point.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Anchor point error: ' + (err.message || String(err)));
                    }
                    return { success: false, message: err.message };
                });
        },

        // Shorthand helpers
        topLeft: function () { return this.setPosition('TL'); },
        topCenter: function () { return this.setPosition('TC'); },
        topRight: function () { return this.setPosition('TR'); },
        middleLeft: function () { return this.setPosition('ML'); },
        center: function () { return this.setPosition('C'); },
        middleRight: function () { return this.setPosition('MR'); },
        bottomLeft: function () { return this.setPosition('BL'); },
        bottomCenter: function () { return this.setPosition('BC'); },
        bottomRight: function () { return this.setPosition('BR'); },
        centerComp: function () { return this.setPosition('centerComp'); },
        moveToCenter: function () { return this.setPosition('centerComp'); }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Anchor = Anchor;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Anchor;
    }
})(typeof window !== 'undefined' ? window : this);
