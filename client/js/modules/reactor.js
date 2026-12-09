/**
 * SenseyFlow Frontend Module - Null Reactor
 * @namespace SenseyFlow.Modules.Reactor
 * 
 * SENSEIFLOW v1.0 — NULL REACTOR SYSTEM
 * Independent proximity & influence engine:
 * - Does NOT rearrange layers into carousels or shapes
 * - Preserves existing positions, anchors, rotations, and animations
 * - Positions ONE Master Reactor Null at the TRUE VISUAL CENTER of the selected layers
 * - Slider Controls on Reactor Null:
 *     1. React Amount (0 - 100)
 *     2. Falloff (1 - 100)
 *     3. Radius (50 - 2000)
 *     4. Scale Influence (0 - 200%)
 *     5. Opacity Influence (0 - 100%)
 *     6. Position Influence (0 - 100%)
 *     7. Rotation Influence (0 - 360°)
 * - 2D & 3D Euclidean distance calculations
 * - Safe non-destructive expression bindings
 */

(function (global) {
    'use strict';

    var Reactor = {
        id: 'reactor',
        name: 'Null Reactor',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize Null Reactor module and bind UI controls
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('reactor', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindUIEvents();
        },

        /**
         * Bind UI elements
         */
        bindUIEvents: function () {
            var self = this;

            // 1. React Amount Slider Live Readout
            var reactSlider = document.getElementById('reactor-react-slider') || document.getElementById('reactor-influence');
            var reactVal = document.getElementById('reactor-react-val') || document.getElementById('reactor-influence-val');
            if (reactSlider && reactVal) {
                reactSlider.addEventListener('input', function () {
                    reactVal.textContent = reactSlider.value + '%';
                });
            }

            // 2. Falloff Slider Live Readout
            var falloffSlider = document.getElementById('reactor-falloff-slider');
            var falloffVal = document.getElementById('reactor-falloff-val');
            if (falloffSlider && falloffVal) {
                falloffSlider.addEventListener('input', function () {
                    falloffVal.textContent = falloffSlider.value;
                });
            }

            // 3. Create Reactor button
            var btnCreate = document.getElementById('btn-reactor-create') || document.getElementById('btn-create-reactor');
            if (btnCreate) {
                btnCreate.addEventListener('click', function () {
                    self.createReactor();
                });
            }
        },

        /**
         * Collect reactor parameters from UI
         * @returns {Object}
         */
        getParams: function () {
            var posCheck = document.getElementById('reactor-check-pos') || document.getElementById('reactor-pos');
            var scaleCheck = document.getElementById('reactor-check-scale') || document.getElementById('reactor-scale');
            var rotCheck = document.getElementById('reactor-check-rot') || document.getElementById('reactor-rot');
            var opCheck = document.getElementById('reactor-check-opacity') || document.getElementById('reactor-opacity');

            var reactSlider = document.getElementById('reactor-react-slider') || document.getElementById('reactor-influence');
            var falloffSlider = document.getElementById('reactor-falloff-slider');
            var radInp = document.getElementById('reactor-radius');

            var reactAmount = reactSlider ? parseFloat(reactSlider.value) : 100;
            if (isNaN(reactAmount)) reactAmount = 100;

            var falloff = falloffSlider ? parseFloat(falloffSlider.value) : 50;
            if (isNaN(falloff)) falloff = 50;

            var radius = radInp ? parseFloat(radInp.value) : 500;
            if (isNaN(radius) || radius <= 0) radius = 500;

            return {
                pos: posCheck ? posCheck.checked : true,
                scale: scaleCheck ? scaleCheck.checked : true,
                rot: rotCheck ? rotCheck.checked : true,
                opacity: opCheck ? opCheck.checked : true,
                influence: reactAmount,
                reactAmount: reactAmount,
                falloff: falloff,
                radius: radius,
                scaleInfluence: 20,
                opacityInfluence: 50,
                positionInfluence: 50,
                rotationInfluence: 45
            };
        },

        /**
         * Create Null Reactor
         */
        createReactor: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;

            var params = Object.assign(this.getParams(), options || {});

            if (!bridge) return;

            bridge.execute('reactor.create', params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) {
                            if (res.data && res.data.layersWithParents && res.data.layersWithParents.length > 0) {
                                notif.warning(res.message);
                            } else {
                                notif.success(res.message);
                            }
                        }
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to create Null Reactor.');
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
                case 'create':
                case 'createReactor':
                    this.createReactor(payload);
                    break;
                default:
                    this.createReactor(payload);
                    break;
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Reactor = Reactor;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Reactor;
    }
})(typeof window !== 'undefined' ? window : this);
