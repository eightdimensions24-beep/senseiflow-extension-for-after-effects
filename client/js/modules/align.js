/**
 * SenseyFlow Frontend Module - Align Layer Tools
 * @namespace SenseyFlow.Modules.Align
 * 
 * Real After Effects composition and selection-relative alignment via the ExtendScript bridge.
 * Supports aligning layers to comp or selection edges and centers, plus horizontal & vertical distribution.
 */
(function (global) {
    'use strict';

    var Align = {
        id: 'align',
        name: 'Align Layer',
        version: '1.1.0',
        isLoaded: false,
        currentTarget: 'comp', // 'comp' | 'selection'

        /**
         * Initialize module and bind with UI action router and target toggles
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('align', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindTargetSelector();
            this.bindAlignButtons();
        },

        /**
         * Bind UI buttons for switching between Composition and Selection alignment
         */
        bindTargetSelector: function () {
            var self = this;
            var targetBtns = document.querySelectorAll('[data-align-target]');
            targetBtns.forEach(function (btn) {
                if (btn._hasTargetSelectorListener || btn._hasPillListener) return;
                btn._hasTargetSelectorListener = true;
                btn.addEventListener('click', function () {
                    targetBtns.forEach(function (b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                    self.currentTarget = btn.getAttribute('data-align-target') || 'comp';
                });
            });
        },

        /**
         * Bind UI buttons for alignment selection active state
         */
        bindAlignButtons: function () {
            var alignBtns = document.querySelectorAll('.sf-align-btn');
            alignBtns.forEach(function (btn) {
                if (btn._hasAlignBtnListener) return;
                btn._hasAlignBtnListener = true;
                btn.addEventListener('click', function () {
                    alignBtns.forEach(function (b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                });
            });
        },

        /**
         * Set visual active state on matching align button
         * @param {string} alignType
         */
        setActiveButton: function (alignType) {
            if (!alignType) return;
            var alignBtns = document.querySelectorAll('.sf-align-btn');
            alignBtns.forEach(function (b) {
                var p = b.getAttribute('data-param') || b.getAttribute('data-action');
                if (p === alignType) {
                    alignBtns.forEach(function (btn) { btn.classList.remove('active'); });
                    b.classList.add('active');
                }
            });
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier (e.g. "alignTop", "alignLeft", "distributeH")
         * @param {Object} [payload={}] Contains optional params
         */
        handleUIAction: function (action, payload) {
            var alignType = (payload && payload.param) || action;
            var target = (payload && payload.target) || this.currentTarget;
            this.setActiveButton(alignType);
            this.align(alignType, target);
        },

        /**
         * Execute alignment or distribution relative to comp or selection
         * @param {string} alignType 'top' | 'verticalCenter' | 'bottom' | 'left' | 'horizontalCenter' | 'right' | 'distributeH' | 'distributeV'
         * @param {string} [targetMode] 'comp' | 'selection'
         * @returns {Promise<Object>} Host response
         */
        align: function (alignType, targetMode) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var mode = targetMode || this.currentTarget || 'comp';

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            return bridge.call('align.set', { align: alignType, target: mode })
                .then(function (res) {
                    if (!notifications) return res;

                    if (res && res.success) {
                        notifications.success(res.message || 'Layers aligned.');
                    } else if (res && res.message) {
                        try {
                            if (typeof notifications.warn === 'function') {
                                notifications.warn(res.message);
                            } else {
                                notifications.warning(res.message);
                            }
                        } catch (e) {
                            notifications.warning(res.message);
                        }
                    } else {
                        notifications.error('Failed to align layers.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Alignment error: ' + (err.message || String(err)));
                    }
                    return { success: false, message: err.message };
                });
        },

        // Shorthand helpers
        top: function () { return this.align('top'); },
        verticalCenter: function () { return this.align('verticalCenter'); },
        bottom: function () { return this.align('bottom'); },
        left: function () { return this.align('left'); },
        horizontalCenter: function () { return this.align('horizontalCenter'); },
        right: function () { return this.align('right'); },
        topLeft: function () { return this.align('topLeft'); },
        topRight: function () { return this.align('topRight'); },
        bottomLeft: function () { return this.align('bottomLeft'); },
        bottomRight: function () { return this.align('bottomRight'); },
        bothCenter: function () { return this.align('bothCenter'); },
        distribute: function () { return this.align('distribute'); },
        distributeH: function () { return this.align('distributeHorizontal'); },
        distributeV: function () { return this.align('distributeVertical'); }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Align = Align;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Align;
    }
})(typeof window !== 'undefined' ? window : this);
