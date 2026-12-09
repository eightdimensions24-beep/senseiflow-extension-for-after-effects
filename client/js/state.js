/**
 * SenseyFlow Centralized State Store
 * @namespace SenseyFlow.State
 * 
 * Manages reactive panel state, active composition status,
 * UI configuration, and cross-module subscriptions.
 */
(function (global) {
    'use strict';

    var state = {
        theme: 'dark',
        hostConnected: false,
        activeComp: null,
        selectedLayerCount: 0,
        currentView: 'home',
        lastError: null,
        isProcessing: false
    };

    var listeners = {};

    var State = {
        /**
         * Get a property from state or entire state copy
         * @param {string} [key] 
         * @returns {*}
         */
        get: function (key) {
            if (key === undefined) {
                return Object.assign({}, state);
            }
            return state[key];
        },

        /**
         * Update state property and notify subscribers
         * @param {string|Object} keyOrObj 
         * @param {*} [value] 
         */
        set: function (keyOrObj, value) {
            var changes = {};
            if (typeof keyOrObj === 'object' && keyOrObj !== null) {
                changes = keyOrObj;
            } else if (typeof keyOrObj === 'string') {
                changes[keyOrObj] = value;
            }

            for (var prop in changes) {
                if (changes.hasOwnProperty(prop)) {
                    var oldVal = state[prop];
                    var newVal = changes[prop];
                    if (oldVal !== newVal) {
                        state[prop] = newVal;
                        State._notify(prop, newVal, oldVal);
                    }
                }
            }
        },

        /**
         * Subscribe to state property changes
         * @param {string} prop Property name or '*' for all changes
         * @param {Function} handler Callback(newVal, oldVal, prop)
         * @returns {Function} Unsubscribe function
         */
        subscribe: function (prop, handler) {
            if (!listeners[prop]) {
                listeners[prop] = [];
            }
            listeners[prop].push(handler);

            return function unsubscribe() {
                var list = listeners[prop];
                if (!list) return;
                var idx = list.indexOf(handler);
                if (idx > -1) {
                    list.splice(idx, 1);
                }
            };
        },

        /**
         * Internal notification dispatcher
         * @private
         */
        _notify: function (prop, newVal, oldVal) {
            if (listeners[prop]) {
                listeners[prop].forEach(function (fn) {
                    try {
                        fn(newVal, oldVal, prop);
                    } catch (err) {
                        console.error('[SenseyFlow.State] Error in listener for ' + prop, err);
                    }
                });
            }

            if (listeners['*']) {
                listeners['*'].forEach(function (fn) {
                    try {
                        fn(newVal, oldVal, prop);
                    } catch (err) {
                        console.error('[SenseyFlow.State] Error in global listener', err);
                    }
                });
            }
        },

        /**
         * Reset state to defaults
         */
        reset: function () {
            this.set({
                theme: 'dark',
                hostConnected: false,
                activeComp: null,
                selectedLayerCount: 0,
                currentView: 'home',
                lastError: null,
                isProcessing: false
            });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.State = State;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = State;
    }
})(typeof window !== 'undefined' ? window : this);
