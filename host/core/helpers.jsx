/**
 * SenseyFlow Core Helpers
 * @namespace SenseyFlowHost.Core.Helpers
 * 
 * Shared low-level ExtendScript utilities: undo groupings, time conversion,
 * and safe application wrappers.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var Helpers = {
        _undoDepth: 0,

        /**
         * Execute a callback wrapped in an AE undo group with try/finally guarantee.
         * Enforces strict re-entrancy protection so nested calls participate in the outer
         * undo group without corrupting After Effects' internal undo stack.
         * @param {string} undoName 
         * @param {Function} callback 
         * @returns {*} Callback return value
         */
        withUndo: function (undoName, callback) {
            var isTopLevel = (this._undoDepth === 0);
            if (isTopLevel) {
                app.beginUndoGroup(undoName || 'SenseyFlow Operation');
            }
            this._undoDepth++;
            try {
                return callback();
            } finally {
                this._undoDepth--;
                if (isTopLevel) {
                    try {
                        app.endUndoGroup();
                    } catch (eEnd) {}
                }
            }
        },

        /**
         * Emergency cleanup of any dangling undo groups
         */
        resetUndo: function () {
            while (this._undoDepth > 0) {
                try {
                    app.endUndoGroup();
                } catch (e) {}
                this._undoDepth--;
            }
        },

        /**
         * Safely get the current active composition
         * @returns {CompItem|null}
         */
        getActiveComp: function () {
            if (app.project && app.project.activeItem instanceof CompItem) {
                return app.project.activeItem;
            }
            return null;
        },

        /**
         * Generate a unique layer name in a composition given a base name
         * @param {CompItem} comp
         * @param {string} baseName
         * @returns {string}
         */
        getUniqueLayerName: function (comp, baseName) {
            if (!comp) return baseName;
            var namesMap = {};
            for (var i = 1; i <= comp.numLayers; i++) {
                try {
                    namesMap[comp.layer(i).name] = true;
                } catch (e) {}
            }
            if (!namesMap[baseName]) return baseName;
            var counter = 1;
            var name = baseName + ' ' + counter;
            while (namesMap[name] && counter < 10000) {
                counter++;
                name = baseName + ' ' + counter;
            }
            return name;
        }
    };

    // ES3 Global Polyfills for ExtendScript Safety
    if (!String.prototype.trim) {
        String.prototype.trim = function () {
            return this.replace(/^[\s\uFEFF\xA0]+|[\s\uFEFF\xA0]+$/g, '');
        };
    }

    if (!Array.isArray) {
        Array.isArray = function (arg) {
            return Object.prototype.toString.call(arg) === '[object Array]';
        };
    }

    if (!Object.assign) {
        Object.assign = function (target) {
            if (target === undefined || target === null) target = {};
            for (var a = 1; a < arguments.length; a++) {
                var src = arguments[a];
                if (src) {
                    for (var key in src) {
                        if (Object.prototype.hasOwnProperty.call(src, key)) {
                            target[key] = src[key];
                        }
                    }
                }
            }
            return target;
        };
    }

    Host.Core.Helpers = Helpers;
})($.global);
