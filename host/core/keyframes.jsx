/**
 * SenseyFlow Core Keyframes
 * @namespace SenseyFlowHost.Core.Keyframes
 * 
 * Shared keyframe query, interpolation, timing, and deep serialization helpers.
 * STEP 8: High-precision keyframe extraction, reconstruction, and manipulation.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var Keyframes = {
        /**
         * Check if property has keyframes
         * @param {Property} prop 
         * @returns {boolean}
         */
        hasKeyframes: function (prop) {
            return Boolean(prop && prop.canVaryOverTime && prop.numKeys > 0);
        },

        /**
         * Clone value safely preserving scalar or multidimensional arrays
         * @param {*} val 
         * @returns {*}
         */
        cloneValue: function (val) {
            if (val === null || val === undefined) return val;
            if (val instanceof Array) {
                var copy = [];
                for (var i = 0; i < val.length; i++) {
                    copy.push(val[i]);
                }
                return copy;
            }
            return val;
        },

        /**
         * Clone KeyframeEase array
         * @param {Array<KeyframeEase>} easeArr 
         * @returns {Array<KeyframeEase>}
         */
        cloneEaseArray: function (easeArr) {
            if (!easeArr) return [];
            var cloned = [];
            for (var i = 0; i < easeArr.length; i++) {
                var e = easeArr[i];
                if (e) {
                    cloned.push({
                        speed: Number(e.speed || 0),
                        influence: Number(e.influence || 0)
                    });
                }
            }
            return cloned;
        },

        /**
         * Extract complete data model for a single keyframe
         * @param {Property} prop 
         * @param {number} keyIndex 1-based keyframe index
         * @returns {Object|null}
         */
        getKeyframeData: function (prop, keyIndex) {
            if (!prop || !prop.numKeys || keyIndex < 1 || keyIndex > prop.numKeys) {
                return null;
            }

            try {
                var data = {
                    index: keyIndex,
                    time: prop.keyTime(keyIndex),
                    value: this.cloneValue(prop.keyValue(keyIndex)),
                    inInterpolationType: prop.keyInInterpolationType(keyIndex),
                    outInterpolationType: prop.keyOutInterpolationType(keyIndex),
                    isSpatial: Boolean(prop.isSpatial),
                    temporalContinuous: false,
                    spatialContinuous: false,
                    spatialAutoBezier: false,
                    roving: false,
                    inTemporalEase: null,
                    outTemporalEase: null,
                    inSpatialTangent: null,
                    outSpatialTangent: null
                };

                // Temporal continuity and easing
                try {
                    data.temporalContinuous = prop.keyTemporalContinuous(keyIndex);
                } catch (e) {}

                try {
                    data.temporalAutoBezier = prop.keyTemporalAutoBezier(keyIndex);
                } catch (e) {}

                try {
                    data.inTemporalEase = this.cloneEaseArray(prop.keyInTemporalEase(keyIndex));
                    data.outTemporalEase = this.cloneEaseArray(prop.keyOutTemporalEase(keyIndex));
                } catch (e) {}

                // Spatial tangents & properties
                if (prop.isSpatial) {
                    try {
                        data.spatialContinuous = prop.keySpatialContinuous(keyIndex);
                    } catch (e) {}
                    try {
                        data.spatialAutoBezier = prop.keySpatialAutoBezier(keyIndex);
                    } catch (e) {}
                    try {
                        data.roving = prop.keyRoving(keyIndex);
                    } catch (e) {}
                    try {
                        data.inSpatialTangent = this.cloneValue(prop.keyInSpatialTangent(keyIndex));
                        data.outSpatialTangent = this.cloneValue(prop.keyOutSpatialTangent(keyIndex));
                    } catch (e) {}
                }

                return data;
            } catch (err) {
                return null;
            }
        },

        /**
         * Extract all keyframes from a property
         * @param {Property} prop 
         * @returns {Array<Object>}
         */
        getAllKeyframes: function (prop) {
            if (!this.hasKeyframes(prop)) return [];
            var list = [];
            for (var i = 1; i <= prop.numKeys; i++) {
                var kData = this.getKeyframeData(prop, i);
                if (kData) list.push(kData);
            }
            return list;
        },

        /**
         * Get selected keyframe indices (1-based)
         * @param {Property} prop 
         * @returns {Array<number>}
         */
        getSelectedKeyframeIndices: function (prop) {
            if (!this.hasKeyframes(prop)) return [];
            var indices = [];
            try {
                if (prop.selectedKeys && prop.selectedKeys.length > 0) {
                    for (var i = 0; i < prop.selectedKeys.length; i++) {
                        indices.push(prop.selectedKeys[i]);
                    }
                }
            } catch (e) {}
            return indices;
        },

        /**
         * Get selected keyframe data objects
         * @param {Property} prop 
         * @returns {Array<Object>}
         */
        getSelectedKeyframes: function (prop) {
            var indices = this.getSelectedKeyframeIndices(prop);
            var list = [];
            for (var i = 0; i < indices.length; i++) {
                var kData = this.getKeyframeData(prop, indices[i]);
                if (kData) list.push(kData);
            }
            return list;
        },

        /**
         * Safely set attributes on a specific keyframe index
         * @param {Property} prop 
         * @param {number} keyIndex 1-based index
         * @param {Object} data 
         */
        applyKeyframeAttributes: function (prop, keyIndex, data) {
            if (!prop || keyIndex < 1 || keyIndex > prop.numKeys || !data) return;

            var isBezierIn = false;
            var isBezierOut = false;
            try {
                if (typeof KeyframeInterpolationType !== 'undefined') {
                    isBezierIn = (data.inInterpolationType === KeyframeInterpolationType.BEZIER);
                    isBezierOut = (data.outInterpolationType === KeyframeInterpolationType.BEZIER);
                } else {
                    isBezierIn = (data.inInterpolationType === 6613);
                    isBezierOut = (data.outInterpolationType === 6613);
                }
            } catch (eBz) {}

            // 1. Only apply Temporal Ease if original keyframe was Bezier on incoming or outgoing.
            // In AE, calling setTemporalEaseAtKey on Linear or Hold keys automatically converts them to Bezier/Ease!
            if (isBezierIn || isBezierOut) {
                try {
                    if (data.inTemporalEase && data.outTemporalEase && data.inTemporalEase.length > 0) {
                        var inE = [];
                        var outE = [];
                        for (var ei = 0; ei < data.inTemporalEase.length; ei++) {
                            var inItem = data.inTemporalEase[ei];
                            var outItem = data.outTemporalEase[ei] || inItem;
                            inE.push(new KeyframeEase(inItem.speed, inItem.influence));
                            outE.push(new KeyframeEase(outItem.speed, outItem.influence));
                        }
                        prop.setTemporalEaseAtKey(keyIndex, inE, outE);
                    }
                } catch (eEase) {}
            }

            // 2. Explicitly restore original interpolation types (Linear, Hold, or Bezier).
            // Applying this after temporal ease guarantees that Linear remains Linear and Hold remains Hold.
            try {
                if (data.inInterpolationType !== undefined && data.outInterpolationType !== undefined) {
                    prop.setInterpolationTypeAtKey(keyIndex, data.inInterpolationType, data.outInterpolationType);
                }
            } catch (eInterp) {}

            // 3. Temporal continuity and auto-bezier
            try {
                if (data.temporalContinuous !== undefined) {
                    prop.setTemporalContinuousAtKey(keyIndex, Boolean(data.temporalContinuous));
                }
            } catch (eTc) {}
            try {
                if (data.temporalAutoBezier !== undefined) {
                    prop.setTemporalAutoBezierAtKey(keyIndex, Boolean(data.temporalAutoBezier));
                }
            } catch (eTab) {}

            // 4. Spatial attributes
            if (prop.isSpatial) {
                try {
                    if (data.inSpatialTangent && data.outSpatialTangent) {
                        prop.setSpatialTangentsAtKey(keyIndex, data.inSpatialTangent, data.outSpatialTangent);
                    }
                } catch (eSt) {}
                try {
                    if (data.spatialContinuous !== undefined) {
                        prop.setSpatialContinuousAtKey(keyIndex, Boolean(data.spatialContinuous));
                    }
                } catch (eSc) {}
                try {
                    if (data.spatialAutoBezier !== undefined) {
                        prop.setSpatialAutoBezierAtKey(keyIndex, Boolean(data.spatialAutoBezier));
                    }
                } catch (eSab) {}
                try {
                    if (data.roving !== undefined) {
                        prop.setRovingAtKey(keyIndex, Boolean(data.roving));
                    }
                } catch (eRov) {}
            }

            // 5. Final guard: ensure exact interpolation types match original
            try {
                if (data.inInterpolationType !== undefined && data.outInterpolationType !== undefined) {
                    if (prop.keyInInterpolationType(keyIndex) !== data.inInterpolationType ||
                        prop.keyOutInterpolationType(keyIndex) !== data.outInterpolationType) {
                        prop.setInterpolationTypeAtKey(keyIndex, data.inInterpolationType, data.outInterpolationType);
                    }
                }
            } catch (eFinalInterp) {}
        },

        /**
         * Atomically replace all keyframes on a property with new keyframes array
         * Sorts by time, removes old keys, sets values, and reapplies all attributes.
         * @param {Property} prop 
         * @param {Array<Object>} newKeysData 
         * @returns {boolean} Success
         */
        replacePropertyKeyframes: function (prop, newKeysData) {
            if (!prop || !newKeysData) return false;

            // Sort new keys by time ascending
            newKeysData.sort(function (a, b) {
                return a.time - b.time;
            });

            // Deduplicate keys with identical/near-identical times to prevent duplicate keys
            var cleanKeys = [];
            var timeTol = 0.0002;
            for (var d = 0; d < newKeysData.length; d++) {
                if (d === 0 || (newKeysData[d].time - cleanKeys[cleanKeys.length - 1].time) > timeTol) {
                    cleanKeys.push(newKeysData[d]);
                } else {
                    cleanKeys[cleanKeys.length - 1] = newKeysData[d];
                }
            }

            // Remove existing keys safely (reverse iteration prevents infinite loops and index shifting)
            for (var rk = prop.numKeys; rk >= 1; rk--) {
                try {
                    prop.removeKey(rk);
                } catch (eRem) {
                    break;
                }
            }

            // Write new keys
            for (var i = 0; i < cleanKeys.length; i++) {
                var k = cleanKeys[i];
                prop.setValueAtTime(k.time, k.value);
            }

            // Re-apply attributes to each key
            for (var j = 0; j < cleanKeys.length; j++) {
                var targetIdx = j + 1;
                this.applyKeyframeAttributes(prop, targetIdx, cleanKeys[j]);
            }

            return true;
        },

        /**
         * Find all animated properties on a layer
         * @param {Layer} layer 
         * @param {boolean} [selectedKeysOnly=false] Only include properties with selected keyframes
         * @returns {Array<Property>}
         */
        findAnimatedProperties: function (layer, selectedKeysOnly) {
            if (!layer) return [];
            var animated = [];
            var seen = {};

            function checkAndAdd(p) {
                if (!p || !p.canVaryOverTime || p.numKeys === 0) return;
                var parentKey = '';
                try {
                    if (p.parentProperty) {
                        parentKey = (p.parentProperty.matchName || p.parentProperty.name || '') + '/';
                    }
                } catch (eParent) {}
                var key = parentKey + (p.matchName || p.name || '') + '_' + (typeof p.propertyIndex !== 'undefined' ? p.propertyIndex : 0);
                if (seen[key]) return;

                if (selectedKeysOnly) {
                    try {
                        if (p.selectedKeys && p.selectedKeys.length > 0) {
                            seen[key] = true;
                            animated.push(p);
                        }
                    } catch (e) {}
                } else {
                    seen[key] = true;
                    animated.push(p);
                }
            }

            // Check standard Transform group properties
            try {
                var tr = layer.transform;
                if (tr) {
                    checkAndAdd(tr.anchorPoint);
                    if (tr.position) {
                        var isSep = false;
                        try {
                            isSep = Boolean(tr.position.dimensionsSeparated);
                        } catch (eDim) {}
                        if (isSep) {
                            var xProp = tr.property('ADBE Position_0') || tr.property('X Position') || tr.xPosition;
                            var yProp = tr.property('ADBE Position_1') || tr.property('Y Position') || tr.yPosition;
                            var zProp = tr.property('ADBE Position_2') || tr.property('Z Position') || tr.zPosition;
                            if (xProp) checkAndAdd(xProp);
                            if (yProp) checkAndAdd(yProp);
                            if (zProp && (layer.threeDLayer || (zProp.numKeys && zProp.numKeys > 0))) checkAndAdd(zProp);
                        } else {
                            checkAndAdd(tr.position);
                        }
                    }
                    checkAndAdd(tr.scale);
                    checkAndAdd(tr.rotation);
                    if (layer.threeDLayer) {
                        try { checkAndAdd(tr.xRotation); } catch (eXr) {}
                        try { checkAndAdd(tr.yRotation); } catch (eYr) {}
                        try { checkAndAdd(tr.zRotation); } catch (eZr) {}
                        try { checkAndAdd(tr.orientation); } catch (eOr) {}
                    }
                    try { checkAndAdd(tr.opacity); } catch (eOp) {}
                }
            } catch (e) {}

            // Check effects and masks recursively
            function scanGroup(grp, depth) {
                if (!grp) return;
                depth = depth || 0;
                if (depth > 12) return;
                try {
                    for (var g = 1; g <= grp.numProperties; g++) {
                        var child = grp.property(g);
                        if (!child) continue;
                        if (child.propertyType === PropertyType.PROPERTY) {
                            checkAndAdd(child);
                        } else if (child.propertyType === PropertyType.INDEXED_GROUP || child.propertyType === PropertyType.NAMED_GROUP) {
                            scanGroup(child, depth + 1);
                        }
                    }
                } catch (eg) {}
            }

            try {
                var fxGroup = layer.property('ADBE Effect Parade') || layer.property('Effects');
                if (fxGroup) scanGroup(fxGroup);
            } catch (efx) {}

            try {
                var maskGroup = layer.property('ADBE Mask Parade') || layer.property('Masks');
                if (maskGroup) scanGroup(maskGroup);
            } catch (emask) {}

            // Check selected properties on layer
            try {
                if (layer.selectedProperties && layer.selectedProperties.length > 0) {
                    for (var i = 0; i < layer.selectedProperties.length; i++) {
                        var sp = layer.selectedProperties[i];
                        if (sp && sp.propertyType === PropertyType.PROPERTY) {
                            checkAndAdd(sp);
                        }
                    }
                }
            } catch (e) {}

            return animated;
        }
    };

    Host.Core.Keyframes = Keyframes;
})($.global);
