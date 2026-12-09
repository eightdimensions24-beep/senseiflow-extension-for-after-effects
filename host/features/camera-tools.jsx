/**
 * SenseyFlow Feature Router - Camera Tools & Quick 3D Setup
 * @module SenseyFlowHost.Features.CameraTools
 * 
 * STEP 12: Camera Tools & 3D Environment:
 * - Quick 3D Setup: 3D layer conversion, camera, light, controller Null without redundant duplicates
 * - Look At This Layer: 3D vector orientation calculation for Camera -> Layer and 3D Layer -> Layer
 * - World Space Safety: Accounts for parent transforms via Host.Core.Transforms
 * - Quick Camera In / Out: Push-in / pull-out keyframed camera moves with easing
 * - Single undo groups with try...finally error resilience
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Generate unique layer name within composition
     * @param {CompItem} comp 
     * @param {string} baseName 
     * @returns {string}
     */
    function getUniqueLayerName(comp, baseName) {
        var existingNames = {};
        for (var i = 1; i <= comp.numLayers; i++) {
            existingNames[comp.layer(i).name] = true;
        }

        if (!existingNames[baseName]) {
            return baseName;
        }

        var counter = 2;
        while (existingNames[baseName + '_' + counter] && counter < 10000) {
            counter++;
        }
        return baseName + '_' + counter;
    }

    /**
     * Find active camera or null in comp
     * @param {CompItem} comp 
     * @returns {CameraLayer|null}
     */
    function findActiveCamera(comp) {
        if (!comp) return null;
        if (Host.Core && Host.Core.Camera && typeof Host.Core.Camera.getActiveCamera === 'function') {
            return Host.Core.Camera.getActiveCamera(comp);
        }
        for (var i = 1; i <= comp.numLayers; i++) {
            var layer = comp.layer(i);
            if (layer instanceof CameraLayer && layer.enabled) {
                return layer;
            }
        }
        return null;
    }

    /**
     * Check if a light layer exists in comp
     * @param {CompItem} comp 
     * @returns {LightLayer|null}
     */
    function findExistingLight(comp) {
        if (!comp) return null;
        for (var i = 1; i <= comp.numLayers; i++) {
            var layer = comp.layer(i);
            if (layer instanceof LightLayer && layer.enabled) {
                return layer;
            }
        }
        return null;
    }

    /**
     * Get world position of layer using Host.Core.Transforms
     * @param {Layer} layer 
     * @returns {Array<number>} [x, y, z]
     */
    function getLayerWorldPosition(layer) {
        if (!layer) return [0, 0, 0];

        if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.localToComp === 'function') {
            var anchor = [0, 0, 0];
            var aProp = layer.property('ADBE Transform Group').property('ADBE Anchor Point');
            if (aProp) anchor = aProp.value;
            return Host.Core.Transforms.localToComp(layer, anchor);
        }

        var pProp = layer.property('ADBE Transform Group').property('ADBE Position');
        if (pProp) {
            var v = pProp.value;
            return [v[0], v[1], v.length > 2 ? v[2] : 0];
        }
        return [0, 0, 0];
    }

    /**
     * 1. QUICK 3D SETUP
     */
    function executeQuickSetup(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var convert3D = params.convert3D !== false;
        var createCam = params.createCamera !== false;
        var createNull = params.createNull !== false;
        var createLight = Boolean(params.createLight);
        var camDistance = typeof params.camDistance === 'number' && !isNaN(params.camDistance)
            ? Math.abs(params.camDistance)
            : ((Host.Core && Host.Core.Camera && typeof Host.Core.Camera.getNeutralCameraDistance === 'function') ? Host.Core.Camera.getNeutralCameraDistance(comp) : (comp.width * (50 / 36)));

        var selected = comp.selectedLayers || [];

        var undoName = 'SenseyFlow - Quick 3D Setup';
        app.beginUndoGroup(undoName);
        try {
            var convertedCount = 0;
            var cameraCreated = false;
            var cameraReused = false;
            var lightCreated = false;
            var lightReused = false;
            var nullCreated = false;

            // 1. Convert selected layers to 3D
            if (convert3D && selected.length > 0) {
                for (var s = 0; s < selected.length; s++) {
                    var l = selected[s];
                    if (!l.threeDLayer) {
                        try {
                            l.threeDLayer = true;
                            convertedCount++;
                        } catch (e3d) {}
                    }
                }
            }

            // 2. Camera Setup (Avoid duplicate cameras)
            var activeCam = findActiveCamera(comp);
            if (activeCam) {
                cameraReused = true;
            } else if (createCam) {
                var camName = getUniqueLayerName(comp, 'SF_Main_Camera');
                var newCam = comp.layers.addCamera(camName, [comp.width / 2, comp.height / 2]);
                newCam.label = 13; // Purple
                var neutralDist = (Host.Core && Host.Core.Camera && typeof Host.Core.Camera.getNeutralCameraDistance === 'function')
                    ? Host.Core.Camera.getNeutralCameraDistance(comp, newCam)
                    : camDistance;
                var camPos = [comp.width / 2, comp.height / 2, -neutralDist];
                newCam.property('ADBE Transform Group').property('ADBE Position').setValue(camPos);
                var poiProp = newCam.property('ADBE Transform Group').property('ADBE Point of Interest');
                if (poiProp) {
                    poiProp.setValue([comp.width / 2, comp.height / 2, 0]);
                }
                cameraCreated = true;
            }

            // 3. Controller Null Setup
            var ctrlNull = null;
            if (createNull) {
                var nullName = getUniqueLayerName(comp, 'SF_3D_CTRL');
                ctrlNull = comp.layers.addNull();
                ctrlNull.name = nullName;
                ctrlNull.threeDLayer = true;
                ctrlNull.label = 13;
                ctrlNull.property('ADBE Transform Group').property('ADBE Position').setValue([comp.width / 2, comp.height / 2, 0]);
                nullCreated = true;
            }

            // 4. Light Setup (Avoid duplicate lights)
            if (createLight) {
                var existingLight = findExistingLight(comp);
                if (existingLight) {
                    lightReused = true;
                } else {
                    var lightName = getUniqueLayerName(comp, 'SF_Main_Light');
                    var newLight = comp.layers.addLight(lightName, [comp.width / 2, comp.height / 2]);
                    newLight.label = 9; // Yellow
                    newLight.property('ADBE Transform Group').property('ADBE Position').setValue([comp.width / 2 - 300, comp.height / 2 - 400, -800]);
                    lightCreated = true;
                }
            }

            var parts = [];
            if (convertedCount > 0) parts.push(convertedCount + ' layers converted to 3D');
            if (cameraCreated) parts.push('Camera created');
            if (cameraReused) parts.push('Existing camera reused');
            if (nullCreated) parts.push('3D Controller Null created');
            if (lightCreated) parts.push('Point Light created');
            if (lightReused) parts.push('Existing light reused');

            return Host.success('3D Scene configured: ' + parts.join(', ') + '.', {
                convertedLayers: convertedCount,
                cameraCreated: cameraCreated,
                cameraReused: cameraReused,
                nullCreated: nullCreated,
                lightCreated: lightCreated,
                lightReused: lightReused
            });
        } catch (err) {
            return Host.error('Failed to configure 3D Scene: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 2. LOOK AT THIS LAYER
     */
    function executeLookAt(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length < 2) {
            return Host.error('Please select 2 layers: Source Layer (1st) and Target Layer (2nd).', 'INSUFFICIENT_SELECTION');
        }

        var sourceLayer = selected[0];
        var targetLayer = selected[1];

        // Ensure source is a Camera or 3D Layer
        var isCamera = (sourceLayer instanceof CameraLayer);
        if (!isCamera && !sourceLayer.threeDLayer) {
            try {
                sourceLayer.threeDLayer = true;
            } catch (e3d) {
                return Host.error('Source layer must be a 3D Layer or Camera.', 'INCOMPATIBLE_SOURCE');
            }
        }

        var undoName = 'SenseyFlow - Look At Layer';
        app.beginUndoGroup(undoName);
        try {
            // Get accurate world positions
            var sourceWorld = getLayerWorldPosition(sourceLayer);
            var targetWorld = getLayerWorldPosition(targetLayer);

            var dx = targetWorld[0] - sourceWorld[0];
            var dy = targetWorld[1] - sourceWorld[1];
            var dz = (targetWorld.length > 2 ? targetWorld[2] : 0) - (sourceWorld.length > 2 ? sourceWorld[2] : 0);

            // 1. Two-Node Camera with Point of Interest
            var poiProp = sourceLayer.property('ADBE Transform Group').property('ADBE Point of Interest');
            if (isCamera && poiProp) {
                // If camera is parented, convert target world point into camera's parent space
                var targetInCamParent = targetWorld;
                if (sourceLayer.parent && Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.compToParentSpace === 'function') {
                    targetInCamParent = Host.Core.Transforms.compToParentSpace(sourceLayer, targetWorld);
                }
                poiProp.setValue(targetInCamParent);

                return Host.success('Camera Point of Interest aligned to "' + targetLayer.name + '".', {
                    source: sourceLayer.name,
                    target: targetLayer.name,
                    pointOfInterest: targetInCamParent
                });
            }

            // 2. 3D Layer or One-Node Camera (Calculate pitch & yaw angles)
            // Yaw (Rotation around Y in XZ plane)
            var yaw = Math.atan2(dx, dz) * (180 / Math.PI);

            // Pitch (Rotation around X in vertical plane, -Y is down in AE)
            var distXZ = Math.sqrt(dx * dx + dz * dz);
            var pitch = -Math.atan2(dy, distXZ) * (180 / Math.PI);

            var orientProp = sourceLayer.property('ADBE Transform Group').property('ADBE Orientation');
            if (orientProp) {
                orientProp.setValue([pitch, yaw, 0]);
            } else {
                var xRot = sourceLayer.property('ADBE Transform Group').property('ADBE Rotate X');
                var yRot = sourceLayer.property('ADBE Transform Group').property('ADBE Rotate Y');
                var zRot = sourceLayer.property('ADBE Transform Group').property('ADBE Rotate Z');
                if (xRot) xRot.setValue(pitch);
                if (yRot) yRot.setValue(yaw);
                if (zRot) zRot.setValue(0);
            }

            return Host.success('Oriented "' + sourceLayer.name + '" toward "' + targetLayer.name + '".', {
                source: sourceLayer.name,
                target: targetLayer.name,
                pitch: pitch,
                yaw: yaw
            });
        } catch (err) {
            return Host.error('Failed to orient layer: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 3. QUICK CAMERA IN / OUT
     */
    function executeCameraMove(isPushIn, params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.', 'NO_ACTIVE_COMP');
        }

        var duration = typeof params.duration === 'number' && params.duration > 0 ? params.duration : 1.0;
        var moveDistance = typeof params.distance === 'number' && params.distance > 0 ? params.distance : 500;
        var doEase = params.ease !== false;
        var autoCreate = params.autoCreate !== false;
        var overwrite = Boolean(params.overwrite);

        var cam = findActiveCamera(comp);
        var camCreated = false;

        if (!cam) {
            if (autoCreate) {
                var camName = getUniqueLayerName(comp, 'SF_Main_Camera');
                cam = comp.layers.addCamera(camName, [comp.width / 2, comp.height / 2]);
                cam.label = 13;
                var neutralDist = (Host.Core && Host.Core.Camera && typeof Host.Core.Camera.getNeutralCameraDistance === 'function')
                    ? Host.Core.Camera.getNeutralCameraDistance(comp, cam)
                    : (comp.width * (50 / 36));
                cam.property('ADBE Transform Group').property('ADBE Position').setValue([comp.width / 2, comp.height / 2, -neutralDist]);
                var poi = cam.property('ADBE Transform Group').property('ADBE Point of Interest');
                if (poi) poi.setValue([comp.width / 2, comp.height / 2, 0]);
                camCreated = true;
            } else {
                return Host.error('No active camera found. Enable Auto-Create or set up a camera first.', 'NO_ACTIVE_CAMERA');
            }
        }

        var posProp = cam.property('ADBE Transform Group').property('ADBE Position');
        if (!posProp) {
            return Host.error('Could not access Camera Position property.', 'NO_POSITION_PROPERTY');
        }

        var cti = comp.time;
        var tStart = cti;
        var tEnd = Math.min(cti + duration, comp.duration);

        // Guard against destroying existing camera keyframes
        if (posProp.numKeys > 0 && !overwrite) {
            var keysInRange = 0;
            for (var k = 1; k <= posProp.numKeys; k++) {
                var kt = posProp.keyTime(k);
                if (kt >= tStart && kt <= tEnd) {
                    keysInRange++;
                }
            }
            if (keysInRange > 0) {
                return Host.error('Camera has ' + keysInRange + ' existing keyframe(s) in the animation range. Enable Overwrite or move playhead.', 'KEYFRAME_COLLISION');
            }
        }

        // Determine target world position
        var targetWorld = [comp.width / 2, comp.height / 2, 0];
        var selected = comp.selectedLayers;
        if (selected && selected.length > 0) {
            for (var s = 0; s < selected.length; s++) {
                if (selected[s] !== cam) {
                    targetWorld = getLayerWorldPosition(selected[s]);
                    break;
                }
            }
        }

        var undoName = isPushIn ? 'SenseyFlow - Camera In' : 'SenseyFlow - Camera Out';
        app.beginUndoGroup(undoName);
        try {
            var startPos = posProp.valueAtTime(tStart, false);
            var sx = startPos[0];
            var sy = startPos[1];
            var sz = startPos.length > 2 ? startPos[2] : -1500;

            // Direction vector from camera to target
            var vx = targetWorld[0] - sx;
            var vy = targetWorld[1] - sy;
            var vz = targetWorld[2] - sz;
            var dist = Math.sqrt(vx * vx + vy * vy + vz * vz);

            var ux = 0, uy = 0, uz = 1;
            if (dist > 0.001) {
                ux = vx / dist;
                uy = vy / dist;
                uz = vz / dist;
            }

            var effDist = moveDistance;
            if (isPushIn && effDist > dist * 0.9) {
                // Safe distance clamp: don't push completely behind the target layer
                effDist = Math.max(50, dist * 0.85);
            }

            var endPos = [0, 0, 0];
            if (isPushIn) {
                endPos = [sx + ux * effDist, sy + uy * effDist, sz + uz * effDist];
            } else {
                endPos = [sx - ux * effDist, sy - uy * effDist, sz - uz * effDist];
            }

            // Set keyframes
            posProp.setValueAtTime(tStart, [sx, sy, sz]);
            posProp.setValueAtTime(tEnd, endPos);

            // Apply smooth Bezier easing if enabled
            if (doEase) {
                var kStartIdx = posProp.nearestKeyIndex(tStart);
                var kEndIdx = posProp.nearestKeyIndex(tEnd);

                var easeOut = new KeyframeEase(0, 50);
                var easeIn = new KeyframeEase(0, 50);

                if (posProp.propertyValueType === PropertyValueType.ThreeD_SPATIAL || posProp.propertyValueType === PropertyValueType.ThreeD) {
                    posProp.setTemporalEaseAtKey(kStartIdx, [easeOut], [easeOut]);
                    posProp.setTemporalEaseAtKey(kEndIdx, [easeIn], [easeIn]);
                }
            }

            var actionLabel = isPushIn ? 'Camera In' : 'Camera Out';
            return Host.success(actionLabel + ' animation created on "' + cam.name + '" over ' + duration.toFixed(1) + 's.', {
                camera: cam.name,
                cameraCreated: camCreated,
                duration: duration,
                distance: effDist,
                startPos: [sx, sy, sz],
                endPos: endPos
            });
        } catch (err) {
            return Host.error('Failed to create ' + (isPushIn ? 'Camera In' : 'Camera Out') + ': ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * Feature Router
     */
    function handleAction(action, params) {
        params = params || {};
        switch (action) {
            case 'ping':
                return Host.success('Camera Tools router ready.', { feature: 'camera', status: 'ready' });

            case 'quickSetup':
            case 'setup3D':
                return executeQuickSetup(params);

            case 'lookAt':
            case 'lookAtLayer':
                return executeLookAt(params);

            case 'quickIn':
            case 'cameraIn':
                return executeCameraMove(true, params);

            case 'quickOut':
            case 'cameraOut':
                return executeCameraMove(false, params);

            case 'createcamera':
            case 'camera':
                if (Host.features && typeof Host.features.quickLayers === 'function') {
                    return Host.features.quickLayers('camera', params);
                }
                return Host.error('quickLayers module not available.');

            case 'createlight':
            case 'light':
                if (Host.features && typeof Host.features.quickLayers === 'function') {
                    return Host.features.quickLayers('light', params);
                }
                return Host.error('quickLayers module not available.');

            default:
                return Host.error('Action "' + action + '" is not implemented for Camera Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('camera', handleAction);
})($.global);
