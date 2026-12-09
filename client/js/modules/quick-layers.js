/**
 * SenseyFlow Frontend Module - Quick Layers Tools
 * @namespace SenseyFlow.Modules.QuickLayers
 * 
 * STEP 5: Real After Effects quick layer creation via the ExtendScript bridge.
 * Supports: Adjustment Layer, Solid, Null (Normal, Parent, Camera Link), Camera, Light, Shape Layer, Text Layer.
 */
(function (global) {
    'use strict';

    var QuickLayers = {
        id: 'quickLayers',
        name: 'Quick Layers',
        version: '1.0.0',
        isLoaded: false,
        selectedColor: '#8B5CF6',

        /**
         * Initialize module and bind with UI action router
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            global.SenseyFlow = global.SenseyFlow || {};
            global.SenseyFlow.selectedColor = global.SenseyFlow.selectedColor || this.selectedColor;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('quickLayers', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            var toggle3D = document.getElementById('quick-layer-3d');
            var modeLabel = document.getElementById('quick-layer-mode-label');
            if (toggle3D && modeLabel) {
                toggle3D.addEventListener('change', function () {
                    if (toggle3D.checked) {
                        modeLabel.textContent = '3D';
                        modeLabel.style.color = 'var(--sf-purple-light)';
                    } else {
                        modeLabel.textContent = '2D';
                        modeLabel.style.color = 'var(--sf-text-secondary)';
                    }
                });
            }

            this.bindColorControls();
            this.bindLightModalControls();
        },

        bindColorControls: function () {
            var self = this;
            var colorInput = document.getElementById('quick-solid-color');
            var hexInput = document.getElementById('quick-solid-hex');
            var pickerInput = document.getElementById('quick-solid-color-picker');
            var swatches = document.querySelectorAll('.sf-solid-swatch');

            if (hexInput) {
                hexInput.addEventListener('input', function () {
                    var val = hexInput.value.trim();
                    if (val.charAt(0) !== '#') val = '#' + val;
                    if (/^#[0-9A-Fa-f]{6}$/.test(val) || /^#[0-9A-Fa-f]{3}$/.test(val)) {
                        self.setColor(val);
                    }
                });
            }

            if (colorInput) {
                colorInput.addEventListener('input', function () {
                    self.setColor(colorInput.value);
                });
                colorInput.addEventListener('change', function () {
                    self.setColor(colorInput.value);
                });
            }

            swatches.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var hex = btn.getAttribute('data-color');
                    if (hex) {
                        self.setColor(hex);
                    }
                });
            });

            if (pickerInput) {
                pickerInput.addEventListener('input', function () {
                    self.setColor(pickerInput.value);
                });
                pickerInput.addEventListener('change', function () {
                    self.setColor(pickerInput.value);
                });
            }
        },

        bindLightModalControls: function () {
            var lightModal = document.getElementById('light-type-modal');
            if (!lightModal || this._lightModalBound) return;
            this._lightModalBound = true;
            var self = this;

            var optBtns = lightModal.querySelectorAll('.sf-light-opt-btn');
            for (var i = 0; i < optBtns.length; i++) {
                (function (btn) {
                    btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        var type = btn.getAttribute('data-light-type') || 'point';
                        self.closeLightTypeSelector();
                        self.createLight({
                            lightType: type,
                            shiftKey: self._lastLightShiftKey
                        });
                    });
                })(optBtns[i]);
            }

            var closeBtn = document.getElementById('btn-close-light-modal');
            if (closeBtn) {
                closeBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    self.closeLightTypeSelector();
                });
            }

            var cancelBtn = document.getElementById('btn-cancel-light-modal');
            if (cancelBtn) {
                cancelBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    self.closeLightTypeSelector();
                });
            }

            lightModal.addEventListener('click', function (e) {
                if (e.target === lightModal) {
                    self.closeLightTypeSelector();
                }
            });

            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && lightModal.style.display !== 'none') {
                    self.closeLightTypeSelector();
                }
            });
        },

        openLightTypeSelector: function (payload) {
            this.bindLightModalControls();
            var lightModal = document.getElementById('light-type-modal');
            if (!lightModal) {
                return this.createLight(payload);
            }
            this._lastLightShiftKey = Boolean(payload && payload.shiftKey);
            lightModal.style.display = 'flex';
        },

        closeLightTypeSelector: function () {
            var lightModal = document.getElementById('light-type-modal');
            if (lightModal) {
                lightModal.style.display = 'none';
            }
        },

        setColor: function (hex, skipExternalSync) {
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

            this.selectedColor = cleanHex;
            if (global.SenseyFlow) global.SenseyFlow.selectedColor = cleanHex;

            var hexTag = document.getElementById('quick-color-hex-tag');
            var swatchDisc = document.getElementById('quick-solid-swatch-disc');
            var swatchTrigger = document.getElementById('lbl-quick-solid-color');
            var pickerInput = document.getElementById('quick-solid-color-picker');
            var colorInput = document.getElementById('quick-solid-color');
            var hexInput = document.getElementById('quick-solid-hex');
            var swatchBox = document.querySelector('.sf-color-swatch-box');

            if (hexTag) {
                hexTag.textContent = cleanHex;
                hexTag.setAttribute('data-tooltip', 'Selected Color (' + cleanHex + ')');
            }
            if (swatchDisc) {
                swatchDisc.style.backgroundColor = cleanHex;
                try { swatchDisc.style.setProperty('background-color', cleanHex, 'important'); } catch (eDisc) {}
            }
            if (swatchTrigger) {
                swatchTrigger.setAttribute('data-tooltip', 'Pick Layer Color (' + cleanHex + ')');
            }
            if (pickerInput && pickerInput.value.toUpperCase() !== cleanHex) {
                pickerInput.value = cleanHex;
            }
            if (colorInput && colorInput.value.toUpperCase() !== cleanHex) {
                colorInput.value = cleanHex;
            }
            if (hexInput && hexInput.value.toUpperCase() !== cleanHex) {
                hexInput.value = cleanHex;
            }
            if (swatchBox) {
                swatchBox.style.backgroundColor = cleanHex;
                try { swatchBox.style.setProperty('background-color', cleanHex, 'important'); } catch (eBox) {}
            }

            // Sync with SenseiFlow Basic module without recursion
            if (!skipExternalSync && global.SenseyFlow && global.SenseyFlow.Basic && typeof global.SenseyFlow.Basic.updateColorState === 'function') {
                try {
                    global.SenseyFlow.Basic.updateColorState(cleanHex, true);
                } catch (syncErr) {}
            }
        },

        pickColor: function () {
            if (global.SenseyFlow && global.SenseyFlow.Basic && typeof global.SenseyFlow.Basic.openColorPicker === 'function') {
                global.SenseyFlow.Basic.openColorPicker();
            } else {
                var pop = document.getElementById('popover-color-picker');
                if (pop) pop.classList.add('open');
            }
        },

        /**
         * Collect layer configuration options from UI controls
         * @returns {{name: string, is3D: boolean, color: string, nullMode: string}}
         */
        getUIParams: function () {
            var nameInput = document.getElementById('quick-layer-name');
            var is3DCheckbox = document.getElementById('quick-layer-3d');
            var colorInput = document.getElementById('quick-solid-color');
            var hexInput = document.getElementById('quick-solid-hex');
            var pickerInput = document.getElementById('quick-solid-color-picker');
            var nullModeSelect = document.getElementById('quick-null-mode');
            var nullChainCountEl = document.getElementById('quick-null-chain-count');

            var rawName = nameInput ? nameInput.value : '';
            var is3D = is3DCheckbox ? Boolean(is3DCheckbox.checked) : false;
            var activeColor = (global.SenseyFlow && global.SenseyFlow.selectedColor)
                ? global.SenseyFlow.selectedColor
                : (pickerInput && pickerInput.value
                    ? pickerInput.value
                    : ((hexInput && hexInput.value.trim()) ? hexInput.value.trim() : (colorInput ? colorInput.value : (this.selectedColor || '#8B5CF6'))));
            var nullMode = nullModeSelect ? nullModeSelect.value : 'normal';
            var nullChainCount = nullChainCountEl ? (parseInt(nullChainCountEl.value, 10) || 3) : 3;

            var shapeSelect = document.getElementById('quick-shape-type');
            var shapeType = shapeSelect ? shapeSelect.value : 'rectangle';

            return {
                name: rawName ? rawName.trim() : '',
                is3D: is3D,
                color: activeColor,
                shapeType: shapeType,
                nullMode: nullMode,
                count: nullChainCount,
                nullChainCount: nullChainCount
            };
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier
         * @param {Object} [payload={}] Optional parameters
         */
        handleUIAction: function (action, payload) {
            var params = Object.assign({}, this.getUIParams(), payload || {});
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

            switch (cleanAction) {
                case 'createadjustment':
                case 'adjustment':
                    this.createAdjustmentLayer(params);
                    break;

                case 'createsolid':
                case 'solid':
                    this.createSolid(params);
                    break;

                case 'createnull':
                case 'null':
                    this.createNull(params);
                    break;

                case 'nullchain':
                case 'createnullchain':
                    this.createNullChain(params);
                    break;

                case 'pickcolor':
                case 'picklayercolor':
                    this.pickColor();
                    break;

                case 'nulllink':
                case 'linkednull':
                case 'createlinkednull':
                case 'linktonull':
                    this.nullLink(params);
                    break;

                case 'cameranull':
                case 'createcameranull':
                case 'camnull':
                    this.createCameraNull(params);
                    break;

                case 'quick3d':
                case 'quick3dsetup':
                    this.quick3D(params);
                    break;

                case 'createcamera':
                case 'camera':
                    this.createCamera(params);
                    break;

                case 'createlight':
                case 'light':
                    if (payload && payload.lightType) {
                        this.createLight(params);
                    } else {
                        this.openLightTypeSelector(payload);
                    }
                    break;

                case 'createshape':
                case 'shape':
                    this.createShapeLayer(params);
                    break;

                case 'createtext':
                case 'text':
                    this.createTextLayer(params);
                    break;

                case 'createtextfx':
                case 'textfx':
                case 'createtext+fx':
                    this.createTextEffect(params);
                    break;

                default:
                    console.warn('[SenseyFlow.QuickLayers] Unknown action:', action);
                    break;
            }
        },

        /**
         * Send layer creation command to host bridge
         * @param {string} layerType 
         * @param {Object} [params={}] 
         * @returns {Promise<Object>}
         */
        _createLayer: function (layerType, params) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            var mergedParams = Object.assign({}, this.getUIParams(), params || {});
            if (params && params.shiftKey !== undefined) {
                mergedParams.shiftKey = Boolean(params.shiftKey);
            }
            var command = 'quickLayers.' + layerType;

            return bridge.call(command, mergedParams)
                .then(function (res) {
                    if (!notifications) return res;

                    if (res && res.success) {
                        notifications.success(res.message || (layerType + ' created.'));
                        if (res.data && res.data.note) {
                            notifications.info(res.data.note, 4000);
                        }
                    } else if (res && res.message) {
                        notifications.warning(res.message);
                    } else {
                        notifications.error('Failed to create ' + layerType + '.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Create error: ' + (err.message || String(err)));
                    }
                    return { success: false, message: err.message };
                });
        },

        // Shorthand creation methods
        createAdjustmentLayer: function (params) { return this._createLayer('adjustment', params); },
        createSolid: function (params) { return this._createLayer('solid', params); },
        createNull: function (params) { return this._createLayer('null', params); },
        createNullChain: function (params) { return this._createLayer('nullChain', params); },
        nullLink: function (params) { return this._createLayer('nullLink', params); },
        createCameraNull: function (params) { return this._createLayer('cameraNull', params); },
        quick3D: function (params) { return this._createLayer('quick3D', params); },
        createCamera: function (params) { return this._createLayer('camera', params); },
        createLight: function (params) { return this._createLayer('light', params); },
        createShapeLayer: function (params) { return this._createLayer('shape', params); },
        createTextLayer: function (params) { return this._createLayer('text', params); },
        createTextEffect: function (params) { return this._createLayer('textFx', params); }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.QuickLayers = QuickLayers;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = QuickLayers;
    }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
