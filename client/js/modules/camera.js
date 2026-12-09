/**
 * SenseyFlow Frontend Module - Camera & Quick 3D Tools
 * @namespace SenseyFlow.Modules.Camera
 * 
 * STEP 12: Camera & 3D Tools UI integration:
 * - Quick 3D Setup: Converts layers, camera, null, light without duplicates
 * - Look At This Layer: 3D vector orientation toward target layer
 * - Quick Camera In / Out: Push-in / pull-out camera animation with smooth easing
 * - Bridge communication with ExtendScript host
 */

(function (global) {
    'use strict';

    var Camera = {
        id: 'camera',
        name: 'Camera Tools',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize module and bind UI controls
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('camera', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindUIEvents();
        },

        /**
         * Bind UI buttons
         */
        bindUIEvents: function () {
            var self = this;

            // Quick 3D Setup
            var btnSetup3D = document.getElementById('btn-setup-3d');
            if (btnSetup3D) {
                btnSetup3D.addEventListener('click', function () {
                    self.quickSetup();
                });
            }

            // Look At Layer
            var btnLookAt = document.getElementById('btn-look-at');
            if (btnLookAt) {
                btnLookAt.addEventListener('click', function () {
                    self.lookAt();
                });
            }

            // Camera In
            var btnCamIn = document.getElementById('btn-cam-in');
            if (btnCamIn) {
                btnCamIn.addEventListener('click', function () {
                    self.cameraMove(true);
                });
            }

            // Camera Out
            var btnCamOut = document.getElementById('btn-cam-out');
            if (btnCamOut) {
                btnCamOut.addEventListener('click', function () {
                    self.cameraMove(false);
                });
            }
        },

        /**
         * Execute Quick 3D Setup
         */
        quickSetup: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;

            var c3d = document.getElementById('setup3d-convert');
            var cam = document.getElementById('setup3d-camera');
            var cNull = document.getElementById('setup3d-null');
            var light = document.getElementById('setup3d-light');
            var dist = document.getElementById('setup3d-cam-dist');

            var params = Object.assign({
                convert3D: c3d ? c3d.checked : true,
                createCamera: cam ? cam.checked : true,
                createNull: cNull ? cNull.checked : true,
                createLight: light ? light.checked : false,
                camDistance: dist ? parseFloat(dist.value) : 1500
            }, options || {});

            if (!bridge) return;

            bridge.execute('camera.quickSetup', params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to configure 3D Scene.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Look At This Layer
         */
        lookAt: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;

            if (!bridge) return;

            bridge.execute('camera.lookAt', options || {})
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to orient layer.');
                    }
                })
                .catch(function (err) {
                    if (notif) notif.error('Bridge error: ' + err.message);
                });
        },

        /**
         * Camera In / Out move
         * @param {boolean} isPushIn 
         */
        cameraMove: function (isPushIn, options) {
            var bridge = global.SenseyFlow.Bridge;
            var notif = global.SenseyFlow.Notifications;

            var durInput = document.getElementById('cam-duration');
            var distInput = document.getElementById('cam-distance');
            var easeCheck = document.getElementById('cam-ease');
            var autoCheck = document.getElementById('cam-auto-create');

            var params = Object.assign({
                duration: durInput ? parseFloat(durInput.value) : 1.0,
                distance: distInput ? parseFloat(distInput.value) : 500,
                ease: easeCheck ? easeCheck.checked : true,
                autoCreate: autoCheck ? autoCheck.checked : true
            }, options || {});

            var cmd = isPushIn ? 'camera.quickIn' : 'camera.quickOut';

            if (!bridge) return;

            bridge.execute(cmd, params)
                .then(function (res) {
                    if (res && res.success) {
                        if (notif) notif.success(res.message);
                    } else {
                        if (notif) notif.error(res ? res.message : 'Failed to create camera move.');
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
                case 'quickSetup':
                case 'setup3D':
                    this.quickSetup(payload);
                    break;
                case 'lookAt':
                case 'lookAtLayer':
                    this.lookAt(payload);
                    break;
                case 'quickIn':
                case 'cameraIn':
                    this.cameraMove(true, payload);
                    break;
                case 'quickOut':
                case 'cameraOut':
                    this.cameraMove(false, payload);
                    break;
                case 'createcamera':
                case 'createCamera':
                case 'camera':
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.QuickLayers) {
                        return global.SenseyFlow.Modules.QuickLayers.createCamera(payload);
                    }
                    break;
                case 'createlight':
                case 'createLight':
                case 'light':
                    if (global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.QuickLayers) {
                        return global.SenseyFlow.Modules.QuickLayers.createLight(payload);
                    }
                    break;
                default:
                    break;
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Camera = Camera;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Camera;
    }
})(typeof window !== 'undefined' ? window : this);
