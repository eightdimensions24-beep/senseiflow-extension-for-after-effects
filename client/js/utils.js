/**
 * SenseyFlow Frontend Utilities
 * @namespace SenseyFlow.Utils
 * 
 * General helper functions for DOM, JSON safety, events, and debouncing.
 */
(function (global) {
    'use strict';

    var Utils = {
        /**
         * Safely parse JSON with fallback
         * @param {string} str 
         * @param {*} fallback 
         * @returns {*}
         */
        safeParseJSON: function (str, fallback) {
            if (typeof str !== 'string') return str || fallback;
            try {
                return JSON.parse(str);
            } catch (err) {
                return fallback !== undefined ? fallback : null;
            }
        },

        /**
         * Safely stringify object with circular reference handling
         * @param {*} obj 
         * @param {*} fallback 
         * @returns {string}
         */
        safeStringifyJSON: function (obj, fallback) {
            try {
                return JSON.stringify(obj);
            } catch (err) {
                return fallback !== undefined ? fallback : '{}';
            }
        },

        /**
         * Debounce function execution
         * @param {Function} func 
         * @param {number} wait 
         * @returns {Function}
         */
        debounce: function (func, wait) {
            var timeout;
            return function () {
                var context = this, args = arguments;
                clearTimeout(timeout);
                timeout = setTimeout(function () {
                    func.apply(context, args);
                }, wait || 100);
            };
        },

        /**
         * Throttle function execution
         * @param {Function} func 
         * @param {number} limit 
         * @returns {Function}
         */
        throttle: function (func, limit) {
            var inThrottle;
            return function () {
                var args = arguments, context = this;
                if (!inThrottle) {
                    func.apply(context, args);
                    inThrottle = true;
                    setTimeout(function () {
                        inThrottle = false;
                    }, limit || 100);
                }
            };
        },

        /**
         * DOM query selector shortcut
         * @param {string} selector 
         * @param {HTMLElement} [parent=document] 
         * @returns {HTMLElement|null}
         */
        qs: function (selector, parent) {
            return (parent || document).querySelector(selector);
        },

        /**
         * DOM query selector all shortcut
         * @param {string} selector 
         * @param {HTMLElement} [parent=document] 
         * @returns {NodeList}
         */
        qsa: function (selector, parent) {
            return (parent || document).querySelectorAll(selector);
        },

        /**
         * Safe console logger
         */
        log: function () {
            if (global.SenseyFlow && global.SenseyFlow.Config && global.SenseyFlow.Config.DEBUG_MODE) {
                console.log.apply(console, ['[SenseyFlow]'].concat(Array.prototype.slice.call(arguments)));
            }
        },

        /**
         * Safe console error logger
         */
        error: function () {
            console.error.apply(console, ['[SenseyFlow ERROR]'].concat(Array.prototype.slice.call(arguments)));
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Utils = Utils;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Utils;
    }
})(typeof window !== 'undefined' ? window : this);
