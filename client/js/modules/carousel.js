/**
 * SenseyFlow Frontend Module - Carousel System (2D & 3D)
 * @namespace SenseyFlow.Modules.Carousel
 * 
 * SENSEIFLOW v1.0 — CAROUSEL SYSTEM
 * Independent feature specifically for ordered carousel arrangements:
 * - 2D Horizontal Carousel
 * - 2D Vertical Carousel
 * - 3D Circular Carousel
 * - Master Null: SF Carousel Controller placed at the TRUE VISUAL CENTER of selected layers
 * - Symmetrically arranges layers around the controller
 * - Procedural expression-driven animation via 'Carousel Progress'
 * - Completely decoupled from Null Reactor and Shape Arrangements
 */

(function (global) {
    'use strict';

    var Carousel = {
        id: 'carousel',
        name: 'Carousel System',
        version: '1.0.0',
        isLoaded: false,
        activeMode: '2D_H', // '2D_H' | '2D_V' | '3D'

        /**
         * Initialize Carousel module and bind UI controls
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('carousel', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindUIEvents();
        },

        /**
         * Bind UI events for mode switching, parameter sliders, and action buttons
         */
        bindUIEvents: function () {
            var self = this;

            // 1. Mode Toggle Buttons: [2D H] [2D V] [3D]
            // 0. Auto / Manual Mode Switch
            var btnAuto = document.getElementById('btn-carousel-mode-auto');
            var btnManual = document.getElementById('btn-carousel-mode-manual');
            var viewAuto = document.getElementById('carousel-view-auto');
            var viewManual = document.getElementById('carousel-view-manual');

            function setCarouselViewMode(mode) {
                if (btnAuto) btnAuto.classList.toggle('active', mode === 'auto');
                if (btnManual) btnManual.classList.toggle('active', mode === 'manual');
                if (viewAuto) viewAuto.style.display = (mode === 'auto') ? '' : 'none';
                if (viewManual) viewManual.style.display = (mode === 'manual') ? '' : 'none';
            }

            if (btnAuto) btnAuto.addEventListener('click', function () { setCarouselViewMode('auto'); });
            if (btnManual) btnManual.addEventListener('click', function () { setCarouselViewMode('manual'); });

            // 1. Mode Toggle Buttons: [2D H] [2D V] [3D]
            var btnMode2DH = document.getElementById('btn-mode-2dh');
            var btnMode2DV = document.getElementById('btn-mode-2dv');
            var btnMode3D = document.getElementById('btn-mode-3d');

            function setMode(mode) {
                self.activeMode = mode;
                if (btnMode2DH) btnMode2DH.classList.toggle('active', mode === '2D_H');
                if (btnMode2DV) btnMode2DV.classList.toggle('active', mode === '2D_V');
                if (btnMode3D) btnMode3D.classList.toggle('active', mode === '3D');

                // Adjust default hint values based on mode
                var spInp = document.getElementById('carousel-spacing');
                if (spInp) {
                    if (mode === '3D' && spInp.value === '120') {
                        spInp.value = '72';
                    } else if ((mode === '2D_H' || mode === '2D_V') && spInp.value === '72') {
                        spInp.value = '120';
                    }
                }
            }

            if (btnMode2DH) {
                btnMode2DH.addEventListener('click', function () { setMode('2D_H'); });
            }
            if (btnMode2DV) {
                btnMode2DV.addEventListener('click', function () { setMode('2D_V'); });
            }
            if (btnMode3D) {
                btnMode3D.addEventListener('click', function () { setMode('3D'); });
            }

            // 2. Action Button: CREATE CAROUSEL (Auto)
            var btnCreate = document.getElementById('btn-carousel-create');
            if (btnCreate) {
                btnCreate.addEventListener('click', function () {
                    self.createCarousel();
                });
            }

            // 2b. Action Button: CREATE CAROUSEL (Manual)
            var btnManualCreate = document.getElementById('btn-carousel-manual-create');
            if (btnManualCreate) {
                btnManualCreate.addEventListener('click', function () {
                    var cb3D = document.getElementById('carousel-manual-3d');
                    var selAxis = document.getElementById('carousel-manual-axis');
                    var radInp = document.getElementById('carousel-manual-radius');
                    var spInp = document.getElementById('carousel-manual-spacing');

                    var is3D = cb3D ? Boolean(cb3D.checked) : true;
                    var axis = selAxis ? selAxis.value : 'Y';
                    var radius = radInp ? (parseFloat(radInp.value) || 500) : 500;
                    var spacing = spInp ? (parseFloat(spInp.value) || 120) : 120;

                    self.createCarousel({
                        is3D: is3D,
                        axis: axis,
                        radius: radius,
                        spacing: spacing
                    });
                });
            }

            // 3. Progress Slider & Input Dual-Sync
            var progSlider = document.getElementById('carousel-progress-slider');
            var progInput = document.getElementById('carousel-progress');
            if (progSlider && progInput) {
                progSlider.addEventListener('input', function () {
                    progInput.value = progSlider.value;
                    self.liveUpdateProgress(parseFloat(progSlider.value));
                });
                progInput.addEventListener('change', function () {
                    progSlider.value = progInput.value;
                    self.liveUpdateProgress(parseFloat(progInput.value));
                });
            }

            // 4. Legacy button fallbacks
            var btnLegacy2D = document.getElementById('btn-create-carousel-2d');
            if (btnLegacy2D) {
                btnLegacy2D.addEventListener('click', function () {
                    self.createCarousel2D();
                });
            }

            var btnLegacy3D = document.getElementById('btn-create-carousel-3d');
            if (btnLegacy3D) {
                btnLegacy3D.addEventListener('click', function () {
                    self.createCarousel3D();
                });
            }

            var btnLegacyUpdate = document.getElementById('btn-update-carousel');
            if (btnLegacyUpdate) {
                btnLegacyUpdate.addEventListener('click', function () {
                    self.updateCarousel();
                });
            }
        },

        /**
         * Collect form parameters from UI
         * @returns {Object}
         */
        getParams: function () {
            var progInp = document.getElementById('carousel-progress');
            var spInp = document.getElementById('carousel-spacing');
            var radInp = document.getElementById('carousel-radius');

            var progress = progInp ? parseFloat(progInp.value) : 0;
            if (isNaN(progress)) progress = 0;

            var spacing = spInp ? parseFloat(spInp.value) : (this.activeMode === '3D' ? 72 : 120);
            if (isNaN(spacing) || spacing <= 0) spacing = (this.activeMode === '3D' ? 72 : 120);

            var radius = radInp ? parseFloat(radInp.value) : 500;
            if (isNaN(radius) || radius <= 0) radius = 500;

            return {
                mode: this.activeMode,
                is3D: (this.activeMode === '3D'),
                axis: (this.activeMode === '2D_V' ? 'vertical' : (this.activeMode === '3D' ? 'Y' : 'horizontal')),
                progress: progress,
                spacing: spacing,
                radius: radius
            };
        },

        /**
         * Create Carousel based on active mode (2D H, 2D V, or 3D)
         */
        createCarousel: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;
            var params = Object.assign({}, this.getParams(), options || {});

            if (!bridge) return;

            var cmd = params.is3D ? 'carousel.create3D' : 'carousel.create2D';
            bridge.execute(cmd, params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                        var statusPill = document.getElementById('carousel-status-pill');
                        if (statusPill && res.data && res.data.controller) {
                            statusPill.textContent = res.data.controller;
                        }
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to create Carousel.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Live update Progress on the Master Null
         * Throttled to avoid overwhelming ExtendScript
         */
        liveUpdateProgress: function (val) {
            var bridge = global.SenseyFlow.Bridge;
            if (!bridge) return;
            if (this._progTimer) clearTimeout(this._progTimer);

            this._progTimer = setTimeout(function () {
                bridge.execute('carousel.update', { progress: val }).catch(function () {});
            }, 50);
        },

        /**
         * Create 2D Carousel (Backward compatibility & direct method)
         */
        createCarousel2D: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;
            var params = Object.assign({}, this.getParams(), { is3D: false }, options || {});

            if (!bridge) return;

            bridge.execute('carousel.create2D', params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to create 2D Carousel.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Create 3D Carousel (Backward compatibility & direct method)
         */
        createCarousel3D: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;
            var params = Object.assign({}, this.getParams(), { is3D: true }, options || {});

            if (!bridge) return;

            bridge.execute('carousel.create3D', params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to create 3D Carousel.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Update Carousel parameters on Master Null
         */
        updateCarousel: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;
            var params = Object.assign({}, this.getParams(), options || {});

            if (!bridge) return;

            bridge.execute('carousel.update', params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to update Carousel.');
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
                case 'createCarousel':
                    this.createCarousel(payload);
                    break;
                case 'create2D':
                case 'createCarousel2D':
                    this.createCarousel2D(payload);
                    break;
                case 'create3D':
                case 'createCarousel3D':
                    this.createCarousel3D(payload);
                    break;
                case 'update':
                case 'updateCarousel':
                    this.updateCarousel(payload);
                    break;
                default:
                    this.createCarousel(payload);
                    break;
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Carousel = Carousel;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Carousel;
    }
})(typeof window !== 'undefined' ? window : this);
