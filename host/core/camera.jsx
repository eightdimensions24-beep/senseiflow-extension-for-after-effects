/**
 * SenseyFlow Core Camera
 * @namespace SenseyFlowHost.Core.Camera
 * 
 * Shared camera detection and 3D rig calculation utilities.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var CameraCore = {
        /**
         * Get first active camera layer in composition
         * @param {CompItem} comp 
         * @returns {CameraLayer|null}
         */
        getActiveCamera: function (comp) {
            if (!comp) return null;
            for (var i = 1; i <= comp.numLayers; i++) {
                var layer = comp.layer(i);
                var isCam = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                    ? Host.Core.Layers.isCameraLayer(layer)
                    : ((layer.matchName === 'ADBE Camera Layer') || (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer));
                if (isCam && layer.enabled) {
                    return layer;
                }
            }
            return null;
        },

        /**
         * Calculate the mathematically exact neutral camera distance for 1:1 framing of the composition plane (z = 0).
         * If a camera layer is provided and has a valid Zoom property, returns that Zoom value.
         * Otherwise, calculates distance based on standard 50mm lens on 36mm film aperture:
         * distance = compWidth * (focalLength / filmAperture) = compWidth * (50 / 36).
         * @param {CompItem} comp
         * @param {CameraLayer} [cameraLayer]
         * @returns {number}
         */
        getNeutralCameraDistance: function (comp, cameraLayer) {
            if (!comp) return 2666.6667;
            var compW = Number(comp.width) || 1920;

            if (cameraLayer) {
                try {
                    var zoomProp = cameraLayer.property("ADBE Camera Options Group")
                        ? cameraLayer.property("ADBE Camera Options Group").property("ADBE Camera Zoom")
                        : (cameraLayer.cameraOption ? cameraLayer.cameraOption.zoom : null);
                    if (!zoomProp) {
                        zoomProp = cameraLayer.property("Camera Options") ? cameraLayer.property("Camera Options").property("Zoom") : null;
                    }
                    if (zoomProp && typeof zoomProp.value === 'number' && zoomProp.value > 0) {
                        return zoomProp.value;
                    }
                } catch (eZoom) {}

                try {
                    var posProp = cameraLayer.property("ADBE Transform Group")
                        ? cameraLayer.property("ADBE Transform Group").property("ADBE Position")
                        : (cameraLayer.transform ? cameraLayer.transform.position : null);
                    if (posProp && posProp.value && posProp.value.length > 2) {
                        var zVal = Math.abs(posProp.value[2]);
                        if (zVal > 0) {
                            return zVal;
                        }
                    }
                } catch (ePos) {}
            }

            // Standard 50mm lens on standard 36mm film gate:
            // zoom = compW * (50 / 36) = compW * 1.3888888888888888
            return compW * (50 / 36);
        }
    };

    Host.Core.Camera = CameraCore;
})($.global);
