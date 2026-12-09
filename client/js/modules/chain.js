/**
 * SenseyFlow Frontend Module - Chain Rig System
 * @namespace SenseyFlow.Modules.Chain
 * 
 * SENSEIFLOW v1.0 — PROCEDURAL CHAIN RIGGING MODULE
 * Manages UI controls and bridge execution for the Chain Rig System:
 * - Center Scale, Side Scale, Falloff, Spread, Direction, Strength, Center Influence
 * - Direction modes: Both (center outward), Left (left-to-right), Right (right-to-left)
 * - Dispatches 'chain.create' to ExtendScript host
 */

(function (global) {
    'use strict';

    var Chain = {
        id: 'chain',
        name: 'Chain Rig',
        version: '1.0.0',
        isLoaded: false,
        activeDirection: 1, // 1: Both, 2: Left, 3: Right

        /**
         * Initialize Chain module and bind UI events
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('chain', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindUIEvents();
        },

        /**
         * Bind sliders, directional buttons and create action
         */
        bindUIEvents: function () {
            var self = this;

            // 1. Direction buttons
            var btnBoth = document.getElementById('btn-chain-dir-both');
            var btnLeft = document.getElementById('btn-chain-dir-left');
            var btnRight = document.getElementById('btn-chain-dir-right');

            function setDirection(dir) {
                self.activeDirection = dir;
                if (btnBoth) btnBoth.classList.toggle('active', dir === 1);
                if (btnLeft) btnLeft.classList.toggle('active', dir === 2);
                if (btnRight) btnRight.classList.toggle('active', dir === 3);
            }

            if (btnBoth) btnBoth.addEventListener('click', function () { setDirection(1); });
            if (btnLeft) btnLeft.addEventListener('click', function () { setDirection(2); });
            if (btnRight) btnRight.addEventListener('click', function () { setDirection(3); });

            // 2. Slider - Value label syncing helper
            function syncSlider(sliderId, valId, suffix) {
                var slider = document.getElementById(sliderId);
                var valEl = document.getElementById(valId);
                if (slider && valEl) {
                    slider.addEventListener('input', function () {
                        valEl.textContent = slider.value + (suffix || '');
                    });
                }
            }

            syncSlider('chain-center-scale-slider', 'chain-center-scale-val', '%');
            syncSlider('chain-side-scale-slider', 'chain-side-scale-val', '%');
            syncSlider('chain-falloff-slider', 'chain-falloff-val', '');
            syncSlider('chain-strength-slider', 'chain-strength-val', '%');

            // 3. Create Button
            var btnCreate = document.getElementById('btn-chain-create');
            if (btnCreate) {
                btnCreate.addEventListener('click', function () {
                    self.createChain();
                });
            }
        },

        /**
         * Collect parameters from UI controls
         * @returns {Object}
         */
        getParams: function () {
            var centerSlider = document.getElementById('chain-center-scale-slider');
            var sideSlider = document.getElementById('chain-side-scale-slider');
            var falloffSlider = document.getElementById('chain-falloff-slider');
            var spreadInp = document.getElementById('chain-spread');
            var strengthSlider = document.getElementById('chain-strength-slider');
            var centerInfInp = document.getElementById('chain-center-inf');

            var centerScale = centerSlider ? parseFloat(centerSlider.value) : 150;
            var sideScale = sideSlider ? parseFloat(sideSlider.value) : 70;
            var falloff = falloffSlider ? parseFloat(falloffSlider.value) : 50;
            var spread = spreadInp ? parseFloat(spreadInp.value) : 1.0;
            var strength = strengthSlider ? parseFloat(strengthSlider.value) : 100;
            var centerInf = centerInfInp ? parseFloat(centerInfInp.value) : 100;

            return {
                centerScale: isNaN(centerScale) ? 150 : centerScale,
                sideScale: isNaN(sideScale) ? 70 : sideScale,
                falloff: isNaN(falloff) ? 50 : falloff,
                spread: (isNaN(spread) || spread <= 0) ? 1.0 : spread,
                direction: this.activeDirection || 1,
                strength: isNaN(strength) ? 100 : strength,
                centerInfluence: isNaN(centerInf) ? 100 : centerInf
            };
        },

        /**
         * Create Chain Rig in AE
         * @param {Object} [options]
         * @returns {Promise<Object>}
         */
        createChain: function (options) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow && global.SenseyFlow.Notifications;
            var params = Object.assign({}, this.getParams(), options || {});

            if (!bridge) {
                if (notif) notif.error('Bridge unavailable.');
                return Promise.resolve({ success: false });
            }

            return bridge.execute('chain.create', params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message || 'Chain Rig created.');
                    } else {
                        if (notif) notif.warning(res ? res.message : 'Failed to create Chain Rig.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notif) notif.error('Chain error: ' + (err.message || String(err)));
                    return { success: false, message: err.message };
                });
        },

        /**
         * Handle UI action routing
         */
        handleUIAction: function (action, payload) {
            switch (action) {
                case 'create':
                case 'createchain':
                default:
                    this.createChain(payload);
                    break;
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Chain = Chain;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Chain;
    }
})(typeof window !== 'undefined' ? window : this);
