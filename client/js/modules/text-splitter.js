/**
 * SenseyFlow Frontend Module - Text Splitter
 * @namespace SenseyFlow.Modules.TextSplitter
 * 
 * Splits Text Layers into independent word or letter layers with zero visual jumping.
 */
(function (global) {
    'use strict';

    var TextSplitter = {
        id: 'textSplitter',
        name: 'Text Splitter',
        version: '1.0.0',
        isLoaded: false,
        currentMode: 'word', // 'word' | 'letter'

        /**
         * Initialize module and bind with UI router
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            try {
                if (typeof localStorage !== 'undefined') {
                    var saved = localStorage.getItem('sf_text_split_mode');
                    if (saved === 'letter' || saved === 'word') {
                        this.currentMode = saved;
                    }
                }
            } catch (e) {}

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('textSplitter', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindModeButtons();
        },

        /**
         * Set the current splitting mode and reflect in UI
         * @param {'word'|'letter'} mode
         */
        setMode: function (mode) {
            var m = (String(mode || '').toLowerCase() === 'letter') ? 'letter' : 'word';
            this.currentMode = m;
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem('sf_text_split_mode', m);
                }
            } catch (e) {}

            var modeBtns = document.querySelectorAll('[data-text-mode]');
            modeBtns.forEach(function (btn) {
                if (btn.getAttribute('data-text-mode') === m) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
        },

        /**
         * Bind Word / Letter toggle buttons
         */
        bindModeButtons: function () {
            var self = this;
            var modeBtns = document.querySelectorAll('[data-text-mode]');
            modeBtns.forEach(function (btn) {
                if (btn._hasModeListener) return;
                btn._hasModeListener = true;
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    var mode = btn.getAttribute('data-text-mode') || 'word';
                    self.setMode(mode);
                });
            });
            this.setMode(this.currentMode);
        },

        /**
         * Route and handle action from UI
         * @param {string} action
         * @param {Object} [payload]
         */
        handleUIAction: function (action, payload) {
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

            if (cleanAction === 'word' || cleanAction === 'splitword') {
                this.setMode('word');
                return this.split('word');
            }

            if (cleanAction === 'letter' || cleanAction === 'splitletter') {
                this.setMode('letter');
                return this.split('letter');
            }

            if (cleanAction === 'setmode') {
                var m = (payload && payload.mode) || 'word';
                this.setMode(m);
                return;
            }

            // Main "Split Text" action executes the currently selected mode
            var mode = (payload && payload.mode) || this.currentMode || 'word';
            return this.split(mode);
        },

        /**
         * Direct split text helper routing through split
         * @param {'word'|'letter'} [mode]
         */
        splitText: function (mode) {
            return this.split(mode || this.currentMode || 'word');
        },

        /**
         * Direct split word helper
         */
        splitWord: function () {
            this.setMode('word');
            return this.split('word');
        },

        /**
         * Direct split letter helper
         */
        splitLetter: function () {
            this.setMode('letter');
            return this.split('letter');
        },

        /**
         * Split text via host bridge
         * @param {'word'|'letter'} [mode]
         */
        split: function (mode) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var splitMode = mode || this.currentMode || 'word';

            if (!bridge) {
                if (notifications) notifications.error('Host bridge communication unavailable.');
                return Promise.resolve({ success: false });
            }

            return bridge.call('textSplitter.split', { mode: splitMode })
                .then(function (res) {
                    if (!notifications) return res;
                    if (res && res.success) {
                        notifications.success(res.message || 'Text split into layers.');
                    } else if (res && res.warning) {
                        (notifications.warn || notifications.warning).call(notifications, res.message);
                    } else {
                        notifications.error((res && res.message) ? res.message : 'Failed to split text.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Text Splitter error: ' + (err.message || String(err)));
                    }
                });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.TextSplitter = TextSplitter;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = TextSplitter;
    }
})(typeof window !== 'undefined' ? window : this);
