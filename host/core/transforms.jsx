/**
 * SenseyFlow Core Transforms
 * @namespace SenseyFlowHost.Core.Transforms
 * 
 * High-precision mathematical and spatial transformation engine for Adobe After Effects layers.
 * STEP 4: Anchor point compensation, comp-relative alignment, visual-center flipping,
 * world/parent coordinate-space conversions, and transform matching.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var DEG_TO_RAD = Math.PI / 180;
    var RAD_TO_DEG = 180 / Math.PI;

    var Transforms = {
        /**
         * Retrieve layer visual bounds using sourceRectAtTime with safe fallbacks.
         * Handles shape, text, solid, footage, precomp, null, and handles camera/light safely.
         * @param {Layer} layer
         * @returns {{top: number, left: number, width: number, height: number}|null}
         */
        getLayerBounds: function (layer) {
            if (!layer) return null;

            // Camera and light layers have no 2D/visual pixel bounds
            var isCamOrLight = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                ? (Host.Core.Layers.isCameraLayer(layer) || Host.Core.Layers.isLightLayer(layer))
                : ((layer.matchName === 'ADBE Camera Layer') || (layer.matchName === 'ADBE Light Layer') ||
                   (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer) ||
                   (typeof LightLayer !== 'undefined' && layer instanceof LightLayer));
            if (isCamOrLight) {
                return null;
            }

            var bounds = { top: 0, left: 0, width: 0, height: 0 };
            var boundsFound = false;

            // 1. Try sourceRectAtTime (preferred for text, shapes, vector artwork)
            if (typeof layer.sourceRectAtTime === 'function') {
                try {
                    var curTime = (layer.containingComp && typeof layer.containingComp.time === 'number')
                        ? layer.containingComp.time
                        : (layer.time || 0);
                    var rect = layer.sourceRectAtTime(curTime, false);
                    if (rect && (rect.width > 0 || rect.height > 0)) {
                        bounds.top = Number(rect.top);
                        bounds.left = Number(rect.left);
                        bounds.width = Number(rect.width);
                        bounds.height = Number(rect.height);
                        boundsFound = true;
                    }
                } catch (e) {
                    boundsFound = false;
                }
            }

            // 2. Fallback to source dimensions (solids, footage, precomps)
            if (!boundsFound && layer.source) {
                try {
                    if (typeof layer.source.width === 'number' && typeof layer.source.height === 'number') {
                        bounds.top = 0;
                        bounds.left = 0;
                        bounds.width = Number(layer.source.width);
                        bounds.height = Number(layer.source.height);
                        boundsFound = true;
                    }
                } catch (srcErr) {
                    boundsFound = false;
                }
            }

            // 3. Fallback for null layers or zero-size layers
            if (!boundsFound) {
                if (layer.nullLayer) {
                    bounds = { top: 0, left: 0, width: 100, height: 100 };
                } else {
                    bounds = { top: 0, left: 0, width: 100, height: 100 };
                }
            }

            return bounds;
        },

        /**
         * Rotate a 2D vector [x, y] by an angle in degrees.
         * @param {Array<number>} vec [x, y]
         * @param {number} angleDeg Rotation in degrees
         * @returns {Array<number>} [rx, ry]
         */
        rotate2D: function (vec, angleDeg) {
            if (!angleDeg) return [vec[0], vec[1]];
            var rad = angleDeg * DEG_TO_RAD;
            var cosA = Math.cos(rad);
            var sinA = Math.sin(rad);
            return [
                vec[0] * cosA - vec[1] * sinA,
                vec[0] * sinA + vec[1] * cosA
            ];
        },

        /**
         * Build 3x3 rotation matrix for a 3D layer combining Orientation and XYZ Rotations.
         * Order in AE 3D: Rotation X -> Rotation Y -> Rotation Z -> Orientation.
         * @param {Array<number>} orient [ox, oy, oz] in degrees
         * @param {number} rx X Rotation in degrees
         * @param {number} ry Y Rotation in degrees
         * @param {number} rz Z Rotation in degrees
         * @returns {Array<Array<number>>} 3x3 rotation matrix
         */
        get3DRotationMatrix: function (orient, rx, ry, rz) {
            orient = orient || [0, 0, 0];
            rx = (rx || 0) * DEG_TO_RAD;
            ry = (ry || 0) * DEG_TO_RAD;
            rz = (rz || 0) * DEG_TO_RAD;
            var ox = (orient[0] || 0) * DEG_TO_RAD;
            var oy = (orient[1] || 0) * DEG_TO_RAD;
            var oz = (orient[2] || 0) * DEG_TO_RAD;

            function matMul(a, b) {
                var c = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
                for (var i = 0; i < 3; i++) {
                    for (var j = 0; j < 3; j++) {
                        c[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
                    }
                }
                return c;
            }

            function rotX(angle) {
                var c = Math.cos(angle), s = Math.sin(angle);
                return [[1, 0, 0], [0, c, -s], [0, s, c]];
            }

            function rotY(angle) {
                var c = Math.cos(angle), s = Math.sin(angle);
                return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
            }

            function rotZ(angle) {
                var c = Math.cos(angle), s = Math.sin(angle);
                return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
            }

            // Euler rotation matrix: Rz * Ry * Rx
            var rEuler = matMul(rotZ(rz), matMul(rotY(ry), rotX(rx)));

            // Orientation matrix: Oz * Oy * Ox
            var rOrient = matMul(rotZ(oz), matMul(rotY(oy), rotX(ox)));

            // Total 3D rotation: rOrient * rEuler
            return matMul(rOrient, rEuler);
        },

        /**
         * Multiply a 3x3 matrix by a 3D vector.
         * @param {Array<Array<number>>} m 3x3 matrix
         * @param {Array<number>} v [x, y, z]
         * @returns {Array<number>} [rx, ry, rz]
         */
        matMulVec: function (m, v) {
            var x = v[0] || 0, y = v[1] || 0, z = v[2] || 0;
            return [
                m[0][0] * x + m[0][1] * y + m[0][2] * z,
                m[1][0] * x + m[1][1] * y + m[1][2] * z,
                m[2][0] * x + m[2][1] * y + m[2][2] * z
            ];
        },

        /**
         * Transpose a 3x3 matrix (which is its exact inverse for orthonormal rotation matrices).
         * @param {Array<Array<number>>} m
         * @returns {Array<Array<number>>}
         */
        matTranspose: function (m) {
            return [
                [m[0][0], m[1][0], m[2][0]],
                [m[0][1], m[1][1], m[2][1]],
                [m[0][2], m[1][2], m[2][2]]
            ];
        },

        /**
         * Rotate a vector through a layer's own rotation & orientation into parent space.
         * @param {Layer} layer
         * @param {Array<number>} vec [x, y, z]
         * @returns {Array<number>}
         */
        rotateVector: function (layer, vec, time) {
            if (layer.threeDLayer) {
                var orient = [0, 0, 0];
                var rx = 0, ry = 0, rz = 0;
                try {
                    var tr3 = this.getTransformGroup(layer);
                    if (tr3) {
                        var oP = tr3.property("ADBE Orientation") || tr3.orientation;
                        if (oP) orient = (typeof time === 'number') ? oP.valueAtTime(time, false) : oP.value;
                        var rxP = tr3.property("ADBE Rotate X") || tr3.xRotation;
                        if (rxP) rx = (typeof time === 'number') ? rxP.valueAtTime(time, false) : rxP.value;
                        var ryP = tr3.property("ADBE Rotate Y") || tr3.yRotation;
                        if (ryP) ry = (typeof time === 'number') ? ryP.valueAtTime(time, false) : ryP.value;
                        var rzP = tr3.property("ADBE Rotate Z") || tr3.zRotation;
                        if (rzP) rz = (typeof time === 'number') ? rzP.valueAtTime(time, false) : rzP.value;
                    }
                } catch (e) {}
                var mat = this.get3DRotationMatrix(orient, rx, ry, rz);
                return this.matMulVec(mat, vec);
            } else {
                var rot = 0;
                try {
                    var rotProp = this.getRotationProp(layer);
                    if (rotProp) rot = (typeof time === 'number') ? rotProp.valueAtTime(time, false) : rotProp.value;
                } catch (e) {}
                var r2 = this.rotate2D([vec[0], vec[1]], rot);
                return [r2[0], r2[1], vec[2] || 0];
            }
        },

        /**
         * Retrieve transform property group (ADBE Transform Group) with language independence
         * @param {Layer} layer
         * @returns {PropertyGroup|null}
         */
        getTransformGroup: function (layer) {
            if (!layer) return null;
            return layer.transform || layer.property("ADBE Transform Group") || layer.property("Transform") || null;
        },

        /**
         * Get Anchor Point property via matchName or direct OM
         * @param {Layer} layer
         * @returns {Property|null}
         */
        getAnchorPointProp: function (layer) {
            var tr = this.getTransformGroup(layer);
            if (!tr) return null;
            return tr.anchorPoint || tr.property("ADBE Anchor Point") || tr.property("Anchor Point") || null;
        },

        /**
         * Get Position property via matchName or direct OM
         * @param {Layer} layer
         * @returns {Property|null}
         */
        getPositionProp: function (layer) {
            var tr = this.getTransformGroup(layer);
            if (!tr) return null;
            return tr.position || tr.property("ADBE Position") || tr.property("Position") || null;
        },

        /**
         * Get Scale property via matchName or direct OM
         * @param {Layer} layer
         * @returns {Property|null}
         */
        getScaleProp: function (layer) {
            var tr = this.getTransformGroup(layer);
            if (!tr) return null;
            return tr.scale || tr.property("ADBE Scale") || tr.property("Scale") || null;
        },

        /**
         * Get Rotation property via matchName or direct OM
         * @param {Layer} layer
         * @returns {Property|null}
         */
        getRotationProp: function (layer) {
            var tr = this.getTransformGroup(layer);
            if (!tr) return null;
            return tr.rotation || tr.zRotation || tr.property("ADBE Rotate Z") || tr.property("ADBE Rotation") || tr.property("Rotation") || null;
        },

        /**
         * Get Opacity property via matchName or direct OM
         * @param {Layer} layer
         * @returns {Property|null}
         */
        getOpacityProp: function (layer) {
            var tr = this.getTransformGroup(layer);
            if (!tr) return null;
            return tr.opacity || tr.property("ADBE Opacity") || tr.property("Opacity") || null;
        },

        /**
         * Safely read Anchor Point value with localized fallback
         * @param {Layer} layer
         * @returns {Array<number>}
         */
        getAnchorPointValue: function (layer, time) {
            var prop = this.getAnchorPointProp(layer);
            if (prop) {
                try {
                    return (typeof time === 'number') ? prop.valueAtTime(time, false) : prop.value;
                } catch (e) {
                    try { return prop.value; } catch (e2) {}
                }
            }
            return [0, 0, 0];
        },

        /**
         * Safely read Position value (handles both unified and separated dimensions)
         * @param {Layer} layer
         * @returns {Array<number>}
         */
        getPositionValue: function (layer, time) {
            var posProp = this.getPositionProp(layer);
            if (!posProp) return [0, 0, 0];
            try {
                if (posProp.dimensionsSeparated) {
                    var tr = this.getTransformGroup(layer);
                    var xP = tr ? (tr.xPosition || tr.property("ADBE Position_0")) : null;
                    var yP = tr ? (tr.yPosition || tr.property("ADBE Position_1")) : null;
                    var zP = tr ? (tr.zPosition || tr.property("ADBE Position_2")) : null;
                    var x = xP ? ((typeof time === 'number') ? xP.valueAtTime(time, false) : xP.value) : 0;
                    var y = yP ? ((typeof time === 'number') ? yP.valueAtTime(time, false) : yP.value) : 0;
                    var z = zP ? ((typeof time === 'number') ? zP.valueAtTime(time, false) : zP.value) : 0;
                    return layer.threeDLayer ? [x, y, z] : [x, y];
                }
                return (typeof time === 'number') ? posProp.valueAtTime(time, false) : posProp.value;
            } catch (e) {
                return [0, 0, 0];
            }
        },

        /**
         * Safely read Scale value with fallback
         * @param {Layer} layer
         * @returns {Array<number>}
         */
        getScaleValue: function (layer, time) {
            var prop = this.getScaleProp(layer);
            if (prop) {
                try {
                    return (typeof time === 'number') ? prop.valueAtTime(time, false) : prop.value;
                } catch (e) {
                    try { return prop.value; } catch (e2) {}
                }
            }
            return [100, 100, 100];
        },

        /**
         * Safely set Position value on a layer:
         * - Handles animated keyframes vs static values
         * - Handles 2D vs 3D layers
         * - Handles unified Position vs separated dimensions (xPosition, yPosition, zPosition)
         * @param {Layer} layer
         * @param {Array<number>} targetPos
         * @returns {boolean}
         */
        setPositionValueSafe: function (layer, targetPos) {
            if (!layer || !targetPos) return false;
            var posProp = this.getPositionProp(layer);
            if (!posProp) return false;

            var tr = this.getTransformGroup(layer);
            var is3D = Boolean(layer.threeDLayer);
            var targetX = targetPos[0];
            var targetY = targetPos[1];
            var targetZ = is3D ? (targetPos.length > 2 ? targetPos[2] : 0) : 0;

            if (posProp.dimensionsSeparated && tr) {
                var xProp = tr.xPosition || tr.property("ADBE Position_0");
                var yProp = tr.yPosition || tr.property("ADBE Position_1");
                var zProp = is3D ? (tr.zPosition || tr.property("ADBE Position_2")) : null;

                if (xProp) {
                    if (xProp.numKeys > 0) {
                        var curX = xProp.value;
                        var shiftX = targetX - curX;
                        for (var kx = 1; kx <= xProp.numKeys; kx++) {
                            xProp.setValueAtKey(kx, xProp.keyValue(kx) + shiftX);
                        }
                    } else {
                        xProp.setValue(targetX);
                    }
                }

                if (yProp) {
                    if (yProp.numKeys > 0) {
                        var curY = yProp.value;
                        var shiftY = targetY - curY;
                        for (var ky = 1; ky <= yProp.numKeys; ky++) {
                            yProp.setValueAtKey(ky, yProp.keyValue(ky) + shiftY);
                        }
                    } else {
                        yProp.setValue(targetY);
                    }
                }

                if (zProp) {
                    if (zProp.numKeys > 0) {
                        var curZ = zProp.value;
                        var shiftZ = targetZ - curZ;
                        for (var kz = 1; kz <= zProp.numKeys; kz++) {
                            zProp.setValueAtKey(kz, zProp.keyValue(kz) + shiftZ);
                        }
                    } else {
                        zProp.setValue(targetZ);
                    }
                }
                return true;
            }

            var finalPos = is3D ? [targetX, targetY, targetZ] : [targetX, targetY];
            if (posProp.numKeys > 0) {
                var curVal = posProp.value;
                var sX = finalPos[0] - curVal[0];
                var sY = finalPos[1] - curVal[1];
                var sZ = is3D ? ((finalPos[2] || 0) - (curVal[2] || 0)) : 0;
                for (var k = 1; k <= posProp.numKeys; k++) {
                    var kv = posProp.keyValue(k);
                    var updated = is3D
                        ? [kv[0] + sX, kv[1] + sY, (kv[2] || 0) + sZ]
                        : [kv[0] + sX, kv[1] + sY];
                    posProp.setValueAtKey(k, updated);
                }
            } else {
                posProp.setValue(finalPos);
            }
            return true;
        },

        /**
         * Sets layer scale safely, preserving keyframes if animated.
         * @param {Layer} layer
         * @param {Array<number>} targetScale [scaleX, scaleY, scaleZ?]
         * @param {number} [time] Optional evaluation time in seconds
         * @returns {boolean} Success
         */
        setScaleValueSafe: function (layer, targetScale, time) {
            if (!layer || !targetScale) return false;
            var scaleProp = this.getScaleProp(layer);
            if (!scaleProp) return false;

            var is3D = Boolean(layer.threeDLayer);
            var finalScale = is3D
                ? [targetScale[0], targetScale[1], targetScale.length > 2 ? targetScale[2] : 100]
                : [targetScale[0], targetScale[1]];

            if (scaleProp.numKeys > 0) {
                var t = (typeof time === 'number')
                    ? time
                    : ((layer.containingComp && typeof layer.containingComp.time === 'number') ? layer.containingComp.time : (layer.time || 0));
                scaleProp.setValueAtTime(t, finalScale);
            } else {
                scaleProp.setValue(finalScale);
            }
            return true;
        },

        /**
         * Transform a point from a layer's local coordinate space into its parent's coordinate space.
         * Accounts for Anchor Point, Scale, Rotation/Orientation, and Position.
         * @param {Layer} layer
         * @param {Array<number>} localPt [x, y, z]
         * @returns {Array<number>} Point in parent coordinate space
         */
        localToParent: function (layer, localPt, time) {
            var anchor = this.getAnchorPointValue(layer, time);
            var scale = this.getScaleValue(layer, time);
            var pos = this.getPositionValue(layer, time);

            var sx = (scale[0] || 100) / 100;
            var sy = (scale[1] || 100) / 100;
            var sz = (scale.length > 2 ? scale[2] : 100) / 100;

            var dx = (localPt[0] - anchor[0]) * sx;
            var dy = (localPt[1] - anchor[1]) * sy;
            var dz = ((localPt[2] || 0) - (anchor[2] || 0)) * sz;

            var rotated = this.rotateVector(layer, [dx, dy, dz], time);

            return [
                pos[0] + rotated[0],
                pos[1] + rotated[1],
                (pos.length > 2 ? pos[2] : 0) + (rotated[2] || 0)
            ];
        },

        /**
         * Transform a point in parent's coordinate space into layer's local coordinate space.
         * Inverts Position, Rotation/Orientation, Scale, and Anchor Point.
         * @param {Layer} layer
         * @param {Array<number>} parentPt [x, y, z]
         * @returns {Array<number>} Point in layer local space
         */
        parentToLocal: function (layer, parentPt, time) {
            var anchor = this.getAnchorPointValue(layer, time);
            var scale = this.getScaleValue(layer, time);
            var pos = this.getPositionValue(layer, time);

            var dx = parentPt[0] - pos[0];
            var dy = parentPt[1] - pos[1];
            var dz = (parentPt[2] || 0) - (pos.length > 2 ? pos[2] : 0);

            var unrotated;
            if (layer.threeDLayer) {
                var orient = [0, 0, 0];
                var rx = 0, ry = 0, rz = 0;
                try {
                    var tr = this.getTransformGroup(layer);
                    if (tr) {
                        var oP = tr.property("ADBE Orientation") || tr.orientation;
                        if (oP) orient = (typeof time === 'number') ? oP.valueAtTime(time, false) : oP.value;
                        var rxP = tr.property("ADBE Rotate X") || tr.xRotation;
                        if (rxP) rx = (typeof time === 'number') ? rxP.valueAtTime(time, false) : rxP.value;
                        var ryP = tr.property("ADBE Rotate Y") || tr.yRotation;
                        if (ryP) ry = (typeof time === 'number') ? ryP.valueAtTime(time, false) : ryP.value;
                        var rzP = tr.property("ADBE Rotate Z") || tr.zRotation;
                        if (rzP) rz = (typeof time === 'number') ? rzP.valueAtTime(time, false) : rzP.value;
                    }
                } catch (e) {}
                var mat = this.get3DRotationMatrix(orient, rx, ry, rz);
                var invMat = this.matTranspose(mat);
                unrotated = this.matMulVec(invMat, [dx, dy, dz]);
            } else {
                var rot = 0;
                try {
                    var rotProp = this.getRotationProp(layer);
                    if (rotProp) rot = (typeof time === 'number') ? rotProp.valueAtTime(time, false) : rotProp.value;
                } catch (e) {}
                var un2 = this.rotate2D([dx, dy], -rot);
                unrotated = [un2[0], un2[1], dz];
            }

            var sx = (scale[0] || 100) / 100;
            var sy = (scale[1] || 100) / 100;
            var sz = (scale.length > 2 ? scale[2] : 100) / 100;

            return [
                anchor[0] + (sx !== 0 ? unrotated[0] / sx : 0),
                anchor[1] + (sy !== 0 ? unrotated[1] / sy : 0),
                (anchor.length > 2 ? anchor[2] : 0) + (sz !== 0 ? unrotated[2] / sz : 0)
            ];
        },

        /**
         * Recursively transforms a local point through the entire parent hierarchy up into comp space.
         * @param {Layer} layer
         * @param {Array<number>} localPt [x, y, z]
         * @returns {Array<number>} Point in comp space
         */
        localToComp: function (layer, localPt, time) {
            var pt = this.localToParent(layer, localPt, time);
            var curr = layer.parent;
            var depth = 0;
            while (curr && depth++ < 100) {
                pt = this.localToParent(curr, pt, time);
                curr = curr.parent;
            }
            return pt;
        },

        /**
         * Maps a composition-space point into the coordinate space of the layer's parent.
         * If layer has no parent, comp space is parent space.
         * If layer has a parent, inverts each ancestor from root comp down to layer.parent.
         * @param {Layer} layer
         * @param {Array<number>} compPt [x, y, z]
         * @returns {Array<number>}
         */
        compToParentSpace: function (layer, compPt, time) {
            if (!layer || !layer.parent) {
                return [compPt[0], compPt[1], compPt[2] || 0];
            }

            // Build ancestor chain from layer.parent up to root
            var ancestors = [];
            var curr = layer.parent;
            var depth = 0;
            while (curr && depth++ < 100) {
                ancestors.unshift(curr); // root will be at index 0
                curr = curr.parent;
            }

            // Traverse from root ancestor down to layer.parent
            var pt = [compPt[0], compPt[1], compPt[2] || 0];
            for (var i = 0; i < ancestors.length; i++) {
                pt = this.parentToLocal(ancestors[i], pt, time);
            }

            return pt;
        },

        /**
         * Maps a composition-space point into the local coordinate space of a target layer.
         * Traverses from root ancestor down into the layer itself.
         * @param {Layer} targetLayer
         * @param {Array<number>} compPt [x, y, z]
         * @returns {Array<number>}
         */
        compToLayerSpace: function (targetLayer, compPt, time) {
            if (!targetLayer) {
                return [compPt[0], compPt[1], compPt[2] || 0];
            }

            var ancestors = [];
            var curr = targetLayer;
            var depth = 0;
            while (curr && depth++ < 100) {
                ancestors.unshift(curr);
                curr = curr.parent;
            }

            var pt = [compPt[0], compPt[1], compPt[2] || 0];
            for (var i = 0; i < ancestors.length; i++) {
                pt = this.parentToLocal(ancestors[i], pt, time);
            }
            return pt;
        },

        /**
         * Parent a child layer to a new parent layer with full visual position preservation.
         * Zero visual jump! Converts layer world transform into new parent's coordinate space.
         * Handles 2D/3D layers and animated position keyframes.
         * @param {Layer} childLayer
         * @param {Layer} newParentLayer
         * @returns {Array<number>} new local position
         */
        parentWithoutJump: function (childLayer, newParentLayer) {
            if (!childLayer) return null;
            if (!newParentLayer) {
                // Unparent without jump
                var anchorVal = this.getAnchorPointValue(childLayer);
                var worldPos = this.localToComp(childLayer, anchorVal);
                childLayer.parent = null;
                var finalPos = childLayer.threeDLayer
                    ? [worldPos[0], worldPos[1], worldPos[2] || 0]
                    : [worldPos[0], worldPos[1]];
                this.setPositionValueSafe(childLayer, finalPos);
                return finalPos;
            }

            var isCam = false;
            try {
                isCam = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                    ? Host.Core.Layers.isCameraLayer(childLayer)
                    : ((childLayer.matchName === 'ADBE Camera Layer') || (typeof CameraLayer !== 'undefined' && childLayer instanceof CameraLayer));
            } catch (eCamChk) {}

            var poiProp = isCam ? (childLayer.property("ADBE Point of Interest") || (childLayer.transform && childLayer.transform.pointOfInterest)) : null;
            var worldPoi = null;
            if (poiProp) {
                try {
                    var curPoiVal = poiProp.value;
                    if (childLayer.parent) {
                        worldPoi = this.localToComp(childLayer.parent, curPoiVal);
                    } else {
                        worldPoi = [curPoiVal[0], curPoiVal[1], curPoiVal[2] || 0];
                    }
                } catch (ePoi) {}
            }

            // 1. Capture current world position of child layer's anchor point
            var anchor = this.getAnchorPointValue(childLayer);
            var childWorldPos = this.localToComp(childLayer, anchor);

            // 2. Set new parent
            childLayer.parent = newParentLayer;

            // 3. Map world position into new parent's local space
            var targetLocalPos = this.compToLayerSpace(newParentLayer, childWorldPos);

            var finalLocalPos = childLayer.threeDLayer
                ? [targetLocalPos[0], targetLocalPos[1], targetLocalPos[2] || 0]
                : [targetLocalPos[0], targetLocalPos[1]];

            // 4. Update position safely (handles keyframes, 2D/3D, and separated dimensions)
            this.setPositionValueSafe(childLayer, finalLocalPos);

            // 5. Update Point of Interest if two-node camera to prevent view-swiveling
            if (poiProp && worldPoi) {
                try {
                    var localPoi = this.compToLayerSpace(newParentLayer, worldPoi);
                    poiProp.setValue([localPoi[0], localPoi[1], localPoi[2] || 0]);
                } catch (eSetPoi) {}
            }

            return finalLocalPos;
        },

        /**
         * Set Anchor Point with full visual position compensation.
         * Layer remains in the exact same visual location in the composition.
         * Accounts for Scale, Rotation, Orientation, 2D/3D, and parent transforms.
         * @param {Layer} layer
         * @param {Array<number>} targetAnchor [x, y, (z)]
         * @returns {{success: boolean, message: string}}
         */
        setAnchorPointPreservingVisual: function (layer, targetAnchor) {
            if (!layer) {
                return { success: false, message: 'Invalid layer.' };
            }

            var isCamOrLight = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                ? (Host.Core.Layers.isCameraLayer(layer) || Host.Core.Layers.isLightLayer(layer))
                : ((layer.matchName === 'ADBE Camera Layer') || (layer.matchName === 'ADBE Light Layer') ||
                   (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer) ||
                   (typeof LightLayer !== 'undefined' && layer instanceof LightLayer));
            if (isCamOrLight) {
                return { success: false, message: 'Anchor Point cannot be modified on Camera or Light layers.' };
            }

            var anchorProp = this.getAnchorPointProp(layer);
            var posProp = this.getPositionProp(layer);
            var scaleProp = this.getScaleProp(layer);

            if (!anchorProp || !posProp) {
                return { success: false, message: 'Transform properties not accessible on layer: ' + layer.name };
            }

            var oldAnchor = this.getAnchorPointValue(layer);
            var posVal = this.getPositionValue(layer);
            var scaleVal = this.getScaleValue(layer);

            var deltaX = targetAnchor[0] - oldAnchor[0];
            var deltaY = targetAnchor[1] - oldAnchor[1];
            var deltaZ = (targetAnchor.length > 2 ? targetAnchor[2] : 0) - (oldAnchor.length > 2 ? oldAnchor[2] : 0);

            // Scale the delta vector
            var sx = (scaleVal[0] || 100) / 100;
            var sy = (scaleVal[1] || 100) / 100;
            var sz = (scaleVal.length > 2 ? scaleVal[2] : 100) / 100;

            var scaledVec = [deltaX * sx, deltaY * sy, deltaZ * sz];

            // Rotate through layer's own rotation & orientation into its parent space
            var parentVec = this.rotateVector(layer, scaledVec);

            // Calculate compensated position in parent space
            var newPos = [
                posVal[0] + parentVec[0],
                posVal[1] + parentVec[1],
                (posVal.length > 2 ? posVal[2] : 0) + (parentVec[2] || 0)
            ];

            // Apply target anchor point
            var finalAnchor = layer.threeDLayer
                ? [targetAnchor[0], targetAnchor[1], (targetAnchor.length > 2 ? targetAnchor[2] : (oldAnchor[2] || 0))]
                : [targetAnchor[0], targetAnchor[1]];

            // Update Anchor Point (handle keyframes if animated)
            if (anchorProp.numKeys > 0) {
                for (var aKey = 1; aKey <= anchorProp.numKeys; aKey++) {
                    var aVal = anchorProp.keyValue(aKey);
                    var kAnchor = layer.threeDLayer
                        ? [aVal[0] + deltaX, aVal[1] + deltaY, (aVal.length > 2 ? aVal[2] : 0) + deltaZ]
                        : [aVal[0] + deltaX, aVal[1] + deltaY];
                    anchorProp.setValueAtKey(aKey, kAnchor);
                }
            } else {
                anchorProp.setValue(finalAnchor);
            }

            // Update Position safely (handles keyframes, 2D/3D, and separated dimensions)
            this.setPositionValueSafe(layer, newPos);

            return { success: true, message: 'Anchor point updated with position compensation.' };
        },

        /**
         * Get transformed axis-aligned bounding box of a layer in composition space.
         * Projects 4 corners through scale, rotation, and parenting.
         * @param {Layer} layer
         * @returns {{minX: number, maxX: number, minY: number, maxY: number, centerX: number, centerY: number}|null}
         */
        getTransformedCompBounds: function (layer) {
            var bounds = this.getLayerBounds(layer);
            if (!bounds) return null;

            var c1 = this.localToComp(layer, [bounds.left, bounds.top, 0]);
            var c2 = this.localToComp(layer, [bounds.left + bounds.width, bounds.top, 0]);
            var c3 = this.localToComp(layer, [bounds.left + bounds.width, bounds.top + bounds.height, 0]);
            var c4 = this.localToComp(layer, [bounds.left, bounds.top + bounds.height, 0]);

            var minX = Math.min(c1[0], c2[0], c3[0], c4[0]);
            var maxX = Math.max(c1[0], c2[0], c3[0], c4[0]);
            var minY = Math.min(c1[1], c2[1], c3[1], c4[1]);
            var maxY = Math.max(c1[1], c2[1], c3[1], c4[1]);

            return {
                minX: minX,
                maxX: maxX,
                minY: minY,
                maxY: maxY,
                centerX: (minX + maxX) / 2,
                centerY: (minY + maxY) / 2
            };
        },

        /**
         * Align layer to composition boundaries or center.
         * Supports: 'left', 'horizontalCenter', 'right', 'top', 'verticalCenter', 'bottom'.
         * Preserves Anchor Point, Scale, Rotation, Orientation, and Z depth.
         * @param {Layer} layer
         * @param {CompItem} comp
         * @param {string} alignType
         * @returns {{success: boolean, message: string}}
         */
        alignLayerToComp: function (layer, comp, alignType) {
            if (!layer || !comp) {
                return { success: false, message: 'Missing layer or composition.' };
            }

            var isCamOrLight = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                ? (Host.Core.Layers.isCameraLayer(layer) || Host.Core.Layers.isLightLayer(layer))
                : ((layer.matchName === 'ADBE Camera Layer') || (layer.matchName === 'ADBE Light Layer') ||
                   (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer) ||
                   (typeof LightLayer !== 'undefined' && layer instanceof LightLayer));
            if (isCamOrLight) {
                return { success: false, message: 'Alignment is not applicable to Camera or Light layers.' };
            }

            var compBounds = this.getTransformedCompBounds(layer);
            if (!compBounds) {
                return { success: false, message: 'Could not determine visual bounds for layer: ' + layer.name };
            }

            var compW = Number(comp.width);
            var compH = Number(comp.height);

            var deltaX = 0;
            var deltaY = 0;

            switch (alignType) {
                case 'left':
                    deltaX = 0 - compBounds.minX;
                    break;
                case 'horizontalCenter':
                    deltaX = (compW / 2) - compBounds.centerX;
                    break;
                case 'right':
                    deltaX = compW - compBounds.maxX;
                    break;
                case 'top':
                    deltaY = 0 - compBounds.minY;
                    break;
                case 'verticalCenter':
                    deltaY = (compH / 2) - compBounds.centerY;
                    break;
                case 'bottom':
                    deltaY = compH - compBounds.maxY;
                    break;
                default:
                    return { success: false, message: 'Unknown alignment type: ' + alignType };
            }

            // Current comp position of the layer's anchor point
            var anchorVal = this.getAnchorPointValue(layer);
            var currAnchorComp = this.localToComp(layer, anchorVal);

            // Shifted anchor position in comp space
            var targetAnchorComp = [
                currAnchorComp[0] + deltaX,
                currAnchorComp[1] + deltaY,
                currAnchorComp[2] || 0
            ];

            // Convert target comp point into layer's parent space
            var newParentPos = this.compToParentSpace(layer, targetAnchorComp);
            this.setPositionValueSafe(layer, newParentPos);

            return { success: true, message: 'Layer aligned (' + alignType + ').' };
        },

        /**
         * Flip layer horizontally or vertically around its own visual center.
         * Layer remains in the exact same visual location. Toggling restores previous orientation.
         * Preserves Anchor Point, Rotation, Orientation, Effects, and Opacity.
         * @param {Layer} layer
         * @param {string} axis 'horizontal' | 'vertical'
         * @returns {{success: boolean, message: string}}
         */
        flipLayer: function (layer, axis) {
            if (!layer) return { success: false, message: 'Invalid layer.' };

            var isCamOrLight = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                ? (Host.Core.Layers.isCameraLayer(layer) || Host.Core.Layers.isLightLayer(layer))
                : ((layer.matchName === 'ADBE Camera Layer') || (layer.matchName === 'ADBE Light Layer') ||
                   (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer) ||
                   (typeof LightLayer !== 'undefined' && layer instanceof LightLayer));
            if (isCamOrLight) {
                return { success: false, message: 'Flip is not supported for Camera or Light layers.' };
            }

            var scaleProp = this.getScaleProp(layer);
            var posProp = this.getPositionProp(layer);
            var anchorProp = this.getAnchorPointProp(layer);

            if (!scaleProp || !posProp || !anchorProp) {
                return { success: false, message: 'Transform properties missing on layer: ' + layer.name };
            }

            var bounds = this.getLayerBounds(layer);
            if (!bounds) {
                return { success: false, message: 'Could not determine layer bounds for flipping.' };
            }

            var oldScale = this.getScaleValue(layer);
            var oldPos = this.getPositionValue(layer);
            var anchor = this.getAnchorPointValue(layer);

            // Visual center of layer in local coordinates
            var visualCenterLocal = [
                bounds.left + (bounds.width / 2),
                bounds.top + (bounds.height / 2),
                anchor.length > 2 ? anchor[2] : 0
            ];

            // Offset vector from Anchor Point to visual center
            var centerOffset = [
                visualCenterLocal[0] - anchor[0],
                visualCenterLocal[1] - anchor[1],
                (visualCenterLocal[2] || 0) - (anchor[2] || 0)
            ];

            // Vector in parent space before flip
            var oldScaled = [
                centerOffset[0] * ((oldScale[0] || 100) / 100),
                centerOffset[1] * ((oldScale[1] || 100) / 100),
                centerOffset[2] * ((oldScale.length > 2 ? oldScale[2] : 100) / 100)
            ];
            var oldParentVec = this.rotateVector(layer, oldScaled);

            // Compute inverted scale
            var newScale = [oldScale[0], oldScale[1]];
            if (oldScale.length > 2) newScale.push(oldScale[2]);

            if (axis === 'horizontal') {
                newScale[0] = -oldScale[0];
            } else if (axis === 'vertical') {
                newScale[1] = -oldScale[1];
            } else {
                return { success: false, message: 'Invalid flip axis: ' + axis };
            }

            // Vector in parent space after flip with new scale
            var newScaled = [
                centerOffset[0] * (newScale[0] / 100),
                centerOffset[1] * (newScale[1] / 100),
                centerOffset[2] * ((newScale.length > 2 ? newScale[2] : 100) / 100)
            ];
            var newParentVec = this.rotateVector(layer, newScaled);

            // Compensate position so visual center remains unchanged:
            // newPos + newParentVec = oldPos + oldParentVec => newPos = oldPos + oldParentVec - newParentVec
            var newPos = [
                oldPos[0] + (oldParentVec[0] - newParentVec[0]),
                oldPos[1] + (oldParentVec[1] - newParentVec[1]),
                (oldPos.length > 2 ? oldPos[2] : 0) + ((oldParentVec[2] || 0) - (newParentVec[2] || 0))
            ];

            // Apply new scale safely
            this.setScaleValueSafe(layer, newScale);

            // Apply compensated position safely (handles keyframes, 2D/3D, and separated dimensions)
            this.setPositionValueSafe(layer, newPos);

            return { success: true, message: 'Layer flipped ' + axis + '.' };
        },

        /**
         * Fit a layer to composition dimensions preserving exact aspect ratio with full visual centering.
         * Uses a single uniform scaling factor (CONTAIN mode) calculated from both composition dimensions
         * and the layer's actual visual bounds: uniformFactor = min(compWidth / visualWidth, compHeight / visualHeight).
         * Handles 2D/3D layers, shape/text sourceRectAtTime bounds, negative scales, parent coordinate hierarchies,
         * and safe keyframe preservation.
         * @param {Layer} layer
         * @param {CompItem} comp
         * @returns {{success: boolean, message: string}}
         */
        fitLayerToComp: function (layer, comp) {
            if (!layer || !comp) {
                return { success: false, message: 'Missing layer or composition.' };
            }

            var isCamOrLight = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                ? (Host.Core.Layers.isCameraLayer(layer) || Host.Core.Layers.isLightLayer(layer))
                : ((layer.matchName === 'ADBE Camera Layer') || (layer.matchName === 'ADBE Light Layer') ||
                   (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer) ||
                   (typeof LightLayer !== 'undefined' && layer instanceof LightLayer));
            if (isCamOrLight) {
                return { success: false, message: 'Fit to Comp is not applicable to Camera or Light layers.' };
            }

            var bounds = this.getLayerBounds(layer);
            if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
                return { success: false, message: 'Could not determine visual dimensions for layer: ' + layer.name };
            }

            var compW = Number(comp.width);
            var compH = Number(comp.height);
            if (compW <= 0 || compH <= 0) {
                return { success: false, message: 'Invalid composition dimensions.' };
            }

            var evalTime = (typeof comp.time === 'number') ? comp.time : 0;

            // Calculate cumulative parent scale
            var parentScaleX = 1.0;
            var parentScaleY = 1.0;
            var currParent = layer.parent;
            var depth = 0;
            while (currParent && depth++ < 100) {
                var pScale = this.getScaleValue(currParent, evalTime);
                if (pScale && pScale.length >= 2) {
                    if (pScale[0] !== 0) parentScaleX *= (pScale[0] / 100);
                    if (pScale[1] !== 0) parentScaleY *= (pScale[1] / 100);
                }
                currParent = currParent.parent;
            }
            if (Math.abs(parentScaleX) < 0.0001) parentScaleX = 1.0;
            if (Math.abs(parentScaleY) < 0.0001) parentScaleY = 1.0;

            // Current scale of the layer
            var curScale = this.getScaleValue(layer, evalTime);
            if (!curScale || curScale.length < 2) {
                curScale = [100, 100, 100];
            }
            var curScaleX = (curScale[0] !== undefined) ? curScale[0] : 100;
            var curScaleY = (curScale[1] !== undefined) ? curScale[1] : 100;
            var curScaleZ = (curScale.length > 2 && curScale[2] !== undefined) ? curScale[2] : 100;

            // Calculate current visual size in composition space
            var absCurX = Math.abs(curScaleX);
            var absCurY = Math.abs(curScaleY);
            var effScaleX = (absCurX < 0.0001) ? 1.0 : (absCurX / 100);
            var effScaleY = (absCurY < 0.0001) ? 1.0 : (absCurY / 100);

            var visualWidth = bounds.width * effScaleX * Math.abs(parentScaleX);
            var visualHeight = bounds.height * effScaleY * Math.abs(parentScaleY);

            if (visualWidth <= 0 || visualHeight <= 0) {
                return { success: false, message: 'Invalid layer visual size.' };
            }

            // Calculate uniform scaling factor (CONTAIN mode)
            var widthRatio = compW / visualWidth;
            var heightRatio = compH / visualHeight;
            var uniformFactor = Math.min(widthRatio, heightRatio);

            // Apply same multiplier to both X and Y scale values
            var baseScaleX = (absCurX < 0.0001) ? (curScaleX < 0 ? -100 : 100) : curScaleX;
            var baseScaleY = (absCurY < 0.0001) ? (curScaleY < 0 ? -100 : 100) : curScaleY;

            var targetScaleX = baseScaleX * uniformFactor;
            var targetScaleY = baseScaleY * uniformFactor;
            var targetScaleZ = curScaleZ; // Preserve existing Z scale for 3D layers

            var is3D = Boolean(layer.threeDLayer);
            var scaleProp = this.getScaleProp(layer);

            if (scaleProp) {
                if (scaleProp.numKeys > 0) {
                    // Safe keyframe handling: multiply each existing keyframe by uniformFactor
                    // to preserve animation timing and relative keyframe values
                    for (var sk = 1; sk <= scaleProp.numKeys; sk++) {
                        var skv = scaleProp.keyValue(sk);
                        var newSkv = is3D
                            ? [skv[0] * uniformFactor, skv[1] * uniformFactor, skv.length > 2 ? skv[2] : 100]
                            : [skv[0] * uniformFactor, skv[1] * uniformFactor];
                        scaleProp.setValueAtKey(sk, newSkv);
                    }
                } else {
                    var finalScale = is3D
                        ? [targetScaleX, targetScaleY, targetScaleZ]
                        : [targetScaleX, targetScaleY];
                    scaleProp.setValue(finalScale);
                }
            }

            // Center layer visual content in comp space
            var anchorVal = this.getAnchorPointValue(layer, evalTime);
            var visualCenterLocal = [
                bounds.left + (bounds.width / 2),
                bounds.top + (bounds.height / 2),
                anchorVal.length > 2 ? anchorVal[2] : 0
            ];

            var currCenterComp = this.localToComp(layer, visualCenterLocal, evalTime);
            var targetCenterCompX = compW / 2;
            var targetCenterCompY = compH / 2;

            var deltaX = targetCenterCompX - currCenterComp[0];
            var deltaY = targetCenterCompY - currCenterComp[1];

            var currAnchorComp = this.localToComp(layer, anchorVal, evalTime);
            var targetAnchorComp = [
                currAnchorComp[0] + deltaX,
                currAnchorComp[1] + deltaY,
                currAnchorComp[2] || 0
            ];

            var newParentPos = this.compToParentSpace(layer, targetAnchorComp, evalTime);
            this.setPositionValueSafe(layer, newParentPos);

            return { success: true, message: 'Layer fitted to comp dimensions preserving aspect ratio.' };
        },

        /**
         * Reset layer transforms (Anchor, Position, Scale, Rotation, Opacity)
         * Deletes existing keyframes, explicitly disables and clears expressions,
         * and restores default transform values.
         * @param {Layer} layer
         * @param {CompItem} comp
         * @returns {{success: boolean, message?: string}}
         */
        resetLayerTransforms: function (layer, comp) {
            if (!layer || layer.locked) {
                return { success: false, message: 'Layer is invalid or locked.' };
            }
            comp = comp || layer.containingComp;
            if (!comp) {
                return { success: false, message: 'Composition is missing.' };
            }

            var tr = this.getTransformGroup(layer);
            if (!tr) {
                return { success: false, message: 'Transform group not found.' };
            }

            function clearPropKeys(prop) {
                if (!prop || !prop.canVaryOverTime) return;
                try {
                    for (var rk = prop.numKeys; rk >= 1; rk--) {
                        try { prop.removeKey(rk); } catch (eRk) {}
                    }
                } catch (eKeys) {}
            }

            function clearPropExpression(prop) {
                if (!prop) return;
                var canExpr = false;
                try { canExpr = Boolean(prop.canSetExpression); } catch (eCan) { canExpr = false; }
                if (!canExpr) return;

                try {
                    if (prop.expressionEnabled) prop.expressionEnabled = false;
                } catch (eDis1) {}

                try {
                    if (prop.expression && prop.expression !== '') prop.expression = '';
                } catch (eClr1) {
                    try { prop.expressionEnabled = false; } catch (eDisRetry) {}
                    try { prop.expression = ''; } catch (eClrRetry) {}
                }

                try {
                    if (prop.expressionEnabled) prop.expressionEnabled = false;
                } catch (eDis2) {}
            }

            function resetProp(prop, val) {
                if (!prop) return;
                clearPropKeys(prop);
                clearPropExpression(prop);
                if (val !== undefined && val !== null) {
                    try {
                        prop.setValue(val);
                    } catch (eVal) {
                        try {
                            var curTime = (comp && typeof comp.time === 'number') ? comp.time : 0;
                            prop.setValueAtTime(curTime, val);
                        } catch (eValTime) {}
                    }
                }
                clearPropExpression(prop);
            }

            try {
                var is3D = Boolean(layer.threeDLayer);
                var isShape = Boolean((typeof ShapeLayer !== 'undefined' && layer instanceof ShapeLayer) || layer.property('ADBE Root Vectors Group'));
                var isText = Boolean((typeof TextLayer !== 'undefined' && layer instanceof TextLayer) || layer.property('ADBE Text Properties'));
                var isCamera = Boolean(typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer) || (layer.matchName === 'ADBE Camera Layer');
                var isLight = Boolean(typeof LightLayer !== 'undefined' && layer instanceof LightLayer) || (layer.matchName === 'ADBE Light Layer');

                var w = Number(comp.width);
                var h = Number(comp.height);
                try {
                    if (layer.source && typeof layer.source.width === 'number' && typeof layer.source.height === 'number') {
                        w = Number(layer.source.width);
                        h = Number(layer.source.height);
                    } else if (typeof layer.width === 'number' && typeof layer.height === 'number') {
                        w = Number(layer.width);
                        h = Number(layer.height);
                    }
                } catch (dimErr) {}

                // 1. Reset Anchor Point
                if (!isCamera && !isLight) {
                    var anchorProp = tr.property('ADBE Anchor Point') || tr.property('Anchor Point');
                    if (anchorProp) {
                        if (isShape || isText) {
                            resetProp(anchorProp, is3D ? [0, 0, 0] : [0, 0]);
                        } else {
                            resetProp(anchorProp, is3D ? [w / 2, h / 2, 0] : [w / 2, h / 2]);
                        }
                    }
                }

                // 2. Reset Position
                var posProp = tr.property('ADBE Position') || tr.property('Position');
                var isSeparated = false;
                try {
                    isSeparated = Boolean(layer.dimensionsSeparated || (posProp && posProp.dimensionsSeparated));
                } catch (eSep) {
                    isSeparated = false;
                }

                var xPos = tr.property('ADBE Position_0') || tr.xPosition;
                var yPos = tr.property('ADBE Position_1') || tr.yPosition;
                var zPos = (is3D || tr.zPosition || tr.property('ADBE Position_2')) ? (tr.zPosition || tr.property('ADBE Position_2')) : null;

                if (isSeparated) {
                    if (xPos) resetProp(xPos, Number(comp.width) / 2);
                    if (yPos) resetProp(yPos, Number(comp.height) / 2);
                    if (zPos) resetProp(zPos, 0);
                    if (posProp) { clearPropKeys(posProp); clearPropExpression(posProp); }
                } else {
                    if (posProp) {
                        if (isCamera) {
                            var camDist = (Host.Core && Host.Core.Camera && typeof Host.Core.Camera.getNeutralCameraDistance === 'function')
                                ? Host.Core.Camera.getNeutralCameraDistance(comp, layer)
                                : (Number(comp.width) * (50 / 36));
                            resetProp(posProp, [Number(comp.width) / 2, Number(comp.height) / 2, -camDist]);
                        } else if (isLight) {
                            resetProp(posProp, [Number(comp.width) / 2 - 300, Number(comp.height) / 2 - 400, -800]);
                        } else {
                            resetProp(posProp, is3D ? [Number(comp.width) / 2, Number(comp.height) / 2, 0] : [Number(comp.width) / 2, Number(comp.height) / 2]);
                        }
                    }
                    if (xPos) { clearPropKeys(xPos); clearPropExpression(xPos); }
                    if (yPos) { clearPropKeys(yPos); clearPropExpression(yPos); }
                    if (zPos) { clearPropKeys(zPos); clearPropExpression(zPos); }
                }

                // 3. Point of Interest
                if (isCamera || isLight) {
                    var poiProp = tr.property('ADBE Point of Interest') || tr.property('Point of Interest');
                    if (poiProp) resetProp(poiProp, [Number(comp.width) / 2, Number(comp.height) / 2, 0]);
                }

                // 4. Scale
                var scaleProp = tr.property('ADBE Scale') || tr.property('Scale');
                if (scaleProp) resetProp(scaleProp, is3D ? [100, 100, 100] : [100, 100]);

                // 5. Rotation / 3D Rotations / Orientation
                var rotProp = tr.property('ADBE Rotate Z') || tr.property('ADBE Rotate') || tr.property('Rotation');
                if (rotProp) resetProp(rotProp, 0);

                var xRot = tr.property('ADBE Rotate X') || tr.xRotation;
                var yRot = tr.property('ADBE Rotate Y') || tr.yRotation;
                var zRot = tr.property('ADBE Rotate Z') || tr.zRotation;
                var orient = tr.property('ADBE Orientation') || tr.orientation;

                if (is3D) {
                    if (xRot) resetProp(xRot, 0);
                    if (yRot) resetProp(yRot, 0);
                    if (zRot) resetProp(zRot, 0);
                    if (tr.zRotation && tr.zRotation !== zRot) resetProp(tr.zRotation, 0);
                    if (orient) resetProp(orient, [0, 0, 0]);
                } else {
                    if (xRot) { clearPropKeys(xRot); clearPropExpression(xRot); }
                    if (yRot) { clearPropKeys(yRot); clearPropExpression(yRot); }
                    if (orient) { clearPropKeys(orient); clearPropExpression(orient); }
                }

                // 6. Opacity
                var opacityProp = tr.property('ADBE Opacity') || tr.property('Opacity');
                if (opacityProp) resetProp(opacityProp, 100);

                return { success: true, message: 'Transforms reset.' };
            } catch (err) {
                return { success: false, message: err.message };
            }
        },

        /**
         * Match selected transform properties from a source layer to a target layer.
         * Ensures parent/world-space safety: converts source world position to target parent space.
         * Handles 2D/3D compatibility, animation copying with keyframe interpolation/tangents,
         * preserves target expressions without breaking, and respects coordinate hierarchies.
         * @param {Layer} sourceLayer
         * @param {Layer} targetLayer
         * @param {{anchorPoint?: boolean, position?: boolean, scale?: boolean, rotation?: boolean, orientation?: boolean, opacity?: boolean, copyKeyframes?: boolean}} options
         * @returns {{success: boolean, message: string, warnings?: Array<string>}}
         */
        matchTransformProperties: function (sourceLayer, targetLayer, options) {
            if (!sourceLayer || !targetLayer) {
                return { success: false, message: 'Source and target layers are required.' };
            }

            options = options || {
                anchorPoint: true,
                position: true,
                scale: true,
                rotation: true,
                orientation: true,
                opacity: true
            };

            var warnings = [];
            var exprConflicts = [];
            var appliedCount = 0;
            var comp = (sourceLayer.containingComp || targetLayer.containingComp || (app.project && app.project.activeItem && (app.project.activeItem instanceof CompItem) ? app.project.activeItem : null));
            var self = this;
            var Keyframes = (Host.Core && Host.Core.Keyframes) ? Host.Core.Keyframes : null;
            var cTime = comp ? comp.time : 0;

            /**
             * Helper to copy property value or keyframes safely
             */
            function copyPropOrAnim(srcProp, tgtProp, propLabel, valueTransformer) {
                if (!srcProp || !tgtProp) return false;
                try {
                    var shouldCopyKeys = Boolean(options.copyKeyframes && srcProp.canVaryOverTime && srcProp.numKeys > 0);

                    // Preserve existing expression if present
                    var expr = null;
                    var exprOn = false;
                    try {
                        if (tgtProp.expression && tgtProp.expression.length > 0) {
                            expr = tgtProp.expression;
                            exprOn = tgtProp.expressionEnabled;
                        }
                    } catch (eExp) {}

                    // Detect if target has an active expression that prevents manual value assignment
                    if (exprOn) {
                        var exprWarn = propLabel + ' on target "' + targetLayer.name + '" has an active expression; expression overrides applied transform value.';
                        warnings.push(exprWarn);
                        exprConflicts.push(propLabel + ' on "' + targetLayer.name + '"');
                        return false;
                    }

                    if (shouldCopyKeys && Keyframes && typeof Keyframes.getAllKeyframes === 'function' && typeof Keyframes.replacePropertyKeyframes === 'function') {
                        var rawKeys = Keyframes.getAllKeyframes(srcProp);
                        var cleanKeys = [];
                        for (var k = 0; k < rawKeys.length; k++) {
                            var kd = rawKeys[k];
                            if (valueTransformer) {
                                kd.value = valueTransformer(kd.value, kd.time);
                                if (kd.inSpatialTangent && kd.outSpatialTangent) {
                                    if (kd.value instanceof Array && kd.value.length === 2) {
                                        if (kd.inSpatialTangent.length > 2) kd.inSpatialTangent = [kd.inSpatialTangent[0], kd.inSpatialTangent[1]];
                                        if (kd.outSpatialTangent.length > 2) kd.outSpatialTangent = [kd.outSpatialTangent[0], kd.outSpatialTangent[1]];
                                    } else if (kd.value instanceof Array && kd.value.length === 3) {
                                        if (kd.inSpatialTangent.length === 2) kd.inSpatialTangent = [kd.inSpatialTangent[0], kd.inSpatialTangent[1], 0];
                                        if (kd.outSpatialTangent.length === 2) kd.outSpatialTangent = [kd.outSpatialTangent[0], kd.outSpatialTangent[1], 0];
                                    }
                                }
                            }
                            cleanKeys.push(kd);
                        }
                        Keyframes.replacePropertyKeyframes(tgtProp, cleanKeys);
                        appliedCount++;
                    } else {
                        var rawSrcVal = (typeof srcProp.valueAtTime === 'function') ? srcProp.valueAtTime(cTime, false) : srcProp.value;
                        var curVal = (valueTransformer ? valueTransformer(rawSrcVal, cTime) : rawSrcVal);
                        if (tgtProp.canVaryOverTime && tgtProp.numKeys > 0) {
                            tgtProp.setValueAtTime(cTime, curVal);
                            warnings.push(propLabel + ' on "' + targetLayer.name + '" has existing keyframes; set value at current time.');
                        } else {
                            tgtProp.setValue(curVal);
                        }
                        appliedCount++;
                    }

                    if (expr) {
                        try {
                            tgtProp.expression = expr;
                            tgtProp.expressionEnabled = exprOn;
                        } catch (eExpRest) {}
                    }
                    return true;
                } catch (err) {
                    warnings.push(propLabel + ' copy failed: ' + err.message);
                    return false;
                }
            }

            // 1. Anchor Point
            if (options.anchorPoint) {
                try {
                    var srcAProp = this.getAnchorPointProp(sourceLayer);
                    var tgtAProp = this.getAnchorPointProp(targetLayer);
                    if (srcAProp && tgtAProp) {
                        // Strict requirement: If target Anchor Point has an active expression, report clearly
                        var hasActiveExpr = false;
                        try {
                            hasActiveExpr = Boolean(tgtAProp.canSetExpression && tgtAProp.expressionEnabled && tgtAProp.expression && tgtAProp.expression.length > 0);
                        } catch (eExpChk) {}

                        if (hasActiveExpr) {
                            var isAnchorOnly = (options.anchorPoint && !options.position && !options.scale && !options.rotation && !options.orientation && !options.opacity);
                            if (isAnchorOnly) {
                                return {
                                    success: false,
                                    message: 'Target layer "' + targetLayer.name + '" has an active expression on Anchor Point; value cannot be applied while expression is active.'
                                };
                            } else {
                                warnings.push('Target layer "' + targetLayer.name + '" has an active expression on Anchor Point; value cannot be applied while expression is active.');
                                exprConflicts.push('Anchor Point on "' + targetLayer.name + '"');
                            }
                        } else {
                            copyPropOrAnim(srcAProp, tgtAProp, 'Anchor Point', function (val, time) {
                                return targetLayer.threeDLayer
                                    ? [val[0], val[1], val.length > 2 ? val[2] : 0]
                                    : [val[0], val[1]];
                            });
                        }
                    } else if (!tgtAProp) {
                        warnings.push('Could not access Anchor Point property on target "' + targetLayer.name + '".');
                    }
                } catch (eAnchor) {
                    warnings.push('Anchor Point copy failed: ' + eAnchor.message);
                }
            }

            // 2. Scale
            if (options.scale) {
                try {
                    var srcSProp = this.getScaleProp(sourceLayer);
                    var tgtSProp = this.getScaleProp(targetLayer);
                    if (srcSProp && tgtSProp) {
                        copyPropOrAnim(srcSProp, tgtSProp, 'Scale', function (val, time) {
                            return targetLayer.threeDLayer
                                ? [val[0], val[1], val.length > 2 ? val[2] : 100]
                                : [val[0], val[1]];
                        });
                    }
                } catch (eScale) {
                    warnings.push('Scale copy failed: ' + eScale.message);
                }
            }

            // 3. Opacity
            if (options.opacity) {
                try {
                    var srcOProp = this.getOpacityProp(sourceLayer);
                    var tgtOProp = this.getOpacityProp(targetLayer);
                    if (srcOProp && tgtOProp) {
                        copyPropOrAnim(srcOProp, tgtOProp, 'Opacity', function (val, time) {
                            return val;
                        });
                    }
                } catch (eOpacity) {
                    warnings.push('Opacity copy failed: ' + eOpacity.message);
                }
            }

            // 4. Rotation / 3D Rotations
            if (options.rotation) {
                try {
                    if (!sourceLayer.threeDLayer && !targetLayer.threeDLayer) {
                        // 2D to 2D
                        var srcR = this.getRotationProp(sourceLayer);
                        var tgtR = this.getRotationProp(targetLayer);
                        if (srcR && tgtR) copyPropOrAnim(srcR, tgtR, 'Rotation');
                    } else if (sourceLayer.threeDLayer && targetLayer.threeDLayer) {
                        // 3D to 3D
                        var srcTr = this.getTransformGroup(sourceLayer);
                        var tgtTr = this.getTransformGroup(targetLayer);
                        if (srcTr && tgtTr) {
                            var sRX = srcTr.property("ADBE Rotate X") || srcTr.xRotation;
                            var tRX = tgtTr.property("ADBE Rotate X") || tgtTr.xRotation;
                            if (sRX && tRX) copyPropOrAnim(sRX, tRX, 'X Rotation');

                            var sRY = srcTr.property("ADBE Rotate Y") || srcTr.yRotation;
                            var tRY = tgtTr.property("ADBE Rotate Y") || tgtTr.yRotation;
                            if (sRY && tRY) copyPropOrAnim(sRY, tRY, 'Y Rotation');

                            var sRZ = srcTr.property("ADBE Rotate Z") || srcTr.zRotation;
                            var tRZ = tgtTr.property("ADBE Rotate Z") || tgtTr.zRotation;
                            if (sRZ && tRZ) copyPropOrAnim(sRZ, tRZ, 'Z Rotation');
                        }
                    } else if (!sourceLayer.threeDLayer && targetLayer.threeDLayer) {
                        // 2D to 3D: source 2D Rotation -> target Z Rotation
                        var sRot = this.getRotationProp(sourceLayer);
                        var tTr3D = this.getTransformGroup(targetLayer);
                        var tZRot = tTr3D ? (tTr3D.property("ADBE Rotate Z") || tTr3D.zRotation) : null;
                        if (sRot && tZRot) copyPropOrAnim(sRot, tZRot, 'Z Rotation');
                    } else {
                        // 3D to 2D: source Z Rotation -> target 2D Rotation
                        var sTr3D2 = this.getTransformGroup(sourceLayer);
                        var sZRot2 = sTr3D2 ? (sTr3D2.property("ADBE Rotate Z") || sTr3D2.zRotation) : null;
                        var tRot2 = this.getRotationProp(targetLayer);
                        if (sZRot2 && tRot2) copyPropOrAnim(sZRot2, tRot2, 'Rotation');
                        warnings.push('Target "' + targetLayer.name + '" is 2D; 3D X/Y rotation not applicable.');
                    }
                } catch (eRot) {
                    warnings.push('Rotation copy failed: ' + eRot.message);
                }
            }

            // 5. Orientation (3D only)
            if (options.orientation) {
                try {
                    if (sourceLayer.threeDLayer && targetLayer.threeDLayer) {
                        var sTrO = this.getTransformGroup(sourceLayer);
                        var tTrO = this.getTransformGroup(targetLayer);
                        var srcOrientProp = sTrO ? (sTrO.property("ADBE Orientation") || sTrO.orientation) : null;
                        var tgtOrientProp = tTrO ? (tTrO.property("ADBE Orientation") || tTrO.orientation) : null;
                        if (srcOrientProp && tgtOrientProp) {
                            copyPropOrAnim(srcOrientProp, tgtOrientProp, 'Orientation');
                        }
                    } else if (sourceLayer.threeDLayer && !targetLayer.threeDLayer) {
                        warnings.push('Target "' + targetLayer.name + '" is 2D; Orientation not applicable.');
                    }
                } catch (eOrient) {
                    warnings.push('Orientation copy failed: ' + eOrient.message);
                }
            }

            // 6. Position (World-Space Safety & Parent Hierarchies)
            if (options.position) {
                try {
                    var srcPosProp = this.getPositionProp(sourceLayer);
                    var tgtPosProp = this.getPositionProp(targetLayer);
                    var hasSrcKeys = Boolean(srcPosProp && srcPosProp.canVaryOverTime && srcPosProp.numKeys > 0);
                    var isTgtSeparated = Boolean(tgtPosProp && tgtPosProp.dimensionsSeparated);

                    if (sourceLayer.parent === targetLayer.parent) {
                        // Identical parent space: direct value/key copy
                        if (options.copyKeyframes && hasSrcKeys && Keyframes && typeof Keyframes.getAllKeyframes === 'function' && typeof Keyframes.replacePropertyKeyframes === 'function') {
                            if (isTgtSeparated) {
                                var trTgt = this.getTransformGroup(targetLayer);
                                var xP = trTgt ? (trTgt.xPosition || trTgt.property("ADBE Position_0")) : null;
                                var yP = trTgt ? (trTgt.yPosition || trTgt.property("ADBE Position_1")) : null;
                                var zP = (targetLayer.threeDLayer && trTgt) ? (trTgt.zPosition || trTgt.property("ADBE Position_2")) : null;

                                var allPosKeys = Keyframes.getAllKeyframes(srcPosProp);
                                var xKeys = [], yKeys = [], zKeys = [];
                                for (var pk = 0; pk < allPosKeys.length; pk++) {
                                    var origK = allPosKeys[pk];
                                    var valPt = origK.value;
                                    var kx = { time: origK.time, value: valPt[0], inInterpolationType: origK.inInterpolationType, outInterpolationType: origK.outInterpolationType, inTemporalEase: origK.inTemporalEase, outTemporalEase: origK.outTemporalEase };
                                    var ky = { time: origK.time, value: valPt[1], inInterpolationType: origK.inInterpolationType, outInterpolationType: origK.outInterpolationType, inTemporalEase: origK.inTemporalEase, outTemporalEase: origK.outTemporalEase };
                                    xKeys.push(kx);
                                    yKeys.push(ky);
                                    if (zP) {
                                        var kz = { time: origK.time, value: valPt.length > 2 ? valPt[2] : 0, inInterpolationType: origK.inInterpolationType, outInterpolationType: origK.outInterpolationType, inTemporalEase: origK.inTemporalEase, outTemporalEase: origK.outTemporalEase };
                                        zKeys.push(kz);
                                    }
                                }
                                if (xP) Keyframes.replacePropertyKeyframes(xP, xKeys);
                                if (yP) Keyframes.replacePropertyKeyframes(yP, yKeys);
                                if (zP) Keyframes.replacePropertyKeyframes(zP, zKeys);
                                appliedCount++;
                            } else {
                                copyPropOrAnim(srcPosProp, tgtPosProp, 'Position', function (val, time) {
                                    return targetLayer.threeDLayer
                                        ? [val[0], val[1], val.length > 2 ? val[2] : 0]
                                        : [val[0], val[1]];
                                });
                            }
                        } else {
                            var rawPos = this.getPositionValue(sourceLayer, cTime);
                            var finalPosVal = targetLayer.threeDLayer
                                ? [rawPos[0], rawPos[1], rawPos.length > 2 ? rawPos[2] : 0]
                                : [rawPos[0], rawPos[1]];

                            if (isTgtSeparated) {
                                var trTgtSep = this.getTransformGroup(targetLayer);
                                var xPropSep = trTgtSep ? (trTgtSep.xPosition || trTgtSep.property("ADBE Position_0")) : null;
                                var yPropSep = trTgtSep ? (trTgtSep.yPosition || trTgtSep.property("ADBE Position_1")) : null;
                                var zPropSep = (targetLayer.threeDLayer && trTgtSep) ? (trTgtSep.zPosition || trTgtSep.property("ADBE Position_2")) : null;

                                if (xPropSep) copyPropOrAnim(xPropSep, xPropSep, 'X Position', function () { return finalPosVal[0]; });
                                if (yPropSep) copyPropOrAnim(yPropSep, yPropSep, 'Y Position', function () { return finalPosVal[1]; });
                                if (zPropSep && finalPosVal.length > 2) copyPropOrAnim(zPropSep, zPropSep, 'Z Position', function () { return finalPosVal[2]; });
                            } else {
                                copyPropOrAnim(srcPosProp, tgtPosProp, 'Position', function () { return finalPosVal; });
                            }
                        }
                    } else {
                        // Different parents: calculate world comp position and transform into target parent space
                        if (options.copyKeyframes && hasSrcKeys && Keyframes && typeof Keyframes.getAllKeyframes === 'function' && typeof Keyframes.replacePropertyKeyframes === 'function') {
                            if (isTgtSeparated) {
                                var trTgt2 = this.getTransformGroup(targetLayer);
                                var xP2 = trTgt2 ? (trTgt2.xPosition || trTgt2.property("ADBE Position_0")) : null;
                                var yP2 = trTgt2 ? (trTgt2.yPosition || trTgt2.property("ADBE Position_1")) : null;
                                var zP2 = (targetLayer.threeDLayer && trTgt2) ? (trTgt2.zPosition || trTgt2.property("ADBE Position_2")) : null;

                                var allPosKeys2 = Keyframes.getAllKeyframes(srcPosProp);
                                var xKeys2 = [], yKeys2 = [], zKeys2 = [];
                                for (var pk2 = 0; pk2 < allPosKeys2.length; pk2++) {
                                    var origK2 = allPosKeys2[pk2];
                                    var t2 = origK2.time;
                                    var curA2 = self.getAnchorPointValue(sourceLayer, t2);
                                    var worldPt2 = self.localToComp(sourceLayer, curA2, t2);
                                    var pPt2 = self.compToParentSpace(targetLayer, worldPt2, t2);

                                    var kx2 = { time: t2, value: pPt2[0], inInterpolationType: origK2.inInterpolationType, outInterpolationType: origK2.outInterpolationType, inTemporalEase: origK2.inTemporalEase, outTemporalEase: origK2.outTemporalEase };
                                    var ky2 = { time: t2, value: pPt2[1], inInterpolationType: origK2.inInterpolationType, outInterpolationType: origK2.outInterpolationType, inTemporalEase: origK2.inTemporalEase, outTemporalEase: origK2.outTemporalEase };
                                    xKeys2.push(kx2);
                                    yKeys2.push(ky2);
                                    if (zP2) {
                                        var kz2 = { time: t2, value: pPt2.length > 2 ? pPt2[2] : 0, inInterpolationType: origK2.inInterpolationType, outInterpolationType: origK2.outInterpolationType, inTemporalEase: origK2.inTemporalEase, outTemporalEase: origK2.outTemporalEase };
                                        zKeys2.push(kz2);
                                    }
                                }
                                if (xP2) Keyframes.replacePropertyKeyframes(xP2, xKeys2);
                                if (yP2) Keyframes.replacePropertyKeyframes(yP2, yKeys2);
                                if (zP2) Keyframes.replacePropertyKeyframes(zP2, zKeys2);
                                appliedCount++;
                            } else {
                                copyPropOrAnim(srcPosProp, tgtPosProp, 'Position', function (val, time) {
                                    var curAnchor = self.getAnchorPointValue(sourceLayer, time);
                                    var worldCompPos = self.localToComp(sourceLayer, curAnchor, time);
                                    var tgtParentPt = self.compToParentSpace(targetLayer, worldCompPos, time);
                                    return targetLayer.threeDLayer
                                        ? [tgtParentPt[0], tgtParentPt[1], tgtParentPt.length > 2 ? tgtParentPt[2] : 0]
                                        : [tgtParentPt[0], tgtParentPt[1]];
                                });
                            }
                        } else {
                            var srcAnchorVal = this.getAnchorPointValue(sourceLayer, cTime);
                            var srcWorldCompPos = this.localToComp(sourceLayer, srcAnchorVal, cTime);
                            var tgtParentPos = this.compToParentSpace(targetLayer, srcWorldCompPos, cTime);
                            var finalParentPos = targetLayer.threeDLayer
                                ? [tgtParentPos[0], tgtParentPos[1], tgtParentPos.length > 2 ? tgtParentPos[2] : 0]
                                : [tgtParentPos[0], tgtParentPos[1]];

                            if (isTgtSeparated) {
                                var trTgtSep2 = this.getTransformGroup(targetLayer);
                                var xPDiff = trTgtSep2 ? (trTgtSep2.xPosition || trTgtSep2.property("ADBE Position_0")) : null;
                                var yPDiff = trTgtSep2 ? (trTgtSep2.yPosition || trTgtSep2.property("ADBE Position_1")) : null;
                                var zPDiff = (targetLayer.threeDLayer && trTgtSep2) ? (trTgtSep2.zPosition || trTgtSep2.property("ADBE Position_2")) : null;

                                if (xPDiff) copyPropOrAnim(xPDiff, xPDiff, 'X Position', function () { return finalParentPos[0]; });
                                if (yPDiff) copyPropOrAnim(yPDiff, yPDiff, 'Y Position', function () { return finalParentPos[1]; });
                                if (zPDiff && finalParentPos.length > 2) copyPropOrAnim(zPDiff, zPDiff, 'Z Position', function () { return finalParentPos[2]; });
                            } else {
                                copyPropOrAnim(srcPosProp, tgtPosProp, 'Position', function () { return finalParentPos; });
                            }
                        }
                    }
                } catch (ePos) {
                    warnings.push('Position copy failed: ' + ePos.message);
                }
            }

            if (appliedCount === 0 && exprConflicts.length > 0) {
                return {
                    success: false,
                    message: 'Active expressions on target layer "' + targetLayer.name + '" prevented transform matching: ' + exprConflicts.join('; ') + '.',
                    warnings: warnings
                };
            }

            return {
                success: true,
                message: 'Transform matched from "' + sourceLayer.name + '" to "' + targetLayer.name + '".',
                warnings: warnings
            };
        }
    };

    Host.Core.Transforms = Transforms;
})($.global);
