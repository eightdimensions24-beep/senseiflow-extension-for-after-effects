/**
 * SenseyFlow Feature Router - Expression Tools
 * @module SenseyFlowHost.Features.ExpressionTools
 * 
 * STEP 10: Real After Effects Expression Management & Presets
 * 1. Remove Expression (selective, non-destructive to keyframes/values)
 * 2. Enable / Disable Expression (native AE expressionEnabled state)
 * 3. Copy Expression (in-memory clipboard of source text & state)
 * 4. Paste Expression (safe compatibility checks, overwrite protection)
 * 5. Built-in Expression Presets (Loop, Ping Pong, Offset, Wiggle, Smooth Wiggle, Random, Float, Simple Bounce)
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Features = Host.Features || {};

    // Standard motion-design expression presets
    var EXPRESSION_PRESETS = {
        'loop': 'loopOut("cycle");',
        'loopin': 'loopIn("cycle");',
        'loopout': 'loopOut("cycle");',
        'pingpong': 'loopOut("pingpong");',
        'offset': 'loopOut("offset");',
        'cycle': 'loopOut("cycle");',
        'wiggle': 'var freq = 3;\nvar amp = 25;\nwiggle(freq, amp);',
        'smoothwiggle': 'var freq = 1;\nvar amp = 15;\nvar octaves = 2;\nwiggle(freq, amp, octaves);',
        'random': 'seedRandom(index, true);\nif ((value.length !== undefined && value.length > 1) || (value instanceof Array)) {\n    var res = [];\n    for (var i = 0; i < value.length; i++) res[i] = random(value[i] * 0.8, value[i] * 1.2);\n    res;\n} else {\n    random(value * 0.8, value * 1.2);\n}',
        'float': 'var speed = 2;\nvar amp = 15;\nif ((value.length !== undefined && value.length > 1) || (value instanceof Array)) {\n    var res = [];\n    for (var i = 0; i < value.length; i++) res[i] = value[i];\n    res[1] += Math.sin(time * speed) * amp;\n    res;\n} else {\n    value + Math.sin(time * speed) * amp;\n}',
        'bounce': '// Simple bounce overshoot\nvar freq = 3;\nvar decay = 5;\nvar n = 0;\nif (numKeys > 0) {\n    n = nearestKey(time).index;\n    if (key(n).time > time) n--;\n}\nif (n > 0) {\n    var t = time - key(n).time;\n    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);\n    var factor = 0.05 * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);\n    if ((value.length !== undefined && value.length > 1) || (value instanceof Array)) {\n        var res = [];\n        for (var i = 0; i < value.length; i++) res[i] = value[i] + (v[i] !== undefined ? v[i] * factor : 0);\n        res;\n    } else {\n        value + v * factor;\n    }\n} else {\n    value;\n}',
        'overshoot': '// Dynamic overshoot curve\nvar freq = 3;\nvar decay = 5;\nif (numKeys > 0 && time > key(numKeys).time) {\n    var t = time - key(numKeys).time;\n    var v = velocityAtTime(key(numKeys).time - thisComp.frameDuration / 10);\n    var factor = 0.08 * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);\n    if ((value.length !== undefined && value.length > 1) || (value instanceof Array)) {\n        var res = [];\n        for (var i = 0; i < value.length; i++) res[i] = value[i] + (v[i] !== undefined ? v[i] * factor : 0);\n        res;\n    } else {\n        value + v * factor;\n    }\n} else {\n    value;\n}',
        'flicker': '// Strobe flicker\nvar minVal = 20;\nvar maxVal = 100;\nMath.round(Math.random()) ? maxVal : minVal;',
        'time': '// Continuous time-based motion\nvar speed = 100;\ntime * speed;',
        'repeater': '// Index staggered follow\nvar delay = 0.1;\nif (index > 1) {\n    thisComp.layer(index - 1).transform.position.valueAtTime(time - delay);\n} else {\n    value;\n}'
    };

    /**
     * Remove expressions from selected properties
     */
    function executeRemove(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var props = Host.Core.Expressions.getSelectedExpressionProperties(comp, params);
        if (!props || props.length === 0) {
            return Host.error('No expression-capable properties selected.');
        }

        var removedCount = 0;
        var skippedCount = 0;

        app.beginUndoGroup('SenseyFlow - Remove Expression');
        try {
            for (var i = 0; i < props.length; i++) {
                var p = props[i];
                var res = Host.Core.Expressions.removeExpression(p);
                if (res.success && res.wasRemoved) {
                    removedCount++;
                } else {
                    skippedCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to remove expressions: ' + err.message);
        } finally {
            app.endUndoGroup();
        }

        if (removedCount === 0) {
            return Host.error('No expressions found on selected properties.');
        }

        var propWord = (removedCount === 1) ? 'property.' : 'properties.';
        return Host.success('Removed expressions from ' + removedCount + ' ' + propWord, {
            removedCount: removedCount,
            skippedCount: skippedCount
        });
    }

    /**
     * Recursively clear all expressions across selected layers or properties
     * Traverses all transform properties, effects, masks, shapes, and layer styles.
     * Clears expressions by setting prop.expression = '' without modifying keyframes or values.
     */
    function executeClearExpressions(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var selected = comp.selectedLayers;
        var selProps = comp.selectedProperties;

        if ((!selected || selected.length === 0) && (!selProps || selProps.length === 0)) {
            return Host.error('Select at least one layer or property to clear expressions.');
        }

        var clearedCount = 0;

        function clearGroup(propGroup) {
            if (!propGroup || !propGroup.numProperties) return;
            for (var pIdx = 1; pIdx <= propGroup.numProperties; pIdx++) {
                var p = propGroup.property(pIdx);
                if (!p) continue;
                if (p.propertyType === PropertyType.PROPERTY) {
                    if (p.canSetExpression && p.expression && p.expression.length > 0) {
                        try {
                            p.expression = '';
                            clearedCount++;
                        } catch (eClr) {}
                    }
                } else if (p.propertyType === PropertyType.INDEXED_GROUP || p.propertyType === PropertyType.NAMED_GROUP) {
                    clearGroup(p);
                }
            }
        }

        app.beginUndoGroup('SenseyFlow - Clear Expressions');
        try {
            // Priority 1: Specifically selected properties in timeline
            if (selProps && selProps.length > 0) {
                for (var sp = 0; sp < selProps.length; sp++) {
                    var pr = selProps[sp];
                    if (pr && pr.propertyType === PropertyType.PROPERTY) {
                        if (pr.canSetExpression && pr.expression && pr.expression.length > 0) {
                            try {
                                pr.expression = '';
                                clearedCount++;
                            } catch (ePr) {}
                        }
                    } else if (pr && (pr.propertyType === PropertyType.INDEXED_GROUP || pr.propertyType === PropertyType.NAMED_GROUP)) {
                        clearGroup(pr);
                    }
                }
            } else if (selected && selected.length > 0) {
                // Priority 2: Selected layers - recursively clear all properties
                for (var l = 0; l < selected.length; l++) {
                    var lyr = selected[l];
                    if (lyr.locked) continue;
                    clearGroup(lyr);
                }
            }
        } catch (err) {
            return Host.error('Failed to clear expressions: ' + err.message);
        } finally {
            app.endUndoGroup();
        }

        if (clearedCount === 0) {
            return Host.success('No active expressions found to clear on selection.', { clearedCount: 0 });
        }

        return Host.success('Cleared ' + clearedCount + ' expression(s) across selection.', {
            clearedCount: clearedCount
        });
    }

    /**
     * Enable native expression evaluation on selected properties
     */
    function executeEnable(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var props = Host.Core.Expressions.getSelectedExpressionProperties(comp, params);
        if (!props || props.length === 0) {
            return Host.error('No expression-capable properties selected.');
        }

        var enabledCount = 0;
        var alreadyCount = 0;
        var noExprCount = 0;

        app.beginUndoGroup('SenseyFlow - Enable Expression');
        try {
            for (var i = 0; i < props.length; i++) {
                var p = props[i];
                var info = Host.Core.Expressions.getExpression(p);
                if (!info.hasExpression) {
                    noExprCount++;
                    continue;
                }
                if (info.enabled) {
                    alreadyCount++;
                    continue;
                }
                var res = Host.Core.Expressions.setExpressionEnabled(p, true);
                if (res.success && res.changed) {
                    enabledCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to enable expressions: ' + err.message);
        } finally {
            app.endUndoGroup();
        }

        if (enabledCount === 0) {
            if (alreadyCount > 0) {
                return Host.success('Selected expressions are already enabled.', { count: alreadyCount });
            }
            return Host.error('No expressions found to enable on selected properties.');
        }

        var propWord = (enabledCount === 1) ? 'property.' : 'properties.';
        return Host.success('Enabled expressions on ' + enabledCount + ' ' + propWord, {
            enabledCount: enabledCount
        });
    }

    /**
     * Disable native expression evaluation on selected properties without deleting expression code
     */
    function executeDisable(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var props = Host.Core.Expressions.getSelectedExpressionProperties(comp, params);
        if (!props || props.length === 0) {
            return Host.error('No expression-capable properties selected.');
        }

        var disabledCount = 0;
        var alreadyCount = 0;
        var noExprCount = 0;

        app.beginUndoGroup('SenseyFlow - Disable Expression');
        try {
            for (var i = 0; i < props.length; i++) {
                var p = props[i];
                var info = Host.Core.Expressions.getExpression(p);
                if (!info.hasExpression) {
                    noExprCount++;
                    continue;
                }
                if (!info.enabled) {
                    alreadyCount++;
                    continue;
                }
                var res = Host.Core.Expressions.setExpressionEnabled(p, false);
                if (res.success && res.changed) {
                    disabledCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to disable expressions: ' + err.message);
        } finally {
            app.endUndoGroup();
        }

        if (disabledCount === 0) {
            if (alreadyCount > 0) {
                return Host.success('Selected expressions are already disabled.', { count: alreadyCount });
            }
            return Host.error('No expressions found to disable on selected properties.');
        }

        var propWord = (disabledCount === 1) ? 'property.' : 'properties.';
        return Host.success('Disabled expressions on ' + disabledCount + ' ' + propWord, {
            disabledCount: disabledCount
        });
    }

    /**
     * Copy expression from the first selected property that possesses one
     */
    function executeCopy(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var props = Host.Core.Expressions.getSelectedExpressionProperties(comp, params);
        if (!props || props.length === 0) {
            return Host.error('Select a property containing an expression to copy.');
        }

        for (var i = 0; i < props.length; i++) {
            var p = props[i];
            var info = Host.Core.Expressions.getExpression(p);
            if (info.hasExpression) {
                return Host.success('Expression copied.', {
                    type: 'expression',
                    expression: info.expression,
                    enabled: info.enabled,
                    propertyName: p.name,
                    version: 1
                });
            }
        }

        return Host.error('No expression found on selected properties to copy.');
    }

    /**
     * Paste expression onto selected compatible properties
     */
    function executePaste(params) {
        params = params || {};
        var exprText = params.expression;
        if (typeof exprText !== 'string' || exprText.length === 0) {
            return Host.error('No expression code provided to paste.');
        }

        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var props = Host.Core.Expressions.getSelectedExpressionProperties(comp, params);
        if (!props || props.length === 0) {
            return Host.error('No compatible properties selected to paste expression.');
        }

        var pastedCount = 0;
        var existingCount = 0;
        var errorCount = 0;
        var overwrite = Boolean(params.overwrite);

        app.beginUndoGroup('SenseyFlow - Paste Expression');
        try {
            for (var i = 0; i < props.length; i++) {
                var p = props[i];
                var hasExpr = Host.Core.Expressions.hasExpression(p);

                // Expression stack safety: do not silently overwrite without explicit permission
                if (hasExpr && !overwrite) {
                    existingCount++;
                    continue;
                }

                var res = Host.Core.Expressions.setExpression(p, exprText);
                if (res.success) {
                    pastedCount++;
                    if (params.enabled !== undefined) {
                        try { p.expressionEnabled = Boolean(params.enabled); } catch (e) {}
                    }
                } else {
                    errorCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to paste expression: ' + err.message);
        } finally {
            app.endUndoGroup();
        }

        if (pastedCount === 0) {
            if (existingCount > 0) {
                return Host.error('Existing expression detected. Replace manually or remove it first.', 'EXISTING_EXPRESSION_DETECTED');
            }
            return Host.error('Could not apply expression to selected properties.');
        }

        var msg = 'Expression pasted to ' + pastedCount + (pastedCount === 1 ? ' property.' : ' properties.');
        if (existingCount > 0) {
            msg += ' ' + existingCount + (existingCount === 1 ? ' property had an existing expression skipped.' : ' properties had existing expressions skipped.');
        }
        if (errorCount > 0) {
            msg += ' ' + errorCount + (errorCount === 1 ? ' property was incompatible.' : ' properties were incompatible.');
        }

        return Host.success(msg, {
            pastedCount: pastedCount,
            existingCount: existingCount,
            errorCount: errorCount
        });
    }

    /**
     * Apply built-in or custom expression preset to selected properties
     */
    function executeApplyPreset(params) {
        params = params || {};
        var exprText = '';

        if (params.customCode && typeof params.customCode === 'string' && params.customCode.length > 0) {
            exprText = params.customCode;
        } else {
            var presetKey = String(params.preset || '').toLowerCase().replace(/[\s\-_]/g, '');
            if (!EXPRESSION_PRESETS.hasOwnProperty(presetKey)) {
                return Host.error('Unknown expression preset: ' + params.preset);
            }
            exprText = EXPRESSION_PRESETS[presetKey];
        }

        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var props = Host.Core.Expressions.getSelectedExpressionProperties(comp, params);
        if (!props || props.length === 0) {
            return Host.error('No expression-capable properties selected.');
        }

        var appliedCount = 0;
        var existingCount = 0;
        var errorCount = 0;
        var overwrite = Boolean(params.overwrite);

        app.beginUndoGroup('SenseyFlow - Apply Expression Preset');
        try {
            for (var i = 0; i < props.length; i++) {
                var p = props[i];
                var hasExpr = Host.Core.Expressions.hasExpression(p);

                if (hasExpr && !overwrite) {
                    existingCount++;
                    continue;
                }

                var res = Host.Core.Expressions.setExpression(p, exprText);
                if (res.success) {
                    appliedCount++;
                } else {
                    errorCount++;
                }
            }
        } catch (err) {
            return Host.error('Failed to apply expression preset: ' + err.message);
        } finally {
            app.endUndoGroup();
        }

        if (appliedCount === 0) {
            if (existingCount > 0) {
                return Host.error('Existing expression detected. Replace manually or remove it first.', 'EXISTING_EXPRESSION_DETECTED');
            }
            return Host.error('Failed to apply expression preset to selected properties.');
        }

        var msg = 'Expression preset applied to ' + appliedCount + (appliedCount === 1 ? ' property.' : ' properties.');
        if (existingCount > 0) {
            msg += ' ' + existingCount + ' skipped due to existing expression.';
        }

        return Host.success(msg, {
            appliedCount: appliedCount,
            existingCount: existingCount,
            errorCount: errorCount
        });
    }

    /**
     * Read expression from first selected property for preview / editor
     */
    function executeReadExpression(params) {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('No active composition found.');
        }

        var props = Host.Core.Expressions.getSelectedExpressionProperties(comp, params);
        if (!props || props.length === 0) {
            return Host.error('No expression-capable properties selected.');
        }

        for (var i = 0; i < props.length; i++) {
            var p = props[i];
            var info = Host.Core.Expressions.getExpression(p);
            if (info.hasExpression) {
                return Host.success('Expression retrieved.', {
                    expression: info.expression,
                    propertyName: p.name,
                    enabled: info.enabled
                });
            }
        }

        return Host.error('Selected property does not have an expression.');
    }

    /**
     * Main feature router for Expression Tools
     */
    function handleAction(action, params) {
        var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (cleanAction) {
            case 'remove':
            case 'removeexpression':
                return executeRemove(params);

            case 'removeexpressions':
                if (Host.Features && Host.Features.UtilityTools && typeof Host.Features.UtilityTools.removeExpressions === 'function') {
                    return Host.Features.UtilityTools.removeExpressions(params);
                }
                return executeRemove(params);

            case 'clear':
            case 'clearexpression':
            case 'clearexpressions':
                return executeClearExpressions(params);

            case 'enable':
            case 'enableexpression':
                return executeEnable(params);

            case 'disable':
            case 'disableexpression':
                return executeDisable(params);

            case 'copy':
            case 'copyexpression':
                return executeCopy(params);

            case 'paste':
            case 'pasteexpression':
                return executePaste(params);

            case 'applypreset':
            case 'preset':
            case 'apply':
                return executeApplyPreset(params);

            case 'read':
            case 'readexpression':
            case 'get':
                return executeReadExpression(params);

            case 'ping':
                return Host.success('Expression Tools router ready.', { feature: 'expressions', status: 'ready' });

            default:
                return Host.error('Action "' + action + '" is not implemented for Expression Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.Features.ExpressionTools = {
        remove: executeRemove,
        clear: executeClearExpressions,
        enable: executeEnable,
        disable: executeDisable,
        copy: executeCopy,
        paste: executePaste,
        applyPreset: executeApplyPreset,
        readExpression: executeReadExpression,
        PRESETS: EXPRESSION_PRESETS
    };

    Host.registerFeature('expressions', handleAction);
    Host.registerFeature('expression', handleAction);
})($.global);
