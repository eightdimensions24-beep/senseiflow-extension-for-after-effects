/**
 * SenseyFlow Frontend Module - Easing & Graph Live
 * @namespace SenseyFlow.Modules.Easing
 * 
 * STEP 9: Real After Effects Easing System:
 * 1. Easing Presets application (Linear, Ease, Ease In, Ease Out, Ease In Out, Hard In, Hard Out)
 * 2. Ease Copy / Ease Paste memory clipboard
 * 3. Graph Live live synchronization (reading AE selection, applying custom speed/influence)
 * 4. Custom Presets system with local persistence, rename, and delete
 */
(function (global) {
    'use strict';

    var Easing = {
        id: 'easing',
        name: 'Easing',
        version: '1.0.0',
        isLoaded: false,
        clipboard: null, // In-memory copied temporal ease data

        /**
         * Initialize module and bind UI actions
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('easing', function (action, payload) {
                    self.handleUIAction(action, payload);
                });

                global.SenseyFlow.UI.registerFeature('graph', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier
         * @param {Object} [payload={}] Optional parameters
         */
        handleUIAction: function (action, payload) {
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

            switch (cleanAction) {
                case 'applypreset':
                case 'preset':
                    this.applyPreset(payload ? (payload.preset || payload.param) : 'ease');
                    break;

                case 'getselectedease':
                case 'readease':
                case 'readfromae':
                    this.readSelectedEase();
                    break;

                case 'applygraph':
                case 'applycurve':
                case 'apply':
                    this.applyGraph();
                    break;

                case 'copy':
                case 'easecopy':
                    this.easeCopy();
                    break;

                case 'paste':
                case 'easepaste':
                    this.easePaste();
                    break;

                case 'applysliders':
                case 'applysliderease':
                    this.applySlidersEase(payload);
                    break;

                default:
                    // Check if action matches a preset name directly (e.g. 'easein', 'hardout')
                    this.applyPreset(action);
                    break;
            }
        },

        /**
         * Apply custom slider easing parameters
         */
        applySlidersEase: function (payload) {
            var inInf = (payload && (payload.inInfluence !== undefined ? payload.inInfluence : payload.in)) || 50;
            var outInf = (payload && (payload.outInfluence !== undefined ? payload.outInfluence : payload.out)) || 50;
            this.applyGraphWithParams(inInf, outInf);
        },

        /**
         * Apply graph easing with explicit influence values
         */
        applyGraphWithParams: function (inInf, outInf) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }
            var params = {
                outSpeed: 0,
                outInfluence: Number(outInf) || 33.333,
                inSpeed: 0,
                inInfluence: Number(inInf) || 33.333
            };
            bridge.call('easing.applyGraph', params, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Easing applied.');
                } else {
                    var errMsg = (response && response.message) ? response.message : 'Select keyframes in Timeline first.';
                    if (notifications) notifications.error(errMsg);
                }
            });
        },

        /**
         * Apply an easing preset to selected AE keyframes
         * @param {string} presetName 
         */
        applyPreset: function (presetName) {
            var self = this;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var cleanName = String(presetName || 'ease').toLowerCase().replace(/[\s\-_]/g, '');

            if (global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                global.SenseyFlow.GraphEditor.loadPreset(cleanName);
            }

            var presetCards = document.querySelectorAll('.sf-preset-card[data-preset]');
            presetCards.forEach(function (card) {
                var p = (card.getAttribute('data-preset') || '').toLowerCase().replace(/[\s\-_]/g, '');
                if (p === cleanName) {
                    card.classList.add('active');
                } else {
                    card.classList.remove('active');
                }
            });

            bridge.call('easing.applyPreset', { preset: cleanName }, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Easing preset applied.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to apply easing.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Read temporal ease from selected keyframes in AE into Graph Live
         */
        readSelectedEase: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('easing.getSelectedEase', {}, function (response) {
                if (response && response.success && response.data) {
                    var d = response.data;
                    if (global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                        var outSpd = (d.outgoing && d.outgoing.speed !== undefined) ? d.outgoing.speed : 0;
                        var outInf = (d.outgoing && d.outgoing.influence !== undefined) ? d.outgoing.influence : 33.3;
                        var inSpd = (d.incoming && d.incoming.speed !== undefined) ? d.incoming.speed : 0;
                        var inInf = (d.incoming && d.incoming.influence !== undefined) ? d.incoming.influence : 33.3;

                        global.SenseyFlow.GraphEditor.setEase(outSpd, outInf, inSpd, inInf);
                    }
                    if (notifications) {
                        notifications.success('Loaded easing from ' + (d.propertyName || 'keyframe') + '.');
                    }
                } else {
                    var errMsg = (response && response.message) ? response.message : 'No keyframes selected in AE.';
                    if (notifications) notifications.info(errMsg);
                }
            });
        },

        /**
         * Apply custom Graph Live parameters to selected keyframes in AE
         */
        applyGraph: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var params = {
                outSpeed: 0,
                outInfluence: 33.333,
                inSpeed: 0,
                inInfluence: 33.333
            };

            if (global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                params = global.SenseyFlow.GraphEditor.getEaseParameters();
            }

            bridge.call('easing.applyGraph', params, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Graph easing applied.');
                } else {
                    var errMsg = (response && response.message) ? response.message : 'Failed to apply graph easing.';
                    if (notifications) notifications.error(errMsg);
                }
            });
        },

        /**
         * Copy temporal easing from selected AE keyframes to memory clipboard
         */
        easeCopy: function () {
            var self = this;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('easing.copy', {}, function (response) {
                if (response && response.success && response.data && response.data.copiedKeyframes) {
                    self.clipboard = response.data.copiedKeyframes;
                    var count = self.clipboard.length;
                    var msg = 'Easing copied (' + count + (count === 1 ? ' keyframe).' : ' keyframes).');
                    if (notifications) notifications.success(msg);
                } else {
                    var errMsg = (response && response.message) ? response.message : 'Failed to copy easing. Select keyframes first.';
                    if (notifications) notifications.error(errMsg);
                }
            });
        },

        /**
         * Paste copied temporal easing onto selected AE keyframes
         */
        easePaste: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (!this.clipboard || this.clipboard.length === 0) {
                if (notifications) notifications.warn('No easing data copied. Select a keyframe and click Ease Copy first.');
                return;
            }

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('easing.paste', { copiedKeyframes: this.clipboard }, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Easing pasted.');
                } else {
                    var errMsg = (response && response.message) ? response.message : 'Failed to paste easing.';
                    if (notifications) notifications.error(errMsg);
                }
            });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Easing = Easing;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Easing;
    }
})(typeof window !== 'undefined' ? window : this);
