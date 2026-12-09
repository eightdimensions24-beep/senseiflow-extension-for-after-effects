/**
 * SenseyFlow Feature Router - Timeline Tools
 * @module SenseyFlowHost.Features.TimelineTools
 * 
 * STEP 7: Comprehensive After Effects timeline tools:
 * 1. Sequence Layers (first-last / last-first)
 * 2. Offset Layers (frames / seconds, gaps / overlaps)
 * 3. Split Layer (splitLeft / splitRight at playhead)
 * 4. Trim Layer to Work Area
 * 5. Trim Layer to Playhead (trimLeft / trimRight)
 * 6. Extend Layer to Comp
 * 7. Set Layer Duration (frames / seconds, anchored In-Point)
 * 8. Shift Layer In / Out
 * 9. Ripple Move Layers (forward / backward)
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Common validation guard for active comp and selection
     * @returns {{valid: boolean, comp?: CompItem, selected?: Array<Layer>, error?: string}}
     */
    function validateCompAndSelection() {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return { valid: false, error: 'Open a composition first.' };
        }
        var comp = app.project.activeItem;
        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return { valid: false, error: 'Select at least one layer.' };
        }
        return { valid: true, comp: comp, selected: selected };
    }

    /**
     * 1. Sequence Layers: Sequences selected layers in first-last or last-first order.
     * Starts at the earliest selected In-Point and preserves each layer's original duration.
     */
    function executeSequence(params) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var editable = filter.editable;
        var direction = (params && (params.direction || params.sequenceDir)) ? String(params.direction || params.sequenceDir).toLowerCase() : 'first-last';

        // Deterministic sort: stacking order in timeline (layer index ascending: Top layer = index 1)
        editable.sort(function (a, b) {
            return a.index - b.index;
        });

        var isBottomToTop = (direction === 'right' || direction === 'bottom-top' || direction === 'bottomtop' || direction === 'last-first' || direction === 'lastfirst');
        if (isBottomToTop) {
            editable.reverse();
        }

        var refStart = Host.Core.Layers.getEarliestInPoint(editable);

        // Pre-calculate durations and original inPoints before mutating layer timing
        var layerDurs = [];
        var origInPoints = [];
        for (var d = 0; d < editable.length; d++) {
            origInPoints.push(editable[d].inPoint);
            layerDurs.push(editable[d].outPoint - editable[d].inPoint);
        }

        Host.Core.Helpers.withUndo('SenseyFlow - Sequence Layers', function () {
            var currentIn = refStart;
            for (var i = 0; i < editable.length; i++) {
                var shift = currentIn - origInPoints[i];
                if (Math.abs(shift) > 0.00001) {
                    Host.Core.Layers.shiftLayerTiming(editable[i], shift);
                }
                currentIn += layerDurs[i];
            }
        });

        var msg = 'Sequenced ' + editable.length + ' layer(s) (' + (direction === 'last-first' || direction === 'lastfirst' ? 'Last → First' : 'First → Last') + ').';
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            count: editable.length,
            lockedSkipped: filter.lockedCount,
            direction: direction
        });
    }

    /**
     * 2. Offset Layers: Staggers layers sequentially or shifts them uniformly by frames or seconds.
     * Supports both First → Last and Last → First directions deterministically.
     */
    function executeOffset(params) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var editable = filter.editable;
        var rawVal = (params && (params.value !== undefined ? params.value : (params.offset !== undefined ? params.offset : params.amount)));
        var offsetVal = Number(rawVal !== undefined ? rawVal : 5);
        if (isNaN(offsetVal) || !isFinite(offsetVal)) {
            return Host.error('Enter a valid offset value.');
        }

        var unit = (params && params.unit) ? String(params.unit).toLowerCase() : 'frames';
        var fd = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1 / (comp.frameRate || 30));
        var offsetSeconds = (unit === 'seconds' || unit === 'sec')
            ? offsetVal
            : (offsetVal * fd);

        var mode = (params && params.mode) ? String(params.mode).toLowerCase() : 'stagger';
        var direction = (params && (params.direction || params.sequenceDir)) ? String(params.direction || params.sequenceDir).toLowerCase() : 'right';

        var isLeft = (direction === 'left' || direction === 'backward' || direction === 'earlier' || direction === 'before');
        var isReverseOrder = (direction === 'last-first' || direction === 'lastfirst' || direction === 'bottom-top' || direction === 'bottomtop');

        // Sort by actual timeline order (chronological inPoint ascending).
        // Tie-break identical inPoints using layer index ascending (top-to-bottom stack order).
        editable.sort(function (a, b) {
            var diff = a.inPoint - b.inPoint;
            if (Math.abs(diff) > 0.0001) {
                return diff;
            }
            return a.index - b.index;
        });

        if (isReverseOrder) {
            editable.reverse();
        }

        Host.Core.Helpers.withUndo('SenseyFlow - Offset Layers', function () {
            if (mode === 'uniform') {
                // Shift all selected layers uniformly by offsetSeconds (earlier or later)
                var uniformShift = isLeft ? -offsetSeconds : offsetSeconds;
                for (var u = 0; u < editable.length; u++) {
                    Host.Core.Layers.shiftLayerTiming(editable[u], uniformShift);
                }
            } else {
                // Progressive stagger:
                // Direction = Right:
                //   A = original (s=0, shift=0)
                //   B = +10 frames (s=1, shift=+offsetSeconds)
                //   C = +20 frames (s=2, shift=+2*offsetSeconds)
                //   D = +30 frames (s=3, shift=+3*offsetSeconds)
                // Direction = Left:
                //   A = original (s=0, shift=0)
                //   B = -10 frames (s=1, shift=-offsetSeconds)
                //   C = -20 frames (s=2, shift=-2*offsetSeconds)
                //   D = -30 frames (s=3, shift=-3*offsetSeconds)
                for (var s = 0; s < editable.length; s++) {
                    var shift = isLeft
                        ? (-s * offsetSeconds)
                        : (s * offsetSeconds);
                    if (Math.abs(shift) > 0.00001) {
                        Host.Core.Layers.shiftLayerTiming(editable[s], shift);
                    }
                }
            }
        });

        var dirText = isLeft ? 'Left' : (isReverseOrder ? 'Last → First' : 'Right');
        var msg = (mode === 'uniform')
            ? ('Uniformly offset ' + editable.length + ' layer(s) ' + (isLeft ? 'earlier (Left)' : 'later (Right)') + ' by ' + offsetVal + ' ' + unit + '.')
            : ('Staggered ' + editable.length + ' layer(s) by ' + offsetVal + ' ' + unit + ' each (' + dirText + ').');

        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            count: editable.length,
            offset: offsetVal,
            unit: unit,
            mode: mode,
            direction: direction,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 3. Split Layer: Splits layer at playhead CTI into two timeline segments.
     * For Solid layers specifically, duplicates the underlying Project item source
     * so both timeline segments have independent Solid sources in the Project panel.
     * For footage / normal layers, preserves existing source reference without duplicating.
     * @param {Object} params 
     * @param {'both'|'left'|'right'} side 
     */
    function executeSplit(params, side) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var editable = filter.editable;
        var cti = comp.time;
        var splitCount = 0;
        var solidDuplicatedCount = 0;
        var skippedOutside = 0;
        var splitSide = (side || (params && params.side) || 'left');
        if (splitSide !== 'left' && splitSide !== 'right' && splitSide !== 'both') {
            splitSide = 'left';
        }

        function getUniqueProjectItemName(origName) {
            var baseName = origName.replace(/(\s*Split(\s*\d+)?|\s*\(\d+\))$/i, '');
            var newName = baseName + ' Split';
            var existingNames = {};
            if (app.project && app.project.items) {
                for (var k = 1; k <= app.project.items.length; k++) {
                    existingNames[app.project.items[k].name] = true;
                }
            }
            var counter = 1;
            while (existingNames[newName] && counter < 1000) {
                counter++;
                newName = baseName + ' Split ' + counter;
            }
            return newName;
        }

        var undoTitle = (splitSide === 'left') ? 'SenseyFlow - Split Left' : ((splitSide === 'right') ? 'SenseyFlow - Split Right' : 'SenseyFlow - Split Layer');

        Host.Core.Helpers.withUndo(undoTitle, function () {
            for (var i = 0; i < editable.length; i++) {
                var lyr = editable[i];
                // Boundary check: CTI must lie strictly between inPoint and outPoint
                if (cti <= lyr.inPoint || cti >= lyr.outPoint) {
                    skippedOutside++;
                    continue;
                }

                var origOut = lyr.outPoint;
                var origIn = lyr.inPoint;

                if (splitSide === 'left') {
                    // Split Left: preserve left-hand segment [inPoint, cti]
                    lyr.outPoint = cti;
                    splitCount++;
                } else if (splitSide === 'right') {
                    // Split Right: preserve right-hand segment [cti, origOut]
                    lyr.inPoint = cti;
                    lyr.outPoint = origOut;
                    splitCount++;
                } else {
                    // Split Both: duplicate layer to create both left and right segments
                    var isSolid = Boolean(
                        lyr.source &&
                        !lyr.nullLayer &&
                        !lyr.adjustmentLayer &&
                        lyr.source.mainSource &&
                        ((typeof SolidSource !== 'undefined' && lyr.source.mainSource instanceof SolidSource) ||
                         (lyr.source.mainSource.color !== undefined))
                    );

                    var dupLayer = lyr.duplicate();
                    lyr.outPoint = cti;
                    dupLayer.inPoint = cti;
                    dupLayer.outPoint = origOut;

                    if (dupLayer.name === lyr.name) {
                        dupLayer.name = lyr.name + ' 2';
                    }

                    if (isSolid) {
                        var origSource = lyr.source;
                        var dupSource = null;
                        var uniqueSolidName = getUniqueProjectItemName(origSource.name);

                        if (app.project && app.project.items && typeof app.project.items.addSolid === 'function') {
                            try {
                                var col = [1, 1, 1];
                                if (origSource.mainSource && origSource.mainSource.color !== undefined) {
                                    col = origSource.mainSource.color;
                                }
                                dupSource = app.project.items.addSolid(
                                    col,
                                    uniqueSolidName,
                                    origSource.width,
                                    origSource.height,
                                    origSource.pixelAspect,
                                    origSource.duration
                                );
                                if (origSource.parentFolder && dupSource) {
                                    dupSource.parentFolder = origSource.parentFolder;
                                }
                            } catch (eAdd) {
                                dupSource = null;
                            }
                        }

                        if (dupSource) {
                            dupLayer.replaceSource(dupSource, false);
                            solidDuplicatedCount++;
                        }
                    }

                    splitCount++;
                }
            }
        });

        if (splitCount === 0) {
            return Host.error('Playhead is outside the range of the selected layer(s).');
        }

        var sideText = (splitSide === 'left') ? 'Left' : ((splitSide === 'right') ? 'Right' : 'at playhead');
        var msg = 'Split ' + sideText + ' ' + splitCount + ' layer(s).';
        if (solidDuplicatedCount > 0) {
            msg += ' (Created ' + solidDuplicatedCount + ' independent Solid source item(s).)';
        }
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            splitCount: splitCount,
            solidDuplicatedCount: solidDuplicatedCount,
            side: splitSide,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 4. Trim Layer to Work Area: Sets layer In and Out points to comp work area.
     */
    function executeTrimWorkArea(params) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var editable = filter.editable;
        var waStart = comp.workAreaStart;
        var waEnd = comp.workAreaStart + comp.workAreaDuration;

        Host.Core.Helpers.withUndo('SenseyFlow - Trim Layers', function () {
            for (var i = 0; i < editable.length; i++) {
                editable[i].inPoint = waStart;
                editable[i].outPoint = waEnd;
            }
        });

        var msg = 'Trimmed ' + editable.length + ' layer(s) to work area.';
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            count: editable.length,
            workAreaStart: waStart,
            workAreaEnd: waEnd,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 5. Trim Layer to Playhead: Sets layer In-Point or Out-Point to current time.
     * @param {Object} params 
     * @param {'left'|'right'} side 
     */
    function executeTrimPlayhead(params, side) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var editable = filter.editable;
        var cti = comp.time;
        var fd = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1 / (comp.frameRate || 30));
        var trimmedCount = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Trim Layers', function () {
            for (var i = 0; i < editable.length; i++) {
                var lyr = editable[i];
                if (side === 'left') {
                    var targetIn = cti;
                    try {
                        // Clamp targetIn so it does not exceed outPoint (keep at least 1 frame duration)
                        if (targetIn >= lyr.outPoint - 0.0001) {
                            targetIn = Math.max(lyr.inPoint, lyr.outPoint - fd);
                        }
                        // Clamp targetIn to non-negative comp time
                        if (targetIn < 0) {
                            targetIn = 0;
                        }
                        // Guard against setting inPoint before startTime for media/footage layers
                        if (targetIn < lyr.startTime) {
                            targetIn = lyr.startTime;
                        }
                        // Apply Trim Left to inPoint without altering outPoint, startTime, transforms, or keyframes
                        lyr.inPoint = targetIn;
                        trimmedCount++;
                    } catch (eTrimLeft) {}
                } else {
                    var targetOut = Math.max(fd, cti);
                    try {
                        if (targetOut <= lyr.inPoint + 0.0001) {
                            lyr.inPoint = Math.max(0, targetOut - fd);
                        }
                        lyr.outPoint = targetOut;
                        trimmedCount++;
                    } catch (eTrimRight) {}
                }
            }
        });

        if (trimmedCount === 0) {
            return Host.error('Playhead position is invalid for the selected layer(s).');
        }

        var msg = 'Trimmed ' + trimmedCount + ' layer(s) ' + (side === 'left' ? 'In-Point' : 'Out-Point') + ' to playhead.';
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            trimmedCount: trimmedCount,
            side: side,
            time: cti,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 6. Extend Layer to Comp: Stretches In-Point to 0 and Out-Point to comp duration.
     */
    function executeExtendToComp(params) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var editable = filter.editable;
        var compDuration = comp.duration;
        var warnings = [];

        Host.Core.Helpers.withUndo('SenseyFlow - Extend Layers', function () {
            for (var i = 0; i < editable.length; i++) {
                var lyr = editable[i];
                // Check finite footage duration limitations
                if (lyr.source && !(lyr.source instanceof CompItem) && lyr.source.duration && lyr.source.duration < compDuration) {
                    warnings.push('Layer "' + lyr.name + '" has finite footage duration.');
                }
                try {
                    lyr.inPoint = 0;
                    lyr.outPoint = compDuration;
                } catch (e) {}
            }
        });

        var msg = 'Extended ' + editable.length + ' layer(s) to comp duration.';
        if (warnings.length > 0) {
            msg += ' (Notice: finite source duration on some layers)';
        }
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            count: editable.length,
            compDuration: compDuration,
            warnings: warnings,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 7. Set Layer Duration: Keeps In-Point fixed and adjusts Out-Point by duration.
     */
    function executeSetDuration(params) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var rawDur = (params && (params.duration !== undefined ? params.duration : params.value));
        var durVal = Number(rawDur !== undefined ? rawDur : 2);
        if (isNaN(durVal) || !isFinite(durVal) || durVal <= 0) {
            return Host.error('Enter a valid duration.');
        }

        var unit = (params && params.unit) ? String(params.unit).toLowerCase() : 'seconds';
        var reqSeconds = (unit === 'frames')
            ? Host.Core.Layers.secondsFromFrames(durVal, comp)
            : durVal;

        if (reqSeconds <= 0) {
            return Host.error('Enter a valid duration.');
        }

        var editable = filter.editable;
        var compLimited = false;

        Host.Core.Helpers.withUndo('SenseyFlow - Set Layer Duration', function () {
            for (var i = 0; i < editable.length; i++) {
                var lyr = editable[i];
                var targetOut = lyr.inPoint + reqSeconds;
                if (targetOut > comp.duration) {
                    targetOut = comp.duration;
                    compLimited = true;
                }
                lyr.outPoint = targetOut;
            }
        });

        var msg = compLimited
            ? 'Duration limited by composition.'
            : ('Set duration to ' + durVal + ' ' + unit + ' for ' + editable.length + ' layer(s).');

        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            count: editable.length,
            requestedDuration: durVal,
            unit: unit,
            compLimited: compLimited,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 8. Shift Layer In / Out: Moves layer In-Point or Out-Point by specified amount.
     * @param {Object} params 
     * @param {'in'|'out'} target 
     */
    function executeShift(params, target) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) skipped.');
        }

        var rawAmt = (params && (params.amount !== undefined ? params.amount : (params.value !== undefined ? params.value : 1)));
        var amtVal = Number(rawAmt !== undefined ? rawAmt : 1);
        if (isNaN(amtVal) || !isFinite(amtVal)) {
            return Host.error('Enter a valid shift amount.');
        }

        var unit = (params && params.unit) ? String(params.unit).toLowerCase() : 'frames';
        var shiftSeconds = (unit === 'seconds' || unit === 'sec')
            ? amtVal
            : Host.Core.Layers.secondsFromFrames(amtVal, comp);

        var editable = filter.editable;
        var shiftedCount = 0;
        var frameDelta = 1 / comp.frameRate;

        Host.Core.Helpers.withUndo('SenseyFlow - Shift Layers', function () {
            for (var i = 0; i < editable.length; i++) {
                var lyr = editable[i];
                if (target === 'left') {
                    Host.Core.Layers.shiftLayerTiming(lyr, -shiftSeconds);
                    shiftedCount++;
                } else if (target === 'right') {
                    Host.Core.Layers.shiftLayerTiming(lyr, shiftSeconds);
                    shiftedCount++;
                } else if (target === 'in') {
                    var newIn = lyr.inPoint + shiftSeconds;
                    if (newIn < lyr.outPoint - frameDelta) {
                        if (newIn < 0) newIn = 0;
                        lyr.inPoint = newIn;
                        shiftedCount++;
                    }
                } else { // 'out'
                    var newOut = lyr.outPoint + shiftSeconds;
                    if (newOut > lyr.inPoint + frameDelta) {
                        if (newOut > comp.duration) newOut = comp.duration;
                        lyr.outPoint = newOut;
                        shiftedCount++;
                    }
                }
            }
        });

        if (shiftedCount === 0) {
            return Host.error('Shift operation would result in invalid layer duration.');
        }

        var targetName = 'Layer Timing';
        if (target === 'in') targetName = 'In-Point';
        else if (target === 'out') targetName = 'Out-Point';
        else if (target === 'left') targetName = 'Left';
        else if (target === 'right') targetName = 'Right';

        var msg = 'Shifted ' + targetName + ' for ' + shiftedCount + ' layer(s).';
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            shiftedCount: shiftedCount,
            target: target,
            amount: amtVal,
            unit: unit,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 9. Ripple Move Layers: Automatically ripples all applicable layers in the active composition.
     * Preserves layer duration, stretch, keyframes, transforms, and respects offset value & direction.
     */
    function executeRippleMove(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        if (comp.numLayers === 0) {
            return Host.error('Composition has no layers.');
        }

        // Include all timeline layers in the active composition, or user selection if explicitly requested
        var targetLayers = [];
        if (params && params.selectedOnly && comp.selectedLayers && comp.selectedLayers.length > 0) {
            targetLayers = comp.selectedLayers;
        } else {
            for (var l = 1; l <= comp.numLayers; l++) {
                targetLayers.push(comp.layer(l));
            }
        }

        var filter = Host.Core.Layers.getEditableLayers(targetLayers);
        if (filter.editable.length === 0) {
            return Host.error('All layer(s) are locked or cannot be offset.');
        }

        var rawAmt = (params && (params.amount !== undefined ? params.amount : (params.value !== undefined ? params.value : 5)));
        var amtVal = Number(rawAmt !== undefined ? rawAmt : 5);
        if (isNaN(amtVal) || !isFinite(amtVal) || amtVal === 0) {
            return Host.error('Enter a valid ripple amount.');
        }

        var unit = (params && params.unit) ? String(params.unit).toLowerCase() : 'frames';
        var baseDelta = (unit === 'seconds' || unit === 'sec')
            ? Math.abs(amtVal)
            : Math.abs(Host.Core.Layers.secondsFromFrames(amtVal, comp));

        var direction = (params && params.direction) ? String(params.direction).toLowerCase() : 'right';
        var isLeft = (direction === 'left' || direction === 'backward' || direction === 'earlier' || direction === 'before');
        var delta = isLeft ? -baseDelta : baseDelta;

        var editable = filter.editable;

        // Sort layers in actual chronological timeline order (In Point ascending, tie-break by layer index)
        var eps = 0.0001;
        editable.sort(function (a, b) {
            if (Math.abs(a.inPoint - b.inPoint) > eps) {
                return a.inPoint - b.inPoint;
            }
            return a.index - b.index;
        });

        var rippleCount = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Ripple Move Layers', function () {
            // Ripple through layers cumulatively in actual chronological order
            for (var i = 0; i < editable.length; i++) {
                var shift = (i + 1) * delta;
                Host.Core.Layers.shiftLayerTiming(editable[i], shift);
                rippleCount++;
            }
        });

        var dirText = isLeft ? 'Left (Earlier)' : 'Right (Later)';
        var msg = 'Rippled ' + rippleCount + ' timeline layer(s) by ' + amtVal + ' ' + unit + ' (' + dirText + ').';
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            totalLayers: targetLayers.length,
            rippledCount: rippleCount,
            delta: delta,
            direction: direction,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * 10. Next Layer: Moves After Effects Current Time Indicator (CTI) to the next layer's In Point.
     * Preserves current selection, layer timing, and keys without unwanted modifications.
     * Repeated clicks advance through layers.
     */
    function executeNextLayer(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        if (comp.numLayers === 0) {
            return Host.error('Composition has no layers.');
        }

        var curTime = comp.time;
        var frameDur = comp.frameDuration || (1 / 30);
        var eps = frameDur * 0.5;

        var allLayers = [];
        for (var a = 1; a <= comp.numLayers; a++) {
            allLayers.push(comp.layer(a));
        }

        // Sort chronologically by In Point ascending (tie-break by index)
        allLayers.sort(function (x, y) {
            if (Math.abs(x.inPoint - y.inPoint) > eps) {
                return x.inPoint - y.inPoint;
            }
            return x.index - y.index;
        });

        // Find the next layer whose In Point is chronologically after the current playhead
        var targetLayer = null;
        for (var b = 0; b < allLayers.length; b++) {
            if (allLayers[b].inPoint > curTime + eps) {
                targetLayer = allLayers[b];
                break;
            }
        }

        // Handle gracefully when playhead is already at or past the last layer
        if (!targetLayer) {
            return Host.warning('Already at or past the last layer In Point in the timeline.', {
                atEnd: true,
                currentTime: curTime
            });
        }

        // Move CTI to target layer's In Point
        var targetTime = targetLayer.inPoint;
        comp.time = targetTime;

        return Host.success('Moved playhead to "' + targetLayer.name + '" (In: ' + targetTime.toFixed(2) + 's).', {
            targetLayer: targetLayer.name,
            targetIndex: targetLayer.index,
            time: targetTime
        });
    }

    /**
     * 11. Prev Layer: Moves After Effects Current Time Indicator (CTI) to the previous layer's In Point.
     * Finds the closest prior layer chronologically whose inPoint is before current CTI.
     * If already at or before the first layer, safely stays at first available layer.
     * Preserves current selection, layer timing, and keys without unwanted modifications.
     */
    function executePrevLayer(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        if (comp.numLayers === 0) {
            return Host.error('Composition has no layers.');
        }

        var curTime = comp.time;
        var frameDur = comp.frameDuration || (1 / 30);
        var eps = frameDur * 0.5;

        var allLayers = [];
        for (var a = 1; a <= comp.numLayers; a++) {
            allLayers.push(comp.layer(a));
        }

        // Sort chronologically by In Point ascending (tie-break by index)
        allLayers.sort(function (x, y) {
            if (Math.abs(x.inPoint - y.inPoint) > eps) {
                return x.inPoint - y.inPoint;
            }
            return x.index - y.index;
        });

        // Find the previous layer whose In Point is chronologically before the current playhead
        var targetLayer = null;
        for (var b = allLayers.length - 1; b >= 0; b--) {
            if (allLayers[b].inPoint < curTime - eps) {
                targetLayer = allLayers[b];
                break;
            }
        }

        if (!targetLayer) {
            // Already at or before earliest layer In Point: stay safely at the first available layer
            var firstLyr = allLayers[0];
            if (firstLyr) {
                comp.time = firstLyr.inPoint;
                return Host.success('At first layer In Point: "' + firstLyr.name + '" (' + firstLyr.inPoint.toFixed(2) + 's).', {
                    atStart: true,
                    targetLayer: firstLyr.name,
                    targetIndex: firstLyr.index,
                    time: firstLyr.inPoint
                });
            }
            return Host.warning('Already at the beginning of the timeline.', {
                atStart: true,
                currentTime: curTime
            });
        }

        var targetTime = targetLayer.inPoint;
        comp.time = targetTime;

        return Host.success('Moved playhead to "' + targetLayer.name + '" (In: ' + targetTime.toFixed(2) + 's).', {
            targetLayer: targetLayer.name,
            targetIndex: targetLayer.index,
            time: targetTime
        });
    }

    /**
     * 12. Move CTI to Selected Layer Start (In Point)
     */
    function executeGoToIn(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.warning('Select a layer to move CTI to its In Point.');
        }

        var lyr = selected[0];
        comp.time = lyr.inPoint;

        return Host.success('CTI moved to IN point of "' + lyr.name + '" (' + lyr.inPoint.toFixed(2) + 's).', {
            targetLayer: lyr.name,
            time: lyr.inPoint
        });
    }

    /**
     * 13. Move CTI to Selected Layer Middle Point
     */
    function executeGoToMid(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.warning('Select a layer to move CTI to its Mid Point.');
        }

        var lyr = selected[0];
        var midTime = (lyr.inPoint + lyr.outPoint) / 2;
        comp.time = midTime;

        return Host.success('CTI moved to MID point of "' + lyr.name + '" (' + midTime.toFixed(2) + 's).', {
            targetLayer: lyr.name,
            time: midTime
        });
    }

    /**
     * 14. Move CTI to Selected Layer End (Out Point)
     */
    function executeGoToOut(params) {
        if (!app.project || !app.project.activeItem || !(app.project.activeItem instanceof CompItem)) {
            return Host.error('Open a composition first.');
        }

        var comp = app.project.activeItem;
        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.warning('Select a layer to move CTI to its Out Point.');
        }

        var lyr = selected[0];
        comp.time = lyr.outPoint;

        return Host.success('CTI moved to OUT point of "' + lyr.name + '" (' + lyr.outPoint.toFixed(2) + 's).', {
            targetLayer: lyr.name,
            time: lyr.outPoint
        });
    }

    /**
     * 10. Toggle Solo State for Selected Layers:
     * Toggles the AE native layer.solo property for selected layers.
     * - Single layer: inverts its current solo state.
     * - Multiple layers: if any are un-soloed, solos all selected; if all are already soloed, un-solos all.
     * - Respects AE undo history ('SenseyFlow - Toggle Solo').
     * - Safe error handling for empty compositions and unselected layers.
     * @param {Object} [params]
     * @returns {Object} Structured response envelope
     */
    function executeToggleSolo(params) {
        var check = validateCompAndSelection();
        if (!check.valid) return Host.error(check.error);

        var comp = check.comp;
        var filter = Host.Core.Layers.getEditableLayers(check.selected);
        if (filter.editable.length === 0) {
            return Host.error('Locked layer(s) cannot be soloed.');
        }

        var editable = filter.editable;

        // Check if all editable selected layers are currently soloed
        var allCurrentlySolo = true;
        for (var i = 0; i < editable.length; i++) {
            if (!editable[i].solo) {
                allCurrentlySolo = false;
                break;
            }
        }
        var targetSolo = !allCurrentlySolo;
        var modifiedCount = 0;

        Host.Core.Helpers.withUndo('SenseyFlow - Toggle Solo', function () {
            for (var j = 0; j < editable.length; j++) {
                try {
                    editable[j].solo = targetSolo;
                    modifiedCount++;
                } catch (eSolo) {}
            }
        });

        var stateText = targetSolo ? 'Soloed' : 'Un-soloed';
        var msg = stateText + ' ' + modifiedCount + ' layer(s).';
        if (filter.lockedCount > 0) {
            msg += ' (Locked layer(s) skipped.)';
        }

        return Host.success(msg, {
            count: modifiedCount,
            solo: targetSolo,
            allSolo: targetSolo,
            lockedSkipped: filter.lockedCount
        });
    }

    /**
     * Action dispatcher for Timeline Tools
     */
    function handleAction(action, params) {
        var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (cleanAction) {
            case 'ping':
                return Host.success('Timeline Tools router ready.', { feature: 'timeline', status: 'ready' });

            case 'solo':
            case 'reverse':
            case 'togglesolo':
                return executeToggleSolo(params);

            case 'nextlayer':
            case 'nextlayerplayhead':
            case 'next':
                return executeNextLayer(params);

            case 'prevlayer':
            case 'previouslayer':
            case 'prev':
                return executePrevLayer(params);

            case 'gotoin':
            case 'ctiin':
            case 'in':
                return executeGoToIn(params);

            case 'gotomid':
            case 'ctimid':
            case 'mid':
                return executeGoToMid(params);

            case 'gotoout':
            case 'ctiout':
            case 'out':
                return executeGoToOut(params);

            case 'sequence':
                return executeSequence(params);

            case 'offset':
                return executeOffset(params);

            case 'stagger':
                var stagParams = params || {};
                stagParams.mode = 'stagger';
                return executeOffset(stagParams);

            case 'splitleft':
                return executeSplit(params, 'left');

            case 'splitright':
                return executeSplit(params, 'right');

            case 'split':
            case 'splitlayer':
            case 'cut':
                var spSide = (params && params.side) ? String(params.side).toLowerCase() : 'left';
                return executeSplit(params, spSide);

            case 'splitboth':
                return executeSplit(params, 'both');

            case 'trimworkarea':
                return executeTrimWorkArea(params);

            case 'trimleft':
                return executeTrimPlayhead(params, 'left');

            case 'trimright':
                return executeTrimPlayhead(params, 'right');

            case 'extendcomp':
            case 'extendtocomp':
                return executeExtendToComp(params);

            case 'setduration':
                return executeSetDuration(params);

            case 'shiftin':
                return executeShift(params, 'in');

            case 'shiftout':
                return executeShift(params, 'out');

            case 'shiftleft':
                return executeShift(params, 'left');

            case 'shiftright':
                return executeShift(params, 'right');

            case 'shift':
                var shTarget = 'left';
                if (params) {
                    if (params.target) shTarget = String(params.target).toLowerCase();
                    else if (params.direction) shTarget = String(params.direction).toLowerCase();
                }
                return executeShift(params, shTarget);

            case 'ripplemove':
            case 'ripple':
                return executeRippleMove(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Timeline Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('timeline', handleAction);
})($.global);
