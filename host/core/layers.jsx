/**
 * SenseyFlow Core Layers
 * @namespace SenseyFlowHost.Core.Layers
 * 
 * Shared layer type detection, selection management, and common timeline timing helpers.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var Layers = {
        /**
         * Safe layer type guards that never throw ReferenceError even if constructors are undeclared
         */
        isCameraLayer: function (layer) {
            if (!layer) return false;
            try {
                if (layer.matchName === 'ADBE Camera Layer') return true;
                if (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer) return true;
            } catch (e) {}
            return false;
        },

        isLightLayer: function (layer) {
            if (!layer) return false;
            try {
                if (layer.matchName === 'ADBE Light Layer') return true;
                if (typeof LightLayer !== 'undefined' && layer instanceof LightLayer) return true;
            } catch (e) {}
            return false;
        },

        isShapeLayer: function (layer) {
            if (!layer) return false;
            try {
                if (layer.matchName === 'ADBE Vector Layer') return true;
                if (typeof ShapeLayer !== 'undefined' && layer instanceof ShapeLayer) return true;
                if (Boolean(layer.property('ADBE Root Vectors Group'))) return true;
            } catch (e) {}
            return false;
        },

        isTextLayer: function (layer) {
            if (!layer) return false;
            try {
                if (layer.matchName === 'ADBE Text Layer') return true;
                if (typeof TextLayer !== 'undefined' && layer instanceof TextLayer) return true;
                if (Boolean(layer.property('ADBE Text Properties'))) return true;
            } catch (e) {}
            return false;
        },

        isAVLayer: function (layer) {
            if (!layer) return false;
            try {
                if (layer.matchName === 'ADBE AV Layer') return true;
                if (typeof AVLayer !== 'undefined' && layer instanceof AVLayer) return true;
                if (layer.hasVideo !== undefined) return true;
            } catch (e) {}
            return false;
        },

        /**
         * Detect layer type string
         * @param {Layer} layer 
         * @returns {string} 'shape'|'text'|'null'|'solid'|'camera'|'light'|'footage'|'unknown'
         */
        getLayerType: function (layer) {
            if (!layer) return 'unknown';
            try {
                if (this.isShapeLayer(layer)) return 'shape';
                if (this.isTextLayer(layer)) return 'text';
                if (this.isCameraLayer(layer)) return 'camera';
                if (this.isLightLayer(layer)) return 'light';
                if (layer.nullLayer) return 'null';
                if (layer.source && layer.source.mainSource && typeof SolidSource !== 'undefined' && layer.source.mainSource instanceof SolidSource) return 'solid';
                if (layer.source) return 'footage';
            } catch (e) {}
            return 'unknown';
        },

        /**
         * Filter a list of layers into editable (unlocked) and locked lists
         * @param {Array<Layer>} layers 
         * @returns {{editable: Array<Layer>, lockedCount: number, lockedNames: Array<string>}}
         */
        getEditableLayers: function (layers) {
            var editable = [];
            var lockedNames = [];
            if (!layers) return { editable: editable, lockedCount: 0, lockedNames: lockedNames };

            for (var i = 0; i < layers.length; i++) {
                var l = layers[i];
                if (l.locked) {
                    lockedNames.push(l.name);
                } else {
                    editable.push(l);
                }
            }
            return {
                editable: editable,
                lockedCount: lockedNames.length,
                lockedNames: lockedNames
            };
        },

        /**
         * Find earliest inPoint among a list of layers
         * @param {Array<Layer>} layers 
         * @returns {number} Earliest inPoint in seconds
         */
        getEarliestInPoint: function (layers) {
            if (!layers || layers.length === 0) return 0;
            var minIn = layers[0].inPoint;
            for (var i = 1; i < layers.length; i++) {
                if (layers[i].inPoint < minIn) {
                    minIn = layers[i].inPoint;
                }
            }
            return minIn;
        },

        /**
         * Find latest inPoint among a list of layers
         * @param {Array<Layer>} layers 
         * @returns {number} Latest inPoint in seconds
         */
        getLatestInPoint: function (layers) {
            if (!layers || layers.length === 0) return 0;
            var maxIn = layers[0].inPoint;
            for (var i = 1; i < layers.length; i++) {
                if (layers[i].inPoint > maxIn) {
                    maxIn = layers[i].inPoint;
                }
            }
            return maxIn;
        },

        /**
         * Find latest outPoint among a list of layers
         * @param {Array<Layer>} layers 
         * @returns {number} Latest outPoint in seconds
         */
        getLatestOutPoint: function (layers) {
            if (!layers || layers.length === 0) return 0;
            var maxOut = layers[0].outPoint;
            for (var i = 1; i < layers.length; i++) {
                if (layers[i].outPoint > maxOut) {
                    maxOut = layers[i].outPoint;
                }
            }
            return maxOut;
        },

        /**
         * Calculate a layer's effective duration
         * @param {Layer} layer 
         * @returns {number} Duration in seconds
         */
        getLayerDuration: function (layer) {
            if (!layer) return 0;
            return Math.max(0, layer.outPoint - layer.inPoint);
        },

        /**
         * Convert frame count to seconds using comp's exact frame rate
         * @param {number} frames 
         * @param {CompItem} comp 
         * @returns {number} Seconds
         */
        secondsFromFrames: function (frames, comp) {
            if (!comp) return 0;
            var frameDuration = comp.frameDuration || (1 / comp.frameRate);
            return frames * frameDuration;
        },

        /**
         * Convert seconds to frame count using comp's exact frame rate
         * @param {number} seconds 
         * @param {CompItem} comp 
         * @returns {number} Frames
         */
        framesFromSeconds: function (seconds, comp) {
            if (!comp) return 0;
            var frameDuration = comp.frameDuration || (1 / comp.frameRate);
            return Math.round(seconds / frameDuration);
        },

        /**
         * Shift an entire layer's timeline placement by deltaSeconds.
         * Moves startTime, inPoint, and outPoint together, preserving keyframe relations.
         * @param {Layer} layer 
         * @param {number} deltaSeconds 
         */
        shiftLayerTiming: function (layer, deltaSeconds) {
            if (!layer || Math.abs(deltaSeconds) < 0.00001) return;
            try {
                var currentDuration = layer.outPoint - layer.inPoint;
                var targetIn = layer.inPoint + deltaSeconds;
                layer.startTime += deltaSeconds;
                layer.inPoint = targetIn;
                layer.outPoint = targetIn + currentDuration;
            } catch (e) {}
        },

        /**
         * Set layer In-Point safely without exceeding Out-Point
         * @param {Layer} layer 
         * @param {number} newIn 
         * @param {number} [minDuration=0.01] 
         * @returns {boolean} Success
         */
        setLayerInPoint: function (layer, newIn, minDuration) {
            if (!layer) return false;
            minDuration = minDuration || 0.001;
            if (newIn >= layer.outPoint - minDuration) {
                return false;
            }
            try {
                layer.inPoint = newIn;
                return true;
            } catch (e) {
                return false;
            }
        },

        /**
         * Set layer Out-Point safely without dropping below In-Point
         * @param {Layer} layer 
         * @param {number} newOut 
         * @param {number} [minDuration=0.01] 
         * @returns {boolean} Success
         */
        setLayerOutPoint: function (layer, newOut, minDuration) {
            if (!layer) return false;
            minDuration = minDuration || 0.001;
            if (newOut <= layer.inPoint + minDuration) {
                return false;
            }
            try {
                layer.outPoint = newOut;
                return true;
            } catch (e) {
                return false;
            }
        }
    };

    Host.Core.Layers = Layers;
})($.global);
