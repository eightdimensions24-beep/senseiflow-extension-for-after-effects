/**
 * SenseiFlow Basic - Interactive Cockpit Controller
 * @namespace SenseyFlow.Basic
 * 
 * Handles micro-interactions for SenseiFlow Basic:
 * - Real-time slider sync & ease application
 * - Popover dialogs (Number Counter, Color Picker, Pro details)
 * - Align & Anchor micro-toggles
 */
(function (global) {
    'use strict';

    var isMouseDownInsidePicker = false;
    var isInteractingWithPicker = false;
    var lastColorPickerOpenTime = 0;

    var Basic = {
        init: function () {
            if (this._isInitialized) return;
            this._isInitialized = true;
            this.initColorPickerTracking();
            this.initWelcomeModal();
            this.initColorPicker();
            this.initSliders();
            this.initPopovers();
            this.initNumberCounterApply();
            this.initAlignToggles();
            this.initAnchorGrid();
            this.initProTeaser();
            this.initTimelineCommonInputs();
            this.initTimelineDirectionToggle();
            this.initCompControls();
            this.initBounceButtons();
        },

        /**
         * Global pointer tracking to distinguish genuine outside clicks from
         * internal color picker drag releases, slider interactions, and text selection.
         */
        initColorPickerTracking: function () {
            if (this._hasPickerMouseTracking) return;
            this._hasPickerMouseTracking = true;

            document.addEventListener('mousedown', function (e) {
                var pop = document.getElementById('popover-color-picker');
                if (pop && (pop === e.target || pop.contains(e.target))) {
                    isMouseDownInsidePicker = true;
                    isInteractingWithPicker = true;
                } else if (e.target && (e.target.closest('#lbl-quick-solid-color') || e.target.closest('#quick-color-hex-tag'))) {
                    isMouseDownInsidePicker = true;
                    isInteractingWithPicker = true;
                } else {
                    isMouseDownInsidePicker = false;
                    isInteractingWithPicker = false;
                }
            }, true);

            document.addEventListener('mouseup', function () {
                if (isMouseDownInsidePicker || isInteractingWithPicker) {
                    setTimeout(function () {
                        isMouseDownInsidePicker = false;
                        isInteractingWithPicker = false;
                    }, 150);
                }
            }, true);
        },

        /**
         * Initialize Composition Aspect Ratio and Framerate Controls
         */
        initCompControls: function () {
            var btnApply = document.getElementById('btn-comp-apply');
            var btnNew = document.getElementById('btn-comp-new');
            var selAspect = document.getElementById('comp-aspect-ratio');
            var selFps = document.getElementById('comp-frame-rate');

            if (btnApply && !btnApply._hasCompListener) {
                btnApply._hasCompListener = true;
                btnApply.addEventListener('click', function () {
                    var aspect = selAspect ? selAspect.value : '16:9';
                    var fps = selFps ? selFps.value : '30';
                    var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
                    var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
                    if (bridge) {
                        bridge.call('project.applyCompSettings', { aspect: aspect, fps: fps }, function (res) {
                            if (res && res.success) {
                                if (notifications) notifications.success(res.message || 'Applied comp settings.');
                            } else if (res && res.message) {
                                if (notifications) notifications.error(res.message);
                            }
                        });
                    }
                });
            }

            if (btnNew && !btnNew._hasCompListener) {
                btnNew._hasCompListener = true;
                btnNew.addEventListener('click', function () {
                    var aspect = selAspect ? selAspect.value : '16:9';
                    var fps = selFps ? selFps.value : '30';
                    var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
                    var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
                    if (bridge) {
                        bridge.call('project.newComp', { aspect: aspect, fps: fps }, function (res) {
                            if (res && res.success) {
                                if (notifications) notifications.success(res.message || 'Created new composition.');
                            } else if (res && res.message) {
                                if (notifications) notifications.error(res.message);
                            }
                        });
                    }
                });
            }
        },

        /**
         * Initialize Bounce preset buttons active state toggle
         */
        initBounceButtons: function () {
            var bounceBtns = document.querySelectorAll('.sf-bounce-btn');
            bounceBtns.forEach(function (btn) {
                if (btn._hasBounceActiveSync) return;
                btn._hasBounceActiveSync = true;
                btn.addEventListener('click', function () {
                    bounceBtns.forEach(function (b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                });
            });
        },

        /**
         * Initialize Common Direction Toggle (Left / Right for Stagger, Offset, Ripple)
         */
        initTimelineDirectionToggle: function () {
            var dirBtns = document.querySelectorAll('.sf-dir-btn');
            dirBtns.forEach(function (btn) {
                if (btn._hasDirListener) return;
                btn._hasDirListener = true;
                btn.addEventListener('click', function (e) {
                    e.preventDefault();
                    dirBtns.forEach(function (b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                });
            });
        },

        /**
         * Initialize Common Timing Input (Stagger / Offset / Ripple)
         */
        initTimelineCommonInputs: function () {
            var valInput = document.getElementById('timeline-common-val');
            var unitSelect = document.getElementById('timeline-common-unit');
            var legacyOffVal = document.getElementById('timeline-offset-val');
            var legacyOffUnit = document.getElementById('timeline-offset-unit');
            var legacyRipVal = document.getElementById('timeline-ripple-val');

            function syncTiming() {
                if (!valInput) return;
                var val = parseFloat(valInput.value);
                var unit = unitSelect ? unitSelect.value : 'frames';
                if (!isNaN(val)) {
                    if (legacyOffVal) legacyOffVal.value = val;
                    if (legacyRipVal) legacyRipVal.value = val;
                }
                if (legacyOffUnit && unit) {
                    legacyOffUnit.value = unit;
                }
            }

            if (valInput && !valInput._hasCommonTimingSync) {
                valInput._hasCommonTimingSync = true;
                valInput.addEventListener('input', syncTiming);
                valInput.addEventListener('change', syncTiming);
            }
            if (unitSelect && !unitSelect._hasCommonTimingSync) {
                unitSelect._hasCommonTimingSync = true;
                unitSelect.addEventListener('change', syncTiming);
            }
            syncTiming();
        },

        /**
         * Initialize Quick Layers compact color picker & hex swatch synchronization
         */
        initColorPicker: function () {
            var picker = document.getElementById('quick-solid-color-picker');
            var disc = document.getElementById('quick-solid-swatch-disc');
            var badge = document.getElementById('quick-color-hex-tag');
            var legacyColor = document.getElementById('quick-solid-color');
            var legacyHex = document.getElementById('quick-solid-hex');

            global.SenseyFlow = global.SenseyFlow || {};
            global.SenseyFlow.selectedColor = global.SenseyFlow.selectedColor || '#8B5CF6';

            function updateColorState(hex, skipExternalSync) {
                if (!hex) return;
                var cleanHex = String(hex).trim();
                if (cleanHex.charAt(0) !== '#') cleanHex = '#' + cleanHex;
                if (!/^#[0-9A-Fa-f]{6}$/.test(cleanHex) && !/^#[0-9A-Fa-f]{3}$/.test(cleanHex)) {
                    return;
                }
                if (cleanHex.length === 4) {
                    cleanHex = '#' + cleanHex[1] + cleanHex[1] + cleanHex[2] + cleanHex[2] + cleanHex[3] + cleanHex[3];
                }
                cleanHex = cleanHex.toUpperCase();

                global.SenseyFlow.selectedColor = cleanHex;
                if (global.SenseyFlow.Modules && global.SenseyFlow.Modules.QuickLayers) {
                    global.SenseyFlow.Modules.QuickLayers.selectedColor = cleanHex;
                }

                if (disc) {
                    disc.style.backgroundColor = cleanHex;
                    try { disc.style.setProperty('background-color', cleanHex, 'important'); } catch (eDisc) {}
                }
                if (badge) {
                    badge.textContent = cleanHex;
                    badge.setAttribute('data-tooltip', 'Selected Color (' + cleanHex + ')');
                }
                var trigger = document.getElementById('lbl-quick-solid-color');
                if (trigger) {
                    trigger.setAttribute('data-tooltip', 'Pick Layer Color (' + cleanHex + ')');
                }
                if (picker && picker.value.toUpperCase() !== cleanHex) {
                    picker.value = cleanHex;
                }
                if (legacyColor && legacyColor.value.toUpperCase() !== cleanHex) {
                    legacyColor.value = cleanHex;
                }
                if (legacyHex && legacyHex.value.toUpperCase() !== cleanHex) {
                    legacyHex.value = cleanHex;
                }

                if (!skipExternalSync && global.SenseyFlow.Modules && global.SenseyFlow.Modules.QuickLayers && typeof global.SenseyFlow.Modules.QuickLayers.setColor === 'function') {
                    try {
                        global.SenseyFlow.Modules.QuickLayers.setColor(cleanHex, true);
                    } catch (eQuickSync) {}
                }
            }

            if (picker && !picker._hasPickerListener) {
                picker._hasPickerListener = true;
                picker.addEventListener('input', function (e) {
                    updateColorState(e.target.value);
                });
                picker.addEventListener('change', function (e) {
                    updateColorState(e.target.value);
                });
            }

            if (legacyColor && !legacyColor._hasLegacyColorListener) {
                legacyColor._hasLegacyColorListener = true;
                legacyColor.addEventListener('input', function (e) {
                    updateColorState(e.target.value);
                });
            }

            if (legacyHex && !legacyHex._hasLegacyHexListener) {
                legacyHex._hasLegacyHexListener = true;
                legacyHex.addEventListener('input', function (e) {
                    updateColorState(e.target.value);
                });
            }

            // Modern Compact Color Picker Controller
            var popover = document.getElementById('popover-color-picker');
            var canvas = document.getElementById('sf-cp-canvas');
            var cursor = document.getElementById('sf-cp-cursor');
            var spectrumWrap = document.getElementById('sf-cp-spectrum-wrap');
            var hueSlider = document.getElementById('sf-cp-hue');
            var alphaSlider = document.getElementById('sf-cp-alpha');
            var alphaValText = document.getElementById('sf-cp-alpha-val');
            var previewCurrent = document.getElementById('sf-cp-preview-current');
            var previewNew = document.getElementById('sf-cp-preview-new');
            var hexInput = document.getElementById('sf-cp-hex-val');
            var rInput = document.getElementById('sf-cp-r');
            var gInput = document.getElementById('sf-cp-g');
            var bInput = document.getElementById('sf-cp-b');
            var btnCancel = document.getElementById('btn-cp-cancel');
            var btnApply = document.getElementById('btn-cp-apply');
            var btnClose = document.getElementById('btn-cp-close');

            var currentHue = 267;
            var currentSat = 0.63;
            var currentVal = 0.96;
            var currentAlpha = 100;
            var isDraggingSpectrum = false;
            var confirmedColor = global.SenseyFlow.selectedColor || '#8B5CF6';

            function clamp(min, max, val) {
                return Math.max(min, Math.min(max, val));
            }

            function hsvToRgb(h, s, v) {
                var c = v * s;
                var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
                var m = v - c;
                var r = 0, g = 0, b = 0;
                if (h >= 0 && h < 60) { r = c; g = x; b = 0; }
                else if (h >= 60 && h < 120) { r = x; g = c; b = 0; }
                else if (h >= 120 && h < 180) { r = 0; g = c; b = x; }
                else if (h >= 180 && h < 240) { r = 0; g = x; b = c; }
                else if (h >= 240 && h < 300) { r = x; g = 0; b = c; }
                else if (h >= 300 && h <= 360) { r = c; g = 0; b = x; }
                return [
                    Math.round((r + m) * 255),
                    Math.round((g + m) * 255),
                    Math.round((b + m) * 255)
                ];
            }

            function rgbToHsv(r, g, b) {
                r /= 255; g /= 255; b /= 255;
                var max = Math.max(r, g, b), min = Math.min(r, g, b);
                var h = 0, s = 0, v = max;
                var d = max - min;
                s = max === 0 ? 0 : d / max;
                if (max !== min) {
                    switch (max) {
                        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                        case g: h = (b - r) / d + 2; break;
                        case b: h = (r - g) / d + 4; break;
                    }
                    h *= 60;
                }
                return [h, s, v];
            }

            function rgbToHex(r, g, b) {
                return '#' + [r, g, b].map(function (val) {
                    var h = Math.max(0, Math.min(255, Math.round(val))).toString(16);
                    return h.length === 1 ? '0' + h : h;
                }).join('').toUpperCase();
            }

            function hexToRgb(hex) {
                var clean = String(hex || '').replace('#', '').trim();
                if (clean.length === 3) {
                    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
                }
                if (clean.length !== 6 || !/^[0-9A-Fa-f]{6}$/.test(clean)) return [139, 92, 246];
                return [
                    parseInt(clean.substring(0, 2), 16),
                    parseInt(clean.substring(2, 4), 16),
                    parseInt(clean.substring(4, 6), 16)
                ];
            }

            function drawSpectrum(hue) {
                if (!canvas) return;
                var ctx = canvas.getContext('2d');
                if (!ctx) return;
                var w = canvas.width;
                var h = canvas.height;

                ctx.fillStyle = 'hsl(' + hue + ', 100%, 50%)';
                ctx.fillRect(0, 0, w, h);

                var whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
                whiteGrad.addColorStop(0, '#ffffff');
                whiteGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = whiteGrad;
                ctx.fillRect(0, 0, w, h);

                var blackGrad = ctx.createLinearGradient(0, 0, 0, h);
                blackGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
                blackGrad.addColorStop(1, '#000000');
                ctx.fillStyle = blackGrad;
                ctx.fillRect(0, 0, w, h);
            }

            function updateCursor(s, v) {
                if (!cursor) return;
                cursor.style.left = (s * 100) + '%';
                cursor.style.top = ((1 - v) * 100) + '%';
            }

            function updateLivePreview(hex) {
                if (!hex) return;
                if (disc) {
                    disc.style.backgroundColor = hex;
                    try { disc.style.setProperty('background-color', hex, 'important'); } catch (eDiscP) {}
                }
                if (badge) badge.textContent = hex;
                var swatchBox = document.querySelector('.sf-color-swatch-box');
                if (swatchBox) {
                    swatchBox.style.backgroundColor = hex;
                    try { swatchBox.style.setProperty('background-color', hex, 'important'); } catch (eBoxP) {}
                }
            }

            function renderCurrentHSV(syncInputs) {
                var rgb = hsvToRgb(currentHue, currentSat, currentVal);
                var hex = rgbToHex(rgb[0], rgb[1], rgb[2]);

                if (previewNew) previewNew.style.backgroundColor = hex;
                if (alphaSlider) {
                    alphaSlider.style.background = 'linear-gradient(to right, transparent, ' + hex + ')';
                }

                if (syncInputs) {
                    if (hexInput && document.activeElement !== hexInput) {
                        hexInput.value = hex;
                    }
                    if (rInput && document.activeElement !== rInput) rInput.value = rgb[0];
                    if (gInput && document.activeElement !== gInput) gInput.value = rgb[1];
                    if (bInput && document.activeElement !== bInput) bInput.value = rgb[2];
                }
                updateCursor(currentSat, currentVal);

                // Dynamically update the panel's color preview elements live while selecting
                updateLivePreview(hex);

                return hex;
            }

            function setPickerFromHex(hex, updateConfirmed) {
                var clean = String(hex || '').trim();
                if (clean.charAt(0) !== '#') clean = '#' + clean;
                var rgb = hexToRgb(clean);
                var hsv = rgbToHsv(rgb[0], rgb[1], rgb[2]);
                currentHue = hsv[0];
                currentSat = hsv[1];
                currentVal = hsv[2];

                if (hueSlider) hueSlider.value = Math.round(currentHue);
                drawSpectrum(currentHue);
                renderCurrentHSV(true);

                if (updateConfirmed) {
                    confirmedColor = clean.toUpperCase();
                    if (previewCurrent) previewCurrent.style.backgroundColor = confirmedColor;
                }
            }

            function openColorPicker() {
                if (!popover) return;
                lastColorPickerOpenTime = Date.now();
                isMouseDownInsidePicker = false;
                isInteractingWithPicker = false;
                confirmedColor = (global.SenseyFlow && global.SenseyFlow.selectedColor) || '#8B5CF6';
                if (previewCurrent) previewCurrent.style.backgroundColor = confirmedColor;
                setPickerFromHex(confirmedColor, false);
                popover.classList.add('open');
            }

            function closeColorPicker(apply) {
                if (!popover) return;
                isMouseDownInsidePicker = false;
                isInteractingWithPicker = false;
                if (apply) {
                    var rgb = hsvToRgb(currentHue, currentSat, currentVal);
                    var newHex = rgbToHex(rgb[0], rgb[1], rgb[2]);
                    confirmedColor = newHex;
                    updateColorState(newHex);
                } else {
                    // Revert to confirmed color on Cancel or Close
                    updateColorState(confirmedColor);
                    setPickerFromHex(confirmedColor, false);
                }
                popover.classList.remove('open');
            }

            // Stop any clicks inside popover from bubbling to document outside-click handler
            if (popover && !popover._hasPopoverStopListener) {
                popover._hasPopoverStopListener = true;
                popover.addEventListener('click', function (e) {
                    e.stopPropagation();
                });
            }

            // Spectrum drag listeners
            function handleSpectrumMove(e) {
                if (!spectrumWrap) return;
                var rect = spectrumWrap.getBoundingClientRect();
                var x = clamp(0, rect.width, e.clientX - rect.left);
                var y = clamp(0, rect.height, e.clientY - rect.top);
                currentSat = x / rect.width;
                currentVal = 1 - (y / rect.height);
                renderCurrentHSV(true);
            }

            if (spectrumWrap && !spectrumWrap._hasSpectrumListener) {
                spectrumWrap._hasSpectrumListener = true;
                spectrumWrap.addEventListener('mousedown', function (e) {
                    isDraggingSpectrum = true;
                    isMouseDownInsidePicker = true;
                    isInteractingWithPicker = true;
                    handleSpectrumMove(e);
                    e.preventDefault(); // Prevent unwanted text selection while dragging canvas
                });
                document.addEventListener('mousemove', function (e) {
                    if (isDraggingSpectrum) {
                        handleSpectrumMove(e);
                    }
                });
                document.addEventListener('mouseup', function () {
                    isDraggingSpectrum = false;
                });
            }

            // Hue slider listener - both input and change for cross-browser & CEF click responsiveness
            if (hueSlider && !hueSlider._hasHueListener) {
                hueSlider._hasHueListener = true;
                var onHueChange = function () {
                    currentHue = parseFloat(hueSlider.value);
                    drawSpectrum(currentHue);
                    renderCurrentHSV(true);
                };
                hueSlider.addEventListener('input', onHueChange);
                hueSlider.addEventListener('change', onHueChange);
            }

            // Alpha slider listener - both input and change
            if (alphaSlider && !alphaSlider._hasAlphaListener) {
                alphaSlider._hasAlphaListener = true;
                var onAlphaChange = function () {
                    currentAlpha = parseInt(alphaSlider.value, 10);
                    if (alphaValText) alphaValText.textContent = currentAlpha + '%';
                };
                alphaSlider.addEventListener('input', onAlphaChange);
                alphaSlider.addEventListener('change', onAlphaChange);
            }

            // Slider drag guards to prevent outside click dismissal while dragging sliders
            [hueSlider, alphaSlider].forEach(function (slider) {
                if (slider && !slider._hasSliderDragGuard) {
                    slider._hasSliderDragGuard = true;
                    slider.addEventListener('mousedown', function () {
                        isMouseDownInsidePicker = true;
                        isInteractingWithPicker = true;
                    });
                    slider.addEventListener('click', function (e) {
                        e.stopPropagation();
                    });
                }
            });

            // Preset swatches
            var presetDots = document.querySelectorAll('.sf-cp-preset-dot');
            presetDots.forEach(function (dot) {
                if (!dot._hasPresetListener) {
                    dot._hasPresetListener = true;
                    dot.addEventListener('click', function (e) {
                        if (e) e.stopPropagation();
                        var hex = dot.getAttribute('data-hex');
                        if (hex) setPickerFromHex(hex, false);
                    });
                }
            });

            // Hex input
            if (hexInput && !hexInput._hasHexInputListener) {
                hexInput._hasHexInputListener = true;
                hexInput.addEventListener('input', function () {
                    var val = hexInput.value.trim();
                    if (/^#?[0-9A-Fa-f]{6}$/.test(val) || /^#?[0-9A-Fa-f]{3}$/.test(val)) {
                        setPickerFromHex(val, false);
                    }
                });
            }

            // RGB inputs
            function handleRgbInput() {
                var r = clamp(0, 255, parseInt(rInput ? rInput.value : 0, 10) || 0);
                var g = clamp(0, 255, parseInt(gInput ? gInput.value : 0, 10) || 0);
                var b = clamp(0, 255, parseInt(bInput ? bInput.value : 0, 10) || 0);
                var hex = rgbToHex(r, g, b);
                setPickerFromHex(hex, false);
            }
            [rInput, gInput, bInput].forEach(function (inp) {
                if (inp && !inp._hasRgbListener) {
                    inp._hasRgbListener = true;
                    inp.addEventListener('input', handleRgbInput);
                }
            });

            // Commit on Enter in input fields
            [hexInput, rInput, gInput, bInput].forEach(function (inp) {
                if (inp && !inp._hasInputEnterGuard) {
                    inp._hasInputEnterGuard = true;
                    inp.addEventListener('keydown', function (e) {
                        if (e.key === 'Enter' || e.keyCode === 13) {
                            e.preventDefault();
                            e.stopPropagation();
                            closeColorPicker(true);
                        }
                    });
                }
            });

            // Action buttons
            if (btnApply && !btnApply._hasApplyListener) {
                btnApply._hasApplyListener = true;
                btnApply.addEventListener('click', function (e) {
                    e.stopPropagation();
                    closeColorPicker(true);
                });
            }
            if (btnCancel && !btnCancel._hasCancelListener) {
                btnCancel._hasCancelListener = true;
                btnCancel.addEventListener('click', function (e) {
                    e.stopPropagation();
                    closeColorPicker(false);
                });
            }
            if (btnClose && !btnClose._hasCloseListener) {
                btnClose._hasCloseListener = true;
                btnClose.addEventListener('click', function (e) {
                    e.stopPropagation();
                    closeColorPicker(false);
                });
            }

            // Swatch trigger & badge triggers
            var trigger = document.getElementById('lbl-quick-solid-color');
            if (trigger && !trigger._hasTriggerListener) {
                trigger._hasTriggerListener = true;
                trigger.addEventListener('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (popover && popover.classList.contains('open')) {
                        closeColorPicker(false);
                    } else {
                        openColorPicker();
                    }
                });
            }
            if (badge && !badge._hasBadgePopListener) {
                badge._hasBadgePopListener = true;
                badge.addEventListener('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (popover && popover.classList.contains('open')) {
                        closeColorPicker(false);
                    } else {
                        openColorPicker();
                    }
                });
            }

            // Export methods to open picker, close picker, and update color
            this.openColorPicker = openColorPicker;
            this.closeColorPicker = closeColorPicker;
            this.updateColorState = updateColorState;

            // Initial sync
            updateColorState(picker ? picker.value : '#8B5CF6');
        },

        /**
         * First Launch Welcome & Support Modal (100% Free, Creator Support, No Blockers)
         */
        initWelcomeModal: function () {
            var modal = document.getElementById('welcome-modal');
            if (!modal) return;

            var seen = true;
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    var val = localStorage.getItem('senseiflowWelcomeSeen') || localStorage.senseiflowWelcomeSeen;
                    if (val === 'force_show') seen = false;
                }
            } catch (e) {
                // If localStorage is unavailable or corrupted: fail gracefully, open SenseiFlow normally
                seen = true;
            }

            if (!seen) {
                document.documentElement.classList.add('sf-gate-active');
                modal.style.display = 'flex';
            } else {
                document.documentElement.classList.remove('sf-gate-active');
                modal.style.display = 'none';
            }

            var subBtn = document.getElementById('btn-welcome-subscribe');
            var contBtn = document.getElementById('btn-welcome-continue');
            var url = (global.SenseyFlow && global.SenseyFlow.Config && global.SenseyFlow.Config.YOUTUBE_URL) ||
                      'https://www.youtube.com/channel/UCRKBXr6yFA8D1mRJG_Uc1UA';

            var openExternal = function (e) {
                if (e) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                try {
                    if (global.SenseyFlow && global.SenseyFlow.Bridge && typeof global.SenseyFlow.Bridge.openURL === 'function') {
                        global.SenseyFlow.Bridge.openURL(url);
                    } else if (typeof window !== 'undefined' && window.cep && window.cep.util && typeof window.cep.util.openURLInDefaultBrowser === 'function') {
                        window.cep.util.openURLInDefaultBrowser(url);
                    } else if (typeof window !== 'undefined') {
                        window.open(url, '_blank');
                    }
                } catch (err) {
                    try { window.open(url, '_blank'); } catch (e2) {}
                }
            };

            if (subBtn && !subBtn._hasSubListener) {
                subBtn._hasSubListener = true;
                subBtn.addEventListener('click', openExternal);
            }

            var contBtn = document.getElementById('btn-welcome-continue');
            var okBtn = document.getElementById('btn-welcome-ok');
            var dismissWelcome = function (e) {
                if (e) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                try {
                    if (typeof window !== 'undefined' && window.localStorage) {
                        localStorage.setItem('senseiflowWelcomeSeen', 'true');
                        localStorage.senseiflowWelcomeSeen = 'true';
                    }
                } catch (err) {
                    // Fail gracefully
                }
                document.documentElement.classList.remove('sf-gate-active');
                modal.style.display = 'none';
            };

            if (contBtn && !contBtn._hasContListener) {
                contBtn._hasContListener = true;
                contBtn.addEventListener('click', dismissWelcome);
            }
            if (okBtn && !okBtn._hasContListener) {
                okBtn._hasContListener = true;
                okBtn.addEventListener('click', dismissWelcome);
            }
        },

        /**
         * Real-time Ease In / Ease Out slider synchronization with debouncing
         */
        initSliders: function () {
            var sliderIn = document.getElementById('basic-ease-in');
            var valIn = document.getElementById('basic-val-in');
            var sliderOut = document.getElementById('basic-ease-out');
            var valOut = document.getElementById('basic-val-out');
            var easeDebounceTimer = null;

            function updateLabels() {
                var inV = sliderIn ? parseFloat(sliderIn.value) || 0 : 0;
                var outV = sliderOut ? parseFloat(sliderOut.value) || 0 : 0;
                if (sliderIn && valIn) valIn.textContent = inV + '%';
                if (sliderOut && valOut) valOut.textContent = outV + '%';

                // Real-time canvas curve synchronization
                if (global.SenseyFlow && global.SenseyFlow.GraphEditor && typeof global.SenseyFlow.GraphEditor.setEaseFromSliders === 'function') {
                    global.SenseyFlow.GraphEditor.setEaseFromSliders(outV, inV);
                }
            }

            function dispatchDebouncedEase() {
                if (easeDebounceTimer) clearTimeout(easeDebounceTimer);
                easeDebounceTimer = setTimeout(function () {
                    var inV = sliderIn ? parseFloat(sliderIn.value) || 50 : 50;
                    var outV = sliderOut ? parseFloat(sliderOut.value) || 50 : 50;
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Easing) {
                        global.SenseyFlow.Modules.Easing.applySlidersEase({ inInfluence: inV, outInfluence: outV });
                    }
                }, 60);
            }

            if (sliderIn && !sliderIn._hasEaseListener) {
                sliderIn._hasEaseListener = true;
                sliderIn.addEventListener('input', updateLabels);
                sliderIn.addEventListener('change', dispatchDebouncedEase);
            }

            if (sliderOut && !sliderOut._hasEaseListener) {
                sliderOut._hasEaseListener = true;
                sliderOut.addEventListener('input', updateLabels);
                sliderOut.addEventListener('change', dispatchDebouncedEase);
            }

            // Sync preset buttons click with sliders and graph canvas
            document.querySelectorAll('[data-preset]').forEach(function (btn) {
                if (btn._hasPresetListener) return;
                btn._hasPresetListener = true;
                btn.addEventListener('click', function () {
                    var p = btn.getAttribute('data-preset');
                    if (!p) return;
                    if (global.SenseyFlow && global.SenseyFlow.GraphEditor && typeof global.SenseyFlow.GraphEditor.loadPreset === 'function') {
                        global.SenseyFlow.GraphEditor.loadPreset(p);
                    }
                    if (p === 'linear' && sliderIn && sliderOut) {
                        sliderIn.value = 17; sliderOut.value = 17; updateLabels();
                    } else if (p === 'easein' && sliderIn && sliderOut) {
                        sliderIn.value = 60; sliderOut.value = 15; updateLabels();
                    } else if (p === 'easeout' && sliderIn && sliderOut) {
                        sliderIn.value = 15; sliderOut.value = 60; updateLabels();
                    } else if (p === 'easeinout' && sliderIn && sliderOut) {
                        sliderIn.value = 50; sliderOut.value = 50; updateLabels();
                    } else if (p === 'quad' && sliderIn && sliderOut) {
                        sliderIn.value = 45; sliderOut.value = 45; updateLabels();
                    } else if (p === 'cubic' && sliderIn && sliderOut) {
                        sliderIn.value = 65; sliderOut.value = 65; updateLabels();
                    } else if ((p === 'back' || p === 'elastic') && sliderIn && sliderOut) {
                        sliderIn.value = 75; sliderOut.value = 75; updateLabels();
                    } else if (p === 'hardin' && sliderIn && sliderOut) {
                        sliderIn.value = 98; sliderOut.value = 5; updateLabels();
                    } else if (p === 'hardout' && sliderIn && sliderOut) {
                        sliderIn.value = 5; sliderOut.value = 98; updateLabels();
                    } else if (p === 'hardinout' && sliderIn && sliderOut) {
                        sliderIn.value = 95; sliderOut.value = 95; updateLabels();
                    }
                });
            });
        },

        /**
         * Lightweight Popover system for Number Counter and Color Picker
         */
        initPopovers: function () {
            if (this._hasGlobalPopListener) return;
            this._hasGlobalPopListener = true;

            document.addEventListener('click', function (e) {
                var trigger = e.target.closest('[data-popover]');
                if (trigger) {
                    e.stopPropagation();
                    var targetId = trigger.getAttribute('data-popover');
                    var pop = document.getElementById(targetId);
                    if (pop) {
                        var isOpen = pop.classList.contains('open');
                        document.querySelectorAll('.sf-basic-popover.open').forEach(function (p) {
                            p.classList.remove('open');
                        });
                        if (!isOpen) {
                            pop.classList.add('open');
                        }
                    }
                    return;
                }

                // Close button inside popover
                var closeBtn = e.target.closest('.sf-popover-close');
                if (closeBtn) {
                    var parentPop = closeBtn.closest('.sf-basic-popover');
                    if (parentPop) {
                        if (parentPop.id === 'popover-color-picker' && global.SenseyFlow && global.SenseyFlow.Basic && typeof global.SenseyFlow.Basic.closeColorPicker === 'function') {
                            global.SenseyFlow.Basic.closeColorPicker(false);
                        } else {
                            parentPop.classList.remove('open');
                        }
                    }
                    return;
                }

                // Click outside popover closes it
                if (!e.target.closest('.sf-basic-popover')) {
                    if (isMouseDownInsidePicker || isInteractingWithPicker) {
                        return;
                    }
                    if (e.target.closest('#lbl-quick-solid-color') || e.target.closest('#quick-color-hex-tag') || e.target.closest('[data-popover]')) {
                        return;
                    }
                    if (Date.now() - lastColorPickerOpenTime < 200) {
                        return;
                    }
                    document.querySelectorAll('.sf-basic-popover.open').forEach(function (p) {
                        if (p.id === 'popover-color-picker' && global.SenseyFlow && global.SenseyFlow.Basic && typeof global.SenseyFlow.Basic.closeColorPicker === 'function') {
                            global.SenseyFlow.Basic.closeColorPicker(false);
                        } else {
                            p.classList.remove('open');
                        }
                    });
                }
            });

            // Escape key dismisses popovers and reverts unconfirmed color picker edits
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' || e.keyCode === 27) {
                    document.querySelectorAll('.sf-basic-popover.open').forEach(function (p) {
                        if (p.id === 'popover-color-picker' && global.SenseyFlow && global.SenseyFlow.Basic && typeof global.SenseyFlow.Basic.closeColorPicker === 'function') {
                            global.SenseyFlow.Basic.closeColorPicker(false);
                        } else {
                            p.classList.remove('open');
                        }
                    });
                }
            });
        },

        /**
         * Number Counter generator apply trigger
         */
        initNumberCounterApply: function () {
            var applyBtn = document.getElementById('btn-basic-apply-counter');
            if (applyBtn && !applyBtn._hasCounterApplyListener) {
                applyBtn._hasCounterApplyListener = true;
                applyBtn.addEventListener('click', function () {
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Animation) {
                        global.SenseyFlow.Modules.Animation.createNumberCounter();
                    }
                    var pop = document.getElementById('popover-counter');
                    if (pop) pop.classList.remove('open');
                });
            }
        },

        /**
         * Composition / Selection align mode toggle
         */
        initAlignToggles: function () {
            var pills = document.querySelectorAll('.sf-target-pill');
            pills.forEach(function (pill) {
                if (pill._hasPillListener) return;
                pill._hasPillListener = true;
                pill.addEventListener('click', function () {
                    pills.forEach(function (p) { p.classList.remove('active'); });
                    pill.classList.add('active');
                    var target = pill.getAttribute('data-align-target') || 'comp';
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Align) {
                        global.SenseyFlow.Modules.Align.currentTarget = target;
                    }
                });
            });
        },

        /**
         * 3x3 Anchor grid active state & center comp double-click
         */
        initAnchorGrid: function () {
            var anchorBtns = document.querySelectorAll('.sf-anchor-btn[data-point]');
            anchorBtns.forEach(function (btn) {
                if (btn._hasAnchorBtnListener) return;
                btn._hasAnchorBtnListener = true;
                btn.addEventListener('click', function () {
                    anchorBtns.forEach(function (b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                });
            });

            var centerBtn = document.querySelector('.sf-anchor-center');
            var centerBar = document.getElementById('btn-anchor-center-bar');

            var activateCenter = function () {
                anchorBtns.forEach(function (b) { b.classList.remove('active'); });
                if (centerBtn) centerBtn.classList.add('active');
            };

            var dblClickCenterComp = function () {
                if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Anchor) {
                    global.SenseyFlow.Modules.Anchor.centerComp();
                }
            };

            if (centerBtn && !centerBtn._hasCenterDblListener) {
                centerBtn._hasCenterDblListener = true;
                centerBtn.addEventListener('dblclick', dblClickCenterComp);
            }

            if (centerBar && !centerBar._hasCenterBarListener) {
                centerBar._hasCenterBarListener = true;
                centerBar.addEventListener('click', activateCenter);
                centerBar.addEventListener('dblclick', dblClickCenterComp);
            }
        },

        /**
         * Connect PRO buttons and creator signature to open user's official YouTube channel
         */
        initProTeaser: function () {
            var url = (global.SenseyFlow && global.SenseyFlow.Config && global.SenseyFlow.Config.YOUTUBE_URL) ||
                      'https://www.youtube.com/channel/UCRKBXr6yFA8D1mRJG_Uc1UA';

            var openExternal = function (e) {
                if (e) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                try {
                    if (global.SenseyFlow && global.SenseyFlow.Bridge && typeof global.SenseyFlow.Bridge.openURL === 'function') {
                        global.SenseyFlow.Bridge.openURL(url);
                    } else if (typeof window !== 'undefined' && window.cep && window.cep.util && typeof window.cep.util.openURLInDefaultBrowser === 'function') {
                        window.cep.util.openURLInDefaultBrowser(url);
                    } else if (typeof window !== 'undefined') {
                        window.open(url, '_blank');
                    }
                } catch (err) {
                    try {
                        window.open(url, '_blank');
                    } catch (e2) {
                        console.error('Failed to open YouTube URL:', err);
                    }
                }
            };

            var proBadge = document.getElementById('btn-pro-teaser');
            if (proBadge && !proBadge._hasProListener) {
                proBadge._hasProListener = true;
                proBadge.setAttribute('data-tooltip', 'Explore Senseitube AI');
                proBadge.addEventListener('click', openExternal);
            }

            var footerPro = document.getElementById('footer-pro-link');
            if (footerPro && !footerPro._hasFootListener) {
                footerPro._hasFootListener = true;
                footerPro.setAttribute('data-tooltip', 'Explore Senseitube AI');
                footerPro.addEventListener('click', openExternal);
            }

            var brandSig = document.getElementById('align-brand-signature');
            if (brandSig && !brandSig._hasSigListener) {
                brandSig._hasSigListener = true;
                brandSig.addEventListener('click', openExternal);
            }

            var learnMore = document.getElementById('btn-pro-learn-more');
            if (learnMore && !learnMore._hasLearnListener) {
                learnMore._hasLearnListener = true;
                learnMore.addEventListener('click', openExternal);
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Basic = Basic;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Basic;
    }

    // Auto-init when DOM is ready
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () { Basic.init(); });
        } else {
            Basic.init();
        }
    }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
