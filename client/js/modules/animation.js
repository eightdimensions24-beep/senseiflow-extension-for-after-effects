/**
 * SenseyFlow Frontend Module - Animation Tools, Number Counter, Trim Paths & Bounce Engine
 * @namespace SenseyFlow.Modules.Animation
 * 
 * STEP 8: Copy Layer Animation
 * STEP 10: Inertial Bounce Physics Engine
 * STEP 11: Comprehensive Animation Tools:
 * - Number Counter (Slider keyframes, formatted text expression)
 * - Trim Paths Tools (Add Trim Paths, Set Start/End/Offset, Quick Animation presets)
 * - Enhanced Copy Layer Animation (Position toggle, timing alignment)
 * - Animation Utilities (Hold First/Last, Loop Animation, Clear Animation)
 */
(function (global) {
    'use strict';

    var BOUNCE_PRESETS = {
        'soft': { dur: 2.0, intensity: 20, freq: 2.0, decay: 8.5, name: 'Soft' },
        'normal': { dur: 2.0, intensity: 40, freq: 3.0, decay: 5.0, name: 'Normal' },
        'strong': { dur: 2.2, intensity: 75, freq: 3.5, decay: 4.0, name: 'Strong' },
        'fast': { dur: 1.2, intensity: 30, freq: 5.5, decay: 7.5, name: 'Fast' },
        'heavy': { dur: 3.2, intensity: 100, freq: 1.8, decay: 2.8, name: 'Heavy' }
    };

    var Animation = {
        id: 'animation',
        name: 'Animation Tools',
        version: '1.0.0',
        isLoaded: false,
        activeBouncePreset: 'normal',

        /**
         * Initialize module and bind UI controls
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('animation', function (action, payload) {
                    self.handleUIAction(action, payload);
                });

                global.SenseyFlow.UI.registerFeature('bounce', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindBounceSliderEvents();
            this.bindAnimationButtons();
            this.syncUIWithPreset(this.activeBouncePreset || 'normal');
        },

        updatePresetButtonHighlight: function (activePresetKey) {
            var cleanKey = activePresetKey ? String(activePresetKey).toLowerCase() : null;
            this.activeBouncePreset = cleanKey;
            var presetBtns = document.querySelectorAll('[data-bounce-preset]');
            presetBtns.forEach(function (btn) {
                var p = (btn.getAttribute('data-bounce-preset') || '').toLowerCase();
                if (cleanKey && p === cleanKey) {
                    btn.classList.add('active');
                    btn.classList.remove('sf-btn-accent', 'sf-btn-purple-accent');
                } else {
                    btn.classList.remove('active', 'sf-btn-accent', 'sf-btn-purple-accent');
                }
            });
        },

        checkActivePresetMatch: function () {
            var sAmp = document.getElementById('bounce-amp') || document.getElementById('bounce-intensity');
            var sFreq = document.getElementById('bounce-freq');
            var sDecay = document.getElementById('bounce-decay');
            if (!sAmp || !sFreq || !sDecay) return;

            var curInt = parseFloat(sAmp.value);
            var curFrq = parseFloat(sFreq.value);
            var curDec = parseFloat(sDecay.value);

            var matchedKey = null;
            for (var key in BOUNCE_PRESETS) {
                if (BOUNCE_PRESETS.hasOwnProperty(key)) {
                    var p = BOUNCE_PRESETS[key];
                    if (Math.abs(curInt - p.intensity) < 1.0 &&
                        Math.abs(curFrq - p.freq) < 0.1 &&
                        Math.abs(curDec - p.decay) < 0.1) {
                        matchedKey = key;
                        break;
                    }
                }
            }
            this.updatePresetButtonHighlight(matchedKey);
        },

        /**
         * Bind local UI events for Bounce sliders (local update only, zero ExtendScript flood during drag)
         */
        bindBounceSliderEvents: function () {
            var self = this;
            var sAmp = document.getElementById('bounce-amp');
            var sIntensity = document.getElementById('bounce-intensity');
            var vIntensity = document.getElementById('bounce-intensity-val');

            function onAmpInput() {
                var val = sAmp ? sAmp.value : (sIntensity ? sIntensity.value : 50);
                if (sIntensity) sIntensity.value = val;
                if (sAmp && sAmp.value !== val) sAmp.value = val;
                if (vIntensity) vIntensity.textContent = val;
                self.checkActivePresetMatch();
            }

            if (sAmp) sAmp.addEventListener('input', onAmpInput);
            if (sIntensity) sIntensity.addEventListener('input', onAmpInput);

            var sFreq = document.getElementById('bounce-freq');
            var vFreq = document.getElementById('bounce-freq-val');
            if (sFreq) {
                sFreq.addEventListener('input', function () {
                    if (vFreq) vFreq.textContent = parseFloat(sFreq.value).toFixed(1);
                    self.checkActivePresetMatch();
                });
            }

            var sDecay = document.getElementById('bounce-decay');
            var vDecay = document.getElementById('bounce-decay-val');
            if (sDecay) {
                sDecay.addEventListener('input', function () {
                    if (vDecay) vDecay.textContent = parseFloat(sDecay.value).toFixed(1);
                    self.checkActivePresetMatch();
                });
            }

            var inDur = document.getElementById('bounce-duration');
            if (inDur) {
                inDur.addEventListener('input', function () {
                    self.checkActivePresetMatch();
                });
            }
        },

        /**
         * Bind local UI controls for Bounce presets (routed through UI action delegation)
         */
        bindAnimationButtons: function () {
            // Preset clicks are cleanly routed through UI action delegation to prevent duplicate executions.
        },

        /**
         * Master action router for UI elements with data-action
         */
        handleUIAction: function (action, payload) {
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

            switch (cleanAction) {
                // STEP 10: Bounce
                case 'bounce':
                case 'applybounce':
                    var pKey = payload ? (payload.preset || payload.param) : null;
                    if (pKey && BOUNCE_PRESETS.hasOwnProperty(pKey.toLowerCase())) {
                        this.applyPreset(pKey.toLowerCase());
                    } else {
                        this.applyBounce();
                    }
                    break;

                case 'applypreset':
                    var preset = payload ? (payload.preset || payload.param) : 'normal';
                    this.applyPreset(preset);
                    break;

                // STEP 11: Number Counter
                case 'createcounter':
                case 'createnumbercounter':
                case 'numbercounter':
                    this.createNumberCounter();
                    break;

                // STEP 11: Trim Paths
                case 'addtrimpaths':
                case 'trimpaths':
                    this.addTrimPaths();
                    break;

                case 'settrimpaths':
                    this.setTrimPaths();
                    break;

                case 'animatetrimpaths':
                    var trimPreset = payload ? (payload.preset || payload.param) : 'trimIn';
                    this.animateTrimPaths(trimPreset, undefined, payload && payload.shiftKey);
                    break;

                case 'trimin':
                case 'drawon':
                    if (payload && payload.shiftKey) {
                        this.animateTrimPaths('trimIn', 1.5, true);
                    } else {
                        this.animateTrimPaths('trimIn', 1.5);
                    }
                    break;

                case 'trimout':
                case 'drawoff':
                    if (payload && payload.shiftKey) {
                        this.animateTrimPaths('trimOut', 1.5, true);
                    } else {
                        this.animateTrimPaths('trimOut', 1.5);
                    }
                    break;

                // STEP 8 & 11: Copy & Paste Animation
                case 'copy':
                case 'copyanimation':
                case 'copylayeranimation':
                    this.copyAnimation();
                    break;

                case 'paste':
                case 'pasteanimation':
                case 'pastelayeranimation':
                    this.pasteAnimation();
                    break;

                case 'copyeffects':
                case 'copyfx':
                    this.copyEffects();
                    break;

                case 'pasteeffects':
                case 'pastefx':
                    this.pasteEffects();
                    break;

                // STEP 11: Animation Utilities
                case 'holdfirst':
                case 'holdfirstframe':
                    this.holdFirst();
                    break;

                case 'holdlast':
                case 'holdlastframe':
                    this.holdLast();
                    break;

                case 'clear':
                case 'clearanimation':
                    this.clearAnimation();
                    break;

                case 'loop':
                case 'loopanimation':
                    var loopType = payload ? (payload.type || payload.param) : 'cycle';
                    this.loopAnimation(loopType);
                    break;

                case 'loopin':
                    this.loopAnimation('in');
                    break;

                case 'loopout':
                    this.loopAnimation('out');
                    break;

                default:
                    if (BOUNCE_PRESETS.hasOwnProperty(cleanAction)) {
                        this.applyPreset(cleanAction);
                    }
                    break;
            }
        },

        // ==========================================
        // 1. NUMBER COUNTER METHODS
        // ==========================================

        /**
         * Create an animated Number Counter with current UI parameters
         */
        createNumberCounter: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var inStart = document.getElementById('counter-start');
            var inEnd = document.getElementById('counter-end');
            var inDur = document.getElementById('counter-duration');
            var inDec = document.getElementById('counter-decimals');
            var inPfx = document.getElementById('counter-prefix');
            var inSfx = document.getElementById('counter-postfix');
            var cbCommas = document.getElementById('counter-commas');
            var inZeros = document.getElementById('counter-zeros');
            var cbUseSel = document.getElementById('counter-use-selected');

            var rawStart = inStart ? String(inStart.value).replace(/,/g, '').trim() : '0';
            var rawEnd = inEnd ? String(inEnd.value).replace(/,/g, '').trim() : '100';
            var startVal = parseFloat(rawStart);
            var endVal = parseFloat(rawEnd);
            var duration = inDur ? parseFloat(inDur.value) : 2.0;
            var decimals = inDec ? parseInt(inDec.value, 10) : 0;
            var prefix = inPfx ? inPfx.value : '';
            var suffix = inSfx ? inSfx.value : '';
            var useCommas = cbCommas ? Boolean(cbCommas.checked) : false;
            var leadingZeros = inZeros ? parseInt(inZeros.value, 10) : 0;
            var useSelected = cbUseSel ? Boolean(cbUseSel.checked) : true;

            if (isNaN(startVal)) startVal = 0;
            if (isNaN(endVal)) endVal = 100;
            if (isNaN(duration) || duration <= 0) duration = 2.0;
            if (isNaN(decimals) || decimals < 0) decimals = 0;
            if (isNaN(leadingZeros) || leadingZeros < 0) leadingZeros = 0;

            var payload = {
                start: startVal,
                end: endVal,
                duration: duration,
                decimals: decimals,
                prefix: prefix,
                suffix: suffix,
                commas: useCommas,
                leadingZeros: leadingZeros,
                useSelected: useSelected
            };

            bridge.call('animation.createNumberCounter', payload, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Number Counter created.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to create Number Counter.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        // ==========================================
        // 2. TRIM PATHS METHODS
        // ==========================================

        /**
         * Add Trim Paths operator to selected Shape Layer(s)
         */
        addTrimPaths: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('animation.addTrimPaths', {}, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Trim Paths added.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Select a Shape Layer first.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Set static Start, End, and Offset values on Trim Paths
         */
        setTrimPaths: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var inStart = document.getElementById('trim-start');
            var inEnd = document.getElementById('trim-end');
            var inOffset = document.getElementById('trim-offset');

            var startVal = inStart ? parseFloat(inStart.value) : 0;
            var endVal = inEnd ? parseFloat(inEnd.value) : 100;
            var offsetVal = inOffset ? parseFloat(inOffset.value) : 0;

            if (isNaN(startVal)) startVal = 0;
            if (isNaN(endVal)) endVal = 100;
            if (isNaN(offsetVal)) offsetVal = 0;

            var payload = {
                start: startVal,
                end: endVal,
                offset: offsetVal
            };

            bridge.call('animation.setTrimPaths', payload, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Trim Paths values updated.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to update Trim Paths.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Animate Trim Paths using a preset (trimIn, trimOut, drawOn, drawOff, reveal, hide)
         */
        animateTrimPaths: function (preset, explicitDuration, shiftKey) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var inDur = document.getElementById('trim-duration');
            var duration = (explicitDuration !== undefined) ? Number(explicitDuration) : (inDur ? parseFloat(inDur.value) : 1.5);
            if (isNaN(duration) || duration <= 0) duration = 1.5;

            var payload = {
                preset: preset || 'trimIn',
                duration: duration,
                shiftKey: Boolean(shiftKey)
            };

            bridge.call('animation.animateTrimPaths', payload, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Trim Paths animation created.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to animate Trim Paths.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        // ==========================================
        // 3. ENHANCED COPY LAYER ANIMATION
        // ==========================================

        animationClipboard: null,

        // ==========================================
        // 3. ENHANCED COPY & PASTE LAYER ANIMATION
        // ==========================================

        /**
         * Copy animation from selected source layer into extension clipboard
         */
        copyAnimation: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var self = this;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var cbPos = document.getElementById('anim-copy-pos') || document.getElementById('keyframes-copy-pos');
            var selAlign = document.getElementById('anim-copy-align');

            var copyPos = cbPos ? Boolean(cbPos.checked) : true;
            var alignMode = selAlign ? selAlign.value : 'inPoint';

            var payload = {
                copyOnly: true,
                copyPosition: copyPos,
                alignMode: alignMode
            };

            bridge.call('animation.copyLayerAnimation', payload, function (response) {
                var statusEl = document.getElementById('anim-clipboard-status');
                if (response && response.success) {
                    if (response.data && response.data.copiedAnimation) {
                        self.animationClipboard = response.data.copiedAnimation;
                        var propCount = response.data.copiedAnimation.properties ? response.data.copiedAnimation.properties.length : 0;
                        if (statusEl) statusEl.textContent = 'Copied: ' + propCount + ' properties';
                        if (notifications) notifications.success('Animation copied (' + propCount + ' properties).');
                    } else {
                        if (statusEl) statusEl.textContent = 'Animation copied';
                        if (notifications) notifications.success(response.message || 'Animation copied.');
                    }
                } else if (response && response.warning) {
                    if (statusEl) statusEl.textContent = 'Warning: ' + response.message;
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Select a source layer to copy animation.';
                    if (statusEl) statusEl.textContent = 'Error: ' + msg;
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Paste animation from extension clipboard onto selected target layers
         */
        pasteAnimation: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var statusEl = document.getElementById('anim-clipboard-status');
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            if (!this.animationClipboard || !this.animationClipboard.properties || this.animationClipboard.properties.length === 0) {
                if (statusEl) statusEl.textContent = 'Nothing copied yet';
                if (notifications) notifications.warn('Nothing copied yet. Select a source layer and click Copy Animation first.');
                return;
            }

            var cbPos = document.getElementById('anim-copy-pos') || document.getElementById('keyframes-copy-pos');
            var selAlign = document.getElementById('anim-copy-align');
            var cbOverwrite = document.getElementById('anim-copy-overwrite');

            var copyPos = cbPos ? Boolean(cbPos.checked) : true;
            var alignMode = selAlign ? selAlign.value : 'inPoint';
            var overwrite = cbOverwrite ? Boolean(cbOverwrite.checked) : false;

            var payload = {
                animationData: this.animationClipboard,
                copyPosition: copyPos,
                alignMode: alignMode,
                overwrite: overwrite
            };

            bridge.call('animation.pasteLayerAnimation', payload, function (response) {
                if (response && response.success) {
                    var pCount = (response.data && response.data.pastedCount !== undefined) ? response.data.pastedCount : 1;
                    if (statusEl) statusEl.textContent = 'Pasted to ' + pCount + (pCount === 1 ? ' layer' : ' layers');
                    if (notifications) notifications.success(response.message || 'Animation pasted.');
                } else if (response && response.warning) {
                    if (statusEl) statusEl.textContent = 'Warning: ' + response.message;
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to paste animation.';
                    if (statusEl) statusEl.textContent = 'Error: ' + msg;
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Copy effects and keyframes from selected source layer into clipboard
         */
        copyEffects: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var self = this;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('keyframes.copyEffects', {}, function (response) {
                var statusEl = document.getElementById('anim-clipboard-status');
                if (response && response.success) {
                    if (response.data && response.data.effectClipboard) {
                        self.effectClipboard = response.data.effectClipboard;
                    }
                    var count = (response.data && response.data.effectCount !== undefined) ? response.data.effectCount : 0;
                    if (statusEl) statusEl.textContent = 'Copied: ' + count + ' FX';
                    if (notifications) notifications.success(response.message || 'Effects copied.');
                } else if (response && response.warning) {
                    if (statusEl) statusEl.textContent = 'Warning: ' + response.message;
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to copy effects.';
                    if (statusEl) statusEl.textContent = 'Error: ' + msg;
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Paste copied effects and keyframes onto selected target layer(s)
         */
        pasteEffects: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var statusEl = document.getElementById('anim-clipboard-status');
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var payload = {};
            if (this.effectClipboard) {
                payload.effectClipboard = this.effectClipboard;
            }

            bridge.call('keyframes.pasteEffects', payload, function (response) {
                if (response && response.success) {
                    var pCount = (response.data && response.data.layersCount !== undefined) ? response.data.layersCount : 1;
                    var skipped = (response.data && response.data.skipped) ? response.data.skipped : [];
                    if (skipped.length > 0) {
                        if (statusEl) statusEl.textContent = 'Pasted FX (skipped ' + skipped.length + ')';
                        if (notifications) notifications.warn('Effect unavailable — skipped: ' + skipped.join(', '));
                    } else {
                        if (statusEl) statusEl.textContent = 'Pasted FX to ' + pCount + (pCount === 1 ? ' layer' : ' layers');
                        if (notifications) notifications.success(response.message || 'Effects pasted.');
                    }
                } else if (response && response.warning) {
                    if (statusEl) statusEl.textContent = 'Warning: ' + response.message;
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to paste effects.';
                    if (statusEl) statusEl.textContent = 'Error: ' + msg;
                    if (notifications) notifications.error(msg);
                }
            });
        },

        // ==========================================
        // 4. ANIMATION UTILITIES METHODS
        // ==========================================

        /**
         * Set Hold interpolation on first keyframe
         */
        holdFirst: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('animation.holdFirst', {}, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Hold First Frame applied.');
                } else {
                    var msg = (response && response.message) ? response.message : 'No animated properties found.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Set Hold interpolation on last keyframe
         */
        holdLast: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('animation.holdLast', {}, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Hold Last Frame applied.');
                } else {
                    var msg = (response && response.message) ? response.message : 'No animated properties found.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Clear keyframes from selected properties preserving current playhead value
         */
        clearAnimation: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('animation.clear', {}, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Animation cleared.');
                } else {
                    var msg = (response && response.message) ? response.message : 'No animated properties selected.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Apply loopOut expression preset to selected animated properties
         */
        loopAnimation: function (type) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var loopType = type || 'cycle';
            bridge.call('animation.loop', { type: loopType }, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || ('Loop (' + loopType + ') applied.'));
                } else {
                    var msg = (response && response.message) ? response.message : 'Select animated properties to loop.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        // ==========================================
        // 5. BOUNCE METHODS (Preserved from Step 10)
        // ==========================================

        syncUIWithPreset: function (presetKey) {
            var cfg = BOUNCE_PRESETS[presetKey];
            if (!cfg) return;

            var inDur = document.getElementById('bounce-duration');
            if (inDur) inDur.value = cfg.dur.toFixed(1);

            var sAmp = document.getElementById('bounce-amp');
            var sInt = document.getElementById('bounce-intensity');
            var vInt = document.getElementById('bounce-intensity-val');
            if (sAmp) sAmp.value = cfg.intensity;
            if (sInt) sInt.value = cfg.intensity;
            if (vInt) vInt.textContent = cfg.intensity;

            var sFrq = document.getElementById('bounce-freq');
            var vFrq = document.getElementById('bounce-freq-val');
            if (sFrq) {
                sFrq.value = cfg.freq;
                if (vFrq) vFrq.textContent = cfg.freq.toFixed(1);
            }

            var sDec = document.getElementById('bounce-decay');
            var vDec = document.getElementById('bounce-decay-val');
            if (sDec) {
                sDec.value = cfg.decay;
                if (vDec) vDec.textContent = cfg.decay.toFixed(1);
            }

            this.updatePresetButtonHighlight(presetKey);
        },

        applyPreset: function (presetKey) {
            var cleanKey = String(presetKey || 'normal').toLowerCase();
            this.syncUIWithPreset(cleanKey);

            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var overwriteCb = document.getElementById('bounce-overwrite');
            var isOverwrite = overwriteCb ? Boolean(overwriteCb.checked) : true;

            var payload = {
                preset: cleanKey,
                overwrite: isOverwrite
            };

            bridge.call('bounce.apply', payload, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Bounce applied.');
                } else if (response && response.warning) {
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to apply bounce.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        applyBounce: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var inDur = document.getElementById('bounce-duration');
            var sAmp = document.getElementById('bounce-amp');
            var sInt = document.getElementById('bounce-intensity');
            var sFrq = document.getElementById('bounce-freq');
            var sDec = document.getElementById('bounce-decay');
            var overwriteCb = document.getElementById('bounce-overwrite');

            var dur = inDur ? parseFloat(inDur.value) : 2.0;
            var intensity = sAmp ? parseFloat(sAmp.value) : (sInt ? parseFloat(sInt.value) : 50);
            var freq = sFrq ? parseFloat(sFrq.value) : 3.0;
            var decay = sDec ? parseFloat(sDec.value) : 5.0;
            var overwrite = overwriteCb ? Boolean(overwriteCb.checked) : true;

            if (isNaN(dur) || dur <= 0) dur = 2.0;
            if (isNaN(intensity) || intensity <= 0) intensity = 50;
            if (isNaN(freq) || freq <= 0) freq = 3.0;
            if (isNaN(decay) || decay <= 0) decay = 5.0;

            var payload = {
                preset: this.activeBouncePreset || 'custom',
                duration: dur,
                intensity: intensity,
                frequency: freq,
                decay: decay,
                overwrite: overwrite
            };

            bridge.call('bounce.apply', payload, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Bounce applied.');
                } else if (response && response.warning) {
                    if (notifications) notifications.warn(response.message);
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to apply bounce.';
                    if (notifications) notifications.error(msg);
                }
            });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Animation = Animation;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Animation;
    }
})(typeof window !== 'undefined' ? window : this);
