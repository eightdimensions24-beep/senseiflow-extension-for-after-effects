/**
 * SenseyFlow Feature Router - Quick Layers
 * @module SenseyFlowHost.Features.QuickLayers
 * 
 * STEP 5: Real After Effects layer creation tools.
 * Supports: Adjustment Layer, Solid, Null (Normal, Parent, Camera Link), Camera, Light, Shape Layer, Text Layer.
 * Implements common naming, 2D/3D mode, selection context, timing inheritance, and world transform preservation.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Convert hex color (#RRGGBB or #RGB) to AE normalized RGB [0.0 - 1.0]
     * @param {string} hex 
     * @returns {Array<number>|null} [r, g, b] or null if invalid
     */
    function hexToNormalizedRGB(hex) {
        if (!hex || typeof hex !== 'string') return null;

        var cleanHex = hex.replace('#', '').replace(/^\s+|\s+$/g, '');
        if (cleanHex.length === 3) {
            cleanHex = cleanHex.charAt(0) + cleanHex.charAt(0) +
                       cleanHex.charAt(1) + cleanHex.charAt(1) +
                       cleanHex.charAt(2) + cleanHex.charAt(2);
        }
        if (cleanHex.length !== 6) return null;

        // Check for valid hex characters
        if (!/^[0-9A-Fa-f]{6}$/.test(cleanHex)) return null;

        var r = parseInt(cleanHex.substring(0, 2), 16) / 255.0;
        var g = parseInt(cleanHex.substring(2, 4), 16) / 255.0;
        var b = parseInt(cleanHex.substring(4, 6), 16) / 255.0;

        if (isNaN(r) || isNaN(g) || isNaN(b)) return null;

        return [
            Math.max(0.0, Math.min(1.0, r)),
            Math.max(0.0, Math.min(1.0, g)),
            Math.max(0.0, Math.min(1.0, b))
        ];
    }

    /**
     * Extract selection context, timing, insertion target, and average world position
     * @param {CompItem} comp 
     * @returns {{
     *   hasSelection: boolean,
     *   count: number,
     *   layers: Array<Layer>,
     *   timing: { inPoint: number, outPoint: number, startTime: number },
     *   insertionTarget: Layer|null,
     *   avgWorldPos: Array<number>
     * }}
     */
    function getSelectionContext(comp) {
        var selected = comp.selectedLayers;
        var compW = Number(comp.width);
        var compH = Number(comp.height);

        // Case A: No layer selected
        if (!selected || selected.length === 0) {
            return {
                hasSelection: false,
                count: 0,
                layers: [],
                timing: {
                    inPoint: 0,
                    outPoint: Number(comp.duration),
                    startTime: 0
                },
                insertionTarget: null,
                avgWorldPos: [compW / 2, compH / 2, 0]
            };
        }

        // Case B: Exactly one layer selected
        if (selected.length === 1) {
            var single = selected[0];
            var worldPos = [compW / 2, compH / 2, 0];
            try {
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.localToComp === 'function') {
                    var apSingle = Host.Core.Transforms.getAnchorPointValue(single);
                    worldPos = Host.Core.Transforms.localToComp(single, apSingle);
                } else {
                    var p = Host.Core && Host.Core.Transforms ? Host.Core.Transforms.getPositionValue(single) : (single.transform && single.transform.position ? single.transform.position.value : [compW / 2, compH / 2]);
                    worldPos = [p[0], p[1], p.length > 2 ? p[2] : 0];
                }
            } catch (e) {}

            return {
                hasSelection: true,
                count: 1,
                layers: [single],
                timing: {
                    inPoint: Number(single.inPoint),
                    outPoint: Number(single.outPoint),
                    startTime: Number(single.startTime)
                },
                insertionTarget: single,
                avgWorldPos: worldPos
            };
        }

        // Case C: Multiple layers selected
        var minIn = Number(selected[0].inPoint);
        var maxOut = Number(selected[0].outPoint);
        var minIndex = Number(selected[0].index);
        var topLayer = selected[0];

        var totalX = 0, totalY = 0, totalZ = 0;
        var validPosCount = 0;

        for (var i = 0; i < selected.length; i++) {
            var l = selected[i];
            if (l.inPoint < minIn) minIn = Number(l.inPoint);
            if (l.outPoint > maxOut) maxOut = Number(l.outPoint);
            if (l.index < minIndex) {
                minIndex = Number(l.index);
                topLayer = l;
            }

            try {
                var pos;
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.localToComp === 'function') {
                    var apL = Host.Core.Transforms.getAnchorPointValue(l);
                    pos = Host.Core.Transforms.localToComp(l, apL);
                } else {
                    pos = Host.Core && Host.Core.Transforms ? Host.Core.Transforms.getPositionValue(l) : (l.transform && l.transform.position ? l.transform.position.value : [0, 0, 0]);
                }
                totalX += pos[0];
                totalY += pos[1];
                totalZ += (pos.length > 2 ? pos[2] : 0);
                validPosCount++;
            } catch (err) {}
        }

        var avgPos = validPosCount > 0
            ? [totalX / validPosCount, totalY / validPosCount, totalZ / validPosCount]
            : [compW / 2, compH / 2, 0];

        return {
            hasSelection: true,
            count: selected.length,
            layers: selected,
            timing: {
                inPoint: minIn,
                outPoint: maxOut,
                startTime: minIn
            },
            insertionTarget: topLayer,
            avgWorldPos: avgPos
        };
    }

    /**
     * Apply timing to new layer based on selection context
     * @param {Layer} layer 
     * @param {{inPoint: number, outPoint: number, startTime: number}} timing 
     */
    function applyLayerTiming(layer, timing) {
        if (!layer || !timing) return;
        try {
            if (typeof timing.startTime === 'number') {
                layer.startTime = timing.startTime;
            }
            if (typeof timing.inPoint === 'number' && typeof timing.outPoint === 'number' && timing.outPoint > timing.inPoint) {
                layer.inPoint = timing.inPoint;
                layer.outPoint = timing.outPoint;
            }
        } catch (e) {}
    }

    /**
     * Safely apply single source layer timing to new layer without In/Out collision
     * @param {Layer} newLayer
     * @param {Layer} srcLayer
     */
    function applySingleLayerTiming(newLayer, srcLayer) {
        if (!newLayer || !srcLayer) return;
        try {
            var sIn = Number(srcLayer.inPoint);
            var sOut = Number(srcLayer.outPoint);
            if (sOut <= sIn) return;

            // Prevent inPoint > outPoint or outPoint < inPoint errors in AE
            if (newLayer.outPoint < sOut) {
                newLayer.outPoint = sOut;
            }
            if (newLayer.inPoint > sIn) {
                newLayer.inPoint = sIn;
            }
            newLayer.inPoint = sIn;
            newLayer.outPoint = sOut;
        } catch (e) {}
    }

    /**
     * Get sorted array of selected source layers for Shift per-layer mode
     * @param {CompItem} comp
     * @returns {Array<Layer>|null}
     */
    function getSourceLayersForShift(comp) {
        if (!comp) return null;
        var raw = comp.selectedLayers;
        if (!raw || raw.length <= 1) return null;
        var list = [];
        var seen = {};
        for (var i = 0; i < raw.length; i++) {
            var l = raw[i];
            if (!l) continue;
            var id = l.id || l.index;
            if (seen[id]) continue;
            seen[id] = true;
            list.push(l);
        }
        if (list.length <= 1) return null;
        list.sort(function (a, b) { return a.index - b.index; });
        return list;
    }

    /**
     * Move layer directly above insertion target
     * @param {Layer} newLayer 
     * @param {Object} context 
     */
    function applyInsertionOrder(newLayer, context) {
        if (!newLayer || !context || !context.hasSelection || !context.insertionTarget) return;
        try {
            newLayer.moveBefore(context.insertionTarget);
        } catch (e) {}
    }

    /**
     * Resolve a smart, collision-free unique layer name within composition
     * If "Solid" exists, returns "Solid 2", then "Solid 3", etc.
     * @param {CompItem} comp
     * @param {string} requestedName
     * @param {string} defaultName
     * @returns {string}
     */
    function resolveSmartUniqueName(comp, requestedName, defaultName) {
        var clean = (requestedName || '').replace(/^\s+|\s+$/g, '');
        if (!clean || clean === 'undefined' || clean === 'null' || clean === 'Untitled') {
            clean = defaultName;
        }
        if (!comp || comp.numLayers === 0) {
            return clean;
        }

        var exists = false;
        var maxIndex = 1;
        var escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var namePattern = new RegExp('^' + escaped + '(?:\\s+(\\d+))?$', 'i');

        for (var i = 1; i <= comp.numLayers; i++) {
            var lName = comp.layer(i).name;
            if (lName.toLowerCase() === clean.toLowerCase()) {
                exists = true;
            }
            var m = lName.match(namePattern);
            if (m) {
                exists = true;
                if (m[1]) {
                    var num = parseInt(m[1], 10);
                    if (!isNaN(num) && num >= maxIndex) {
                        maxIndex = num + 1;
                    }
                } else if (maxIndex === 1) {
                    maxIndex = 2;
                }
            }
        }

        if (!exists) {
            return clean;
        }
        return clean + ' ' + maxIndex;
    }

    /**
     * Apply common trimmed name or sensible default with collision-free numbering
     * @param {CompItem|Layer} arg1
     * @param {Layer|string} arg2
     * @param {string} arg3
     * @param {string} [arg4]
     * @returns {string} Final applied name
     */
    function applyCommonName(arg1, arg2, arg3, arg4) {
        var comp = null;
        var layer = null;
        var requestedName = '';
        var defaultName = 'Layer';

        if (arg4 !== undefined) {
            comp = arg1;
            layer = arg2;
            requestedName = arg3;
            defaultName = arg4;
        } else {
            layer = arg1;
            requestedName = arg2;
            defaultName = arg3;
            comp = (layer && layer.containingComp) ? layer.containingComp : (app.project ? app.project.activeItem : null);
        }

        var clean = resolveSmartUniqueName(comp, requestedName, defaultName);
        try {
            if (layer) layer.name = clean;
        } catch (e) {}
        return clean;
    }

    /**
     * Apply 2D/3D mode safely
     * @param {Layer} layer 
     * @param {boolean} is3D 
     * @param {string} layerType 
     * @returns {{is3D: boolean, note: string|null}}
     */
    function apply2D3DMode(layer, is3D, layerType) {
        if (layerType === 'camera') {
            return { is3D: true, note: is3D ? null : 'Camera layers are 3D.' };
        }
        if (layerType === 'light') {
            return { is3D: true, note: is3D ? null : 'Light layers are 3D.' };
        }

        var shouldBe3D = Boolean(is3D);
        try {
            layer.threeDLayer = shouldBe3D;
        } catch (e) {}

        return {
            is3D: Boolean(layer.threeDLayer),
            note: null
        };
    }

    /**
     * Standard structured return data generator
     */
    function createResult(message, layer, is3D, note) {
        return Host.success(message, {
            layerName: String(layer.name),
            layerIndex: Number(layer.index),
            is3D: Boolean(is3D),
            inPoint: Number(layer.inPoint),
            outPoint: Number(layer.outPoint),
            note: note || null
        });
    }

    // ==========================================
    // LAYER CREATION METHODS
    // ==========================================

    /**
     * 1. Create Adjustment Layer
     * Supports normal combined creation and Shift+Click per-layer creation.
     */
    function createAdjustmentLayer(comp, params) {
        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;

        if (shiftLayers && shiftLayers.length > 1) {
            var w = Number(comp.width);
            var h = Number(comp.height);
            var createdLayers = [];

            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var adj = comp.layers.addSolid([1, 1, 1], 'Adjustment Layer', w, h, 1, comp.duration);
                adj.adjustmentLayer = true;
                applySingleLayerTiming(adj, srcLayer);
                try { adj.moveBefore(srcLayer); } catch (eMove) {}
                applyCommonName(adj, params.name, 'Adjustment Layer');
                apply2D3DMode(adj, params.is3D, 'adjustment');
                createdLayers.push(adj);
            }

            return Host.success('Created ' + createdLayers.length + ' Adjustment Layers (per selected layer).', {
                layersCount: createdLayers.length,
                perLayer: true
            });
        }

        var context = getSelectionContext(comp);
        var w = Number(comp.width);
        var h = Number(comp.height);

        var layer = comp.layers.addSolid([1, 1, 1], 'Adjustment Layer', w, h, 1, comp.duration);
        layer.adjustmentLayer = true;

        applyLayerTiming(layer, context.timing);
        var finalName = applyCommonName(layer, params.name, 'Adjustment Layer');
        applyInsertionOrder(layer, context);
        var modeInfo = apply2D3DMode(layer, params.is3D, 'adjustment');

        var msg = 'Adjustment Layer created.';
        if (modeInfo.note) msg += ' (' + modeInfo.note + ')';

        return createResult(msg, layer, modeInfo.is3D, modeInfo.note);
    }

    /**
     * 2. Create Solid Layer
     * Supports normal combined creation and Shift+Click per-layer creation.
     */
    function createSolid(comp, params) {
        var rawHex = (params && params.color) ? params.color : '#8b5cf6';
        var color = hexToNormalizedRGB(rawHex);
        if (!color) {
            return Host.error('Solid creation failed: invalid hex color "' + rawHex + '". Must be in #RRGGBB or #RGB format.');
        }

        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;
        var w = Number(comp.width);
        var h = Number(comp.height);
        var par = Number(comp.pixelAspect) || 1.0;
        var rawName = (params && params.name) ? String(params.name).replace(/^\s+|\s+$/g, '') : '';
        var baseDefault = (rawName && rawName !== 'undefined' && rawName !== 'null' && rawName !== 'Untitled') ? rawName : 'Solid';

        if (shiftLayers && shiftLayers.length > 1) {
            var createdSolids = [];
            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var solidName = resolveSmartUniqueName(comp, rawName, baseDefault);
                var sLayer = comp.layers.addSolid(color, solidName, w, h, par, comp.duration);
                if (sLayer) {
                    try {
                        if (sLayer.source && sLayer.source.mainSource && (sLayer.source.mainSource instanceof SolidSource)) {
                            sLayer.source.mainSource.color = color;
                        }
                    } catch (colErr) {}
                    applySingleLayerTiming(sLayer, srcLayer);
                    try { sLayer.moveBefore(srcLayer); } catch (eMove) {}
                    apply2D3DMode(sLayer, params.is3D, 'solid');
                    createdSolids.push(sLayer);
                }
            }

            return Host.success('Created ' + createdSolids.length + ' Solid layers (per selected layer).', {
                layersCount: createdSolids.length,
                perLayer: true
            });
        }

        var context = getSelectionContext(comp);
        var solidName = resolveSmartUniqueName(comp, rawName, baseDefault);

        var layer = comp.layers.addSolid(color, solidName, w, h, par, comp.duration);
        if (!layer) {
            return Host.error('Failed to create Solid layer in active composition.');
        }
        try {
            layer.name = solidName;
        } catch (eName) {}

        // Set the actual Solid source color
        try {
            if (layer.source && layer.source.mainSource && (layer.source.mainSource instanceof SolidSource)) {
                layer.source.mainSource.color = color;
            }
        } catch (colErr) {}

        applyLayerTiming(layer, context.timing);
        applyInsertionOrder(layer, context);
        var modeInfo = apply2D3DMode(layer, params.is3D, 'solid');

        var msg = 'Solid "' + solidName + '" created (' + rawHex + ').';
        if (modeInfo.note) msg += ' (' + modeInfo.note + ')';

        return createResult(msg, layer, modeInfo.is3D, modeInfo.note);
    }

    /**
     * Pick color via native After Effects color dialog
     */
    function executePickColor(params) {
        params = params || {};
        var initialHex = params.color || '#8B5CF6';
        var cleanHex = String(initialHex).replace('#', '').replace(/^\s+|\s+$/g, '');
        var initialInt = parseInt(cleanHex, 16);
        if (isNaN(initialInt)) initialInt = 0x8b5cf6;

        var picked = -1;
        try {
            if (typeof $.colorPicker === 'function') {
                picked = $.colorPicker(initialInt);
            }
        } catch (cpErr) {}

        if (picked === -1) {
            return Host.success('Color picking cancelled.', { cancelled: true, color: initialHex });
        }

        var hexStr = Number(picked).toString(16);
        while (hexStr.length < 6) {
            hexStr = '0' + hexStr;
        }
        var resultHex = '#' + hexStr.toUpperCase();

        return Host.success('Color selected: ' + resultHex, {
            cancelled: false,
            color: resultHex
        });
    }

    /**
     * 3. Create Null Layer
     */
    function createNull(comp, params) {
        var nullMode = (params && params.nullMode) ? String(params.nullMode).toLowerCase() : 'normal';
        var context = getSelectionContext(comp);

        // Mode: Link to Camera
        if (nullMode === 'camera') {
            var activeCam = null;
            for (var c = 1; c <= comp.numLayers; c++) {
                var l = comp.layer(c);
                var isCam = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function')
                    ? Host.Core.Layers.isCameraLayer(l)
                    : ((l.matchName === 'ADBE Camera Layer') || (typeof CameraLayer !== 'undefined' && l instanceof CameraLayer));
                if (isCam) {
                    activeCam = l;
                    break;
                }
            }

            if (!activeCam) {
                return Host.error('No camera found.');
            }

            var camNull = comp.layers.addNull(comp.duration);
            applyLayerTiming(camNull, context.timing);
            var camNullName = applyCommonName(camNull, params.name, 'Camera Controller');
            applyInsertionOrder(camNull, { hasSelection: true, insertionTarget: activeCam });

            // Null must be 3D to link to camera
            camNull.threeDLayer = true;

            try {
                var camPos = (Host.Core && Host.Core.Transforms) ? Host.Core.Transforms.getPositionValue(activeCam) : (activeCam.transform && activeCam.transform.position ? activeCam.transform.position.value : [comp.width / 2, comp.height / 2, -1500]);
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(camNull, camPos);
                } else {
                    camNull.property("Position").setValue(camPos);
                }
                activeCam.parent = camNull;
            } catch (linkErr) {
                return Host.error('Failed to link camera to null: ' + linkErr.message);
            }

            return createResult('Null linked to camera.', camNull, true, null);
        }

        // Mode: Linked Null validation (require selection when explicitly using Null Link)
        if (nullMode === 'linked' && (!context.hasSelection || context.layers.length === 0)) {
            return Host.warning('Select at least one layer to link.');
        }

        var isLinkedMode = (nullMode === 'linked' || nullMode === 'parent');

        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;

        if (shiftLayers && shiftLayers.length > 1) {
            var w = Number(comp.width);
            var h = Number(comp.height);
            var createdNulls = [];
            var defaultNullName = isLinkedMode ? 'Master Null' : 'Null';

            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var nLayer = comp.layers.addNull(comp.duration);
                applySingleLayerTiming(nLayer, srcLayer);
                try { nLayer.moveBefore(srcLayer); } catch (eMove) {}
                applyCommonName(nLayer, params.name, defaultNullName);

                var is3D = (params && params.is3D !== undefined) ? Boolean(params.is3D) : Boolean(srcLayer.threeDLayer);
                var mInfo = apply2D3DMode(nLayer, is3D, 'null');

                try {
                    var srcPos = [w / 2, h / 2, 0];
                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.localToComp === 'function') {
                        var ap = Host.Core.Transforms.getAnchorPointValue(srcLayer);
                        srcPos = Host.Core.Transforms.localToComp(srcLayer, ap);
                    } else {
                        var pVal = Host.Core && Host.Core.Transforms ? Host.Core.Transforms.getPositionValue(srcLayer) : (srcLayer.transform && srcLayer.transform.position ? srcLayer.transform.position.value : [w / 2, h / 2]);
                        srcPos = [pVal[0], pVal[1], pVal.length > 2 ? pVal[2] : 0];
                    }
                    var tPos = mInfo.is3D ? [srcPos[0], srcPos[1], srcPos[2] || 0] : [srcPos[0], srcPos[1]];
                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                        Host.Core.Transforms.setPositionValueSafe(nLayer, tPos);
                    } else {
                        nLayer.property("Position").setValue(tPos);
                    }
                } catch (posErr) {}

                // Parenting: ONLY when explicitly in linked mode! Normal Null does NOT parent!
                if (isLinkedMode) {
                    try { srcLayer.parent = nLayer; } catch (eParent) {}
                }

                createdNulls.push(nLayer);
            }

            return Host.success('Created ' + createdNulls.length + ' Null layers (per selected layer).', {
                layersCount: createdNulls.length,
                perLayer: true
            });
        }

        // Auto-detect 3D from selection if not explicitly specified
        if (params && params.is3D === undefined && context.hasSelection) {
            for (var chk = 0; chk < context.layers.length; chk++) {
                if (context.layers[chk].threeDLayer) {
                    params.is3D = true;
                    break;
                }
            }
        }

        var nullLayer = comp.layers.addNull(comp.duration);
        applyLayerTiming(nullLayer, context.timing);
        var defaultNullName = (nullMode === 'linked' || nullMode === 'parent') ? 'Master Null' : 'Null';
        var finalName = applyCommonName(nullLayer, params.name, defaultNullName);
        applyInsertionOrder(nullLayer, context);
        var modeInfo = apply2D3DMode(nullLayer, params.is3D, 'null');

        // Multi-Layer Parenting: ONLY when explicitly in linked mode and layers are selected
        if (isLinkedMode && context.hasSelection && context.layers.length > 0) {
            // Position Null at average world position (logical center) of selection
            try {
                var targetNullPos = modeInfo.is3D
                    ? [context.avgWorldPos[0], context.avgWorldPos[1], context.avgWorldPos[2] || 0]
                    : [context.avgWorldPos[0], context.avgWorldPos[1]];
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                    Host.Core.Transforms.setPositionValueSafe(nullLayer, targetNullPos);
                } else {
                    nullLayer.property("Position").setValue(targetNullPos);
                }
            } catch (posErr) {}

            // Identify internal children vs root layers within selection to preserve existing parent hierarchy
            var isInternalChild = {};
            var commonExternalParent = null;
            var hasMixedParents = false;

            for (var ch = 0; ch < context.layers.length; ch++) {
                var cLyr = context.layers[ch];
                if (cLyr.parent) {
                    var parentInsideSelection = false;
                    for (var pr = 0; pr < context.layers.length; pr++) {
                        if (cLyr.parent === context.layers[pr]) {
                            parentInsideSelection = true;
                            break;
                        }
                    }
                    if (parentInsideSelection) {
                        isInternalChild[cLyr.index] = true;
                    } else {
                        // External parent
                        if (commonExternalParent === null && !hasMixedParents) {
                            commonExternalParent = cLyr.parent;
                        } else if (commonExternalParent !== cLyr.parent) {
                            hasMixedParents = true;
                            commonExternalParent = null;
                        }
                    }
                }
            }

            // If all root layers share a common external parent, safely link Null to that parent first
            if (commonExternalParent && !hasMixedParents) {
                try {
                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.parentWithoutJump === 'function') {
                        Host.Core.Transforms.parentWithoutJump(nullLayer, commonExternalParent);
                    } else {
                        nullLayer.parent = commonExternalParent;
                    }
                } catch (eExtParent) {}
            }

            var parentedCount = 0;
            var lockedSkipped = 0;

            for (var p = 0; p < context.layers.length; p++) {
                var childLayer = context.layers[p];
                if (childLayer === nullLayer) continue;
                if (childLayer.locked) {
                    lockedSkipped++;
                    continue;
                }

                // If layer is already child of another layer in this selection, preserve its hierarchy
                if (isInternalChild[childLayer.index]) {
                    parentedCount++;
                    continue;
                }

                try {
                    // Parent child layer to Null with zero visual jump
                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.parentWithoutJump === 'function') {
                        Host.Core.Transforms.parentWithoutJump(childLayer, nullLayer);
                    } else {
                        childLayer.parent = nullLayer;
                    }
                    parentedCount++;
                } catch (parentErr) {}
            }

            // Deselect children, select the new controller Null
            try {
                for (var d = 0; d < context.layers.length; d++) {
                    context.layers[d].selected = false;
                }
                nullLayer.selected = true;
            } catch (selErr) {}

            var parentMsg = (parentedCount === 1)
                ? 'Null created and linked to selected layer.'
                : ('Null created and linked to ' + parentedCount + ' selected layers.');

            if (lockedSkipped > 0) {
                parentMsg += ' (' + lockedSkipped + ' locked layer(s) skipped)';
            }

            return createResult(parentMsg, nullLayer, modeInfo.is3D, null);
        }

        return createResult('Null created at comp center.', nullLayer, modeInfo.is3D, modeInfo.note);
    }

    /**
     * Null Link: If a Null is selected and other layers are selected,
     * link the other layers to that existing Null without creating another Null.
     */
    function executeNullLink(comp, params) {
        var context = getSelectionContext(comp);
        if (!context.hasSelection || context.layers.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'Select at least one layer.'
            };
        }

        // Look for an existing Null layer in the selection
        var targetNull = null;
        var otherLayers = [];

        for (var i = 0; i < context.layers.length; i++) {
            var lyr = context.layers[i];
            if (!targetNull && lyr.nullLayer === true) {
                targetNull = lyr;
            } else {
                otherLayers.push(lyr);
            }
        }

        if (targetNull && otherLayers.length > 0) {
            // Identify internal children within otherLayers to preserve existing parent hierarchy
            var isInternalChild = {};
            for (var ch = 0; ch < otherLayers.length; ch++) {
                var cLyr = otherLayers[ch];
                if (cLyr.parent) {
                    for (var pr = 0; pr < otherLayers.length; pr++) {
                        if (cLyr.parent === otherLayers[pr]) {
                            isInternalChild[cLyr.index] = true;
                            break;
                        }
                    }
                }
            }

            var linkedCount = 0;
            var lockedSkipped = 0;

            for (var j = 0; j < otherLayers.length; j++) {
                var child = otherLayers[j];
                if (child.locked) {
                    lockedSkipped++;
                    continue;
                }
                if (isInternalChild[child.index]) {
                    linkedCount++;
                    continue;
                }
                try {
                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.parentWithoutJump === 'function') {
                        Host.Core.Transforms.parentWithoutJump(child, targetNull);
                    } else {
                        child.parent = targetNull;
                    }
                    linkedCount++;
                } catch (eLink) {}
            }

            // Deselect children, select target Null
            try {
                for (var d = 0; d < otherLayers.length; d++) {
                    otherLayers[d].selected = false;
                }
                targetNull.selected = true;
            } catch (eSel) {}

            var msg = 'Linked ' + linkedCount + (linkedCount === 1 ? ' layer' : ' layers') + ' to "' + targetNull.name + '".';
            if (lockedSkipped > 0) {
                msg += ' (' + lockedSkipped + ' locked layer(s) skipped)';
            }

            return Host.success(msg, {
                nullName: targetNull.name,
                linkedCount: linkedCount,
                reused: true
            });
        }

        // Otherwise fallback to createNull with linked mode
        params = params || {};
        params.nullMode = 'linked';
        return createNull(comp, params);
    }

    /**
     * Create Chain of Parented Nulls (1 Undo Group)
     * e.g. Count = 3 -> Null 1 -> Null 2 -> Null 3
     * Null 1 is child of Null 2, Null 2 is child of Null 3.
     */
    function executeCreateNullChain(comp, params) {
        params = params || {};
        var rawCount = params.count !== undefined ? params.count : params.nullChainCount;
        var count = parseInt(rawCount, 10);
        if (isNaN(count) || count < 1) count = 3;
        if (count > 50) count = 50;

        var context = getSelectionContext(comp);
        var baseName = (params.name && params.name.trim()) ? params.name.trim() : 'Null';
        var is3D = Boolean(params.is3D);
        if (params.is3D === undefined && context.hasSelection) {
            for (var chk = 0; chk < context.layers.length; chk++) {
                if (context.layers[chk].threeDLayer) {
                    is3D = true;
                    break;
                }
            }
        }

        var createdNulls = [];
        for (var i = 0; i < count; i++) {
            var nl = comp.layers.addNull(comp.duration);
            var reqName = (count > 1) ? (baseName + ' ' + (i + 1)) : baseName;
            nl.name = resolveSmartUniqueName(comp, reqName, reqName);
            if (is3D) {
                try { nl.threeDLayer = true; } catch (e3) {}
            }
            applyLayerTiming(nl, context.timing);

            if (context.hasSelection) {
                var pVal = is3D
                    ? [context.avgWorldPos[0], context.avgWorldPos[1], context.avgWorldPos[2] || 0]
                    : [context.avgWorldPos[0], context.avgWorldPos[1]];
                try {
                    if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                        Host.Core.Transforms.setPositionValueSafe(nl, pVal);
                    } else {
                        nl.property("Position").setValue(pVal);
                    }
                } catch (ePos) {}
            }

            createdNulls.push(nl);
        }

        // Chain parenting: createdNulls[0] -> createdNulls[1] -> ... -> createdNulls[count-1]
        for (var k = 0; k < createdNulls.length - 1; k++) {
            try {
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.parentWithoutJump === 'function') {
                    Host.Core.Transforms.parentWithoutJump(createdNulls[k], createdNulls[k + 1]);
                } else {
                    createdNulls[k].parent = createdNulls[k + 1];
                }
            } catch (ep) {}
        }

        // Position order: move before insertion target if selection existed
        if (context.hasSelection && context.insertionTarget) {
            for (var m = createdNulls.length - 1; m >= 0; m--) {
                try { createdNulls[m].moveBefore(context.insertionTarget); } catch (em) {}
            }
        }

        var resultNames = [];
        for (var rn = 0; rn < createdNulls.length; rn++) {
            resultNames.push(createdNulls[rn].name);
        }

        return Host.success('Created Null Chain of ' + count + ' parented nulls.', {
            count: count,
            is3D: is3D,
            nullNames: resultNames
        });
    }

    /**
     * Create 3D Camera + 3D Controller Null linked setup (1 Undo Group)
     */
    function createCameraNull(comp, params) {
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var compW = Number(comp.width) || 1920;
        var compH = Number(comp.height) || 1080;
        var context = getSelectionContext(comp);
        var ctrlBaseName = (params && params.nullName) ? params.nullName : 'SenseiFlow 3D Controller';

        // Check if an active camera already exists in the composition
        var existingCam = null;
        for (var c = 1; c <= comp.numLayers; c++) {
            var lyr = comp.layer(c);
            if (typeof CameraLayer !== 'undefined' && lyr instanceof CameraLayer) {
                existingCam = lyr;
                break;
            }
        }

        // Mode: Explicit camera reuse if requested
        if (params && params.reuseCamera && existingCam) {
            if (existingCam.parent && existingCam.parent.nullLayer) {
                var existingCtrl = existingCam.parent;
                try {
                    var selToClear = comp.selectedLayers;
                    for (var s = selToClear.length - 1; s >= 0; s--) {
                        try { selToClear[s].selected = false; } catch (eD) {}
                    }
                    existingCtrl.selected = true;
                } catch (eSel) {}
                return Host.success('Camera controller active (' + existingCtrl.name + ' → ' + existingCam.name + ').', {
                    camera: existingCam.name,
                    controller: existingCtrl.name,
                    reused: true
                });
            }

            var nullLayer = comp.layers.addNull(comp.duration);
            nullLayer.name = applyCommonName(nullLayer, ctrlBaseName, 'SenseiFlow 3D Controller');
            nullLayer.threeDLayer = true;
            nullLayer.label = 13;
            applyLayerTiming(nullLayer, context.timing);

            var targetPos = [compW / 2, compH / 2, 0];
            try {
                var poiProp = existingCam.property("ADBE Point of Interest") || (existingCam.transform && existingCam.transform.pointOfInterest);
                if (poiProp) targetPos = poiProp.value;
                else targetPos = existingCam.position.value;
            } catch (ePoi) {}

            nullLayer.property("Position").setValue(targetPos);
            try {
                if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.parentWithoutJump === 'function') {
                    Host.Core.Transforms.parentWithoutJump(existingCam, nullLayer);
                } else {
                    existingCam.parent = nullLayer;
                }
            } catch (eP) {}

            applyInsertionOrder(nullLayer, { hasSelection: true, insertionTarget: existingCam });
            return Host.success('Attached 3D Controller (' + nullLayer.name + ') to existing camera (' + existingCam.name + ').', {
                camera: existingCam.name,
                controller: nullLayer.name,
                reused: true
            });
        }

        // Default: Create BOTH fresh Camera + 3D Controller Null
        var camName = (params && params.camName) ? String(params.camName) : 'Sensei Camera';
        var camLayer = comp.layers.addCamera(camName, [compW / 2, compH / 2]);
        if (!camLayer) return Host.error('Failed to create Camera layer.');
        camLayer.label = 10;
        applyLayerTiming(camLayer, context.timing);

        var nullLayer = comp.layers.addNull(comp.duration);
        if (!nullLayer) {
            try { camLayer.remove(); } catch (e) {}
            return Host.error('Failed to create Controller Null.');
        }
        nullLayer.name = applyCommonName(nullLayer, ctrlBaseName, 'SenseiFlow 3D Controller');
        nullLayer.threeDLayer = true;
        nullLayer.label = 13;
        applyLayerTiming(nullLayer, context.timing);

        var nullTargetZ = 0;
        var nullPos = [compW / 2, compH / 2, nullTargetZ];
        try {
            if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                Host.Core.Transforms.setPositionValueSafe(nullLayer, nullPos);
            } else {
                nullLayer.property("Position").setValue(nullPos);
            }
        } catch (ePosN) {}

        var nativeZoom = (compW * (50 / 36));
        try {
            var zp = camLayer.property("ADBE Camera Options Group")
                ? camLayer.property("ADBE Camera Options Group").property("ADBE Camera Zoom")
                : (camLayer.cameraOption ? camLayer.cameraOption.zoom : null);
            if (!zp) zp = camLayer.property("Camera Options") ? camLayer.property("Camera Options").property("Zoom") : null;
            if (zp && typeof zp.value === 'number' && zp.value > 0) {
                nativeZoom = zp.value;
            }
        } catch (eZ) {}

        // Inspect composition for 3D scene bounds to prevent negative Z clipping
        var sceneMinZ = 0;
        var has3DSceneBounds = false;
        try {
            for (var sc = 1; sc <= comp.numLayers; sc++) {
                var scL = comp.layer(sc);
                if (scL && scL.threeDLayer && scL.enabled && !scL.nullLayer) {
                    var scZ = 0;
                    if (scL.property("Position")) {
                        var pV = scL.property("Position").value;
                        if (pV && pV.length > 2) scZ = pV[2];
                    }
                    if (scZ < sceneMinZ) {
                        sceneMinZ = scZ;
                        has3DSceneBounds = true;
                    }
                }
            }
        } catch (eSc) {}

        var camDistance = nativeZoom;
        if (has3DSceneBounds && sceneMinZ < nullTargetZ) {
            camDistance = (nullTargetZ - sceneMinZ) + nativeZoom;
        }

        var camPos = [compW / 2, compH / 2, nullTargetZ - camDistance];
        try {
            if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                Host.Core.Transforms.setPositionValueSafe(camLayer, camPos);
            } else {
                camLayer.property("Position").setValue(camPos);
            }
        } catch (ePosC) {}

        var poiProp = camLayer.property("ADBE Point of Interest") || (camLayer.transform && camLayer.transform.pointOfInterest);
        if (poiProp) {
            try { poiProp.setValue([compW / 2, compH / 2, nullTargetZ]); } catch (ePoi) {}
        }

        try {
            camLayer.parent = nullLayer;
            if (Host.Core && Host.Core.Transforms && typeof Host.Core.Transforms.setPositionValueSafe === 'function') {
                Host.Core.Transforms.setPositionValueSafe(camLayer, [0, 0, -camDistance]);
            } else {
                camLayer.property("Position").setValue([0, 0, -camDistance]);
            }
            if (poiProp) {
                try { poiProp.setValue([0, 0, 0]); } catch (ePoi2) {}
            }
        } catch (linkErr) {
            try { camLayer.parent = nullLayer; } catch (eP) {}
        }

        try {
            if (typeof camLayer.moveToBeginning === 'function') {
                camLayer.moveToBeginning();
            } else if (comp.numLayers > 1 && camLayer.index !== 1) {
                camLayer.moveBefore(comp.layer(1));
            }
            nullLayer.moveAfter(camLayer);
        } catch (eStack) {
            try { camLayer.moveBefore(nullLayer); } catch (e) {}
        }

        try {
            var curSel = comp.selectedLayers;
            for (var d = curSel.length - 1; d >= 0; d--) {
                try { curSel[d].selected = false; } catch (eDes) {}
            }
            nullLayer.selected = true;
        } catch (eSel) {}

        return Host.success('Created "' + camLayer.name + '" and linked to controller "' + nullLayer.name + '".', {
            camera: camLayer.name,
            controller: nullLayer.name,
            cameraCreated: true,
            cameraReused: false,
            nullCreated: true,
            parentLinked: (camLayer.parent === nullLayer),
            cameraIndex: camLayer.index,
            controllerIndex: nullLayer.index
        });
    }

    /**
     * Quick 3D: Convert selected layers to 3D, create Camera + 3D Null Controller (1 Undo Group)
     */
    function executeQuick3D(comp, params) {
        params = params || {};
        if (!params.nullName) {
            params.nullName = 'SenseiFlow 3D Controller';
        }
        var selected = comp.selectedLayers;
        var convertedCount = 0;
        var already3DCount = 0;

        if (selected && selected.length > 0) {
            for (var i = 0; i < selected.length; i++) {
                var lyr = selected[i];
                if (!lyr.threeDLayer) {
                    try {
                        lyr.threeDLayer = true;
                        convertedCount++;
                    } catch (e) {}
                } else {
                    already3DCount++;
                }
            }
        }

        var camRes = createCameraNull(comp, params);

        var msg = (convertedCount > 0)
            ? ('Quick 3D: ' + convertedCount + ' layer(s) converted to 3D with Camera + Null setup.')
            : (already3DCount > 0 ? ('Quick 3D: ' + already3DCount + ' 3D layer(s) linked to Camera setup.') : 'Quick 3D: Camera + Null 3D setup created.');

        return Host.success(msg, {
            convertedCount: convertedCount,
            already3DCount: already3DCount,
            cameraResult: camRes ? camRes.data : null
        });
    }

    /**
     * 4. Create Camera Layer
     * Supports normal combined creation and Shift+Click per-layer creation.
     */
    function createCamera(comp, params) {
        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;
        var compW = Number(comp.width);
        var compH = Number(comp.height);

        if (shiftLayers && shiftLayers.length > 1) {
            var createdCams = [];
            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var cam = comp.layers.addCamera('Camera', [compW / 2, compH / 2]);
                applySingleLayerTiming(cam, srcLayer);
                try { cam.moveBefore(srcLayer); } catch (eMove) {}
                applyCommonName(cam, params.name, 'Camera');
                createdCams.push(cam);
            }
            return Host.success('Created ' + createdCams.length + ' Camera layers (per selected layer).', {
                layersCount: createdCams.length,
                perLayer: true
            });
        }

        var context = getSelectionContext(comp);
        var layer = comp.layers.addCamera('Camera', [compW / 2, compH / 2]);
        applyLayerTiming(layer, context.timing);
        var finalName = applyCommonName(layer, params.name, 'Camera');
        applyInsertionOrder(layer, context);

        var note = (params && params.is3D === false) ? 'Camera layers are 3D.' : null;
        var msg = 'Camera created.';
        if (note) msg += ' (' + note + ')';

        return createResult(msg, layer, true, note);
    }

    /**
     * Helper to apply sensible default properties to newly created Light layers
     */
    function applyLightDefaults(layer, lightEnum, params) {
        try {
            var lightOpts = layer.property('ADBE Light Options Group');
            if (lightOpts) {
                var intensityProp = lightOpts.property('ADBE Light Intensity');
                if (intensityProp) {
                    if (lightEnum === LightType.AMBIENT) {
                        intensityProp.setValue(50);
                    } else {
                        intensityProp.setValue(100);
                    }
                }
                if (lightEnum === LightType.SPOT) {
                    var coneProp = lightOpts.property('ADBE Light Cone Angle');
                    if (coneProp) coneProp.setValue(90);
                    var featherProp = lightOpts.property('ADBE Light Cone Feather');
                    if (featherProp) featherProp.setValue(50);
                }
            }
        } catch (eOpts) {}
    }

    /**
     * 5. Create Light Layer
     * Supports Parallel, Spot, Point, and Ambient light types.
     * Supports normal combined creation and Shift+Click per-layer creation.
     */
    function createLight(comp, params) {
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        params = params || {};
        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;
        var compW = Number(comp.width) || 1920;
        var compH = Number(comp.height) || 1080;

        var rawType = String(params.lightType || params.type || 'point').toLowerCase().replace(/[\s\-_]/g, '');
        var lightEnum = LightType.POINT;
        var lightTypeName = 'Point';

        if (rawType === 'parallel') {
            lightEnum = LightType.PARALLEL;
            lightTypeName = 'Parallel';
        } else if (rawType === 'spot') {
            lightEnum = LightType.SPOT;
            lightTypeName = 'Spot';
        } else if (rawType === 'ambient') {
            lightEnum = LightType.AMBIENT;
            lightTypeName = 'Ambient';
        } else {
            lightEnum = LightType.POINT;
            lightTypeName = 'Point';
        }

        var baseDefault = lightTypeName + ' Light';

        if (shiftLayers && shiftLayers.length > 1) {
            var createdLights = [];
            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var light = comp.layers.addLight(baseDefault, [compW / 2, compH / 2]);
                try {
                    light.lightType = lightEnum;
                } catch (eType) {}
                applyLightDefaults(light, lightEnum, params);
                applySingleLayerTiming(light, srcLayer);
                try { light.moveBefore(srcLayer); } catch (eMove) {}
                applyCommonName(light, params.name, baseDefault);
                createdLights.push(light);
            }
            return Host.success('Created ' + createdLights.length + ' ' + lightTypeName + ' Light layers (per selected layer).', {
                layersCount: createdLights.length,
                perLayer: true
            });
        }

        var context = getSelectionContext(comp);
        var layer = null;
        try {
            layer = comp.layers.addLight(baseDefault, [compW / 2, compH / 2]);
            try {
                layer.lightType = lightEnum;
            } catch (eType) {}
            applyLightDefaults(layer, lightEnum, params);
            applyLayerTiming(layer, context.timing);
            var finalName = applyCommonName(layer, params.name, baseDefault);
            applyInsertionOrder(layer, context);
        } catch (eLight) {
            if (layer) {
                try { layer.remove(); } catch (eRem) {}
            }
            return Host.error('Failed to create ' + lightTypeName + ' Light: ' + eLight.message);
        }

        var note = (params && params.is3D === false) ? 'Light layers are 3D.' : null;
        var msg = lightTypeName + ' Light created.';
        if (note) msg += ' (' + note + ')';

        return createResult(msg, layer, true, note);
    }

    /**
     * Helper to populate vector geometry into a shape layer.
     * Supports: Line, Triangle (closed 3-point path), Square, Rectangle, Circle, etc.
     */
    function populateShapeGeometry(layer, shapeType, readableShape, rgb4) {
        try {
            var rootVectors = layer.property('ADBE Root Vectors Group') || layer.property('Contents');
            if (rootVectors) {
                var shapeGroup = rootVectors.addProperty('ADBE Vector Group');
                if (shapeGroup) {
                    shapeGroup.name = readableShape;
                    var groupContents = shapeGroup.property('ADBE Vectors Group') || shapeGroup.property('Contents');
                    if (groupContents) {
                        if (shapeType === 'line') {
                            // Adobe After Effects match name for vector path container is 'ADBE Vector Shape - Group'
                            // (Using 'ADBE Vector Shape - Path' causes null reference / fatal AE crash)
                            var linePathGroup = groupContents.addProperty('ADBE Vector Shape - Group');
                            if (linePathGroup) {
                                linePathGroup.name = 'Line Path';
                                var linePathProp = linePathGroup.property('ADBE Vector Shape') || linePathGroup.property('Path');
                                if (linePathProp && typeof Shape !== 'undefined') {
                                    var lineObj = new Shape();
                                    lineObj.vertices = [[-150, 0], [150, 0]];
                                    lineObj.inTangents = [[0, 0], [0, 0]];
                                    lineObj.outTangents = [[0, 0], [0, 0]];
                                    lineObj.closed = false;
                                    try { linePathProp.setValue(lineObj); } catch (eLineVal) {}
                                }
                            }
                            var lstrokeItem = groupContents.addProperty('ADBE Vector Graphic - Stroke');
                            if (lstrokeItem) {
                                try { lstrokeItem.property('ADBE Vector Stroke Color').setValue(rgb4); } catch (eCol) {}
                                try { lstrokeItem.property('ADBE Vector Stroke Width').setValue(4); } catch (eWid) {}
                            }
                            // Note: No fill added for Line to ensure pure editable stroke
                        } else if (shapeType === 'triangle' || shapeType === 'tri') {
                            // Valid closed three-point vector path
                            var triPathGroup = groupContents.addProperty('ADBE Vector Shape - Group');
                            if (triPathGroup) {
                                triPathGroup.name = 'Triangle Path';
                                var triPathProp = triPathGroup.property('ADBE Vector Shape') || triPathGroup.property('Path');
                                if (triPathProp && typeof Shape !== 'undefined') {
                                    var triObj = new Shape();
                                    triObj.vertices = [[0, -100], [86.6, 50], [-86.6, 50]];
                                    triObj.inTangents = [[0, 0], [0, 0], [0, 0]];
                                    triObj.outTangents = [[0, 0], [0, 0], [0, 0]];
                                    triObj.closed = true;
                                    try { triPathProp.setValue(triObj); } catch (eTriVal) {}
                                }
                            }
                            var tfillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (tfillItem) {
                                try { tfillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'square') {
                            // Valid closed square geometry (equal width & height)
                            var sqItem = groupContents.addProperty('ADBE Vector Shape - Rect');
                            if (sqItem) {
                                try { sqItem.property('ADBE Vector Rect Size').setValue([200, 200]); } catch (e) {}
                                try { sqItem.property('ADBE Vector Rect Roundness').setValue(0); } catch (e) {}
                            }
                            var sqfillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (sqfillItem) {
                                try { sqfillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'rect' || shapeType === 'rectangle') {
                            // Valid closed rectangle geometry
                            var rectItem = groupContents.addProperty('ADBE Vector Shape - Rect');
                            if (rectItem) {
                                try { rectItem.property('ADBE Vector Rect Size').setValue([300, 200]); } catch (e) {}
                                try { rectItem.property('ADBE Vector Rect Roundness').setValue(0); } catch (e) {}
                            }
                            var fillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (fillItem) {
                                try { fillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'circle') {
                            // Reliable native After Effects Ellipse shape
                            var circItem = groupContents.addProperty('ADBE Vector Shape - Ellipse');
                            if (circItem) {
                                try { circItem.property('ADBE Vector Ellipse Size').setValue([250, 250]); } catch (e) {}
                            }
                            var cfillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (cfillItem) {
                                try { cfillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'ellipse') {
                            var elItem = groupContents.addProperty('ADBE Vector Shape - Ellipse');
                            if (elItem) {
                                try { elItem.property('ADBE Vector Ellipse Size').setValue([350, 200]); } catch (e) {}
                            }
                            var efillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (efillItem) {
                                try { efillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'roundrect' || shapeType === 'roundedrect' || shapeType === 'roundedrectangle') {
                            var rrectItem = groupContents.addProperty('ADBE Vector Shape - Rect');
                            if (rrectItem) {
                                try { rrectItem.property('ADBE Vector Rect Size').setValue([300, 200]); } catch (e) {}
                                try { rrectItem.property('ADBE Vector Rect Roundness').setValue(30); } catch (e) {}
                            }
                            var rfillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (rfillItem) {
                                try { rfillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'star') {
                            var starItem = groupContents.addProperty('ADBE Vector Shape - Star');
                            if (starItem) {
                                try { starItem.property('ADBE Vector Polystar Type').setValue(1); } catch (e) {}
                                try { starItem.property('ADBE Vector Polystar Points').setValue(5); } catch (e) {}
                                try { starItem.property('ADBE Vector Polystar Outer Rad').setValue(150); } catch (e) {}
                                try { starItem.property('ADBE Vector Polystar Inner Rad').setValue(75); } catch (e) {}
                            }
                            var sfillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (sfillItem) {
                                try { sfillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'polygon' || shapeType === 'poly') {
                            var polyItem = groupContents.addProperty('ADBE Vector Shape - Star');
                            if (polyItem) {
                                try { polyItem.property('ADBE Vector Polystar Type').setValue(2); } catch (e) {}
                                try { polyItem.property('ADBE Vector Polystar Points').setValue(6); } catch (e) {}
                                try { polyItem.property('ADBE Vector Polystar Outer Rad').setValue(150); } catch (e) {}
                            }
                            var pfillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (pfillItem) {
                                try { pfillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        } else if (shapeType === 'arrow') {
                            var arrowPathGroup = groupContents.addProperty('ADBE Vector Shape - Group');
                            if (arrowPathGroup) {
                                arrowPathGroup.name = 'Arrow Path';
                                var arrowPathProp = arrowPathGroup.property('ADBE Vector Shape') || arrowPathGroup.property('Path');
                                if (arrowPathProp && typeof Shape !== 'undefined') {
                                    var arrowObj = new Shape();
                                    arrowObj.vertices = [
                                        [-150, -15],
                                        [50, -15],
                                        [50, -50],
                                        [150, 0],
                                        [50, 50],
                                        [50, 15],
                                        [-150, 15]
                                    ];
                                    arrowObj.inTangents = [[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]];
                                    arrowObj.outTangents = [[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]];
                                    arrowObj.closed = true;
                                    try { arrowPathProp.setValue(arrowObj); } catch (e) {}
                                }
                            }
                            var afillItem = groupContents.addProperty('ADBE Vector Graphic - Fill');
                            if (afillItem) {
                                try { afillItem.property('ADBE Vector Fill Color').setValue(rgb4); } catch (e) {}
                            }
                        }
                    }
                }
            }
        } catch (geomErr) {}
    }

    /**
     * 6. Create Shape Layer (Procedural AE Vector Geometry)
     * Supports: Line, Triangle, Square, Rectangle, Circle (plus backward-compatible presets)
     * Supports normal combined creation and Shift+Click per-layer creation.
     */
    function createShapeLayer(comp, params) {
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        params = params || {};
        var shapeType = String(params.shapeType || params.shape || 'rectangle').toLowerCase().replace(/[\s\-_]/g, '');
        var rawHex = (params && params.color) ? params.color : '#8B5CF6';
        var rgb = hexToNormalizedRGB(rawHex) || [0.545, 0.361, 0.965];
        var rgb4 = [rgb[0], rgb[1], rgb[2], 1.0];

        var shapeNameMap = {
            'line': 'Line',
            'triangle': 'Triangle',
            'tri': 'Triangle',
            'square': 'Square',
            'rect': 'Rectangle',
            'rectangle': 'Rectangle',
            'circle': 'Circle',
            'ellipse': 'Circle',
            'roundrect': 'Rounded Rectangle',
            'roundedrect': 'Rounded Rectangle',
            'roundedrectangle': 'Rounded Rectangle',
            'star': 'Star',
            'polygon': 'Polygon',
            'poly': 'Polygon',
            'arrow': 'Arrow'
        };

        var readableShape = shapeNameMap[shapeType] || 'Shape';
        var baseDefault = readableShape + ' Layer';

        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;

        if (shiftLayers && shiftLayers.length > 1) {
            var createdShapes = [];
            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var sLayer = comp.layers.addShape();
                applySingleLayerTiming(sLayer, srcLayer);
                try { sLayer.moveBefore(srcLayer); } catch (eMove) {}
                applyCommonName(sLayer, params.name, baseDefault);
                apply2D3DMode(sLayer, params.is3D, 'shape');
                populateShapeGeometry(sLayer, shapeType, readableShape, rgb4);
                createdShapes.push(sLayer);
            }
            return Host.success('Created ' + createdShapes.length + ' ' + readableShape + ' Shape layers (per selected layer).', {
                layersCount: createdShapes.length,
                perLayer: true
            });
        }

        var context = getSelectionContext(comp);
        var layer = null;
        try {
            layer = comp.layers.addShape();
            applyLayerTiming(layer, context.timing);
            var finalName = applyCommonName(layer, params.name, baseDefault);
            applyInsertionOrder(layer, context);
            var modeInfo = apply2D3DMode(layer, params.is3D, 'shape');
            populateShapeGeometry(layer, shapeType, readableShape, rgb4);
        } catch (eShape) {
            if (layer) {
                try { layer.remove(); } catch (eRem) {}
            }
            return Host.error('Failed to create Shape Layer: ' + eShape.message);
        }

        var msg = readableShape + ' Shape Layer created (' + rawHex + ').';
        if (modeInfo.note) msg += ' (' + modeInfo.note + ')';

        return createResult(msg, layer, modeInfo.is3D, modeInfo.note);
    }

    /**
     * 7. Create Text Layer
     * Supports normal combined creation and Shift+Click per-layer creation.
     */
    function createTextLayer(comp, params) {
        var initialText = (params && params.text) ? String(params.text) : 'SenseiFlow';
        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;

        if (shiftLayers && shiftLayers.length > 1) {
            var createdTexts = [];
            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var tLayer = comp.layers.addText(initialText);
                if (params && params.color) {
                    try {
                        var rgb = hexToNormalizedRGB(params.color);
                        if (rgb && tLayer.property('Source Text')) {
                            var textProp = tLayer.property('Source Text');
                            var textDoc = textProp.value;
                            textDoc.fillColor = rgb;
                            textDoc.applyFill = true;
                            textProp.setValue(textDoc);
                        }
                    } catch (colErr) {}
                }
                applySingleLayerTiming(tLayer, srcLayer);
                try { tLayer.moveBefore(srcLayer); } catch (eMove) {}
                applyCommonName(tLayer, params.name, initialText);
                apply2D3DMode(tLayer, params.is3D, 'text');
                createdTexts.push(tLayer);
            }
            return Host.success('Created ' + createdTexts.length + ' Text layers (per selected layer).', {
                layersCount: createdTexts.length,
                perLayer: true
            });
        }

        var context = getSelectionContext(comp);
        var layer = comp.layers.addText(initialText);

        // Apply global color to Text layer fill if provided
        if (params && params.color) {
            try {
                var rgb = hexToNormalizedRGB(params.color);
                if (rgb && layer.property('Source Text')) {
                    var textProp = layer.property('Source Text');
                    var textDoc = textProp.value;
                    textDoc.fillColor = rgb;
                    textDoc.applyFill = true;
                    textProp.setValue(textDoc);
                }
            } catch (colErr) {}
        }

        applyLayerTiming(layer, context.timing);
        var finalName = applyCommonName(layer, params.name, initialText);
        applyInsertionOrder(layer, context);
        var modeInfo = apply2D3DMode(layer, params.is3D, 'text');

        var msg = 'Text Layer created.';
        if (modeInfo.note) msg += ' (' + modeInfo.note + ')';

        return createResult(msg, layer, modeInfo.is3D, modeInfo.note);
    }

    /**
     * Helper to apply Text FX stack (Glow, Drop Shadow, Blur)
     */
    function applyTextEffects(layer) {
        var appliedEffects = [];
        var effectsGroup = layer.property('ADBE Effect Parade') || layer.property('Effects');

        if (effectsGroup) {
            // 1. Glow: Try Deep Glow, then AE Native Glow
            var glowAdded = false;
            try {
                var dg = effectsGroup.addProperty('RG Deep Glow');
                if (dg) {
                    appliedEffects.push('Deep Glow');
                    glowAdded = true;
                }
            } catch (e1) {}

            if (!glowAdded) {
                try {
                    var dg2 = effectsGroup.addProperty('Deep Glow');
                    if (dg2) {
                        appliedEffects.push('Deep Glow');
                        glowAdded = true;
                    }
                } catch (e2) {}
            }

            if (!glowAdded) {
                try {
                    var gloNative = effectsGroup.addProperty('ADBE Glo2');
                    if (gloNative) {
                        appliedEffects.push('Glow');
                        try {
                            var radProp = gloNative.property('ADBE Glo2-0003') || gloNative.property('Glow Radius');
                            if (radProp) radProp.setValue(50);
                            var intProp = gloNative.property('ADBE Glo2-0004') || gloNative.property('Glow Intensity');
                            if (intProp) intProp.setValue(1.5);
                        } catch (eg) {}
                        glowAdded = true;
                    }
                } catch (e3) {}
            }

            // 2. Drop Shadow
            try {
                var ds = effectsGroup.addProperty('ADBE Drop Shadow');
                if (ds) {
                    appliedEffects.push('Drop Shadow');
                    try {
                        var opProp = ds.property('ADBE Drop Shadow-0002') || ds.property('Opacity');
                        if (opProp) opProp.setValue(60);
                        var distProp = ds.property('ADBE Drop Shadow-0004') || ds.property('Distance');
                        if (distProp) distProp.setValue(15);
                        var softProp = ds.property('ADBE Drop Shadow-0005') || ds.property('Softness');
                        if (softProp) softProp.setValue(20);
                    } catch (eds) {}
                }
            } catch (e4) {}

            // 3. Fast / Gaussian Blur
            var blurAdded = false;
            try {
                var gb = effectsGroup.addProperty('ADBE Gaussian Blur 2');
                if (gb) {
                    appliedEffects.push('Gaussian Blur');
                    try {
                        var blrProp = gb.property('ADBE Gaussian Blur 2-0001') || gb.property('Blurriness');
                        if (blrProp) blrProp.setValue(0);
                    } catch (eb1) {}
                    blurAdded = true;
                }
            } catch (e5) {}

            if (!blurAdded) {
                try {
                    var fb = effectsGroup.addProperty('ADBE Fast Blur') || effectsGroup.addProperty('ADBE Fast Blur-0001');
                    if (fb) {
                        appliedEffects.push('Fast Blur');
                        blurAdded = true;
                    }
                } catch (e6) {}
            }
        }
        return appliedEffects;
    }

    /**
     * 8. Create Text + FX Layer
     * Inspects installed effects (Deep Glow -> fallback ADBE Glo2, ADBE Drop Shadow, Blur)
     * with graceful handling if any effect is missing.
     * Supports normal combined creation and Shift+Click per-layer creation.
     */
    function createTextEffectLayer(comp, params) {
        params = params || {};
        var initialText = (params && params.text) ? String(params.text) : 'SenseiFlow';
        var rawHex = (params && params.color) ? params.color : '#8B5CF6';

        var isShiftMode = Boolean(params && params.shiftKey);
        var shiftLayers = isShiftMode ? getSourceLayersForShift(comp) : null;

        if (shiftLayers && shiftLayers.length > 1) {
            var createdFxTexts = [];
            for (var si = 0; si < shiftLayers.length; si++) {
                var srcLayer = shiftLayers[si];
                var tLayer = comp.layers.addText(initialText);
                try {
                    var rgb = hexToNormalizedRGB(rawHex);
                    if (rgb && tLayer.property('Source Text')) {
                        var textProp = tLayer.property('Source Text');
                        var textDoc = textProp.value;
                        textDoc.fillColor = rgb;
                        textDoc.applyFill = true;
                        textProp.setValue(textDoc);
                    }
                } catch (colErr) {}
                applySingleLayerTiming(tLayer, srcLayer);
                try { tLayer.moveBefore(srcLayer); } catch (eMove) {}
                applyCommonName(tLayer, params.name, initialText + ' FX');
                apply2D3DMode(tLayer, params.is3D, 'text');
                applyTextEffects(tLayer);
                createdFxTexts.push(tLayer);
            }
            return Host.success('Created ' + createdFxTexts.length + ' Text + FX layers (per selected layer).', {
                layersCount: createdFxTexts.length,
                perLayer: true
            });
        }

        var context = getSelectionContext(comp);
        var layer = comp.layers.addText(initialText);

        // Apply global color
        try {
            var rgb = hexToNormalizedRGB(rawHex);
            if (rgb && layer.property('Source Text')) {
                var textProp = layer.property('Source Text');
                var textDoc = textProp.value;
                textDoc.fillColor = rgb;
                textDoc.applyFill = true;
                textProp.setValue(textDoc);
            }
        } catch (colErr) {}

        applyLayerTiming(layer, context.timing);
        var finalName = applyCommonName(layer, params.name, initialText + ' FX');
        applyInsertionOrder(layer, context);
        var modeInfo = apply2D3DMode(layer, params.is3D, 'text');

        var appliedEffects = applyTextEffects(layer);
        var fxSummary = appliedEffects.length > 0 ? (' + FX: ' + appliedEffects.join(', ')) : ' (No FX installed)';
        var msg = 'Text Layer created' + fxSummary + '.';
        if (modeInfo.note) msg += ' (' + modeInfo.note + ')';

        return createResult(msg, layer, modeInfo.is3D, modeInfo.note);
    }

    /**
     * Main Quick Layers router handler
     */
    function handleAction(action, params) {
        if (action === 'ping') {
            return Host.success('Quick Layers router ready.', { feature: 'quickLayers', status: 'ready' });
        }

        var compCheck = Host.Core.Validation.requireActiveComp();
        if (!compCheck.valid) {
            return Host.error('Open a composition first.');
        }

        var comp = compCheck.comp;
        params = params || {};

        var a = String(action || params.action || '').toLowerCase().replace(/[\s\-_]/g, '');

        var undoNames = {
            'createadjustment': 'SenseyFlow - Create Adjustment Layer',
            'adjustment': 'SenseyFlow - Create Adjustment Layer',
            'pickcolor': 'SenseyFlow - Pick Color',
            'picklayercolor': 'SenseyFlow - Pick Color',
            'createsolid': 'SenseyFlow - Create Solid',
            'solid': 'SenseyFlow - Create Solid',
            'createnull': 'SenseyFlow - Create Null',
            'null': 'SenseyFlow - Create Null',
            'nulllink': 'SenseyFlow - Create Null',
            'createnulllink': 'SenseyFlow - Create Null',
            'linktonull': 'SenseyFlow - Create Null',
            'nullchain': 'SenseyFlow - Null Chain',
            'createnullchain': 'SenseyFlow - Null Chain',
            'createcamera': 'SenseyFlow - Create Camera',
            'camera': 'SenseyFlow - Create Camera',
            'createlight': 'SenseyFlow - Create Light',
            'light': 'SenseyFlow - Create Light',
            'createshape': 'SenseyFlow - Create Shape Layer',
            'shape': 'SenseyFlow - Create Shape Layer',
            'createtext': 'SenseyFlow - Create Text Layer',
            'text': 'SenseyFlow - Create Text Layer',
            'createtextfx': 'SenseyFlow - Text + FX',
            'textfx': 'SenseyFlow - Text + FX',
            'text+fx': 'SenseyFlow - Text + FX',
            'cameranull': 'SenseyFlow - Camera + Null',
            'createcameranull': 'SenseyFlow - Camera + Null',
            'camnull': 'SenseyFlow - Camera + Null',
            'quick3d': 'SenseyFlow - Quick 3D',
            'quick3dsetup': 'SenseyFlow - Quick 3D'
        };

        var undoTitle = undoNames[a] || 'SenseyFlow - Create Layer';

        return Host.Core.Helpers.withUndo(undoTitle, function () {
            switch (a) {
                case 'pickcolor':
                case 'picklayercolor':
                    return executePickColor(params);

                case 'createadjustment':
                case 'adjustment':
                    return createAdjustmentLayer(comp, params);

                case 'createsolid':
                case 'solid':
                    return createSolid(comp, params);

                case 'createnull':
                case 'null':
                    return createNull(comp, params);

                case 'nulllink':
                case 'createnulllink':
                case 'linktonull':
                    return executeNullLink(comp, params);

                case 'nullchain':
                case 'createnullchain':
                    return executeCreateNullChain(comp, params);

                case 'cameranull':
                case 'createcameranull':
                case 'camnull':
                    return createCameraNull(comp, params);

                case 'quick3d':
                case 'quick3dsetup':
                    return executeQuick3D(comp, params);

                case 'createcamera':
                case 'camera':
                    return createCamera(comp, params);

                case 'createlight':
                case 'light':
                    return createLight(comp, params);

                case 'createshape':
                case 'shape':
                    return createShapeLayer(comp, params);

                case 'createtext':
                case 'text':
                    return createTextLayer(comp, params);

                case 'createtextfx':
                case 'textfx':
                case 'text+fx':
                    return createTextEffectLayer(comp, params);

                default:
                    return Host.error('Unknown Quick Layer action: ' + action, 'ACTION_NOT_FOUND');
            }
        });
    }

    Host.registerFeature('quickLayers', handleAction);
})($.global);
