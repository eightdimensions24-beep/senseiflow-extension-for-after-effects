/**
 * SenseyFlow Core Properties
 * @namespace SenseyFlowHost.Core.Properties
 * 
 * Traversal, hierarchy resolution, and inspection utilities for After Effects property structures.
 * STEP 8: MatchName resolution, property compatibility, and expression safety checks.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var Properties = {
        /**
         * Get selected properties on a given layer
         * @param {Layer} layer 
         * @returns {Array<Property>}
         */
        getSelectedProperties: function (layer) {
            if (!layer || !layer.selectedProperties) return [];
            var props = [];
            for (var i = 0; i < layer.selectedProperties.length; i++) {
                props.push(layer.selectedProperties[i]);
            }
            return props;
        },

        /**
         * Get stable property hierarchy path by matchNames
         * @param {Property|PropertyGroup} prop 
         * @returns {string} e.g. "ADBE Transform Group > ADBE Position"
         */
        getPropertyPath: function (prop) {
            if (!prop) return '';
            var pathParts = [];
            var curr = prop;
            var depth = 0;
            while (curr && curr.parentProperty && depth++ < 50) {
                var name = curr.matchName || curr.name;
                pathParts.unshift(name);
                curr = curr.parentProperty;
            }
            if (curr && curr.matchName) {
                pathParts.unshift(curr.matchName);
            }
            return pathParts.join(' > ');
        },

        /**
         * Retrieve a transform property on a layer by its canonical matchName
         * @param {Layer} layer 
         * @param {string} matchName 
         * @returns {Property|null}
         */
        getTransformPropertyByMatchName: function (layer, matchName) {
            if (!layer || !matchName) return null;
            var tr = layer.transform;
            if (!tr) return null;

            switch (matchName) {
                case 'ADBE Anchor Point':
                    try { return tr.anchorPoint || null; } catch (eAP) { return null; }

                case 'ADBE Position':
                    try { return tr.position || null; } catch (ePos) { return null; }

                case 'ADBE Position_0':
                    try { return tr.property('ADBE Position_0') || tr.property('X Position') || tr.xPosition || null; } catch (e0) { return null; }

                case 'ADBE Position_1':
                    try { return tr.property('ADBE Position_1') || tr.property('Y Position') || tr.yPosition || null; } catch (e1) { return null; }

                case 'ADBE Position_2':
                    if (!layer.threeDLayer) return null;
                    try { return tr.property('ADBE Position_2') || tr.property('Z Position') || tr.zPosition || null; } catch (e2) { return null; }

                case 'ADBE Scale':
                    try { return tr.scale || null; } catch (eS) { return null; }

                case 'ADBE Rotate Z':
                case 'ADBE Rotation':
                    try { return tr.rotation || tr.zRotation || null; } catch (eR) { return null; }

                case 'ADBE Rotate X':
                    if (!layer.threeDLayer) return null;
                    try { return tr.xRotation || null; } catch (eX) { return null; }

                case 'ADBE Rotate Y':
                    if (!layer.threeDLayer) return null;
                    try { return tr.yRotation || null; } catch (eY) { return null; }

                case 'ADBE Orientation':
                    if (!layer.threeDLayer) return null;
                    try { return tr.orientation || null; } catch (eO) { return null; }

                case 'ADBE Opacity':
                    try { return tr.opacity || null; } catch (eOp) { return null; }

                default:
                    // Try direct property lookup
                    try {
                        return tr.property(matchName) || null;
                    } catch (e) {
                        return null;
                    }
            }
        },

        /**
         * Check if property has active expression
         * @param {Property} prop 
         * @returns {boolean}
         */
        hasActiveExpression: function (prop) {
            if (!prop) return false;
            try {
                return Boolean(prop.expression && prop.expression.length > 0 && prop.expressionEnabled);
            } catch (e) {
                return false;
            }
        },

        /**
         * Validate if two properties are structurally compatible for keyframe transfer
         * @param {Property} srcProp 
         * @param {Property} tgtProp 
         * @returns {boolean}
         */
        isCompatibleProperty: function (srcProp, tgtProp) {
            if (!srcProp || !tgtProp) return false;
            if (!srcProp.canVaryOverTime || !tgtProp.canVaryOverTime) return false;

            // Check property value types if available
            try {
                if (srcProp.propertyValueType !== undefined && tgtProp.propertyValueType !== undefined) {
                    if (srcProp.propertyValueType !== tgtProp.propertyValueType) return false;
                }
            } catch (e) {}

            // Check sample value dimension
            try {
                var srcVal = srcProp.value;
                var tgtVal = tgtProp.value;

                var srcIsArr = (srcVal instanceof Array);
                var tgtIsArr = (tgtVal instanceof Array);

                if (srcIsArr !== tgtIsArr) return false;
                if (srcIsArr && srcVal.length !== tgtVal.length) return false;
            } catch (e) {}

            return true;
        }
    };

    Host.Core.Properties = Properties;
})($.global);
