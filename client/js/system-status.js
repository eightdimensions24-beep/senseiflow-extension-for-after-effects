/**
 * SenseyFlow System Status Observer
 * @namespace SenseyFlow.SystemStatus
 * 
 * Monitors After Effects application version, CEP runtime environment,
 * operating system information, host connection status, and System RAM metrics.
 */
(function (global) {
    'use strict';

    var SystemStatus = {
        appId: 'AEFT',
        appVersion: 'Unknown',
        cepVersion: 'Unknown',
        osInfo: 'Windows',
        isHostConnected: false,
        pollIntervalId: null,

        /**
         * Initialize system status monitoring
         */
        init: function () {
            this.queryEnvironment();
        },

        /**
         * Bind UI buttons
         */
        bindUIEvents: function () {
            // RAM and storage diagnostics UI removed per design specification
        },

        /**
         * Query host environment metadata via CSInterface
         */
        queryEnvironment: function () {
            var bridge = global.SenseyFlow.Bridge;
            var csi = bridge ? bridge.getInterface() : null;

            if (csi && typeof csi.getHostEnvironment === 'function') {
                try {
                    var hostEnv = csi.getHostEnvironment();
                    if (hostEnv) {
                        this.appId = hostEnv.appId || 'AEFT';
                        this.appVersion = hostEnv.appVersion || 'Unknown';
                    }
                    if (typeof csi.getOSInformation === 'function') {
                        this.osInfo = csi.getOSInformation();
                    }
                    this.isHostConnected = bridge.isAvailable();
                } catch (err) {
                    console.warn('[SenseyFlow.SystemStatus] Host environment query error:', err);
                }
            }

            // Sync with global State
            if (global.SenseyFlow.State) {
                global.SenseyFlow.State.set('hostConnected', this.isHostConnected);
            }
        },

        /**
         * Query real System RAM metrics via Node.js os module in CEP
         */
        updateRAM: function () {
            var totalGb = '--';
            var usedGb = '--';
            var pct = '--';

            var os = null;
            try {
                if (typeof require !== 'undefined') {
                    os = require('os');
                } else if (typeof window !== 'undefined' && window.cep_node && window.cep_node.require) {
                    os = window.cep_node.require('os');
                }
            } catch (e) {
                os = null;
            }

            if (os && typeof os.totalmem === 'function' && typeof os.freemem === 'function') {
                try {
                    var total = os.totalmem();
                    var free = os.freemem();
                    var used = total - free;
                    totalGb = (total / (1024 * 1024 * 1024)).toFixed(1);
                    usedGb = (used / (1024 * 1024 * 1024)).toFixed(1);
                    pct = Math.round((used / total) * 100);
                } catch (err) {
                    console.warn('[SenseyFlow.SystemStatus] Error calculating RAM:', err);
                }
            }

            var ramUsageEl = document.getElementById('sys-ram-usage');
            var ramPctEl = document.getElementById('sys-ram-percent');
            var statusRamEl = document.getElementById('status-ram');

            if (ramUsageEl) {
                ramUsageEl.textContent = (totalGb !== '--') ? (usedGb + ' / ' + totalGb + ' GB') : '-- / -- GB';
            }
            if (ramPctEl) {
                ramPctEl.textContent = (pct !== '--') ? ('( ' + pct + '% )') : '( --% )';
            }
            if (statusRamEl) {
                statusRamEl.textContent = (totalGb !== '--') ? (usedGb + ' / ' + totalGb + ' GB') : '-- / -- GB';
            }

            return {
                usedGb: usedGb,
                totalGb: totalGb,
                percent: pct
            };
        },

        /**
         * Check if host meets minimum version requirement
         * @returns {boolean}
         */
        meetsVersionRequirement: function () {
            var config = global.SenseyFlow.Config;
            if (!config || !this.appVersion || this.appVersion === 'Unknown') {
                return true; // Assume true if cannot be determined in dev mode
            }
            var currentMajor = parseFloat(this.appVersion);
            var minMajor = parseFloat(config.MIN_AE_VERSION);
            return isNaN(currentMajor) || currentMajor >= minMajor;
        },

        /**
         * Get full diagnostic report
         * @returns {Object}
         */
        getReport: function () {
            return {
                appId: this.appId,
                appVersion: this.appVersion,
                osInfo: this.osInfo,
                isHostConnected: this.isHostConnected,
                meetsMinAE: this.meetsVersionRequirement()
            };
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.SystemStatus = SystemStatus;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = SystemStatus;
    }
})(typeof window !== 'undefined' ? window : this);
