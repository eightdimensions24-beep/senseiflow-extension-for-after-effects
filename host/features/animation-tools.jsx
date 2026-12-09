/**
 * SenseyFlow Feature Router - Animation Tools, Number Counter, Trim Paths & Bounce Engine
 * @module SenseyFlowHost.Features.AnimationTools
 * 
 * STEP 8: Routes animation.copy to KeyframeTools.copyLayerAnimation.
 * STEP 10: Full Inertial Bounce Physics Engine (Soft, Normal, Strong, Fast, Heavy).
 * STEP 11: Comprehensive Animation Tools:
 * - Number Counter (Real text layer, Slider Control keyframes, formatted expression)
 * - Trim Paths Tools (Add Trim Paths, Set Start/End/Offset, Draw On/Off/Reveal/Hide presets)
 * - Enhanced Copy Layer Animation (Position toggle, alignment modes, expression guards)
 * - Animation Utilities (Hold First Frame, Hold Last Frame, Loop Animation, Clear Animation)
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Features = Host.Features || {};

    // Bounce presets parameters with distinct physical dynamics
    var BOUNCE_PRESETS = {
        'soft': { freq: 2.0, decay: 8.5, amp: 0.04, dur: 2.0, name: 'Soft Bounce' },
        'normal': { freq: 3.0, decay: 5.0, amp: 0.08, dur: 2.0, name: 'Normal Bounce' },
        'strong': { freq: 3.5, decay: 4.0, amp: 0.15, dur: 2.2, name: 'Strong Bounce' },
        'fast': { freq: 5.5, decay: 7.5, amp: 0.06, dur: 1.2, name: 'Fast Bounce' },
        'heavy': { freq: 1.8, decay: 2.8, amp: 0.20, dur: 3.2, name: 'Heavy Bounce' }
    };

    // ==========================================
    // 1. NUMBER COUNTER IMPLEMENTATION
    // ==========================================

    /**
     * Create an animated Number Counter on a text layer with Slider Control keyframes
     * and a formatted source text expression.
     */
    function executeCreateNumberCounter(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var rawStart = (typeof params.start === 'string') ? params.start.replace(/,/g, '').replace(/^\s+|\s+$/g, '') : params.start;
        var rawEnd = (typeof params.end === 'string') ? params.end.replace(/,/g, '').replace(/^\s+|\s+$/g, '') : params.end;
        var startVal = Number(rawStart !== undefined ? rawStart : 0);
        var endVal = Number(rawEnd !== undefined ? rawEnd : 100);
        var duration = Number(params.duration !== undefined ? params.duration : 2.0);
        var decimals = parseInt(params.decimals !== undefined ? params.decimals : 0, 10);
        var prefix = String(params.prefix || '');
        var suffix = String(params.suffix || '');
        var useCommas = Boolean(params.commas);
        var leadingZeros = parseInt(params.leadingZeros !== undefined ? params.leadingZeros : 0, 10);
        var useSelected = (params.useSelected !== false);

        if (isNaN(startVal)) startVal = 0;
        if (isNaN(endVal)) endVal = 100;
        if (isNaN(duration) || duration <= 0) duration = 2.0;
        if (isNaN(decimals) || decimals < 0) decimals = 0;
        if (isNaN(leadingZeros) || leadingZeros < 0) leadingZeros = 0;

        var targetLayer = null;
        var isNewLayer = false;

        app.beginUndoGroup('SenseyFlow - Create Number Counter');
        try {
            // Check if user selected an existing unlocked text layer
            if (useSelected && comp.selectedLayers && comp.selectedLayers.length > 0) {
                var sel = comp.selectedLayers[0];
                if (!sel.locked && (sel instanceof TextLayer || sel.property('Source Text') !== null)) {
                    targetLayer = sel;
                }
            }

            // If no text layer selected, create a new one
            if (!targetLayer) {
                targetLayer = comp.layers.addText('0');
                targetLayer.name = 'Number Counter';
                isNewLayer = true;
            }

            // Find or add Slider Control effect
            var effects = targetLayer.property('ADBE Effect Parade') || targetLayer.property('Effects');
            var sliderEffect = null;

            if (effects) {
                for (var e = 1; e <= effects.numProperties; e++) {
                    var eff = effects.property(e);
                    if (eff && eff.name === 'Counter Value') {
                        sliderEffect = eff;
                        break;
                    }
                }
                if (!sliderEffect) {
                    sliderEffect = effects.addProperty('ADBE Slider Control');
                    sliderEffect.name = 'Counter Value';
                }
            }

            if (!sliderEffect) {
                return Host.error('Could not create Slider Control effect on text layer.');
            }

            var sliderProp = sliderEffect.property('ADBE Slider Control-0001') || sliderEffect.property('Slider');
            if (!sliderProp) {
                return Host.error('Could not access Slider Control property.');
            }

            // Clear existing keyframes on slider safely
            for (var rk = sliderProp.numKeys; rk >= 1; rk--) {
                try { sliderProp.removeKey(rk); } catch (eRem) { break; }
            }

            var startTime = comp.time;
            var endTime = startTime + duration;

            sliderProp.setValueAtTime(startTime, startVal);
            sliderProp.setValueAtTime(endTime, endVal);

            if (isNewLayer) {
                try {
                    targetLayer.inPoint = startTime;
                    targetLayer.outPoint = Math.max(endTime + 5.0, comp.duration);
                } catch (eSpan) {}
            }

            // Generate clean, safe After Effects Source Text expression
            // Handles any numeric range guaranteeing exact endpoint precision and robust slider fallback
            var exprLines = [
                '// SenseiFlow Number Counter',
                'var val = ' + startVal + ';',
                'try {',
                '    var sProp = effect("Counter Value")(1);',
                '    val = sProp.value;',
                '    if (sProp.numKeys >= 2) {',
                '        var k1 = sProp.key(1);',
                '        var k2 = sProp.key(2);',
                '        if (time >= k2.time - (thisComp.frameDuration * 0.5)) {',
                '            val = k2.value;',
                '        } else if (time <= k1.time + (thisComp.frameDuration * 0.5)) {',
                '            val = k1.value;',
                '        }',
                '    }',
                '} catch(eVal) {',
                '    val = linear(time, ' + startTime + ', ' + endTime + ', ' + startVal + ', ' + endVal + ');',
                '}',
                'var dec = ' + decimals + ';',
                'var useComma = ' + (useCommas ? 'true' : 'false') + ';',
                'var zeros = ' + leadingZeros + ';',
                'var pfx = ' + Host.JSON.stringify(prefix) + ';',
                'var sfx = ' + Host.JSON.stringify(suffix) + ';',
                'var isNeg = val < 0;',
                'val = Math.abs(val);',
                'var fixed = val.toFixed(dec);',
                'var parts = fixed.split(".");',
                'var intPart = parts[0];',
                'while (intPart.length < zeros) {',
                '    intPart = "0" + intPart;',
                '}',
                'if (useComma) {',
                '    var formatted = "";',
                '    var count = 0;',
                '    for (var ci = intPart.length - 1; ci >= 0; ci--) {',
                '        if (count > 0 && count % 3 === 0) formatted = "," + formatted;',
                '        formatted = intPart.charAt(ci) + formatted;',
                '        count++;',
                '    }',
                '    intPart = formatted;',
                '}',
                'var numStr = intPart + (parts.length > 1 ? "." + parts[1] : "");',
                'if (isNeg) numStr = "-" + numStr;',
                'pfx + numStr + sfx;'
            ];

            var textProps = targetLayer.property('ADBE Text Properties');
            var sourceTextProp = null;
            if (textProps) {
                sourceTextProp = textProps.property('ADBE Text Document') || textProps.property(1);
            }
            if (!sourceTextProp) {
                sourceTextProp = targetLayer.property('Source Text') || targetLayer.property(1);
            }
            if (sourceTextProp && sourceTextProp.canSetExpression) {
                sourceTextProp.expression = exprLines.join('\n');
            }

        } catch (err) {
            return Host.error('Failed to create Number Counter: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        return Host.success('Created Number Counter (' + startVal + ' → ' + endVal + ').', {
            layerName: targetLayer.name,
            start: startVal,
            end: endVal,
            duration: duration,
            decimals: decimals,
            prefix: prefix,
            suffix: suffix,
            isNewLayer: isNewLayer
        });
    }

    // ==========================================
    // 2. TRIM PATHS IMPLEMENTATION
    // ==========================================

    /**
     * Recursively search a property container for a Trim Paths operator
     */
    function findTrimPaths(container) {
        if (!container) return null;
        for (var i = 1; i <= container.numProperties; i++) {
            var prop = container.property(i);
            if (!prop) continue;
            if (prop.matchName === 'ADBE Vector Filter - Trim') {
                return prop;
            }
            if (prop.propertyType === PropertyType.NAMED_GROUP || prop.matchName === 'ADBE Vector Group' || prop.matchName === 'ADBE Root Vectors Group') {
                var subContents = prop.property('ADBE Vectors Group') || prop.property('Contents');
                var found = findTrimPaths(subContents || prop);
                if (found) return found;
            }
        }
        return null;
    }

    /**
     * Add Trim Paths operator to selected shape layers
     */
    function executeAddTrimPaths(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var selLayers = comp.selectedLayers;
        if (!selLayers || selLayers.length === 0) {
            return Host.error('Select at least one Shape Layer.');
        }

        var addedCount = 0;
        var existingCount = 0;
        var skippedCount = 0;

        app.beginUndoGroup('SenseyFlow - Add Trim Paths');
        try {
            for (var i = 0; i < selLayers.length; i++) {
                var layer = selLayers[i];
                if (layer.locked) {
                    skippedCount++;
                    continue;
                }

                var isShape = (layer instanceof ShapeLayer) || (layer.matchName === 'ADBE Vector Layer');
                if (!isShape) {
                    skippedCount++;
                    continue;
                }

                var contents = layer.property('ADBE Root Vectors Group') || layer.property('Contents');
                if (!contents) {
                    skippedCount++;
                    continue;
                }

                var existingTrim = findTrimPaths(contents);
                if (existingTrim && !(params && params.force)) {
                    existingCount++;
                    continue;
                }

                var trim = contents.addProperty('ADBE Vector Filter - Trim');
                if (trim) {
                    addedCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to add Trim Paths: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        if (addedCount === 0) {
            if (existingCount > 0) {
                return Host.success('Trim Paths already exists on selected Shape Layer(s).', { existingCount: existingCount });
            }
            return Host.error('No compatible Shape Layers found in selection.');
        }

        return Host.success('Trim Paths added to ' + addedCount + (addedCount === 1 ? ' Shape Layer.' : ' Shape Layers.'), {
            addedCount: addedCount,
            existingCount: existingCount,
            skippedCount: skippedCount
        });
    }

    /**
     * Set Start, End, and Offset values on Trim Paths
     */
    function executeSetTrimPaths(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var selLayers = comp.selectedLayers;
        if (!selLayers || selLayers.length === 0) {
            return Host.error('Select at least one Shape Layer with Trim Paths.');
        }

        var startVal = (params.start !== undefined) ? Number(params.start) : 0;
        var endVal = (params.end !== undefined) ? Number(params.end) : 100;
        var offsetVal = (params.offset !== undefined) ? Number(params.offset) : 0;

        var modifiedCount = 0;

        app.beginUndoGroup('SenseyFlow - Set Trim Paths');
        try {
            for (var i = 0; i < selLayers.length; i++) {
                var layer = selLayers[i];
                if (layer.locked) continue;

                var contents = layer.property('ADBE Root Vectors Group') || layer.property('Contents');
                if (!contents) continue;

                var trim = findTrimPaths(contents);
                if (!trim) {
                    // Auto-add if missing
                    trim = contents.addProperty('ADBE Vector Filter - Trim');
                }

                if (trim) {
                    var pStart = trim.property('ADBE Vector Trim Start') || trim.property('Start');
                    var pEnd = trim.property('ADBE Vector Trim End') || trim.property('End');
                    var pOffset = trim.property('ADBE Vector Trim Offset') || trim.property('Offset');

                    if (pStart && !isNaN(startVal)) pStart.setValue(startVal);
                    if (pEnd && !isNaN(endVal)) pEnd.setValue(endVal);
                    if (pOffset && !isNaN(offsetVal)) pOffset.setValue(offsetVal);

                    modifiedCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to set Trim Paths: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        if (modifiedCount === 0) {
            return Host.error('No Shape Layers updated.');
        }

        return Host.success('Trim Paths values updated on ' + modifiedCount + (modifiedCount === 1 ? ' layer.' : ' layers.'));
    }

    /**
     * Animate Trim Paths with quick presets: trimIn/drawOn, trimOut/drawOff, reveal, hide
     * Defaults to EXACTLY 1.5 seconds relative to layer timeline.
     */
    function executeAnimateTrimPaths(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return {
                success: false,
                warning: true,
                message: 'No active composition found. Open a composition first.'
            };
        }

        var selLayers = comp.selectedLayers;
        if (!selLayers || selLayers.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'Select at least one Shape Layer.'
            };
        }

        var preset = String(params.preset || 'trimIn').toLowerCase().replace(/[\s\-_]/g, '');
        // Default animation duration: EXACTLY 1.5 seconds
        var customDuration = (params.duration !== undefined) ? Number(params.duration) : 1.5;
        if (isNaN(customDuration) || customDuration <= 0) customDuration = 1.5;

        var animatedCount = 0;
        var skippedCount = 0;

        app.beginUndoGroup('SenseyFlow - Animate Trim Paths');
        try {
            for (var i = 0; i < selLayers.length; i++) {
                var layer = selLayers[i];
                if (layer.locked) {
                    skippedCount++;
                    continue;
                }

                // Strictly target ONLY Shape Layers
                var isShape = (layer instanceof ShapeLayer) || (layer.matchName === 'ADBE Vector Layer');
                if (!isShape) {
                    skippedCount++;
                    continue;
                }

                var contents = layer.property('ADBE Root Vectors Group') || layer.property('Contents');
                if (!contents) {
                    skippedCount++;
                    continue;
                }

                // Reuse existing Trim Paths if present, or add once
                var trim = findTrimPaths(contents);
                if (!trim) {
                    try {
                        trim = contents.addProperty('ADBE Vector Filter - Trim');
                    } catch (eAddTrim) {
                        trim = null;
                    }
                }
                if (!trim) {
                    skippedCount++;
                    continue;
                }

                var pStart = trim.property('ADBE Vector Trim Start') || trim.property('Start');
                var pEnd = trim.property('ADBE Vector Trim End') || trim.property('End');
                if (!pStart || !pEnd) {
                    skippedCount++;
                    continue;
                }

                // Clear existing keyframes to ensure clean animation
                try {
                    for (var ks = pStart.numKeys; ks >= 1; ks--) { try { pStart.removeKey(ks); } catch (eKs) { break; } }
                    for (var ke = pEnd.numKeys; ke >= 1; ke--) { try { pEnd.removeKey(ke); } catch (eKe) { break; } }
                } catch (cleanErr) {}

                var layerIn = Number(layer.inPoint);
                var layerOut = Number(layer.outPoint);
                var layerDur = layerOut - layerIn;
                var animDur = (layerDur > 0 && layerDur < customDuration) ? layerDur : customDuration;
                var isShift = Boolean(params && params.shiftKey);
                var cti = comp.time;

                // Inspect Shape Layer Anchor Point relative to shape bounds to originate/resolve animation at Anchor Point
                var anchorPct = 0;
                try {
                    var sRect = layer.sourceRectAtTime(cti, false);
                    var anchProp = layer.property('ADBE Transform Group') ? layer.property('ADBE Transform Group').property('ADBE Anchor Point') : layer.property('Anchor Point');
                    if (anchProp && anchProp.value && sRect && sRect.width > 0) {
                        var u = (anchProp.value[0] - sRect.left) / sRect.width;
                        if (!isNaN(u)) {
                            anchorPct = Math.round(Math.max(0, Math.min(100, u * 100)));
                        }
                    }
                } catch (eAnchCalc) {
                    anchorPct = 0;
                }

                if (preset === 'trimin' || preset === 'drawon') {
                    // TRIM IN: Normal click starts at CTI; Shift+Click starts at layer In-Point
                    var tIn1 = layerIn;
                    if (!isShift) tIn1 = cti;
                    var tIn2 = tIn1 + animDur;

                    if (anchorPct >= 25 && anchorPct <= 75) {
                        // Anchor in center region: originate symmetrical draw-on from anchor point
                        pStart.setValueAtTime(tIn1, anchorPct);
                        pStart.setValueAtTime(tIn2, 0);
                        pEnd.setValueAtTime(tIn1, anchorPct);
                        pEnd.setValueAtTime(tIn2, 100);
                    } else if (anchorPct > 75) {
                        // Anchor at end: draw backward from anchor point at 100%
                        pEnd.setValue(100);
                        pStart.setValueAtTime(tIn1, 100);
                        pStart.setValueAtTime(tIn2, 0);
                    } else {
                        // Anchor at start (default): draw forward from anchor point at 0%
                        pStart.setValue(0);
                        pEnd.setValueAtTime(tIn1, 0);
                        pEnd.setValueAtTime(tIn2, 100);
                    }
                    animatedCount++;
                } else if (preset === 'trimout' || preset === 'drawoff') {
                    // TRIM OUT: Normal click ends at CTI; Shift+Click ends at layer Out-Point
                    var tOut2 = layerOut;
                    if (!isShift) tOut2 = cti;
                    var tOut1 = isShift ? Math.max(layerIn, layerOut - animDur) : (tOut2 - animDur);

                    if (anchorPct >= 25 && anchorPct <= 75) {
                        // Anchor in center region: resolve symmetrically toward anchor point
                        pStart.setValueAtTime(tOut1, 0);
                        pStart.setValueAtTime(tOut2, anchorPct);
                        pEnd.setValueAtTime(tOut1, 100);
                        pEnd.setValueAtTime(tOut2, anchorPct);
                    } else if (anchorPct > 75) {
                        // Anchor at end: trim away toward end anchor point
                        pEnd.setValue(100);
                        pStart.setValueAtTime(tOut1, 0);
                        pStart.setValueAtTime(tOut2, 100);
                    } else {
                        // Anchor at start (default): progressively trim away to start anchor point
                        pStart.setValue(0);
                        pEnd.setValueAtTime(tOut1, 100);
                        pEnd.setValueAtTime(tOut2, 0);
                    }
                    animatedCount++;
                } else if (preset === 'reveal') {
                    // Symmetrical center expansion
                    var tRev1 = layerIn;
                    var tRev2 = layerIn + animDur;
                    pStart.setValueAtTime(tRev1, 50);
                    pStart.setValueAtTime(tRev2, 0);
                    pEnd.setValueAtTime(tRev1, 50);
                    pEnd.setValueAtTime(tRev2, 100);
                    animatedCount++;
                } else if (preset === 'hide') {
                    // Center contraction relative to layer outPoint
                    var tHide2 = layerOut;
                    var tHide1 = Math.max(layerIn, layerOut - animDur);
                    pStart.setValueAtTime(tHide1, 0);
                    pStart.setValueAtTime(tHide2, 50);
                    pEnd.setValueAtTime(tHide1, 100);
                    pEnd.setValueAtTime(tHide2, 50);
                    animatedCount++;
                } else {
                    pStart.setValue(0);
                    pEnd.setValueAtTime(layerIn, 0);
                    pEnd.setValueAtTime(layerIn + animDur, 100);
                    animatedCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to animate Trim Paths: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        if (animatedCount === 0) {
            return {
                success: false,
                warning: true,
                message: 'No Shape Layers could be animated. Please select a Shape Layer.'
            };
        }

        var label = (preset === 'trimin' || preset === 'drawon') ? 'Trim In' : ((preset === 'trimout' || preset === 'drawoff') ? 'Trim Out' : preset);
        return Host.success('Trim Paths animation (' + label + ') created on ' + animatedCount + (animatedCount === 1 ? ' layer.' : ' layers.'));
    }

    // ==========================================
    // 3. ANIMATION UTILITIES IMPLEMENTATION
    // ==========================================

    /**
     * Set HOLD interpolation on the first keyframe of selected animated properties
     */
    function executeHoldFirst(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var selected = comp.selectedProperties;
        var modifiedCount = 0;

        app.beginUndoGroup('SenseyFlow - Hold First Frame');
        try {
            if (selected && selected.length > 0) {
                for (var i = 0; i < selected.length; i++) {
                    var p = selected[i];
                    if (p && p.propertyType === PropertyType.PROPERTY && p.numKeys > 0) {
                        p.setInterpolationTypeAtKey(1, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.HOLD);
                        modifiedCount++;
                    }
                }
            } else if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                for (var j = 0; j < comp.selectedLayers.length; j++) {
                    var layer = comp.selectedLayers[j];
                    if (layer.locked) continue;
                    if (Host.Core && Host.Core.Keyframes && Host.Core.Keyframes.findAnimatedProperties) {
                        var props = Host.Core.Keyframes.findAnimatedProperties(layer, true);
                        for (var k = 0; k < props.length; k++) {
                            var prop = props[k];
                            if (prop.numKeys > 0) {
                                prop.setInterpolationTypeAtKey(1, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.HOLD);
                                modifiedCount++;
                            }
                        }
                    }
                }
            }
        } catch (err) {
            return Host.error('Failed to set Hold First Frame: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        if (modifiedCount === 0) {
            return Host.error('No animated properties selected to hold.');
        }

        return Host.success('Hold First Frame applied to ' + modifiedCount + (modifiedCount === 1 ? ' property.' : ' properties.'));
    }

    /**
     * Set HOLD interpolation on the last keyframe of selected animated properties
     */
    function executeHoldLast(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var selected = comp.selectedProperties;
        var modifiedCount = 0;

        app.beginUndoGroup('SenseyFlow - Hold Last Frame');
        try {
            if (selected && selected.length > 0) {
                for (var i = 0; i < selected.length; i++) {
                    var p = selected[i];
                    if (p && p.propertyType === PropertyType.PROPERTY && p.numKeys > 0) {
                        p.setInterpolationTypeAtKey(p.numKeys, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.HOLD);
                        modifiedCount++;
                    }
                }
            } else if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                for (var j = 0; j < comp.selectedLayers.length; j++) {
                    var layer = comp.selectedLayers[j];
                    if (layer.locked) continue;
                    if (Host.Core && Host.Core.Keyframes && Host.Core.Keyframes.findAnimatedProperties) {
                        var props = Host.Core.Keyframes.findAnimatedProperties(layer, true);
                        for (var k = 0; k < props.length; k++) {
                            var prop = props[k];
                            if (prop.numKeys > 0) {
                                prop.setInterpolationTypeAtKey(prop.numKeys, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.HOLD);
                                modifiedCount++;
                            }
                        }
                    }
                }
            }
        } catch (err) {
            return Host.error('Failed to set Hold Last Frame: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        if (modifiedCount === 0) {
            return Host.error('No animated properties selected to hold.');
        }

        return Host.success('Hold Last Frame applied to ' + modifiedCount + (modifiedCount === 1 ? ' property.' : ' properties.'));
    }

    /**
     * Clear all animation keyframes from selected properties while preserving value at current time
     */
    function executeClearAnimation(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var selected = comp.selectedProperties;
        var clearedCount = 0;

        app.beginUndoGroup('SenseyFlow - Clear Animation');
        try {
            if (selected && selected.length > 0) {
                for (var i = 0; i < selected.length; i++) {
                    var p = selected[i];
                    if (p && p.propertyType === PropertyType.PROPERTY && p.numKeys > 0) {
                        var curVal = p.valueAtTime(comp.time, false);
                        for (var rkp = p.numKeys; rkp >= 1; rkp--) {
                            try { p.removeKey(rkp); } catch (eRemP) { break; }
                        }
                        try { p.setValue(curVal); } catch (e) {}
                        clearedCount++;
                    }
                }
            } else if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                for (var j = 0; j < comp.selectedLayers.length; j++) {
                    var layer = comp.selectedLayers[j];
                    if (layer.locked) continue;
                    if (Host.Core && Host.Core.Keyframes && Host.Core.Keyframes.findAnimatedProperties) {
                        var props = Host.Core.Keyframes.findAnimatedProperties(layer, true);
                        for (var k = 0; k < props.length; k++) {
                            var prop = props[k];
                            if (prop.numKeys > 0) {
                                var cVal = prop.valueAtTime(comp.time, false);
                                for (var rkProp = prop.numKeys; rkProp >= 1; rkProp--) {
                                    try { prop.removeKey(rkProp); } catch (eRemProp) { break; }
                                }
                                try { prop.setValue(cVal); } catch (e2) {}
                                clearedCount++;
                            }
                        }
                    }
                }
            }
        } catch (err) {
            return Host.error('Failed to clear animation: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        if (clearedCount === 0) {
            return Host.error('No animated properties selected to clear.');
        }

        return Host.success('Cleared animation on ' + clearedCount + (clearedCount === 1 ? ' property.' : ' properties.'));
    }

    /**
     * Loop animation on selected properties using Step 10 expressions engine
     */
    function executeLoopAnimation(params) {
        params = params || {};
        var loopType = String(params.type || 'cycle').toLowerCase().replace(/[\s\-_]/g, '');
        var exprStr = 'loopOut("cycle");';
        if (loopType === 'in' || loopType === 'loopin') {
            exprStr = 'loopIn("cycle");';
        } else if (loopType === 'out' || loopType === 'loopout') {
            exprStr = 'loopOut("cycle");';
        } else if (loopType === 'pingpong') {
            exprStr = 'loopOut("pingpong");';
        } else if (loopType === 'offset') {
            exprStr = 'loopOut("offset");';
        } else {
            exprStr = 'loopOut("cycle");';
        }

        if (Host.Features && Host.Features.ExpressionTools && typeof Host.Features.ExpressionTools.applyPreset === 'function') {
            params.customCode = exprStr;
            return Host.Features.ExpressionTools.applyPreset(params);
        }

        return Host.error('ExpressionTools module unavailable.');
    }

    // ==========================================
    // 4. BOUNCE ENGINE (Preserved from Step 10)
    // ==========================================

    function resolveBounceTargetProperties(comp, params) {
        var targets = [];
        if (!comp) return targets;

        var selProps = comp.selectedProperties;
        if (selProps && selProps.length > 0) {
            for (var i = 0; i < selProps.length; i++) {
                var p = selProps[i];
                if (p && p.propertyType === PropertyType.PROPERTY && p.canSetExpression && p.numKeys > 0) {
                    targets.push(p);
                }
            }
            if (targets.length > 0) return targets;
        }

        var selLayers = comp.selectedLayers;
        if (selLayers && selLayers.length > 0) {
            for (var j = 0; j < selLayers.length; j++) {
                var layer = selLayers[j];
                if (layer.locked) continue;

                // Priority 1: Use findAnimatedProperties if available
                if (Host.Core && Host.Core.Keyframes && typeof Host.Core.Keyframes.findAnimatedProperties === 'function') {
                    var animProps = Host.Core.Keyframes.findAnimatedProperties(layer, true);
                    for (var ap = 0; ap < animProps.length; ap++) {
                        var aProp = animProps[ap];
                        if (aProp && aProp.canSetExpression && aProp.numKeys > 0) {
                            targets.push(aProp);
                        }
                    }
                }

                // Priority 2: Check Transform group directly
                var tr = layer.property('ADBE Transform Group') || layer.property('Transform');
                if (tr) {
                    var checkProps = [
                        tr.property('ADBE Position') || tr.property('Position'),
                        tr.property('ADBE Scale') || tr.property('Scale'),
                        tr.property('ADBE Rotate Z') || tr.property('ADBE Rotate') || tr.property('Rotation'),
                        tr.property('ADBE Rotate X') || tr.property('X Rotation'),
                        tr.property('ADBE Rotate Y') || tr.property('Y Rotation'),
                        tr.property('ADBE Orientation') || tr.property('Orientation'),
                        tr.property('ADBE Opacity') || tr.property('Opacity')
                    ];
                    for (var k = 0; k < checkProps.length; k++) {
                        var prop = checkProps[k];
                        if (prop && prop.canSetExpression && prop.numKeys > 0) {
                            var alreadyAdded = false;
                            for (var t = 0; t < targets.length; t++) {
                                if (targets[t] === prop) { alreadyAdded = true; break; }
                            }
                            if (!alreadyAdded) targets.push(prop);
                        }
                    }
                }
            }
        }

        return targets;
    }

    function executeApplyBounce(params) {
        params = params || {};
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return {
                success: false,
                warning: true,
                message: 'No active composition found. Open a composition first.'
            };
        }

        var dur = 2.0;
        var amp = 0.08;
        var freq = 3.0;
        var decay = 5.0;

        var presetKey = params.preset ? String(params.preset).toLowerCase().replace(/[\s\-_]/g, '') : null;
        if (presetKey && BOUNCE_PRESETS.hasOwnProperty(presetKey)) {
            var cfg = BOUNCE_PRESETS[presetKey];
            dur = cfg.dur;
            amp = cfg.amp;
            freq = cfg.freq;
            decay = cfg.decay;
        }

        if (params.duration !== undefined) {
            var d = Number(params.duration);
            if (!isNaN(d) && d > 0) dur = d;
        }
        if (params.intensity !== undefined) {
            var a = Number(params.intensity);
            if (!isNaN(a) && a > 0) amp = (a > 1) ? (a / 500) : a;
        }
        if (params.frequency !== undefined) {
            var f = Number(params.frequency);
            if (!isNaN(f) && f > 0) freq = f;
        }
        if (params.decay !== undefined) {
            var dc = Number(params.decay);
            if (!isNaN(dc) && dc > 0) decay = dc;
        }

        var targets = resolveBounceTargetProperties(comp, params);
        if (!targets || targets.length === 0) {
            return {
                success: false,
                warning: true,
                message: 'Select animated keyframes/property.'
            };
        }

        var bounceExpr = Host.Core.Expressions.generateBounceExpression(dur, amp, freq, decay);
        var appliedCount = 0;
        var existingCount = 0;
        var errorCount = 0;
        var overwrite = (params.overwrite !== undefined) ? Boolean(params.overwrite) : true;

        app.beginUndoGroup('SenseyFlow - Apply Bounce');
        try {
            for (var i = 0; i < targets.length; i++) {
                var p = targets[i];
                var hasExpr = Host.Core.Expressions.hasExpression(p);

                if (hasExpr && !overwrite) {
                    existingCount++;
                    continue;
                }

                var res = Host.Core.Expressions.setExpression(p, bounceExpr);
                if (res.success) {
                    appliedCount++;
                } else {
                    errorCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to apply bounce: ' + err.message);
        } finally {
            app.endUndoGroup();
        }

        if (appliedCount === 0) {
            if (existingCount > 0) {
                return Host.error('Property already has an expression. Remove it first or enable overwrite.', 'EXISTING_EXPRESSION_DETECTED');
            }
            return Host.error('Could not apply bounce expression to selected properties.');
        }

        var propWord = (appliedCount === 1) ? 'property.' : 'properties.';
        var msg = 'Bounce applied to ' + appliedCount + ' ' + propWord;
        if (existingCount > 0) {
            msg += ' ' + existingCount + ' skipped due to existing expression.';
        }

        return Host.success(msg, {
            appliedCount: appliedCount,
            existingCount: existingCount,
            errorCount: errorCount,
            parameters: { duration: dur, amplitude: amp, frequency: freq, decay: decay }
        });
    }

    function executeGetPresets() {
        return Host.success('Bounce presets retrieved.', { presets: BOUNCE_PRESETS });
    }

    // ==========================================
    // 5. MASTER ROUTER DISPATCHER
    // ==========================================

    function handleAction(action, params) {
        var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (cleanAction) {
            // STEP 8 & 11: Copy Layer Animation
            case 'copy':
            case 'copyanimation':
            case 'copylayeranimation':
                if (Host.Features && Host.Features.KeyframeTools && typeof Host.Features.KeyframeTools.copyLayerAnimation === 'function') {
                    return Host.Features.KeyframeTools.copyLayerAnimation(params);
                }
                return Host.error('KeyframeTools module not available for animation copying.');

            case 'paste':
            case 'pasteanimation':
            case 'pastelayeranimation':
                if (Host.Features && Host.Features.KeyframeTools && typeof Host.Features.KeyframeTools.pasteLayerAnimation === 'function') {
                    return Host.Features.KeyframeTools.pasteLayerAnimation(params);
                }
                return Host.error('KeyframeTools module not available for animation pasting.');

            case 'copyeffects':
            case 'copyfx':
                if (Host.Features && Host.Features.KeyframeTools && typeof Host.Features.KeyframeTools.copyEffects === 'function') {
                    return Host.Features.KeyframeTools.copyEffects(params);
                }
                return Host.error('KeyframeTools module not available for copying effects.');

            case 'pasteeffects':
            case 'pastefx':
                if (Host.Features && Host.Features.KeyframeTools && typeof Host.Features.KeyframeTools.pasteEffects === 'function') {
                    return Host.Features.KeyframeTools.pasteEffects(params);
                }
                return Host.error('KeyframeTools module not available for pasting effects.');

            // STEP 10: Bounce Tools
            case 'bounce':
            case 'applybounce':
            case 'apply':
                return executeApplyBounce(params);

            case 'applypreset':
                return executeApplyBounce(params);

            case 'getpresets':
                return executeGetPresets();

            // STEP 11: Number Counter
            case 'createnumbercounter':
            case 'createcounter':
            case 'numbercounter':
                return executeCreateNumberCounter(params);

            // STEP 11: Trim Paths
            case 'addtrimpaths':
            case 'trimpaths':
                return executeAddTrimPaths(params);

            case 'settrimpaths':
                return executeSetTrimPaths(params);

            case 'animatetrimpaths':
                return executeAnimateTrimPaths(params);

            case 'trimin':
            case 'drawon':
                params = params || {};
                params.preset = 'trimin';
                return executeAnimateTrimPaths(params);

            case 'trimout':
            case 'drawoff':
                params = params || {};
                params.preset = 'trimout';
                return executeAnimateTrimPaths(params);

            // STEP 11: Animation Utilities
            case 'holdfirst':
            case 'holdfirstframe':
                return executeHoldFirst(params);

            case 'holdlast':
            case 'holdlastframe':
                return executeHoldLast(params);

            case 'clear':
            case 'clearanimation':
                return executeClearAnimation(params);

            case 'loop':
            case 'loopanimation':
                return executeLoopAnimation(params);

            case 'loopin':
                params = params || {};
                params.type = 'in';
                return executeLoopAnimation(params);

            case 'loopout':
                params = params || {};
                params.type = 'out';
                return executeLoopAnimation(params);

            case 'reverse':
            case 'reverseanimation':
                if (Host.Features && Host.Features.KeyframeTools && typeof Host.Features.KeyframeTools.reverse === 'function') {
                    return Host.Features.KeyframeTools.reverse(params);
                }
                return Host.error('KeyframeTools module not available for reversing animation.');

            case 'ping':
                return Host.success('Animation Tools router ready.', { feature: 'animation', status: 'ready' });

            default:
                if (BOUNCE_PRESETS.hasOwnProperty(cleanAction)) {
                    params = params || {};
                    params.preset = cleanAction;
                    return executeApplyBounce(params);
                }
                return Host.error('Action "' + action + '" is not implemented for Animation Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.Features.AnimationTools = {
        applyBounce: executeApplyBounce,
        getPresets: executeGetPresets,
        createNumberCounter: executeCreateNumberCounter,
        addTrimPaths: executeAddTrimPaths,
        setTrimPaths: executeSetTrimPaths,
        animateTrimPaths: executeAnimateTrimPaths,
        holdFirst: executeHoldFirst,
        holdLast: executeHoldLast,
        clearAnimation: executeClearAnimation,
        loopAnimation: executeLoopAnimation,
        BOUNCE_PRESETS: BOUNCE_PRESETS
    };

    Host.registerFeature('animation', handleAction);
    Host.registerFeature('bounce', handleAction);
})($.global);
