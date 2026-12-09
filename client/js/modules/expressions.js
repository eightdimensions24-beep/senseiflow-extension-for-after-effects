/**
 * SenseyFlow Frontend Module - Expression Tools
 * @namespace SenseyFlow.Modules.Expressions
 * 
 * STEP 10: Native After Effects Expression Management
 * 1. Remove Expression (selective, non-destructive to keyframes)
 * 2. Enable / Disable Expression (AE expressionEnabled toggle)
 * 3. Copy / Paste Expression (in-memory clipboard with overwrite safety)
 * 4. Built-in Expression Presets (Loop, Ping Pong, Offset, Wiggle, Smooth Wiggle, Random, Float, Bounce)
 * 5. Custom Expression Presets (Persistent localStorage, apply, rename, delete)
 */
(function (global) {
    'use strict';

    var STORAGE_KEY = 'senseyflow_custom_expression_presets';

    var Expressions = {
        id: 'expressions',
        name: 'Expression Tools',
        version: '1.0.0',
        isLoaded: false,
        clipboard: null, // In-memory expression clipboard

        // Built-in presets definitions for reference and editor preview
        PRESETS: {
            'loop': 'loopOut("cycle");',
            'pingpong': 'loopOut("pingpong");',
            'offset': 'loopOut("offset");',
            'wiggle': 'var freq = 3;\nvar amp = 25;\nwiggle(freq, amp);',
            'smoothwiggle': 'var freq = 1;\nvar amp = 15;\nvar octaves = 2;\nwiggle(freq, amp, octaves);',
            'random': 'seedRandom(index, true);\nrandom(value * 0.8, value * 1.2);',
            'float': 'var speed = 2;\nvar amp = 15;\nif (value instanceof Array) {\n    var res = value.slice();\n    res[1] += Math.sin(time * speed) * amp;\n    res;\n} else {\n    value + Math.sin(time * speed) * amp;\n}',
            'bounce': '// Simple bounce overshoot\nvar freq = 3;\nvar decay = 5;\nvar n = 0;\nif (numKeys > 0) {\n    n = nearestKey(time).index;\n    if (key(n).time > time) n--;\n}\nif (n > 0) {\n    var t = time - key(n).time;\n    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);\n    value + v * 0.05 * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);\n} else {\n    value;\n}',
            'time': '// Continuous time-based motion\nvar speed = 100;\ntime * speed;'
        },

        /**
         * Initialize module, bind UI actions and render custom presets
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('expressions', function (action, payload) {
                    self.handleUIAction(action, payload);
                });

                global.SenseyFlow.UI.registerFeature('expression', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindDomEvents();
            this.renderCustomPresetsList();
        },

        /**
         * Direct DOM event binding for buttons and controls
         */
        bindDomEvents: function () {
            var self = this;

            var presetSelect = document.getElementById('expr-preset-select');
            if (presetSelect) {
                presetSelect.addEventListener('change', function () {
                    var val = presetSelect.value;
                    if (val) {
                        self.applyPreset(val);
                    }
                });
            }

            var btnSaveCustom = document.getElementById('btn-expr-save-custom');
            if (btnSaveCustom) {
                btnSaveCustom.addEventListener('click', function () {
                    self.promptSaveCustomPreset();
                });
            }

            var btnSaveCurrent = document.getElementById('btn-save-current-expression');
            if (btnSaveCurrent) {
                btnSaveCurrent.addEventListener('click', function () {
                    self.promptSaveCustomPreset();
                });
            }
        },

        /**
         * Route actions triggered by UI buttons
         */
        handleUIAction: function (action, payload) {
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

            switch (cleanAction) {
                case 'remove':
                case 'removeexpression':
                    this.removeExpression();
                    break;

                case 'copy':
                case 'copyexpression':
                    this.copyExpression();
                    break;

                case 'paste':
                case 'pasteexpression':
                    this.pasteExpression();
                    break;

                case 'enable':
                case 'enableexpression':
                    this.enableExpression();
                    break;

                case 'disable':
                case 'disableexpression':
                    this.disableExpression();
                    break;

                case 'applypreset':
                    var pKey = payload ? (payload.preset || payload.param) : 'loop';
                    this.applyPreset(pKey);
                    break;

                case 'apply':
                    this.applyEditorExpression();
                    break;

                case 'read':
                    this.readExpressionFromAE();
                    break;

                case 'savepreset':
                    this.promptSaveCustomPreset();
                    break;

                default:
                    // If action directly matches a preset name
                    if (this.PRESETS.hasOwnProperty(cleanAction)) {
                        this.applyPreset(cleanAction);
                    }
                    break;
            }
        },

        /**
         * Check if overwrite checkbox is checked in UI
         */
        getOverwriteSetting: function () {
            var cb = document.getElementById('expr-overwrite');
            return cb ? Boolean(cb.checked) : false;
        },

        /**
         * Remove expressions from selected properties
         */
        removeExpression: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('expression.remove', {}, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Expression removed.');
                } else {
                    var msg = (response && response.message) ? response.message : 'No expressions found on selected properties.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Enable expressions on selected properties
         */
        enableExpression: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('expression.enable', {}, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Expression enabled.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to enable expressions.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Disable expressions on selected properties
         */
        disableExpression: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('expression.disable', {}, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Expression disabled.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to disable expressions.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Copy expression from selected property to in-memory clipboard
         */
        copyExpression: function () {
            var self = this;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('expression.copy', {}, function (response) {
                if (response && response.success && response.data) {
                    self.clipboard = {
                        type: 'expression',
                        expression: response.data.expression,
                        enabled: response.data.enabled !== false,
                        propertyName: response.data.propertyName || '',
                        version: 1
                    };

                    // Also update editor textarea for user convenience
                    var txt = document.getElementById('expression-preview-code');
                    if (txt) {
                        txt.value = response.data.expression;
                    }

                    if (notifications) notifications.success('Expression copied.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to copy expression.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        /**
         * Paste expression from in-memory clipboard onto selected properties
         */
        pasteExpression: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (!this.clipboard || typeof this.clipboard.expression !== 'string' || this.clipboard.expression.length === 0) {
                if (notifications) notifications.warn('No expression in clipboard. Copy an expression first.');
                return;
            }

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var overwrite = this.getOverwriteSetting();
            var payload = {
                expression: this.clipboard.expression,
                enabled: this.clipboard.enabled,
                overwrite: overwrite
            };

            bridge.call('expression.paste', payload, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Expression pasted.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to paste expression.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Apply a built-in expression preset
         */
        applyPreset: function (presetName) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            var cleanName = String(presetName || 'loop').toLowerCase().replace(/[\s\-_]/g, '');

            // Update preview textarea with code
            if (this.PRESETS.hasOwnProperty(cleanName)) {
                var txt = document.getElementById('expression-preview-code');
                if (txt) {
                    txt.value = this.PRESETS[cleanName];
                }
            }

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var overwrite = this.getOverwriteSetting();
            bridge.call('expression.applyPreset', { preset: cleanName, overwrite: overwrite }, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Expression preset applied.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to apply preset.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Apply expression from the editor textarea
         */
        applyEditorExpression: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            var txt = document.getElementById('expression-preview-code');
            var code = txt ? txt.value.trim() : '';

            if (!code || code.length === 0) {
                if (notifications) notifications.warn('Expression editor is empty. Enter expression code first.');
                return;
            }

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var overwrite = this.getOverwriteSetting();
            bridge.call('expression.applyPreset', { customCode: code, overwrite: overwrite }, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || 'Expression applied.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to apply expression.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Read expression from selected AE property into the editor
         */
        readExpressionFromAE: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            bridge.call('expression.read', {}, function (response) {
                if (response && response.success && response.data) {
                    var txt = document.getElementById('expression-preview-code');
                    if (txt) {
                        txt.value = response.data.expression;
                    }
                    if (notifications) notifications.success('Expression loaded into editor.');
                } else {
                    var msg = (response && response.message) ? response.message : 'Selected property has no expression.';
                    if (notifications) notifications.warn(msg);
                }
            });
        },

        // ==========================================
        // CUSTOM PRESETS PERSISTENCE & MANAGEMENT
        // ==========================================

        /**
         * Retrieve custom presets safely from localStorage
         * @returns {Array<Object>}
         */
        getCustomPresets: function () {
            try {
                var raw = localStorage.getItem(STORAGE_KEY);
                if (!raw) return [];
                var parsed = JSON.parse(raw);
                if (parsed instanceof Array) {
                    return parsed.filter(function (p) {
                        return p && typeof p.name === 'string' && typeof p.expression === 'string';
                    });
                }
                return [];
            } catch (e) {
                return [];
            }
        },

        /**
         * Save custom presets list to localStorage
         */
        saveCustomPresetsList: function (list) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(list || []));
            } catch (e) {}
        },

        /**
         * Prompt user to save the current editor expression as a custom preset
         */
        promptSaveCustomPreset: function () {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var txt = document.getElementById('expression-preview-code');
            var code = txt ? txt.value.trim() : '';

            if (!code || code.length === 0) {
                if (notifications) notifications.warn('Cannot save empty expression. Enter code in editor first.');
                return;
            }

            var name = prompt('Enter a name for the custom expression preset:');
            if (!name || name.trim() === '') return;

            var cleanName = name.trim();
            var presets = this.getCustomPresets();

            presets.push({
                id: 'expr_' + (new Date()).getTime(),
                name: cleanName,
                expression: code,
                version: 1,
                createdAt: (new Date()).toISOString()
            });

            this.saveCustomPresetsList(presets);
            this.renderCustomPresetsList();
            if (notifications) notifications.success('Custom preset "' + cleanName + '" saved.');
        },

        /**
         * Apply a saved custom preset
         */
        applyCustomPresetById: function (id) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var presets = this.getCustomPresets();
            var preset = null;

            for (var i = 0; i < presets.length; i++) {
                if (presets[i].id === id) {
                    preset = presets[i];
                    break;
                }
            }

            if (!preset) {
                if (notifications) notifications.error('Custom preset not found.');
                return;
            }

            // Load into editor
            var txt = document.getElementById('expression-preview-code');
            if (txt) {
                txt.value = preset.expression;
            }

            if (!bridge) {
                if (notifications) notifications.error('Bridge communication unavailable.');
                return;
            }

            var overwrite = this.getOverwriteSetting();
            bridge.call('expression.applyPreset', { customCode: preset.expression, overwrite: overwrite }, function (response) {
                if (response && response.success) {
                    if (notifications) notifications.success(response.message || ('Preset "' + preset.name + '" applied.'));
                } else {
                    var msg = (response && response.message) ? response.message : 'Failed to apply preset.';
                    if (notifications) notifications.error(msg);
                }
            });
        },

        /**
         * Rename a saved custom preset
         */
        renameCustomPreset: function (id) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var presets = this.getCustomPresets();
            var target = null;

            for (var i = 0; i < presets.length; i++) {
                if (presets[i].id === id) {
                    target = presets[i];
                    break;
                }
            }

            if (!target) return;

            var newName = prompt('Rename preset:', target.name);
            if (!newName || newName.trim() === '' || newName.trim() === target.name) return;

            target.name = newName.trim();
            this.saveCustomPresetsList(presets);
            this.renderCustomPresetsList();
            if (notifications) notifications.info('Preset renamed to "' + target.name + '".');
        },

        /**
         * Delete a saved custom preset
         */
        deleteCustomPreset: function (id) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var presets = this.getCustomPresets();
            var filtered = presets.filter(function (p) { return p.id !== id; });

            if (filtered.length !== presets.length) {
                this.saveCustomPresetsList(filtered);
                this.renderCustomPresetsList();
                if (notifications) notifications.info('Preset deleted.');
            }
        },

        /**
         * Render the custom expression presets list in the UI
         */
        renderCustomPresetsList: function () {
            var self = this;
            var container = document.getElementById('custom-expressions-list');
            if (!container) return;

            container.innerHTML = '';
            var presets = this.getCustomPresets();

            if (presets.length === 0) {
                var emptyNotice = document.createElement('div');
                emptyNotice.style.cssText = 'color: var(--sf-text-muted); font-size: var(--sf-font-size-2xs); text-align: center; padding: 8px;';
                emptyNotice.textContent = 'No custom expression presets saved yet.';
                container.appendChild(emptyNotice);
                return;
            }

            presets.forEach(function (preset) {
                var item = document.createElement('div');
                item.className = 'sf-custom-preset-item';

                var nameSpan = document.createElement('span');
                nameSpan.className = 'sf-custom-preset-name';
                nameSpan.textContent = preset.name;
                nameSpan.title = 'Click to load into editor';
                nameSpan.addEventListener('click', function () {
                    var txt = document.getElementById('expression-preview-code');
                    if (txt) txt.value = preset.expression;
                });

                var actionsDiv = document.createElement('div');
                actionsDiv.className = 'sf-custom-preset-actions';
                actionsDiv.style.cssText = 'display: flex; gap: 3px;';

                // Apply button
                var btnApply = document.createElement('button');
                btnApply.type = 'button';
                btnApply.className = 'sf-btn sf-btn-compact';
                btnApply.textContent = 'Apply';
                btnApply.title = 'Apply this preset to selected properties';
                btnApply.addEventListener('click', function () {
                    self.applyCustomPresetById(preset.id);
                });

                // Rename button
                var btnRename = document.createElement('button');
                btnRename.type = 'button';
                btnRename.className = 'sf-btn sf-btn-compact';
                btnRename.textContent = 'Rename';
                btnRename.title = 'Rename this preset';
                btnRename.addEventListener('click', function () {
                    self.renameCustomPreset(preset.id);
                });

                // Delete button
                var btnDelete = document.createElement('button');
                btnDelete.type = 'button';
                btnDelete.className = 'sf-btn sf-btn-compact sf-btn-danger';
                btnDelete.textContent = '×';
                btnDelete.title = 'Delete preset';
                btnDelete.addEventListener('click', function () {
                    self.deleteCustomPreset(preset.id);
                });

                actionsDiv.appendChild(btnApply);
                actionsDiv.appendChild(btnRename);
                actionsDiv.appendChild(btnDelete);

                item.appendChild(nameSpan);
                item.appendChild(actionsDiv);
                container.appendChild(item);
            });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Expressions = Expressions;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Expressions;
    }
})(typeof window !== 'undefined' ? window : this);
