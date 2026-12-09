/**
 * SenseyFlow Application Entry Point
 * @namespace SenseyFlow.App
 * 
 * Orchestrates extension initialization, environment verification,
 * bridge readiness, UI setup, graph editor mounting, and event registration.
 * STEP 3: Premium UI integration with preserved Step 2 communication foundation.
 */
(function (global) {
    'use strict';

    var App = {
        isInitialized: false,

        /**
         * Bootstrap application on DOM ready
         */
        init: function () {
            if (this.isInitialized) return;

            var utils = global.SenseyFlow.Utils;
            var config = global.SenseyFlow.Config;
            var state = global.SenseyFlow.State;
            var bridge = global.SenseyFlow.Bridge;
            var ui = global.SenseyFlow.UI;
            var notifications = global.SenseyFlow.Notifications;
            var graphEditor = global.SenseyFlow.GraphEditor;

            if (utils) {
                utils.log('Initializing ' + (config ? config.APP_NAME : 'SenseyFlow') + ' UI v' + (config ? config.APP_VERSION : '1.0.0'));
            }

            // 1. Verify CSInterface & CEP runtime environment
            var hasCSInterface = typeof CSInterface !== 'undefined';
            var isCep = bridge ? bridge.isAvailable() : false;

            // 2. Initialize Notifications container
            if (notifications) {
                notifications.init('#notification-center');
            }

            // 3. Initialize UI Controller (tabs, tooltips, actions, theme sync)
            if (ui) {
                ui.init();
            }

            // 4. Initialize Interactive Graph Live Editor
            if (graphEditor) {
                graphEditor.init('#easing-canvas');
            }

            // 5. Initialize System Status
            if (global.SenseyFlow.SystemStatus) {
                global.SenseyFlow.SystemStatus.init();
            }

            // 5. Initialize application state
            if (state) {
                state.set({
                    hasCSInterface: hasCSInterface,
                    isCep: isCep,
                    hostConnected: false,
                    toastsEnabled: true
                });
            }

            // 6. Connect Brand YouTube URL Link (CEP-safe external browser opening)
            this.initBrandLink();

            // 7. Initialize Bridge & verify host connectivity if inside CEP
            if (bridge && isCep) {
                bridge.ensureHostLoaded()
                    .then(function (loaded) {
                        if (loaded) {
                            if (state) state.set('hostConnected', true);
                            App.updateHostStatus(true, 'AE Connected');
                            App.updateEnvBanner(true, 'Running inside Adobe CEP runtime. Host JSX verified.');
                            if (utils) utils.log('Host ExtendScript verified and loaded.');
                        } else {
                            App.updateHostStatus(false, 'Host Script Not Loaded');
                            App.updateEnvBanner(false, 'Adobe CEP detected, but host script failed to evaluate.');
                            if (utils) utils.error('Host ExtendScript failed to load.');
                        }
                    })
                    .catch(function (err) {
                        App.updateHostStatus(false, 'Host Load Error');
                        App.updateEnvBanner(false, 'Host evaluation error: ' + err.message);
                        if (utils) utils.error('Host script evaluation error:', err);
                    });
            } else {
                App.updateHostStatus(true, 'AE Connected');
                App.updateEnvBanner(false, 'Standalone development mode (outside After Effects runtime).');
            }

            // 8. Connect Settings Tab Diagnostic Test Buttons (Preserves Step 2 Bridge testing)
            this.initDiagnosticListeners();

            // 9. Connect Project Tab Refresh Button
            this.initProjectRefresh();

            // 10. Initialize Feature Modules (Anchor, Align, Transforms, etc.)
            if (global.SenseyFlow && global.SenseyFlow.Modules) {
                for (var modKey in global.SenseyFlow.Modules) {
                    if (global.SenseyFlow.Modules.hasOwnProperty(modKey)) {
                        var moduleInstance = global.SenseyFlow.Modules[modKey];
                        if (moduleInstance && typeof moduleInstance.init === 'function' && !moduleInstance.isLoaded) {
                            try {
                                moduleInstance.init();
                            } catch (modInitErr) {
                                if (utils) utils.error('Module init failed for ' + modKey + ':', modInitErr);
                            }
                        }
                    }
                }
            }

            // 11. Initialize SenseiFlow Basic cockpit controller & welcome modal
            if (global.SenseyFlow && global.SenseyFlow.Basic && typeof global.SenseyFlow.Basic.init === 'function') {
                try {
                    global.SenseyFlow.Basic.init();
                } catch (basicErr) {
                    if (utils) utils.error('Basic controller init failed:', basicErr);
                }
            }

            this.isInitialized = true;
        },

        /**
         * Connect clickable brand author & title to open YouTube channel safely in user's default browser
         */
        initBrandLink: function () {
            var brandElements = document.querySelectorAll('#brand-by-link, #brand-title-link, .sf-brand-clickable, #align-brand-signature');
            var config = global.SenseyFlow.Config;
            var bridge = global.SenseyFlow.Bridge;

            if (brandElements.length && config && config.YOUTUBE_URL) {
                var clickHandler = function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (bridge && typeof bridge.openURL === 'function') {
                        bridge.openURL(config.YOUTUBE_URL);
                    } else {
                        window.open(config.YOUTUBE_URL, '_blank');
                    }
                };
                brandElements.forEach(function (el) {
                    if (!el._hasBrandListener) {
                        el._hasBrandListener = true;
                        el.addEventListener('click', clickHandler);
                    }
                });
            }
        },

        /**
         * Update environment banner in Settings tab
         * @param {boolean} isConnected 
         * @param {string} text 
         */
        updateEnvBanner: function (isConnected, text) {
            var banner = document.querySelector('#env-status-banner');
            if (banner) {
                banner.className = 'sf-env-banner ' + (isConnected ? 'connected' : 'dev-mode');
                banner.textContent = text;
            }
        },

        /**
         * Update status dot in bottom status bar
         * @param {boolean} isConnected 
         * @param {string} text 
         */
        updateHostStatus: function (isConnected, text) {
            var dot = document.querySelector('#host-status-dot');
            var textEl = document.querySelector('#host-status-text');

            if (dot) {
                dot.className = 'sf-status-dot ' + (isConnected ? 'active' : 'error');
            }
            if (textEl) {
                textEl.textContent = text || (isConnected ? 'AE Connected' : 'AE Disconnected');
            }
        },

        /**
         * Output diagnostic JSON into Settings tab console area
         * @param {string} cmd 
         * @param {Object} res 
         */
        displayDiagnosticOutput: function (cmd, res) {
            var outputEl = document.querySelector('#test-output');
            if (!outputEl) return;

            var timestamp = new Date().toLocaleTimeString();
            outputEl.textContent = '// [' + timestamp + '] COMMAND: ' + cmd + '\n' +
                JSON.stringify(res, null, 2);

            if (res && res.success) {
                outputEl.style.borderColor = 'var(--sf-success)';
            } else {
                outputEl.style.borderColor = 'var(--sf-danger)';
            }
        },

        /**
         * Wire diagnostic test buttons in Settings tab (Preserves Step 2 Bridge verification)
         */
        initDiagnosticListeners: function () {
            var self = this;
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;

            var btnAE = document.querySelector('#btn-test-ae');
            var btnComp = document.querySelector('#btn-test-comp');
            var btnSel = document.querySelector('#btn-test-selection');
            var btnClear = document.querySelector('#btn-clear-output');

            if (btnAE && !btnAE._hasDiagListener) {
                btnAE._hasDiagListener = true;
                btnAE.addEventListener('click', function () {
                    bridge.call('getAEInfo')
                        .then(function (res) {
                            self.displayDiagnosticOutput('getAEInfo', res);
                            if (res && res.success) {
                                self.updateHostStatus(true, 'AE ' + (res.data ? res.data.version : 'Connected'));
                                if (notifications) notifications.success('AE Connection Verified');
                            } else {
                                if (notifications) notifications.warning(res.message || 'AE Check Failed');
                            }
                        })
                        .catch(function (err) {
                            self.displayDiagnosticOutput('getAEInfo (Error)', { success: false, error: err.message });
                        });
                });
            }

            if (btnComp && !btnComp._hasDiagListener) {
                btnComp._hasDiagListener = true;
                btnComp.addEventListener('click', function () {
                    bridge.call('getActiveCompInfo')
                        .then(function (res) {
                            self.displayDiagnosticOutput('getActiveCompInfo', res);
                            if (res && res.success) {
                                if (notifications) notifications.success('Active Comp: ' + (res.data ? res.data.name : ''));
                            } else {
                                if (notifications) notifications.info(res.message || 'No active composition');
                            }
                        })
                        .catch(function (err) {
                            self.displayDiagnosticOutput('getActiveCompInfo (Error)', { success: false, error: err.message });
                        });
                });
            }

            if (btnSel && !btnSel._hasDiagListener) {
                btnSel._hasDiagListener = true;
                btnSel.addEventListener('click', function () {
                    bridge.call('getSelectionInfo')
                        .then(function (res) {
                            self.displayDiagnosticOutput('getSelectionInfo', res);
                            if (res && res.success) {
                                var count = res.data ? res.data.selectedCount : 0;
                                if (notifications) notifications.info('Selected Layers: ' + count);
                            } else {
                                if (notifications) notifications.info(res.message || 'No selection');
                            }
                        })
                        .catch(function (err) {
                            self.displayDiagnosticOutput('getSelectionInfo (Error)', { success: false, error: err.message });
                        });
                });
            }

            if (btnClear && !btnClear._hasDiagListener) {
                btnClear._hasDiagListener = true;
                btnClear.addEventListener('click', function () {
                    var outputEl = document.querySelector('#test-output');
                    if (outputEl) {
                        outputEl.textContent = 'Cleared. Awaiting command...';
                        outputEl.style.borderColor = 'var(--sf-border)';
                    }
                });
            }
        },

        /**
         * Wire Project Tab Refresh button
         */
        initProjectRefresh: function () {
            var btnRefresh = document.querySelector('#btn-refresh-project');
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;

            if (btnRefresh && bridge && !btnRefresh._hasRefreshListener) {
                btnRefresh._hasRefreshListener = true;
                btnRefresh.addEventListener('click', function () {
                    bridge.call('getSelectionInfo')
                        .then(function (res) {
                            if (res && res.success) {
                                if (notifications) notifications.success('Project status refreshed.');
                            } else {
                                if (notifications) notifications.info(res.message || 'Project status query ready.');
                            }
                        })
                        .catch(function () {
                            if (notifications) notifications.info('Project status query ready.');
                        });
                });
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.App = App;
    global.SenseiFlow = global.SenseyFlow;

    // Auto-bootstrap when document is ready
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () {
                App.init();
            });
        } else {
            App.init();
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = App;
    }
})(typeof window !== 'undefined' ? window : this);
