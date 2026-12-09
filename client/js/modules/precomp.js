/**
 * SenseyFlow Frontend Module - Precomp Tools
 * @namespace SenseyFlow.Modules.Precomp
 * 
 * STEP 6: Complete After Effects precomp workflow tools:
 * 1. Normal Precomp
 * 2. Separate Precomp
 * 3. Duplicate Precomp
 * 4. Unprecomp
 */
(function (global) {
    'use strict';

    var Precomp = {
        id: 'precomp',
        name: 'Precomp Tools',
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
                global.SenseyFlow.UI.registerFeature('precomp', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Collect configuration options from Precomp UI controls
         * @returns {{name: string}}
         */
        getUIParams: function () {
            var nameInput = document.getElementById('precomp-name');
            var rawName = nameInput ? nameInput.value : '';
            var cbPos = document.getElementById('precomp-preserve-pos');
            var cbDur = document.getElementById('precomp-preserve-dur');

            return {
                name: rawName ? rawName.trim() : '',
                preservePosition: cbPos ? Boolean(cbPos.checked) : true,
                preserveDuration: cbDur ? Boolean(cbDur.checked) : true
            };
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier
         * @param {Object} [payload={}] Optional parameters
         */
        handleUIAction: function (action, payload) {
            var params = Object.assign({}, this.getUIParams(), payload || {});
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

            switch (cleanAction) {
                case 'precomp':
                case 'normal':
                case 'precompose':
                    this.precompNormal(params);
                    break;

                case 'separate':
                case 'separateprecomp':
                    this.precompSeparate(params);
                    break;

                case 'duplicate':
                case 'duplicateprecomp':
                case 'deepduplicate':
                    this.precompDuplicate(params);
                    break;

                case 'unprecomp':
                case 'extract':
                    this.unprecomp(params);
                    break;

                default:
                    console.warn('[SenseyFlow.Precomp] Unknown action:', action);
                    break;
            }
        },

        /**
         * Send precomp command to host bridge
         * @param {string} actionName 
         * @param {Object} [params={}] 
         * @returns {Promise<Object>}
         */
        _callPrecomp: function (actionName, params) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            var mergedParams = Object.assign({}, this.getUIParams(), params || {});
            var command = 'precomp.' + actionName;

            return bridge.call(command, mergedParams)
                .then(function (res) {
                    if (!notifications) return res;

                    if (res && res.success) {
                        notifications.success(res.message || (actionName + ' completed.'));

                        // Clear custom name input if precomp succeeded
                        var nameInput = document.getElementById('precomp-name');
                        if (nameInput && (actionName === 'normal' || actionName === 'precomp')) {
                            nameInput.value = '';
                        }
                    } else if (res && res.message) {
                        notifications.warning(res.message);
                    } else {
                        notifications.error('Precomp operation failed.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Precomp error: ' + (err.message || String(err)));
                    }
                    return { success: false, message: err.message };
                });
        },

        // Shorthand methods
        precompNormal: function (params) { return this._callPrecomp('normal', params); },
        precompSeparate: function (params) { return this._callPrecomp('separate', params); },
        precompDuplicate: function (params) { return this._callPrecomp('duplicate', params); },
        unprecomp: function (params) { return this._callPrecomp('unprecomp', params); }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Precomp = Precomp;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Precomp;
    }
})(typeof window !== 'undefined' ? window : this);
