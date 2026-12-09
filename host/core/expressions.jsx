/**
 * SenseyFlow Core Expressions
 * @namespace SenseyFlowHost.Core.Expressions
 * 
 * Shared expression injection, discovery, validation, and bounce formula utilities.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var Expressions = {
        /**
         * Get selected expression-capable properties from active composition
         * Inspects activeItem.selectedProperties. If none selected and layer target is specified,
         * can optionally look up properties on selectedLayers.
         * @param {CompItem} comp 
         * @param {Object} [options]
         * @returns {Array<Property>}
         */
        getSelectedExpressionProperties: function (comp, options) {
            var results = [];
            if (!comp || !(comp instanceof CompItem)) {
                return results;
            }

            options = options || {};
            var selProps = comp.selectedProperties;

            if (selProps && selProps.length > 0) {
                for (var i = 0; i < selProps.length; i++) {
                    var p = selProps[i];
                    // Verify property is an individual Property (not PropertyGroup) and supports expressions
                    if (p && p.propertyType === PropertyType.PROPERTY && p.canSetExpression) {
                        results.push(p);
                    }
                }
            } else if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                var targetName = options.targetProperty ? String(options.targetProperty).toLowerCase() : null;
                for (var j = 0; j < comp.selectedLayers.length; j++) {
                    var layer = comp.selectedLayers[j];
                    if (layer.locked) continue;

                    var tr = layer.property('ADBE Transform Group') || layer.property('Transform');
                    if (targetName) {
                        var matchedProp = null;
                        if (targetName === 'position' || targetName === 'pos') {
                            matchedProp = tr ? (tr.property('ADBE Position') || tr.property('Position')) : null;
                        } else if (targetName === 'scale') {
                            matchedProp = tr ? (tr.property('ADBE Scale') || tr.property('Scale')) : null;
                        } else if (targetName === 'rotation' || targetName === 'rot') {
                            matchedProp = tr ? (tr.property('ADBE Rotate Z') || tr.property('ADBE Rotate') || tr.property('Rotation')) : null;
                        } else if (targetName === 'opacity') {
                            matchedProp = tr ? (tr.property('ADBE Opacity') || tr.property('Opacity')) : null;
                        } else if (targetName === 'anchor' || targetName === 'anchorpoint') {
                            matchedProp = tr ? (tr.property('ADBE Anchor Point') || tr.property('Anchor Point')) : null;
                        }

                        if (matchedProp && matchedProp.canSetExpression) {
                            results.push(matchedProp);
                        }
                    } else {
                        // Intelligent fallback: check for animated properties first
                        var foundAnimated = false;
                        if (Host.Core && Host.Core.Keyframes && typeof Host.Core.Keyframes.findAnimatedProperties === 'function') {
                            var animProps = Host.Core.Keyframes.findAnimatedProperties(layer, true);
                            for (var ap = 0; ap < animProps.length; ap++) {
                                var aProp = animProps[ap];
                                if (aProp && aProp.canSetExpression && aProp.numKeys > 0) {
                                    results.push(aProp);
                                    foundAnimated = true;
                                }
                            }
                        }
                        if (!foundAnimated && tr) {
                            var checkProps = [
                                tr.property('ADBE Position') || tr.property('Position'),
                                tr.property('ADBE Scale') || tr.property('Scale'),
                                tr.property('ADBE Rotate Z') || tr.property('ADBE Rotate') || tr.property('Rotation'),
                                tr.property('ADBE Opacity') || tr.property('Opacity')
                            ];
                            for (var cp = 0; cp < checkProps.length; cp++) {
                                var propToCheck = checkProps[cp];
                                if (propToCheck && propToCheck.canSetExpression && propToCheck.numKeys > 0) {
                                    results.push(propToCheck);
                                    foundAnimated = true;
                                }
                            }
                        }
                        // If no keyframes, default to Position
                        if (!foundAnimated && tr) {
                            var defaultPos = tr.property('ADBE Position') || tr.property('Position');
                            if (defaultPos && defaultPos.canSetExpression) {
                                results.push(defaultPos);
                            }
                        }
                    }
                }
            }

            return results;
        },

        /**
         * Check if a property currently has an active, non-empty expression
         * @param {Property} prop 
         * @returns {boolean}
         */
        hasExpression: function (prop) {
            if (!prop || !prop.canSetExpression) return false;
            try {
                var expr = prop.expression;
                return (typeof expr === 'string' && expr.length > 0);
            } catch (e) {
                return false;
            }
        },

        /**
         * Safely inspect and read property expression information
         * @param {Property} prop 
         * @returns {{hasExpression: boolean, expression: string, enabled: boolean, error?: string}}
         */
        getExpression: function (prop) {
            if (!prop || !prop.canSetExpression) {
                return { hasExpression: false, expression: '', enabled: false, error: 'Property does not support expressions.' };
            }
            try {
                var expr = prop.expression || '';
                var isEnabled = Boolean(prop.expressionEnabled);
                var errStr = prop.expressionError || '';
                return {
                    hasExpression: expr.length > 0,
                    expression: expr,
                    enabled: isEnabled,
                    error: errStr
                };
            } catch (err) {
                return { hasExpression: false, expression: '', enabled: false, error: err.message };
            }
        },

        /**
         * Safely set an expression on a property with error rollback
         * @param {Property} prop 
         * @param {string} expr 
         * @returns {{success: boolean, error?: string}}
         */
        setExpression: function (prop, expr) {
            if (!prop || !prop.canSetExpression) {
                return { success: false, error: 'Property cannot hold expressions.' };
            }
            if (typeof expr !== 'string') {
                return { success: false, error: 'Expression must be a string.' };
            }

            var previousExpr = '';
            var hadPrev = false;
            try {
                previousExpr = prop.expression || '';
                hadPrev = (previousExpr.length > 0);
            } catch (e) {}

            try {
                prop.expression = expr;
                if (prop.expressionError && prop.expressionError.length > 0) {
                    var aeErr = prop.expressionError;
                    // Roll back to previous state if syntax error occurred
                    try {
                        prop.expression = hadPrev ? previousExpr : '';
                    } catch (rollErr) {}
                    return { success: false, error: 'After Effects Expression Error: ' + aeErr };
                }
                return { success: true };
            } catch (err) {
                try {
                    prop.expression = hadPrev ? previousExpr : '';
                } catch (rollErr) {}
                return { success: false, error: err.message };
            }
        },

        /**
         * Safely remove expression from a property without modifying values or keyframes
         * @param {Property} prop 
         * @returns {{success: boolean, wasRemoved: boolean, error?: string}}
         */
        removeExpression: function (prop) {
            if (!prop || !prop.canSetExpression) {
                return { success: false, wasRemoved: false, error: 'Property does not support expressions.' };
            }
            try {
                var current = prop.expression || '';
                if (current.length === 0) {
                    return { success: true, wasRemoved: false };
                }
                prop.expression = '';
                return { success: true, wasRemoved: true };
            } catch (err) {
                return { success: false, wasRemoved: false, error: err.message };
            }
        },

        /**
         * Safely enable or disable an existing expression
         * @param {Property} prop 
         * @param {boolean} enabled 
         * @returns {{success: boolean, changed: boolean, error?: string}}
         */
        setExpressionEnabled: function (prop, enabled) {
            if (!prop || !prop.canSetExpression) {
                return { success: false, changed: false, error: 'Property does not support expressions.' };
            }
            try {
                var current = prop.expression || '';
                if (current.length === 0) {
                    return { success: false, changed: false, error: 'Property has no expression to toggle.' };
                }
                var targetState = Boolean(enabled);
                if (prop.expressionEnabled === targetState) {
                    return { success: true, changed: false };
                }
                prop.expressionEnabled = targetState;
                return { success: true, changed: true };
            } catch (err) {
                return { success: false, changed: false, error: err.message };
            }
        },

        /**
         * Generate a production-ready, vector-compatible inertial bounce expression.
         * Detects velocity from the animated property and triggers cleanly after the final keyframe.
         * Before the final keyframe, the original keyframe animation executes untouched.
         * Handles scalar (Rotation, Opacity, Slider) and multi-dimensional (Position, Scale) properties.
         * Compatible with both Legacy ExtendScript and Modern JavaScript expression engines.
         * 
         * @param {number} [duration=2.0] Maximum bounce oscillation duration in seconds
         * @param {number} [amplitude=0.08] Bounce intensity amplitude
         * @param {number} [frequency=3.0] Oscillation frequency in Hz
         * @param {number} [decay=5.0] Damping decay coefficient
         * @returns {string} AE expression script
         */
        generateBounceExpression: function (duration, amplitude, frequency, decay) {
            var dur = Number(duration);
            if (isNaN(dur) || dur <= 0) dur = 2.0;

            var amp = Number(amplitude);
            if (isNaN(amp) || amp <= 0) amp = 0.08;

            var freq = Number(frequency);
            if (isNaN(freq) || freq <= 0) freq = 3.0;

            var dec = Number(decay);
            if (isNaN(dec) || dec <= 0) dec = 5.0;

            var lines = [
                '// SenseyFlow Inertial Bounce (Vector & Scalar Safe)',
                'var sfDur = ' + dur.toFixed(3) + ';',
                'var sfAmp = ' + amp.toFixed(4) + ';',
                'var sfFreq = ' + freq.toFixed(2) + ';',
                'var sfDecay = ' + dec.toFixed(2) + ';',
                '',
                'var sfN = 0;',
                'if (numKeys > 0) {',
                '    sfN = nearestKey(time).index;',
                '    if (key(sfN).time > time) {',
                '        sfN--;',
                '    }',
                '}',
                'if (sfN > 0) {',
                '    var sfT = time - key(sfN).time;',
                '    if (sfT > 0 && sfT < sfDur) {',
                '        var sfVel = velocityAtTime(key(sfN).time - thisComp.frameDuration / 10);',
                '        var sfOsc = sfAmp * Math.sin(sfFreq * sfT * 2 * Math.PI) / Math.exp(sfDecay * sfT);',
                '        if (value instanceof Array) {',
                '            var sfRes = value.slice();',
                '            for (var sfI = 0; sfI < value.length; sfI++) {',
                '                sfRes[sfI] = value[sfI] + (sfVel[sfI] || 0) * sfOsc;',
                '            }',
                '            sfRes;',
                '        } else {',
                '            value + sfVel * sfOsc;',
                '        }',
                '    } else {',
                '        value;',
                '    }',
                '} else {',
                '    value;',
                '}'
            ];

            return lines.join('\n');
        }
    };

    Host.Core.Expressions = Expressions;
})($.global);
