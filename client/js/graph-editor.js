/**
 * SenseyFlow Graph Live Editor
 * @namespace SenseyFlow.GraphEditor
 * 
 * Interactive HTML5 Canvas Bezier Curve Editor for motion design easing.
 * STEP 9 & RE-ARCHITECTURE: Pure Value Graph implementation with real-time
 * Ease Bias Slider (-100 Ease Out ← 0 Linear → +100 Ease In) synchronized
 * with After Effects KeyframeEase parameters.
 */
(function (global) {
    'use strict';

    var canvas = null;
    var ctx = null;
    var infoEl = null;

    // Control input elements
    var inSpeedInput = null;
    var inInfInput = null;
    var outSpeedInput = null;
    var outInfInput = null;
    var easeBiasSlider = null;
    var easeBiasVal = null;

    // Throttle state for buttery smooth real-time AE updates
    var lastLiveCallTime = 0;
    var liveCallPending = false;
    var pendingEaseParams = null;

    // Normalized Bezier Coordinates (0 to 1) for Value Graph
    var curve = {
        x1: 0.33,
        y1: 0.00,
        x2: 0.67,
        y2: 1.00
    };

    var speeds = {
        outgoing: 0,
        incoming: 0
    };

    var presets = {
        'linear': { x1: 0.16666, y1: 0.00, x2: 0.83333, y2: 1.00, outInf: 16.7, inInf: 16.7, outSpd: 0, inSpd: 0 },
        'ease': { x1: 0.33333, y1: 0.00, x2: 0.66667, y2: 1.00, outInf: 33.3, inInf: 33.3, outSpd: 0, inSpd: 0 },
        'easein': { x1: 0.15, y1: 0.00, x2: 0.40, y2: 1.00, outInf: 15.0, inInf: 60.0, outSpd: 0, inSpd: 0 },
        'easeout': { x1: 0.60, y1: 0.00, x2: 0.85, y2: 1.00, outInf: 60.0, inInf: 15.0, outSpd: 0, inSpd: 0 },
        'easeinout': { x1: 0.50, y1: 0.00, x2: 0.50, y2: 1.00, outInf: 50.0, inInf: 50.0, outSpd: 0, inSpd: 0 },
        'hardin': { x1: 0.05, y1: 0.00, x2: 0.02, y2: 1.00, outInf: 5.0, inInf: 98.0, outSpd: 0, inSpd: 0 },
        'hardout': { x1: 0.98, y1: 0.00, x2: 0.95, y2: 1.00, outInf: 98.0, inInf: 5.0, outSpd: 0, inSpd: 0 },
        'hardinout': { x1: 0.95, y1: 0.00, x2: 0.05, y2: 1.00, outInf: 95.0, inInf: 95.0, outSpd: 0, inSpd: 0 },
        'sharpaccel': { x1: 0.95, y1: 0.00, x2: 0.85, y2: 1.00, outInf: 95.0, inInf: 15.0, outSpd: 0, inSpd: 0 },
        'sharpdecel': { x1: 0.15, y1: 0.00, x2: 0.05, y2: 1.00, outInf: 15.0, inInf: 95.0, outSpd: 0, inSpd: 0 },
        'quad': { x1: 0.45, y1: 0.00, x2: 0.55, y2: 1.00, outInf: 45.0, inInf: 45.0, outSpd: 0, inSpd: 0 },
        'cubic': { x1: 0.65, y1: 0.00, x2: 0.35, y2: 1.00, outInf: 65.0, inInf: 65.0, outSpd: 0, inSpd: 0 },
        'quart': { x1: 0.75, y1: 0.00, x2: 0.25, y2: 1.00, outInf: 75.0, inInf: 75.0, outSpd: 0, inSpd: 0 },
        'quint': { x1: 0.85, y1: 0.00, x2: 0.15, y2: 1.00, outInf: 85.0, inInf: 85.0, outSpd: 0, inSpd: 0 },
        'back': { x1: 0.75, y1: -0.15, x2: 0.25, y2: 1.15, outInf: 75.0, inInf: 75.0, outSpd: 0, inSpd: 0 },
        'bounce': { x1: 0.25, y1: 0.00, x2: 0.20, y2: 1.00, outInf: 25.0, inInf: 80.0, outSpd: 0, inSpd: 0 },
        'elastic': { x1: 0.35, y1: 0.00, x2: 0.15, y2: 1.00, outInf: 35.0, inInf: 85.0, outSpd: 0, inSpd: 0 },
        'sinein': { x1: 0.15, y1: 0.00, x2: 0.65, y2: 1.00, outInf: 15.0, inInf: 35.0, outSpd: 0, inSpd: 0 },
        'sineout': { x1: 0.35, y1: 0.00, x2: 0.85, y2: 1.00, outInf: 35.0, inInf: 15.0, outSpd: 0, inSpd: 0 },
        'sineinout': { x1: 0.35, y1: 0.00, x2: 0.65, y2: 1.00, outInf: 35.0, inInf: 35.0, outSpd: 0, inSpd: 0 },
        'expoin': { x1: 0.05, y1: 0.00, x2: 0.05, y2: 1.00, outInf: 5.0, inInf: 95.0, outSpd: 0, inSpd: 0 },
        'expoout': { x1: 0.95, y1: 0.00, x2: 0.95, y2: 1.00, outInf: 95.0, inInf: 5.0, outSpd: 0, inSpd: 0 },
        'expoinout': { x1: 0.95, y1: 0.00, x2: 0.05, y2: 1.00, outInf: 95.0, inInf: 95.0, outSpd: 0, inSpd: 0 },
        'circin': { x1: 0.10, y1: 0.00, x2: 0.15, y2: 1.00, outInf: 10.0, inInf: 85.0, outSpd: 0, inSpd: 0 },
        'circout': { x1: 0.85, y1: 0.00, x2: 0.90, y2: 1.00, outInf: 85.0, inInf: 10.0, outSpd: 0, inSpd: 0 },
        'circinout': { x1: 0.85, y1: 0.00, x2: 0.15, y2: 1.00, outInf: 85.0, inInf: 85.0, outSpd: 0, inSpd: 0 }
    };

    var isDragging = false;
    var activeHandle = null; // 'h1' (out) or 'h2' (in)
    var padding = 14;

    /**
     * Map normalized point (0-1) to canvas pixel coordinates
     */
    function toCanvas(nx, ny, width, height) {
        var w = width - (padding * 2);
        var h = height - (padding * 2);
        return {
            x: padding + (nx * w),
            y: (height - padding) - (ny * h)
        };
    }

    /**
     * Map canvas pixel coordinate to normalized point with unconstrained Bezier freedom
     */
    function toNormalized(cx, cy, width, height) {
        var w = width - (padding * 2);
        var h = height - (padding * 2);
        if (w <= 0 || h <= 0) return { x: 0.5, y: 0.5 };
        var nx = (cx - padding) / w;
        var ny = ((height - padding) - cy) / h;
        return {
            x: Math.max(0.001, Math.min(1.0, nx)),
            y: Math.max(-0.5, Math.min(1.5, ny))
        };
    }

    var GraphEditor = {
        /**
         * Initialize canvas editor
         * @param {string|HTMLCanvasElement} canvasTarget 
         */
        init: function (canvasTarget) {
            if (this._isInitialized) {
                this.resize();
                return;
            }
            canvas = (typeof canvasTarget === 'string') ? document.querySelector(canvasTarget) : canvasTarget;
            if (!canvas) return;
            this._isInitialized = true;

            ctx = canvas.getContext('2d');
            infoEl = document.querySelector('#graph-info-text');

            this.bindInputs();
            this.initEaseBiasSlider();
            this.bindEvents();
            this.resize();
        },

        /**
         * Bind numeric inputs
         */
        bindInputs: function () {
            var self = this;
            inSpeedInput = document.getElementById('graph-in-speed');
            inInfInput = document.getElementById('graph-in-inf');
            outSpeedInput = document.getElementById('graph-out-speed');
            outInfInput = document.getElementById('graph-out-inf');

            function onInputChange() {
                var outInf = outInfInput ? Number(outInfInput.value) : 33.3;
                var inInf = inInfInput ? Number(inInfInput.value) : 33.3;
                var outSpd = outSpeedInput ? Number(outSpeedInput.value) : 0;
                var inSpd = inSpeedInput ? Number(inSpeedInput.value) : 0;

                self.setEase(outSpd, outInf, inSpd, inInf);
            }

            if (outInfInput) outInfInput.addEventListener('input', onInputChange);
            if (inInfInput) inInfInput.addEventListener('input', onInputChange);
            if (outSpeedInput) outSpeedInput.addEventListener('input', onInputChange);
            if (inSpeedInput) inSpeedInput.addEventListener('input', onInputChange);
        },

        /**
         * Initialize the new Ease Bias Slider (-100 Ease Out ← 0 Linear → +100 Ease In)
         */
        initEaseBiasSlider: function () {
            var self = this;
            easeBiasSlider = document.getElementById('ease-bias-slider');
            easeBiasVal = document.getElementById('ease-bias-val');

            if (!easeBiasSlider) return;

            // Live dragging: real-time throttled update to Value Graph and AE keyframes
            easeBiasSlider.addEventListener('input', function () {
                var bias = parseInt(easeBiasSlider.value, 10) || 0;
                self.applyBiasValue(bias, false);
            });

            // Pointer release: final commit
            easeBiasSlider.addEventListener('change', function () {
                var bias = parseInt(easeBiasSlider.value, 10) || 0;
                self.applyBiasValue(bias, true);
            });
        },

        /**
         * Apply bias value to curve and optionally sync to AE in real time
         * @param {number} bias -100 to +100
         * @param {boolean} isCommit Whether this is a finalized mouseup commit
         */
        applyBiasValue: function (bias, isCommit) {
            var outInf = 33.333;
            var inInf = 33.333;

            if (bias > 0) {
                // Ease In: In-influence increases, Out-influence decreases
                var tIn = bias / 100.0;
                inInf = 33.333 + tIn * (95.0 - 33.333);
                outInf = Math.max(5.0, 33.333 - tIn * (33.333 - 5.0));
            } else if (bias < 0) {
                // Ease Out: Out-influence increases, In-influence decreases
                var tOut = Math.abs(bias) / 100.0;
                outInf = 33.333 + tOut * (95.0 - 33.333);
                inInf = Math.max(5.0, 33.333 - tOut * (33.333 - 5.0));
            }

            // Update curve coordinates for Value Graph
            curve.x1 = Math.max(0.001, Math.min(1.0, outInf / 100.0));
            curve.x2 = Math.max(0.001, Math.min(1.0, 1.0 - (inInf / 100.0)));

            // Update badge text
            if (easeBiasVal) {
                if (bias === 0) {
                    easeBiasVal.textContent = '0 (LINEAR)';
                } else if (bias < 0) {
                    easeBiasVal.textContent = '-' + Math.abs(bias) + '% (OUT)';
                } else {
                    easeBiasVal.textContent = '+' + bias + '% (IN)';
                }
            }

            this.syncBasicSliders(outInf, inInf);
            this.render();

            // Real-time AE synchronization
            this.dispatchLiveAEUpdate(outInf, inInf, isCommit);
        },

        /**
         * Safely synchronize Graph Live parameters with AE upon commit (release or apply)
         * Guarantees zero ExtendScript flooding or undo-group spam during mouse dragging.
         */
        dispatchLiveAEUpdate: function (outInf, inInf, isCommit) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) return;

            pendingEaseParams = {
                outInfluence: Math.round(outInf * 10) / 10,
                inInfluence: Math.round(inInf * 10) / 10,
                outSpeed: speeds.outgoing,
                inSpeed: speeds.incoming
            };

            // Only apply to AE when explicitly committed (on pointer release or apply curve click)
            if (isCommit) {
                bridge.callHost('easing', 'applyGraph', pendingEaseParams);
            }
        },

        /**
         * Update Ease Bias slider position based on active in/out influence
         */
        syncEaseBiasSlider: function (outInf, inInf) {
            if (!easeBiasSlider) return;

            var bias = 0;
            if (inInf > outInf + 1) {
                bias = Math.round(((inInf - 33.333) / (95.0 - 33.333)) * 100);
            } else if (outInf > inInf + 1) {
                bias = -Math.round(((outInf - 33.333) / (95.0 - 33.333)) * 100);
            }
            bias = Math.max(-100, Math.min(100, bias));

            easeBiasSlider.value = bias;
            if (easeBiasVal) {
                if (bias === 0) {
                    easeBiasVal.textContent = '0 (LINEAR)';
                } else if (bias < 0) {
                    easeBiasVal.textContent = '-' + Math.abs(bias) + '% (OUT)';
                } else {
                    easeBiasVal.textContent = '+' + bias + '% (IN)';
                }
            }
        },

        /**
         * Live synchronize basic-ease-in and basic-ease-out sliders and their percentage labels
         */
        syncBasicSliders: function (outInf, inInf) {
            var sliderIn = document.getElementById('basic-ease-in');
            var valIn = document.getElementById('basic-val-in');
            var sliderOut = document.getElementById('basic-ease-out');
            var valOut = document.getElementById('basic-val-out');

            var o = Math.max(0, Math.min(100, Math.round(outInf)));
            var i = Math.max(0, Math.min(100, Math.round(inInf)));

            if (sliderIn && document.activeElement !== sliderIn) {
                sliderIn.value = i;
            }
            if (valIn) {
                valIn.textContent = i + '%';
            }
            if (sliderOut && document.activeElement !== sliderOut) {
                sliderOut.value = o;
            }
            if (valOut) {
                valOut.textContent = o + '%';
            }
        },

        /**
         * Set easing curve directly from basic sliders in real time
         */
        setEaseFromSliders: function (outInf, inInf) {
            var oInf = Math.max(0.1, Math.min(100.0, Number(outInf) || 0.1));
            var iInf = Math.max(0.1, Math.min(100.0, Number(inInf) || 0.1));

            curve.x1 = oInf / 100.0;
            curve.x2 = 1.0 - (iInf / 100.0);
            curve.y1 = 0.0;
            curve.y2 = 1.0;

            this.syncEaseBiasSlider(oInf, iInf);
            this.render();
        },

        /**
         * Sync values to numeric input elements
         */
        syncInputs: function () {
            var outInf = Math.round(curve.x1 * 100);
            var inInf = Math.round((1 - curve.x2) * 100);

            if (outInfInput && document.activeElement !== outInfInput) {
                outInfInput.value = Math.max(1, Math.min(100, outInf));
            }
            if (inInfInput && document.activeElement !== inInfInput) {
                inInfInput.value = Math.max(1, Math.min(100, inInf));
            }
            if (outSpeedInput && document.activeElement !== outSpeedInput) {
                outSpeedInput.value = speeds.outgoing;
            }
            if (inSpeedInput && document.activeElement !== inSpeedInput) {
                inSpeedInput.value = speeds.incoming;
            }

            if (infoEl) {
                infoEl.textContent = 'In: ' + inInf + '% | Out: ' + outInf + '%';
            }
        },

        /**
         * Resize canvas backing buffer
         */
        resize: function () {
            if (!canvas || !ctx) return;

            var rect = canvas.getBoundingClientRect();
            var dpr = window.devicePixelRatio || 1;

            if (rect.width > 0 && rect.height > 0) {
                this._width = rect.width;
                this._height = rect.height;
                this._cachedRect = rect;
                canvas.width = rect.width * dpr;
                canvas.height = rect.height * dpr;
                ctx.resetTransform();
                ctx.scale(dpr, dpr);
            }

            this.render();
        },

        /**
         * Render the complete Value Graph canvas
         */
        render: function () {
            if (!canvas || !ctx) return;

            var w = this._width || 0;
            var h = this._height || 0;

            if (w <= 0 || h <= 0) {
                var rect = canvas.getBoundingClientRect();
                w = this._width = rect.width;
                h = this._height = rect.height;
                this._cachedRect = rect;
            }

            if (w <= 0 || h <= 0) return;

            ctx.clearRect(0, 0, w, h);

            // 1. Grid lines
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 2]);

            var p0 = toCanvas(0, 0, w, h);
            var p3 = toCanvas(1, 1, w, h);

            for (var i = 1; i <= 3; i++) {
                var frac = i / 4;
                var ptX = toCanvas(frac, 0, w, h);
                var ptY = toCanvas(0, frac, w, h);

                ctx.beginPath();
                ctx.moveTo(ptX.x, padding);
                ctx.lineTo(ptX.x, h - padding);
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(padding, ptY.y);
                ctx.lineTo(w - padding, ptY.y);
                ctx.stroke();
            }

            // 2. Clean Value Axes
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.lineWidth = 1;
            ctx.setLineDash([]);
            // Bottom Axis (Time)
            ctx.beginPath();
            ctx.moveTo(padding, p0.y);
            ctx.lineTo(w - padding, p0.y);
            ctx.stroke();
            // Left Axis (Value)
            ctx.beginPath();
            ctx.moveTo(padding, padding);
            ctx.lineTo(padding, p0.y);
            ctx.stroke();

            // Value Graph Axis labels
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.font = '7.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            ctx.fillText('VALUE', padding + 3, padding + 8);
            ctx.fillText('0', padding - 8, p0.y + 3);
            ctx.fillText('100%', padding - 18, padding + 6);

            // 3. Linear reference guide line
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.stroke();
            ctx.setLineDash([]);

            // Coordinates for control points
            var p1 = toCanvas(curve.x1, curve.y1, w, h);
            var p2 = toCanvas(curve.x2, curve.y2, w, h);

            // 4. Subtle purple gradient fill under curve
            var grad = ctx.createLinearGradient(0, padding, 0, h - padding);
            grad.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
            grad.addColorStop(1, 'rgba(139, 92, 246, 0.0)');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
            ctx.lineTo(p3.x, p0.y);
            ctx.closePath();
            ctx.fill();

            // 5. Tangent handle guide lines
            ctx.strokeStyle = 'rgba(167, 139, 250, 0.45)';
            ctx.lineWidth = 1.2;

            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(p3.x, p3.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();

            // 6. Cubic Bezier curve in brand purple
            ctx.strokeStyle = '#8B5CF6';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
            ctx.stroke();

            // 7. Anchor dots
            ctx.fillStyle = '#b5a8db';
            ctx.beginPath();
            ctx.arc(p0.x, p0.y, 3.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(p3.x, p3.y, 3.5, 0, Math.PI * 2);
            ctx.fill();

            // 8. Interactive tangent handles
            this.drawHandle(ctx, p1.x, p1.y, activeHandle === 'h1');
            this.drawHandle(ctx, p2.x, p2.y, activeHandle === 'h2');

            // 9. Sync numerical inputs & readout
            this.syncInputs();
        },

        /**
         * Draw draggable handle circle
         */
        drawHandle: function (c, x, y, isActive) {
            c.save();
            c.shadowColor = 'rgba(139, 92, 246, 0.5)';
            c.shadowBlur = isActive ? 8 : 3;

            c.fillStyle = isActive ? '#a78bfa' : '#8B5CF6';
            c.beginPath();
            c.arc(x, y, isActive ? 5.5 : 4.5, 0, Math.PI * 2);
            c.fill();

            c.strokeStyle = '#ffffff';
            c.lineWidth = 1.5;
            c.stroke();
            c.restore();
        },

        /**
         * Bind mouse and touch events for interactive handle dragging
         */
        bindEvents: function () {
            var self = this;
            var cachedRect = null;
            var dragRafId = null;
            var pendingPos = null;

            function getCanvasPos(e) {
                var r = cachedRect || self._cachedRect || canvas.getBoundingClientRect();
                var clientX = e.touches ? e.touches[0].clientX : e.clientX;
                var clientY = e.touches ? e.touches[0].clientY : e.clientY;
                return {
                    x: clientX - r.left,
                    y: clientY - r.top,
                    width: r.width,
                    height: r.height
                };
            }

            function hitTest(cx, cy, width, height) {
                var p1 = toCanvas(curve.x1, curve.y1, width, height);
                var p2 = toCanvas(curve.x2, curve.y2, width, height);
                var hitDist = 14;

                var d1 = Math.hypot(cx - p1.x, cy - p1.y);
                var d2 = Math.hypot(cx - p2.x, cy - p2.y);

                if (d1 < hitDist && d1 <= d2) return 'h1';
                if (d2 < hitDist) return 'h2';
                return null;
            }

            function onStart(e) {
                cachedRect = canvas.getBoundingClientRect();
                self._cachedRect = cachedRect;
                self._width = cachedRect.width;
                self._height = cachedRect.height;
                var pos = getCanvasPos(e);
                var hit = hitTest(pos.x, pos.y, pos.width, pos.height);
                if (hit) {
                    isDragging = true;
                    activeHandle = hit;
                    e.preventDefault();
                    self.render();
                }
            }

            function onMove(e) {
                if (isDragging && activeHandle) {
                    var pos = getCanvasPos(e);
                    pendingPos = pos;
                    if (!dragRafId && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                        dragRafId = window.requestAnimationFrame(function () {
                            dragRafId = null;
                            if (!isDragging || !activeHandle || !pendingPos) return;
                            var norm = toNormalized(pendingPos.x, pendingPos.y, pendingPos.width, pendingPos.height);

                            if (activeHandle === 'h1') {
                                curve.x1 = Math.max(0.001, Math.min(1.0, norm.x));
                                curve.y1 = Math.max(-0.5, Math.min(1.5, norm.y));
                            } else if (activeHandle === 'h2') {
                                curve.x2 = Math.max(0.001, Math.min(1.0, norm.x));
                                curve.y2 = Math.max(-0.5, Math.min(1.5, norm.y));
                            }

                            var outInf = Math.max(0.1, Math.min(100.0, Math.round(curve.x1 * 1000) / 10));
                            var inInf = Math.max(0.1, Math.min(100.0, Math.round((1.0 - curve.x2) * 1000) / 10));
                            self.syncEaseBiasSlider(outInf, inInf);
                            self.syncBasicSliders(outInf, inInf);
                            self.render();
                        });
                    } else if (!dragRafId) {
                        var norm = toNormalized(pos.x, pos.y, pos.width, pos.height);
                        if (activeHandle === 'h1') {
                            curve.x1 = Math.max(0.001, Math.min(1.0, norm.x));
                            curve.y1 = Math.max(-0.5, Math.min(1.5, norm.y));
                        } else if (activeHandle === 'h2') {
                            curve.x2 = Math.max(0.001, Math.min(1.0, norm.x));
                            curve.y2 = Math.max(-0.5, Math.min(1.5, norm.y));
                        }
                        var outInfFallback = Math.max(0.1, Math.min(100.0, Math.round(curve.x1 * 1000) / 10));
                        var inInfFallback = Math.max(0.1, Math.min(100.0, Math.round((1.0 - curve.x2) * 1000) / 10));
                        self.syncEaseBiasSlider(outInfFallback, inInfFallback);
                        self.syncBasicSliders(outInfFallback, inInfFallback);
                        self.render();
                    }
                    e.preventDefault();
                } else {
                    var posHover = getCanvasPos(e);
                    var hit = hitTest(posHover.x, posHover.y, posHover.width, posHover.height);
                    canvas.style.cursor = hit ? 'grab' : 'default';
                }
            }

            function onEnd() {
                if (dragRafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                    window.cancelAnimationFrame(dragRafId);
                    dragRafId = null;
                }
                if (isDragging) {
                    isDragging = false;
                    activeHandle = null;
                    cachedRect = null;
                    var outInf = Math.max(0.1, Math.min(100.0, Math.round(curve.x1 * 1000) / 10));
                    var inInf = Math.max(0.1, Math.min(100.0, Math.round((1.0 - curve.x2) * 1000) / 10));
                    self.syncEaseBiasSlider(outInf, inInf);
                    self.syncBasicSliders(outInf, inInf);
                    self.dispatchLiveAEUpdate(outInf, inInf, true);
                    self.render();
                }
            }

            if (typeof canvas.addEventListener === 'function') {
                canvas.addEventListener('mousedown', onStart);
                canvas.addEventListener('touchstart', onStart, { passive: false });
            }

            var resizeTimer = null;
            function onWindowResize() {
                if (resizeTimer) clearTimeout(resizeTimer);
                resizeTimer = setTimeout(function () {
                    self.resize();
                }, 60);
            }

            if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', onEnd);
                window.addEventListener('touchmove', onMove, { passive: false });
                window.addEventListener('touchend', onEnd);
                window.addEventListener('resize', onWindowResize);
            }
        },

        /**
         * Set ease directly from parameters
         * @param {number} outSpd Outgoing speed
         * @param {number} outInf Outgoing influence (0-100)
         * @param {number} inSpd Incoming speed
         * @param {number} inInf Incoming influence (0-100)
         */
        setEase: function (outSpd, outInf, inSpd, inInf) {
            var oInf = Math.max(0.1, Math.min(100, Number(outInf) || 33.3));
            var iInf = Math.max(0.1, Math.min(100, Number(inInf) || 33.3));

            curve.x1 = oInf / 100;
            curve.x2 = 1 - (iInf / 100);
            curve.y1 = 0.0;
            curve.y2 = 1.0;

            speeds.outgoing = Number(outSpd) || 0;
            speeds.incoming = Number(inSpd) || 0;

            this.syncEaseBiasSlider(oInf, iInf);
            this.syncBasicSliders(oInf, iInf);
            this.render();
        },

        /**
         * Load named easing preset
         * @param {string} presetName 
         */
        loadPreset: function (presetName) {
            if (!presetName) return;
            var clean = String(presetName).toLowerCase().replace(/[\s\-_]/g, '');
            if (presets[clean]) {
                var p = presets[clean];
                curve.x1 = p.x1;
                curve.y1 = p.y1 !== undefined ? p.y1 : 0.0;
                curve.x2 = p.x2;
                curve.y2 = p.y2 !== undefined ? p.y2 : 1.0;
                speeds.outgoing = Number(p.outSpd) || 0;
                speeds.incoming = Number(p.inSpd) || 0;
                this.syncEaseBiasSlider(p.outInf, p.inInf);
                this.syncBasicSliders(p.outInf, p.inInf);
                this.render();
            }
        },

        /**
         * Reset to standard ease
         */
        reset: function () {
            this.loadPreset('ease');
        },

        /**
         * Get current ease parameters for ExtendScript bridge
         * @returns {{outSpeed: number, outInfluence: number, inSpeed: number, inInfluence: number}}
         */
        getEaseParameters: function () {
            var outInf = Math.max(0.1, Math.min(100, Math.round(curve.x1 * 1000) / 10));
            var inInf = Math.max(0.1, Math.min(100, Math.round((1 - curve.x2) * 1000) / 10));

            return {
                outSpeed: speeds.outgoing,
                outInfluence: outInf,
                inSpeed: speeds.incoming,
                inInfluence: inInf
            };
        },

        /**
         * Copy cubic-bezier format string
         * @returns {string}
         */
        copyCurveString: function () {
            return 'cubic-bezier(' + curve.x1 + ', ' + curve.y1 + ', ' + curve.x2 + ', ' + curve.y2 + ')';
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.GraphEditor = GraphEditor;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = GraphEditor;
    }
})(typeof window !== 'undefined' ? window : this);
