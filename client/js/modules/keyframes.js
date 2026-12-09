/**
 * SenseyFlow Frontend Module - Keyframe Tools
 * @namespace SenseyFlow.Modules.Keyframes
 * 
 * STEP 8: Real After Effects Keyframe & Animation Timing Tools:
 * 1. Normalize Animation (proportional scaling between layer In and Out)
 * 2. Keyframe Nudge (frame-precise shift using comp frame rate)
 * 3. Keyframe Scale (stretch or compress timing around first keyframe)
 * 4. Reverse Keyframes (mirrors keyframe timing and easing)
 * 5. Copy Layer Animation (relative timing, baseline preservation for Copy Position OFF)
 * 6. Separate Dimensions (native AE dimensions separation)
 */
(function (global) {
    'use strict';

    var Keyframes = {
        id: 'keyframes',
        name: 'Keyframe Tools',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize module and bind UI actions
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('keyframes', function (action, payload) {
                    self.handleUIAction(action, payload);
                });

                // Also listen for animation.copy actions if dispatched through animation feature
                global.SenseyFlow.UI.registerFeature('animationCopy', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Collect parameters from Keyframe UI controls
         * @returns {Object} Parameters dictionary
         */
        getUIParams: function () {
            var nudgeValEl = document.getElementById('keyframes-nudge-val');
            var scaleValEl = document.getElementById('keyframes-scale-val');
            var copyPosEl = document.getElementById('keyframes-copy-pos');

            return {
                nudgeFrames: nudgeValEl ? Number(nudgeValEl.value) : 10,
                scalePercent: scaleValEl ? Number(scaleValEl.value) : 120,
                copyPosition: copyPosEl ? Boolean(copyPosEl.checked) : true
            };
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier
         * @param {Object} [payload={}] Optional parameters
         */
        handleUIAction: function (action, payload) {
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');
            var uiParams = this.getUIParams();
            var params = Object.assign({}, uiParams, payload || {});

            switch (cleanAction) {
                case 'normalize':
                    this.normalize(params);
                    break;

                case 'fitkeys':
                case 'fitkeyframes':
                    this.fitKeyframes(params);
                    break;

                case 'setkeys':
                case 'setkeyframes':
                    this.setKeyframes(params);
                    break;

                case 'addkeyframes':
                    this.dispatchBridge('utilities.addKeyframes', params || {});
                    break;

                case 'deletekeys':
                case 'deletekeyframes':
                case 'delkeys':
                    this.deleteKeys(params);
                    break;

                case 'reset':
                case 'resetkeys':
                case 'resetkeyframes':
                    this.resetKeys(params);
                    break;

                case 'nudge':
                    if (params.param !== undefined && params.param !== null) {
                        params.frames = Number(params.param);
                    } else if (params.frames === undefined) {
                        params.frames = 1;
                    }
                    this.nudge(params);
                    break;

                case 'nudgecustom':
                    params.frames = uiParams.nudgeFrames;
                    this.nudge(params);
                    break;

                case 'scaletiming':
                case 'scale':
                    if (params.param !== undefined && params.param !== null) {
                        params.percent = Number(params.param);
                    }
                    this.scaleTiming(params);
                    break;

                case 'scalecustom':
                    params.percent = uiParams.scalePercent;
                    this.scaleTiming(params);
                    break;

                case 'reverse':
                case 'reversekeyframes':
                    this.reverse(params);
                    break;

                case 'copykeys':
                case 'copykeyframes':
                    this.copyKeys(params);
                    break;

                case 'pastekeys':
                case 'pastekeyframes':
                    this.pasteKeys(params);
                    break;

                case 'copy':
                case 'copyanimation':
                    this.copyAnimation(params);
                    break;

                case 'copyeffects':
                case 'copyfx':
                    this.copyEffects(params);
                    break;

                case 'pasteeffects':
                case 'pastefx':
                    this.pasteEffects(params);
                    break;

                case 'separatedimensions':
                case 'separate':
                    this.separateDimensions(params);
                    break;

                default:
                    var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
                    if (notifications) {
                        notifications.warn('Unknown keyframe action: ' + action);
                    }
                    break;
            }
        },

        deleteKeys: function (params) {
            this.dispatchBridge('keyframes.deleteKeyframes', params || {});
        },

        resetKeys: function (params) {
            this.dispatchBridge('keyframes.resetKeyframes', params || {});
        },

        /**
         * Normalize animation timing across layer duration
         * @param {Object} [params={}]
         */
        normalize: function (params) {
            this.dispatchBridge('keyframes.normalize', params || {});
        },

        /**
         * Nudge selected keyframes by frame amount
         * @param {Object} params
         */
        nudge: function (params) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var frames = (params && params.frames !== undefined) ? Number(params.frames) : 1;

            if (isNaN(frames) || frames === 0) {
                if (notifications) notifications.error('Enter a valid non-zero frame amount to nudge.');
                return;
            }

            this.dispatchBridge('keyframes.nudge', { frames: frames });
        },

        /**
         * Scale selected keyframes in time
         * @param {Object} params
         */
        scaleTiming: function (params) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var pct = (params && params.percent !== undefined) ? Number(params.percent) : 100;

            if (isNaN(pct) || pct <= 0) {
                if (notifications) notifications.error('Scale percentage must be greater than 0%.');
                return;
            }

            this.dispatchBridge('keyframes.scaleTiming', { percent: pct, factor: pct / 100 });
        },

        /**
         * Reverse selected keyframes
         * @param {Object} [params={}]
         */
        reverse: function (params) {
            this.dispatchBridge('keyframes.reverse', params || {});
        },

        /**
         * Copy selected keyframes
         * @param {Object} [params={}]
         */
        copyKeys: function (params) {
            this.dispatchBridge('keyframes.copyKeys', params || {});
        },

        /**
         * Paste keyframes relative to playhead
         * @param {Object} [params={}]
         */
        pasteKeys: function (params) {
            this.dispatchBridge('keyframes.pasteKeys', params || {});
        },

        /**
         * Copy layer animation from 1st selected layer to remaining selected layers
         * @param {Object} [params={}]
         */
        copyAnimation: function (params) {
            var copyPos = (params && params.copyPosition !== undefined) ? Boolean(params.copyPosition) : true;
            this.dispatchBridge('animation.copy', { copyPosition: copyPos });
        },

        /**
         * Fit keys: bring keyframes extending outside layer In/Out points inside duration
         * while preserving relative spacing, easing, and tangents.
         * @param {Object} [params={}]
         */
        fitKeyframes: function (params) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication interface unavailable.');
                return;
            }
            bridge.call('keyframes.fitKeyframes', params || {}, function (response) {
                if (!notifications) return;
                if (response && response.success) {
                    notifications.success(response.message || 'Keyframes fitted to layer.');
                } else if (response && response.warning) {
                    (notifications.warn || notifications.warning).call(notifications, response.message || 'No keyframes found.');
                } else {
                    notifications.error((response && response.message) ? response.message : 'Failed to fit keyframes.');
                }
            });
        },

        /**
         * Set keys: normalize existing animation across layer inPoint/outPoint without duplication
         * or create initial keys if none exist.
         * @param {Object} [params={}]
         */
        setKeyframes: function (params) {
            if (this._isSettingKeys) return;
            this._isSettingKeys = true;
            var self = this;
            this.dispatchBridge('keyframes.setKeyframes', params || {}, function () {
                self._isSettingKeys = false;
            });
        },

        /**
         * Copy effects + keyframes from active layer
         * @param {Object} [params={}]
         */
        copyEffects: function (params) {
            var self = this;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication interface unavailable.');
                return;
            }
            bridge.call('keyframes.copyEffects', params || {}, function (response) {
                if (response && response.success) {
                    if (response.data && response.data.effectClipboard) {
                        self.effectClipboard = response.data.effectClipboard;
                        if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Animation) {
                            global.SenseyFlow.Modules.Animation.effectClipboard = response.data.effectClipboard;
                        }
                    }
                    if (notifications) {
                        var count = (response.data && response.data.effectCount !== undefined) ? response.data.effectCount : 0;
                        notifications.success(response.message || ('Copied ' + count + ' effects.'));
                    }
                } else if (response && response.warning) {
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to copy effects.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Paste effects + keyframes to target layers
         * @param {Object} [params={}]
         */
        pasteEffects: function (params) {
            var self = this;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication interface unavailable.');
                return;
            }
            var payload = Object.assign({}, params || {});
            var clip = self.effectClipboard || (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Animation && global.SenseyFlow.Modules.Animation.effectClipboard);
            if (clip) {
                payload.effectClipboard = clip;
            }
            bridge.call('keyframes.pasteEffects', payload, function (response) {
                if (response && response.success) {
                    var skipped = (response.data && response.data.skipped) ? response.data.skipped : [];
                    if (skipped.length > 0) {
                        if (notifications) {
                            notifications.warn('Effect unavailable — skipped: ' + skipped.join(', '));
                        }
                    } else if (notifications) {
                        notifications.success(response.message || 'Effects pasted.');
                    }
                } else if (response && response.warning) {
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to paste effects.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Separate dimensions for Position properties
         * @param {Object} [params={}]
         */
        separateDimensions: function (params) {
            this.dispatchBridge('keyframes.separateDimensions', params || {});
        },

        /**
         * Centralized bridge execution helper
         * @param {string} command 
         * @param {Object} payload 
         * @param {Function} [callback]
         */
        dispatchBridge: function (command, payload, callback) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (!bridge) {
                if (notifications) {
                    notifications.error('Bridge communication interface unavailable.');
                }
                if (typeof callback === 'function') callback({ success: false, message: 'Bridge unavailable.' });
                return;
            }

            bridge.call(command, payload, function (response) {
                if (typeof callback === 'function') {
                    try { callback(response); } catch (cbErr) {}
                }
                if (response && response.success) {
                    if (notifications) {
                        notifications.success(response.message || 'Keyframe operation completed.');
                    }
                } else if (response && response.warning) {
                    if (notifications) {
                        notifications.warn(response.message);
                    }
                } else {
                    var errMsg = (response && response.message) ? response.message : 'Operation failed.';
                    if (notifications) {
                        notifications.error(errMsg);
                    }
                }
            });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Keyframes = Keyframes;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Keyframes;
    }
})(typeof window !== 'undefined' ? window : this);
