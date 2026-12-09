/**
 * SenseyFlow Frontend Module - Layer Arrangements / Shapes Engine
 * @namespace SenseyFlow.Modules.Arrangements
 * 
 * SENSEIFLOW v1.0 — LAYER ARRANGEMENTS / SHAPES SYSTEM
 * Independent geometric layout engine:
 * - Arranges layers into geometric structures:
 *     1. Circle (2D circular equidistant radial distribution)
 *     2. Cylinder (3D cylindrical ring / column)
 *     3. Grid (2D balanced rows and columns)
 *     4. Arc (2D curved fan / arc layout)
 * - Master Null: SF Layout Controller placed at the TRUE VISUAL CENTER of selected layers
 * - Procedural expression-driven control (Radius, Spacing, Rotation, Progress)
 * - Completely decoupled from Carousel and Null Reactor systems
 */

(function (global) {
    'use strict';

    var Arrangements = {
        id: 'arrangements',
        name: 'Layer Arrangements',
        version: '1.0.0',
        isLoaded: false,
        activeShape: 'circle', // 'circle' | 'cylinder' | 'grid' | 'arc'

        /**
         * Initialize Arrangements module and bind UI controls
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('arrangements', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
                global.SenseyFlow.UI.registerFeature('layout', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindUIEvents();
        },

        /**
         * Bind UI events for shape selection and arrangement actions
         */
        bindUIEvents: function () {
            var self = this;

            // 0. Mode Switch (AUTO vs MANUAL)
            var btnAuto = document.getElementById('btn-arrange-mode-auto');
            var btnManual = document.getElementById('btn-arrange-mode-manual');
            var viewAuto = document.getElementById('arrange-view-auto');
            var viewManual = document.getElementById('arrange-view-manual');

            function setMode(mode) {
                self.mode = mode;
                if (btnAuto) btnAuto.classList.toggle('active', mode === 'auto');
                if (btnManual) btnManual.classList.toggle('active', mode === 'manual');
                if (viewAuto) viewAuto.style.display = (mode === 'auto') ? '' : 'none';
                if (viewManual) viewManual.style.display = (mode === 'manual') ? '' : 'none';
            }

            if (btnAuto) btnAuto.addEventListener('click', function () { setMode('auto'); });
            if (btnManual) btnManual.addEventListener('click', function () { setMode('manual'); });

            // 1. Shape Selection Buttons
            var btnCircle = document.getElementById('btn-shape-circle');
            var btnSquare = document.getElementById('btn-shape-square');
            var btnRect = document.getElementById('btn-shape-rectangle');
            var btnEllipse = document.getElementById('btn-shape-ellipse');
            var btnLine = document.getElementById('btn-shape-line');
            var btnCylinder = document.getElementById('btn-shape-cylinder');
            var btnGrid = document.getElementById('btn-shape-grid');
            var btnArc = document.getElementById('btn-shape-arc');

            function setShape(shape) {
                self.activeShape = shape;
                if (btnCircle) btnCircle.classList.toggle('active', shape === 'circle');
                if (btnSquare) btnSquare.classList.toggle('active', shape === 'square');
                if (btnRect) btnRect.classList.toggle('active', shape === 'rectangle');
                if (btnEllipse) btnEllipse.classList.toggle('active', shape === 'ellipse');
                if (btnLine) btnLine.classList.toggle('active', shape === 'line');
                if (btnCylinder) btnCylinder.classList.toggle('active', shape === 'cylinder');
                if (btnGrid) btnGrid.classList.toggle('active', shape === 'grid');
                if (btnArc) btnArc.classList.toggle('active', shape === 'arc');

                // Adjust default hint values based on shape
                var radInp = document.getElementById('arrangement-radius');
                var spInp = document.getElementById('arrangement-spacing');
                if (shape === 'grid' || shape === 'line') {
                    if (spInp && (!spInp.value || spInp.value === '500')) spInp.value = '150';
                } else if (shape === 'arc' || shape === 'circle' || shape === 'cylinder' || shape === 'square' || shape === 'rectangle' || shape === 'ellipse') {
                    if (radInp && (!radInp.value || radInp.value === '150')) radInp.value = '500';
                }
            }

            if (btnCircle) btnCircle.addEventListener('click', function () { setShape('circle'); });
            if (btnSquare) btnSquare.addEventListener('click', function () { setShape('square'); });
            if (btnRect) btnRect.addEventListener('click', function () { setShape('rectangle'); });
            if (btnEllipse) btnEllipse.addEventListener('click', function () { setShape('ellipse'); });
            if (btnLine) btnLine.addEventListener('click', function () { setShape('line'); });
            if (btnCylinder) btnCylinder.addEventListener('click', function () { setShape('cylinder'); });
            if (btnGrid) btnGrid.addEventListener('click', function () { setShape('grid'); });
            if (btnArc) btnArc.addEventListener('click', function () { setShape('arc'); });

            // 2. Apply Arrangement Button (Auto)
            var btnApply = document.getElementById('btn-arrangement-apply');
            if (btnApply) {
                btnApply.addEventListener('click', function () {
                    self.applyArrangement();
                });
            }

            // 3. Apply Arrangement Button (Manual)
            var btnManualApply = document.getElementById('btn-arrangement-manual-apply');
            if (btnManualApply) {
                btnManualApply.addEventListener('click', function () {
                    self.applyManualArrangement();
                });
            }
        },

        /**
         * Collect arrangement parameters from UI
         * @returns {Object}
         */
        getParams: function () {
            var radInp = document.getElementById('arrangement-radius');
            var spInp = document.getElementById('arrangement-spacing');

            var radius = radInp ? parseFloat(radInp.value) : 500;
            if (isNaN(radius) || radius <= 0) radius = 500;

            var spacing = spInp ? parseFloat(spInp.value) : 150;
            if (isNaN(spacing) || spacing <= 0) spacing = 150;

            return {
                shape: this.activeShape,
                radius: radius,
                spacing: spacing,
                heightSpread: spacing,
                spacingX: spacing,
                spacingY: spacing,
                arcAngle: 120,
                rotate: true
            };
        },

        /**
         * Collect manual arrangement parameters from UI
         * @returns {Object}
         */
        getManualParams: function () {
            var cb3D = document.getElementById('arrange-manual-3d');
            var selAxis = document.getElementById('arrange-manual-axis');
            var selDir = document.getElementById('arrange-manual-direction');
            var cbFaceCtr = document.getElementById('arrange-manual-face-center');
            var radInp = document.getElementById('arrange-manual-radius');
            var angInp = document.getElementById('arrange-manual-angle');
            var spInp = document.getElementById('arrange-manual-spacing');
            var depInp = document.getElementById('arrange-manual-depth');
            var selOrient = document.getElementById('arrange-manual-orient');

            var is3D = cb3D ? Boolean(cb3D.checked) : false;
            var axis = selAxis ? selAxis.value : 'Z';
            var reverse = selDir ? (selDir.value === 'reverse') : false;
            var faceCenter = cbFaceCtr ? Boolean(cbFaceCtr.checked) : true;
            var radius = radInp ? (parseFloat(radInp.value) || 500) : 500;
            var angleOffset = angInp ? (parseFloat(angInp.value) || 0) : 0;
            var spacing = spInp ? (parseFloat(spInp.value) || 150) : 150;
            var depth = depInp ? (parseFloat(depInp.value) || 0) : 0;
            var orientation = selOrient ? selOrient.value : (faceCenter ? 'faceCenter' : 'tangent');

            return {
                shape: this.activeShape || 'circle',
                is3D: is3D,
                axis: axis,
                reverse: reverse,
                reverseOrder: reverse,
                faceCenter: faceCenter,
                radius: radius,
                angleOffset: angleOffset,
                spacing: spacing,
                depth: depth,
                orientation: orientation,
                rotate: orientation !== 'none'
            };
        },

        /**
         * Apply manual layout parameters to selected layers
         * @param {Object} [options]
         */
        applyManualArrangement: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;
            var params = Object.assign({}, this.getManualParams(), options || {});

            if (!bridge) return;

            var cmd = 'arrangements.' + (params.shape || 'circle');
            bridge.execute(cmd, params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to apply manual arrangement.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Apply selected geometric arrangement to selected layers
         * @param {Object} [options]
         */
        applyArrangement: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;
            var params = Object.assign({}, this.getParams(), options || {});

            if (!bridge) return;

            var cmd = 'arrangements.' + params.shape;
            bridge.execute(cmd, params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to apply arrangement.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Apply Circle Arrangement (2D equidistant radial distribution)
         */
        applyCircle: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'circle' }, options || {}));
        },

        /**
         * Apply Square Arrangement (balanced perimeter distribution)
         */
        applySquare: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'square' }, options || {}));
        },

        /**
         * Apply Rectangle Arrangement (width/height perimeter distribution)
         */
        applyRectangle: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'rectangle' }, options || {}));
        },

        /**
         * Apply Ellipse Arrangement (independent radii distribution)
         */
        applyEllipse: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'ellipse' }, options || {}));
        },

        /**
         * Apply Line Arrangement (linear horizontal/vertical distribution)
         */
        applyLine: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'line' }, options || {}));
        },

        /**
         * Apply Cylinder Arrangement (3D cylindrical ring / column)
         */
        applyCylinder: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'cylinder' }, options || {}));
        },

        /**
         * Apply Grid Arrangement (2D balanced rows and columns)
         */
        applyGrid: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'grid' }, options || {}));
        },

        /**
         * Apply Arc Arrangement (2D curved fan / arc layout)
         */
        applyArc: function (options) {
            return this.applyArrangement(Object.assign({ shape: 'arc' }, options || {}));
        },

        /**
         * Generic UI action handler
         */
        handleUIAction: function (action, payload) {
            switch (action) {
                case 'circle':
                case 'createCircle':
                    this.applyCircle(payload);
                    break;
                case 'square':
                case 'createSquare':
                    this.applySquare(payload);
                    break;
                case 'rectangle':
                case 'createRectangle':
                    this.applyRectangle(payload);
                    break;
                case 'ellipse':
                case 'createEllipse':
                    this.applyEllipse(payload);
                    break;
                case 'line':
                case 'createLine':
                    this.applyLine(payload);
                    break;
                case 'cylinder':
                case 'createCylinder':
                    this.applyCylinder(payload);
                    break;
                case 'grid':
                case 'createGrid':
                    this.applyGrid(payload);
                    break;
                case 'arc':
                case 'createArc':
                    this.applyArc(payload);
                    break;
                case 'apply':
                case 'arrange':
                case 'applyArrangement':
                default:
                    this.applyArrangement(payload);
                    break;
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Arrangements = Arrangements;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Arrangements;
    }
})(typeof window !== 'undefined' ? window : this);
