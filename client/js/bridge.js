/**
 * SenseyFlow Frontend-to-Host Communication Bridge
 * @namespace SenseyFlow.Bridge
 * 
 * Manages asynchronous, Promise-based bidirectional communication between
 * the CEP HTML/JS panel and Adobe After Effects ExtendScript JSX backend.
 * STEP 2: Safe IPC dispatching, JSON sanitization, host loading, and performance tracking.
 */
(function (global) {
    'use strict';

    var csInterface = null;
    var isCepAvailable = false;
    var isHostLoaded = false;
    var hostLoadPromise = null;

    /**
     * Detect CEP runtime environment and initialize CSInterface
     */
    function initCSInterface() {
        if (typeof CSInterface !== 'undefined') {
            try {
                csInterface = new CSInterface();
                isCepAvailable = Boolean(window.__adobe_cep__);
            } catch (e) {
                csInterface = null;
                isCepAvailable = false;
            }
        }
    }

    initCSInterface();

    /**
     * Clean and sanitize an object for JSON serialization.
     * Strips undefined and functions, handles circular references safely.
     * @param {*} data 
     * @returns {*}
     */
    function sanitizePayload(data) {
        if (data === undefined || typeof data === 'function') {
            return null;
        }
        if (data === null || typeof data !== 'object') {
            return data;
        }
        var seen = [];
        try {
            var jsonStr = JSON.stringify(data, function (key, value) {
                if (typeof value === 'object' && value !== null) {
                    if (seen.indexOf(value) !== -1) {
                        return '[Circular]';
                    }
                    seen.push(value);
                }
                if (value === undefined) {
                    return null;
                }
                return value;
            });
            return JSON.parse(jsonStr);
        } catch (e) {
            return {};
        }
    }

    /**
     * Safely escape strings for ExtendScript evaluation
     * @param {string} str
     * @returns {string}
     */
    function escapeForExtendScript(str) {
        if (!str) return '';
        return str
            .replace(/\\/g, '\\\\')
            .replace(/"/g, '\\"')
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n')
            .replace(/\t/g, '\\t')
            .replace(/\u2028/g, '\\u2028')
            .replace(/\u2029/g, '\\u2029')
            .replace(/[\x00-\x1f]/g, function (ch) {
                var hex = ch.charCodeAt(0).toString(16);
                return '\\u' + ('0000' + hex).slice(-4);
            });
    }

    var scriptQueue = [];
    var isEvaluating = false;
    var inFlightCommands = {};
    var lastCommandSignature = '';
    var lastCommandTime = 0;

    function processScriptQueue() {
        if (isEvaluating || scriptQueue.length === 0) {
            return;
        }

        var item = scriptQueue.shift();
        isEvaluating = true;

        var csi = Bridge.getInterface();
        if (!csi || !isCepAvailable) {
            isEvaluating = false;
            item.resolve(JSON.stringify({
                success: false,
                message: 'CEP environment not detected (standalone/dev mode).',
                data: null,
                offline: true
            }));
            processScriptQueue();
            return;
        }

        var timeout = item.timeoutMs || (global.SenseyFlow && global.SenseyFlow.Config && global.SenseyFlow.Config.HOST_TIMEOUT_MS) || 15000;
        var isTimedOut = false;
        var recoveryTimer = null;
        var timer = setTimeout(function () {
            isTimedOut = true;
            // Reject the timed-out Promise so UI does not hang forever,
            // BUT do not reset isEvaluating until host callback returns.
            // This strictly guarantees After Effects is never called concurrently.
            item.reject(new Error('ExtendScript evaluation timed out after ' + timeout + 'ms'));
            // Safety recovery: if host never returns after an extra 15s (total 30s), force-recover queue
            recoveryTimer = setTimeout(function () {
                if (isEvaluating) {
                    isEvaluating = false;
                    processScriptQueue();
                }
            }, 15000);
        }, timeout);

        try {
            csi.evalScript(item.script, function (result) {
                clearTimeout(timer);
                if (recoveryTimer) clearTimeout(recoveryTimer);
                isEvaluating = false;
                if (!isTimedOut) {
                    item.resolve(result);
                }
                processScriptQueue();
            });
        } catch (err) {
            clearTimeout(timer);
            if (recoveryTimer) clearTimeout(recoveryTimer);
            isEvaluating = false;
            if (!isTimedOut) {
                item.reject(err);
            }
            processScriptQueue();
        }
    }

    var Bridge = {
        /**
         * Check if running within active Adobe CEP runtime
         * @returns {boolean}
         */
        isAvailable: function () {
            if (!isCepAvailable && typeof window !== 'undefined' && Boolean(window.__adobe_cep__)) {
                isCepAvailable = true;
                if (!csInterface && typeof CSInterface !== 'undefined') {
                    try { csInterface = new CSInterface(); } catch (e) {}
                }
            }
            return isCepAvailable;
        },

        /**
         * Get current CSInterface instance
         * @returns {CSInterface|null}
         */
        getInterface: function () {
            if (!csInterface) {
                initCSInterface();
            }
            return csInterface;
        },

        /**
         * Ensure host ExtendScript is loaded in After Effects using relative path
         * @returns {Promise<boolean>}
         */
        ensureHostLoaded: function () {
            if (isHostLoaded) {
                return Promise.resolve(true);
            }
            if (hostLoadPromise) {
                return hostLoadPromise;
            }

            var csi = Bridge.getInterface();
            if (!csi || !Bridge.isAvailable()) {
                return Promise.resolve(false);
            }

            hostLoadPromise = Bridge.evalScript('typeof SenseyFlowHost !== "undefined"', 5000)
                .then(function (result) {
                    if (result === 'true') {
                        isHostLoaded = true;
                        return true;
                    }

                    // Dynamically evaluate host/host.jsx using CEP-compatible path
                    try {
                        var extPath = csi.getSystemPath(SystemPath.EXTENSION);
                        // Normalize Windows backslashes to forward slashes for ExtendScript $.evalFile
                        var normalizedPath = extPath.replace(/\\/g, '/');
                        if (normalizedPath.charAt(normalizedPath.length - 1) !== '/') {
                            normalizedPath += '/';
                        }
                        var hostScriptPath = normalizedPath + 'host/host.jsx';
                        var loadCommand = '$.evalFile("' + hostScriptPath + '"); typeof SenseyFlowHost !== "undefined";';

                        return Bridge.evalScript(loadCommand, 15000).then(function (loadRes) {
                            if (loadRes === 'true') {
                                isHostLoaded = true;
                                if (Bridge.isDebug()) {
                                    console.log('[SenseyFlow.Bridge] Host script loaded successfully via $.evalFile:', hostScriptPath);
                                }
                                return true;
                            } else {
                                console.warn('[SenseyFlow.Bridge] Host script loading check returned:', loadRes);
                                hostLoadPromise = null;
                                return false;
                            }
                        });
                    } catch (pathErr) {
                        console.error('[SenseyFlow.Bridge] Error constructing host script path:', pathErr);
                        hostLoadPromise = null;
                        return false;
                    }
                })
                .catch(function (loadErr) {
                    console.error('[SenseyFlow.Bridge] Exception during ensureHostLoaded:', loadErr);
                    hostLoadPromise = null;
                    return false;
                });

            return hostLoadPromise;
        },

        /**
         * Check if DEBUG_MODE is active
         * @returns {boolean}
         */
        isDebug: function () {
            var cfg = global.SenseyFlow && global.SenseyFlow.Config;
            return Boolean(cfg && cfg.DEBUG_MODE);
        },

        /**
         * Raw ExtendScript evaluation with FIFO queue and timeout protection
         * Guarantees After Effects is never called re-entrantly from simultaneous threads.
         * @param {string} script 
         * @param {number} [timeoutMs] 
         * @returns {Promise<string>}
         */
        evalScript: function (script, timeoutMs) {
            return new Promise(function (resolve, reject) {
                scriptQueue.push({
                    script: script,
                    timeoutMs: timeoutMs,
                    resolve: resolve,
                    reject: reject
                });
                processScriptQueue();
            });
        },

        /**
         * Execute a controlled host command via SenseyFlowHost.dispatch
         * Supports both Promise-based and Callback-based invocations.
         * @param {string} command Diagnostic or module command name
         * @param {Object} [payload={}] Parameters payload
         * @param {Function} [callback] Optional callback function(response)
         * @returns {Promise<{success: boolean, message: string, data?: *, error?: string}>}
         */
        call: function (command, payload) {
            var callback = arguments[2];
            var self = this;
            var isDebug = self.isDebug();

            function deliver(result, resolve) {
                if (typeof callback === 'function') {
                    try {
                        callback(result);
                    } catch (cbErr) {
                        console.error('[SenseyFlow.Bridge] Callback exception:', cbErr);
                    }
                    callback = null;
                }
                resolve(result);
            }

            return new Promise(function (resolve) {
                if (!command || typeof command !== 'string') {
                    var invalidCmdRes = {
                        success: false,
                        message: 'Invalid command specified.',
                        error: 'INVALID_COMMAND'
                    };
                    if (isDebug) console.error('[SenseyFlow.Bridge] Error:', invalidCmdRes);
                    deliver(invalidCmdRes, resolve);
                    return;
                }

                // Prevent accidental duplicate rapid triggers or concurrent in-flight duplication
                var sanitized = null;
                try {
                    sanitized = sanitizePayload(payload);
                } catch (eSan) {
                    sanitized = {};
                }

                var callSig = command;
                try {
                    callSig += ':' + JSON.stringify(sanitized || {});
                } catch (eSig) {
                    callSig += ':' + Date.now();
                }

                var now = Date.now();
                if (inFlightCommands[callSig]) {
                    // Check if existing in-flight call is still recent (< 5s); otherwise expire it
                    if (typeof inFlightCommands[callSig] === 'number' && (now - inFlightCommands[callSig]) < 5000) {
                        if (isDebug) console.warn('[SenseyFlow.Bridge] Suppressed in-flight duplicate command:', command);
                        deliver({ success: false, duplicate: true, warning: true, message: 'Command already in progress.' }, resolve);
                        return;
                    } else {
                        delete inFlightCommands[callSig];
                    }
                }
                if (callSig === lastCommandSignature && (now - lastCommandTime) < 120) {
                    if (isDebug) console.warn('[SenseyFlow.Bridge] Suppressed rapid duplicate command:', command);
                    deliver({ success: false, duplicate: true, warning: true, message: 'Duplicate command suppressed.' }, resolve);
                    return;
                }
                lastCommandSignature = callSig;
                lastCommandTime = now;
                inFlightCommands[callSig] = now;

                // If running in browser dev mode outside CEP
                if (!self.isAvailable()) {
                    delete inFlightCommands[callSig];
                    var offlineRes = {
                        success: false,
                        message: 'CEP runtime not detected. Running in standalone browser development mode.',
                        data: null,
                        offline: true
                    };
                    if (isDebug) console.warn('[SenseyFlow.Bridge.call (Offline)] ' + command, payload);
                    deliver(offlineRes, resolve);
                    return;
                }

                var startTime = Date.now();

                // Ensure host script is loaded before dispatching
                self.ensureHostLoaded().then(function (loaded) {
                    if (!loaded && self.isAvailable()) {
                        delete inFlightCommands[callSig];
                        isHostLoaded = false;
                        hostLoadPromise = null;
                        var notLoadedRes = {
                            success: false,
                            message: 'Host ExtendScript is not loaded in After Effects.',
                            error: 'HOST_NOT_LOADED'
                        };
                        deliver(notLoadedRes, resolve);
                        return;
                    }

                    // Sanitize parameters
                    var cleanPayload = sanitizePayload(payload || {});
                    var payloadStr = '';
                    try {
                        payloadStr = JSON.stringify(cleanPayload);
                    } catch (serErr) {
                        delete inFlightCommands[callSig];
                        var serErrRes = {
                            success: false,
                            message: 'Failed to serialize command payload: ' + serErr.message,
                            error: 'PAYLOAD_SERIALIZATION_ERROR'
                        };
                        deliver(serErrRes, resolve);
                        return;
                    }

                    // Escape characters for ExtendScript string evaluation safely
                    var escapedPayload = escapeForExtendScript(payloadStr);

                    var script = 'SenseyFlowHost.dispatch("' + command + '", "' + escapedPayload + '")';

                    self.evalScript(script)
                        .then(function (rawResult) {
                            delete inFlightCommands[callSig];
                            var duration = Date.now() - startTime;
                            var parsed = null;

                            if (rawResult === 'EvalScript error.') {
                                isHostLoaded = false;
                                hostLoadPromise = null;
                                parsed = {
                                    success: false,
                                    message: 'ExtendScript evaluation error reported by After Effects.',
                                    error: 'EVAL_SCRIPT_ERROR'
                                };
                            } else {
                                try {
                                    parsed = JSON.parse(rawResult);
                                } catch (parseErr) {
                                    parsed = {
                                        success: false,
                                        message: 'Unable to parse host response as JSON.',
                                        error: parseErr.message,
                                        raw: rawResult
                                    };
                                }
                            }

                            if (isDebug) {
                                console.log('[SenseyFlow.Bridge] ' + command + ' (' + duration + 'ms):', {
                                    payload: cleanPayload,
                                    response: parsed
                                });
                            }

                            cleanPayload = null;
                            deliver(parsed, resolve);
                        })
                        .catch(function (evalErr) {
                            delete inFlightCommands[callSig];
                            var duration = Date.now() - startTime;
                            var errRes = {
                                success: false,
                                message: 'Host execution failure: ' + (evalErr.message || String(evalErr)),
                                error: 'EXECUTION_FAILURE'
                            };

                            if (isDebug) {
                                console.error('[SenseyFlow.Bridge] ' + command + ' failed after ' + duration + 'ms:', evalErr);
                            }

                            cleanPayload = null;
                            deliver(errRes, resolve);
                        });
                }).catch(function (loadErr) {
                    delete inFlightCommands[callSig];
                    isHostLoaded = false;
                    hostLoadPromise = null;
                    var loadErrRes = {
                        success: false,
                        message: 'Host ExtendScript loading failure: ' + (loadErr && loadErr.message ? loadErr.message : String(loadErr)),
                        error: 'HOST_LOAD_ERROR'
                    };
                    deliver(loadErrRes, resolve);
                });
            });
        },

        /**
         * Alias for call() used across modules
         */
        execute: function (command, payload, callback) {
            return this.call(command, payload, callback);
        },

        /**
         * Backward-compatible alias for call()
         */
        callHost: function (feature, action, params, callback) {
            var payload = params || {};
            payload.action = action;
            return this.call(feature + '.' + action, payload, callback);
        },

        /**
         * Open an external URL safely in the system default browser
         * @param {string} url 
         */
        openURL: function (url) {
            if (!url) return;
            try {
                var csi = Bridge.getInterface();
                if (csi && typeof csi.openURLInDefaultBrowser === 'function') {
                    csi.openURLInDefaultBrowser(url);
                } else if (typeof window !== 'undefined' && window.cep && window.cep.util && typeof window.cep.util.openURLInDefaultBrowser === 'function') {
                    window.cep.util.openURLInDefaultBrowser(url);
                } else if (typeof window !== 'undefined' && window.__adobe_cep__ && typeof window.__adobe_cep__.invokeSync === 'function') {
                    window.__adobe_cep__.invokeSync('openURLInDefaultBrowser', url);
                } else if (typeof window !== 'undefined' && typeof window.open === 'function') {
                    window.open(url, '_blank');
                }
            } catch (err) {
                try {
                    if (typeof window !== 'undefined' && typeof window.open === 'function') {
                        window.open(url, '_blank');
                    }
                } catch (fallbackErr) {
                    if (typeof console !== 'undefined' && console.warn) {
                        console.warn('Unable to open URL in default browser:', fallbackErr);
                    }
                }
            }
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Bridge = Bridge;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Bridge;
    }
})(typeof window !== 'undefined' ? window : this);
