/**
 * SenseyFlow Feature Router - Text Splitter
 * @module SenseyFlowHost.Features.TextSplitter
 * 
 * Commercial-grade After Effects Text Splitting engine:
 * Splits Text Layers by WORD or LETTER into independent layers with zero visual jumping.
 * Each word/letter layer preserves the exact visual placement, font styling,
 * fill color, stroke, tracking, leading, justification, transforms, and timing.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Split a Text Layer into individual word or letter layers
     * @param {Object} [params]
     * @param {'word'|'letter'} [params.mode='word']
     * @returns {Object} Structured response
     */
    function executeSplitText(params) {
        if (!app.project) {
            return Host.error('No project open in After Effects.');
        }

        if (Host._isTextSplitting) {
            return Host.error('Text split operation is already in progress.');
        }

        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Open an active composition first.');
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return Host.error('Select a Text Layer to split.');
        }

        var sourceLayer = selected[0];
        if (sourceLayer.locked) {
            return Host.error('Selected layer "' + sourceLayer.name + '" is locked. Unlock it first.');
        }

        var isText = (Host.Core.Layers && typeof Host.Core.Layers.isTextLayer === 'function')
            ? Host.Core.Layers.isTextLayer(sourceLayer)
            : ((sourceLayer.matchName === 'ADBE Text Layer') || (typeof TextLayer !== 'undefined' && sourceLayer instanceof TextLayer) || Boolean(sourceLayer.property('ADBE Text Properties')));
        if (!isText) {
            return Host.error('Selected layer is not a Text Layer.');
        }

        var sourceTextProp = sourceLayer.property('ADBE Text Properties');
        if (!sourceTextProp) {
            return Host.error('Could not access text properties on selected layer.');
        }

        var textDocProp = sourceTextProp.property('ADBE Text Document');
        if (!textDocProp) {
            return Host.error('Could not access text document on selected layer.');
        }

        var origDoc = textDocProp.value;
        var fullString = String(origDoc.text || '');
        if (!fullString || fullString.replace(/\s/g, '').length === 0) {
            return Host.error('Selected Text Layer contains no text.');
        }

        var mode = String(params && (params.mode || params.type) || 'word').toLowerCase();
        if (mode !== 'letter') mode = 'word';

        // Parse tokens according to mode
        var tokens = [];
        if (mode === 'word') {
            // Intelligent word parsing: contiguous non-whitespace sequences
            var wordRegex = /\S+/g;
            var match;
            var wordSafety = 0;
            while ((match = wordRegex.exec(fullString)) !== null && wordSafety++ < 100000) {
                tokens.push({
                    text: match[0],
                    start: match.index,
                    end: match.index + match[0].length
                });
            }
        } else {
            // Letter mode: every visible, non-whitespace character (supports Unicode surrogate pairs)
            for (var c = 0; c < fullString.length; c++) {
                var code = fullString.charCodeAt(c);
                var charLen = 1;
                if (code >= 0xD800 && code <= 0xDBFF && (c + 1) < fullString.length) {
                    charLen = 2;
                }
                var ch = fullString.substr(c, charLen);
                if (!/\s/.test(ch)) {
                    tokens.push({
                        text: ch,
                        start: c,
                        end: c + charLen
                    });
                }
                if (charLen === 2) {
                    c++;
                }
            }
        }

        if (tokens.length === 0) {
            return Host.error('No visible characters found to split.');
        }

        if (tokens.length === 1) {
            return {
                success: false,
                warning: true,
                message: 'Text layer contains only 1 ' + (mode === 'letter' ? 'character' : 'word') + '. Nothing to split.'
            };
        }

        var t = comp.time;
        var createdLayers = [];
        var origName = sourceLayer.name;
        var hasAnchorKeys = (sourceLayer.anchorPoint.numKeys > 0);
        var measureLayer = null;

        Host._isTextSplitting = true;
        app.beginUndoGroup('SenseyFlow - Text Splitter');
        try {
            // Create a temporary measurement layer duplicated from source to measure bounds
            measureLayer = sourceLayer.duplicate();
            var measureDocProp = measureLayer.property('ADBE Text Properties').property('ADBE Text Document');

            function measureString(str) {
                var d = measureDocProp.value;
                d.text = str;
                measureDocProp.setValue(d);
                return measureLayer.sourceRectAtTime(t, false);
            }

            // Deselect all layers in comp for clean result selection
            var selLyrs = comp.selectedLayers;
            for (var d = selLyrs.length - 1; d >= 0; d--) {
                try { selLyrs[d].selected = false; } catch (eDesel) {}
            }

            for (var i = 0; i < tokens.length; i++) {
                var tok = tokens[i];
                var textBeforeTok = fullString.substring(0, tok.start);

                // Compute line index and line boundaries with CRLF safety
                var lineIndex = 0;
                var lineStartIdx = 0;
                for (var cIdx = 0; cIdx < textBeforeTok.length; cIdx++) {
                    var chLine = textBeforeTok.charAt(cIdx);
                    if (chLine === '\r') {
                        lineIndex++;
                        lineStartIdx = cIdx + 1;
                        if (cIdx + 1 < textBeforeTok.length && textBeforeTok.charAt(cIdx + 1) === '\n') {
                            cIdx++;
                            lineStartIdx = cIdx + 1;
                        }
                    } else if (chLine === '\n') {
                        lineIndex++;
                        lineStartIdx = cIdx + 1;
                    }
                }
                var lineEndIdx = fullString.indexOf('\n', tok.start);
                var rEndIdx = fullString.indexOf('\r', tok.start);
                if (rEndIdx !== -1 && (lineEndIdx === -1 || rEndIdx < lineEndIdx)) {
                    lineEndIdx = rEndIdx;
                }
                if (lineEndIdx === -1) lineEndIdx = fullString.length;

                var fullLineText = fullString.substring(lineStartIdx, lineEndIdx);
                var linePrefix = fullString.substring(lineStartIdx, tok.start);

                // 1. Measure the current line in the original layer justification to find where the line starts
                var dLine = measureDocProp.value;
                dLine.text = fullLineText;
                measureDocProp.setValue(dLine);
                var rectOrigLine = measureLayer.sourceRectAtTime(t, false);
                var lineLeft = rectOrigLine.left;

                // 2. Measure offset from the start of the line using left justification
                var dMeasure = measureDocProp.value;
                try {
                    if (typeof ParagraphJustification !== 'undefined' && ParagraphJustification.LEFT_JUSTIFY) {
                        dMeasure.justification = ParagraphJustification.LEFT_JUSTIFY;
                    }
                } catch (eJust) {}

                var xOffset = 0;
                if (linePrefix.length > 0) {
                    dMeasure.text = linePrefix + tok.text;
                    measureDocProp.setValue(dMeasure);
                    var rectBoth = measureLayer.sourceRectAtTime(t, false);

                    dMeasure.text = tok.text;
                    measureDocProp.setValue(dMeasure);
                    var rectTokInLeft = measureLayer.sourceRectAtTime(t, false);

                    xOffset = (rectBoth.left + rectBoth.width) - (rectTokInLeft.left + rectTokInLeft.width);
                }

                // 3. Duplicate source layer to inherit all transforms, styling, effects, timing
                var dupLayer = sourceLayer.duplicate();
                var dupDocProp = dupLayer.property('ADBE Text Properties').property('ADBE Text Document');
                var dupDoc = dupDocProp.value;
                dupDoc.text = tok.text;
                dupDocProp.setValue(dupDoc);

                // Measure this token in isolation within its duplicate (under original justification)
                var rectToken = dupLayer.sourceRectAtTime(t, false);

                // Exact horizontal target and delta
                var targetLeft = lineLeft + xOffset;
                var deltaX = targetLeft - rectToken.left;

                // Exact vertical delta: 0 for line 0 ensures zero baseline shift; lineIndex * leading for multiline
                var deltaY = 0;
                if (lineIndex > 0) {
                    var leading = 0;
                    try { leading = origDoc.leading; } catch (eL) {}
                    if (!leading || isNaN(leading) || leading <= 0) {
                        try { leading = origDoc.fontSize * 1.2; } catch (eFs) { leading = 24; }
                    }
                    deltaY = lineIndex * leading;
                }

                // Apply anchor point shift by [-deltaX, -deltaY].
                // This ensures the visual composition-space position of every pixel is 100% preserved
                // regardless of layer rotation, scale, parenting, 3D, or motion blur.
                var curAnchor = dupLayer.anchorPoint.value;
                var newAnchor = [curAnchor[0] - deltaX, curAnchor[1] - deltaY];
                if (curAnchor.length > 2) newAnchor.push(curAnchor[2]);

                if (hasAnchorKeys) {
                    for (var ak = 1; ak <= dupLayer.anchorPoint.numKeys; ak++) {
                        var akVal = dupLayer.anchorPoint.keyValue(ak);
                        var shifted = [akVal[0] - deltaX, akVal[1] - deltaY];
                        if (akVal.length > 2) shifted.push(akVal[2]);
                        dupLayer.anchorPoint.setValueAtKey(ak, shifted);
                    }
                } else {
                    dupLayer.anchorPoint.setValue(newAnchor);
                }

                dupLayer.name = tok.text;
                dupLayer.selected = true;
                createdLayers.push(dupLayer);
            }

            // Safely reparent any child layers and delete original layer now that all token layers are created
            if (createdLayers.length === tokens.length) {
                for (var l = 1; l <= comp.numLayers; l++) {
                    try {
                        if (comp.layer(l) !== sourceLayer && comp.layer(l).parent === sourceLayer) {
                            comp.layer(l).parent = createdLayers[0];
                        }
                    } catch (eParent) {}
                }
                sourceLayer.remove();
            }
        } catch (err) {
            // Clean up any partially created layers on failure
            for (var cl = createdLayers.length - 1; cl >= 0; cl--) {
                try {
                    if (createdLayers[cl]) createdLayers[cl].remove();
                } catch (eClean) {}
            }
            try { sourceLayer.selected = true; } catch (eResel) {}
            return Host.error('Failed to split text: ' + err.message, err.toString());
        } finally {
            if (measureLayer) {
                try { measureLayer.remove(); } catch (eRem) {}
            }
            app.endUndoGroup();
            Host._isTextSplitting = false;
        }

        var label = (mode === 'letter' ? 'letter' : 'word');
        return Host.success('Split text into ' + createdLayers.length + ' ' + label + ' layers with exact visual alignment.', {
            count: createdLayers.length,
            mode: mode
        });
    }

    /**
     * Text Splitter router handler
     */
    function handleAction(action, params) {
        var a = String(action || (params && params.action) || 'split').toLowerCase().replace(/[\s\-_]/g, '');

        switch (a) {
            case 'ping':
                return Host.success('Text Splitter router ready.', { feature: 'textSplitter', status: 'ready' });

            case 'word':
            case 'splitword':
                params = params || {};
                params.mode = 'word';
                return executeSplitText(params);

            case 'letter':
            case 'splitletter':
                params = params || {};
                params.mode = 'letter';
                return executeSplitText(params);

            case 'split':
            case 'splittext':
            default:
                return executeSplitText(params);
        }
    }

    Host.Features = Host.Features || {};
    Host.Features.TextSplitter = {
        split: executeSplitText,
        handleAction: handleAction
    };

    Host.registerFeature('textSplitter', handleAction);
    Host.registerFeature('textsplitter', handleAction);
    Host.registerFeature('splitText', handleAction);
})($.global);
