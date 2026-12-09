/**
 * SenseyFlow Frontend Module - Timeline Tools
 * @namespace SenseyFlow.Modules.Timeline
 * 
 * STEP 7: Comprehensive After Effects timeline tools:
 * 1. Sequence Layers (first-last / last-first)
 * 2. Offset Layers (frames / seconds)
 * 3. Split Layer (Left / Right at playhead)
 * 4. Trim Layer to Work Area
 * 5. Trim Layer to Playhead (Left / Right)
 * 6. Extend Layer to Comp
 * 7. Set Layer Duration (frames / seconds)
 * 8. Shift Layer In / Out
 * 9. Ripple Move Layers (Forward / Backward)
 */
(function (global) {
    'use strict';

    var Timeline = {
        id: 'timeline',
        name: 'Timeline Tools',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize module and bind with UI action router
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('timeline', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }
        },

        /**
         * Collect parameters from Timeline UI controls
         * @returns {Object} Parameters dictionary
         */
        getUIParams: function () {
            var commonValEl = document.getElementById('timeline-common-val');
            var commonUnitEl = document.getElementById('timeline-common-unit');
            var commonVal = commonValEl ? parseFloat(commonValEl.value) : NaN;
            var commonUnit = (commonUnitEl && commonUnitEl.value) ? commonUnitEl.value : 'frames';

            var seqDirEl = document.getElementById('timeline-sequence-dir');
            var offValEl = document.getElementById('timeline-offset-val');
            var offUnitEl = document.getElementById('timeline-offset-unit');
            var offModeEl = document.getElementById('timeline-offset-mode');
            var durValEl = document.getElementById('timeline-duration-val');
            var durUnitEl = document.getElementById('timeline-duration-unit');
            var shiftValEl = document.getElementById('timeline-shift-val');
            var shiftUnitEl = document.getElementById('timeline-shift-unit');
            var ripValEl = document.getElementById('timeline-ripple-val');
            var ripDirEl = document.getElementById('timeline-ripple-dir');

            var resolvedOffsetVal = !isNaN(commonVal) ? commonVal : (offValEl ? Number(offValEl.value) : 5);
            var resolvedOffsetUnit = !isNaN(commonVal) ? commonUnit : (offUnitEl ? offUnitEl.value : 'frames');
            var resolvedRippleVal = !isNaN(commonVal) ? commonVal : (ripValEl ? Number(ripValEl.value) : 5);
            var resolvedRippleUnit = !isNaN(commonVal) ? commonUnit : 'frames';

            var activeDirBtn = document.querySelector('.sf-dir-btn.active');
            var commonDir = (activeDirBtn && activeDirBtn.getAttribute('data-dir')) ? activeDirBtn.getAttribute('data-dir') : 'right';

            return {
                commonVal: !isNaN(commonVal) ? commonVal : 10,
                commonUnit: commonUnit,
                direction: commonDir,
                sequenceDir: seqDirEl ? seqDirEl.value : 'first-last',
                offsetVal: resolvedOffsetVal,
                offsetUnit: resolvedOffsetUnit,
                offsetMode: offModeEl ? offModeEl.value : 'stagger',
                durationVal: durValEl ? Number(durValEl.value) : 2,
                durationUnit: durUnitEl ? durUnitEl.value : 'seconds',
                shiftVal: shiftValEl ? Number(shiftValEl.value) : 1,
                shiftUnit: shiftUnitEl ? shiftUnitEl.value : 'frames',
                rippleVal: resolvedRippleVal,
                rippleUnit: resolvedRippleUnit,
                rippleDir: commonDir || (ripDirEl ? ripDirEl.value : 'right')
            };
        },

        /**
         * Route actions triggered by UI buttons
         * @param {string} action Action identifier
         * @param {Object} [payload={}] Optional parameters
         */
        handleUIAction: function (action, payload) {
            var cleanAction = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');
            var uiParams = this.getUIParams();
            var params = Object.assign({}, uiParams, payload || {});
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            switch (cleanAction) {
                case 'nextlayer':
                case 'nextlayerplayhead':
                case 'next':
                    this.nextLayer(params);
                    break;

                case 'prevlayer':
                case 'previouslayer':
                case 'prev':
                    this.prevLayer(params);
                    break;

                case 'gotoin':
                case 'ctiin':
                case 'in':
                    this.goToIn(params);
                    break;

                case 'gotomid':
                case 'ctimid':
                case 'mid':
                    this.goToMid(params);
                    break;

                case 'gotoout':
                case 'ctiout':
                case 'out':
                    this.goToOut(params);
                    break;

                case 'sequence':
                    params = params || {};
                    var baseDir = uiParams.direction || 'left';
                    if (baseDir === 'left') {
                        params.direction = params.shiftKey ? 'last-first' : 'first-last';
                    } else {
                        params.direction = params.shiftKey ? 'first-last' : 'last-first';
                    }
                    this.sequence(params);
                    break;

                case 'reverse':
                case 'solo':
                case 'togglesolo':
                    this.solo(params);
                    break;

                case 'offset':
                    params.value = (params.value !== undefined) ? params.value : params.offsetVal;
                    params.unit = params.unit || params.offsetUnit;
                    params.mode = 'uniform';
                    params.direction = params.direction || uiParams.direction || 'right';
                    if (isNaN(params.value)) {
                        if (notifications) notifications.error('Enter a valid offset value.');
                        return;
                    }
                    this.offset(params);
                    break;

                case 'stagger':
                    params.value = (params.value !== undefined) ? params.value : params.offsetVal;
                    params.unit = params.unit || params.offsetUnit || 'frames';
                    params.mode = 'stagger';
                    params.direction = params.direction || uiParams.direction || 'right';
                    if (isNaN(params.value)) {
                        if (notifications) notifications.error('Enter a valid stagger value.');
                        return;
                    }
                    this.offset(params);
                    break;

                case 'splitleft':
                    params = params || {};
                    params.side = 'left';
                    this.splitLeft(params);
                    break;

                case 'splitright':
                    params = params || {};
                    params.side = 'right';
                    this.splitRight(params);
                    break;

                case 'split':
                case 'splitlayer':
                case 'cut':
                case 'splitboth':
                    this.split(params);
                    break;

                case 'trimworkarea':
                    this.trimWorkArea(params);
                    break;

                case 'trimleft':
                    this.trimLeft(params);
                    break;

                case 'trimright':
                    this.trimRight(params);
                    break;

                case 'extendcomp':
                case 'extendtocomp':
                    this.extendToComp(params);
                    break;

                case 'setduration':
                    params.duration = (params.duration !== undefined) ? params.duration : params.durationVal;
                    params.unit = params.unit || params.durationUnit;
                    if (isNaN(params.duration) || params.duration <= 0) {
                        if (notifications) notifications.error('Enter a valid duration.');
                        return;
                    }
                    this.setDuration(params);
                    break;

                case 'shiftin':
                    params.amount = (params.amount !== undefined) ? params.amount : params.shiftVal;
                    params.unit = params.unit || params.shiftUnit;
                    params.target = 'in';
                    if (isNaN(params.amount)) {
                        if (notifications) notifications.error('Enter a valid shift amount.');
                        return;
                    }
                    this.shiftIn(params);
                    break;

                case 'shiftout':
                    params.amount = (params.amount !== undefined) ? params.amount : params.shiftVal;
                    params.unit = params.unit || params.shiftUnit;
                    params.target = 'out';
                    if (isNaN(params.amount)) {
                        if (notifications) notifications.error('Enter a valid shift amount.');
                        return;
                    }
                    this.shiftOut(params);
                    break;

                case 'shiftleft':
                    params.amount = (params.amount !== undefined) ? params.amount : params.shiftVal;
                    params.unit = params.unit || params.shiftUnit;
                    params.target = 'left';
                    if (isNaN(params.amount)) {
                        if (notifications) notifications.error('Enter a valid shift amount.');
                        return;
                    }
                    this.shiftLeft(params);
                    break;

                case 'shiftright':
                    params.amount = (params.amount !== undefined) ? params.amount : params.shiftVal;
                    params.unit = params.unit || params.shiftUnit;
                    params.target = 'right';
                    if (isNaN(params.amount)) {
                        if (notifications) notifications.error('Enter a valid shift amount.');
                        return;
                    }
                    this.shiftRight(params);
                    break;

                case 'ripplemove':
                case 'ripple':
                    params.amount = (params.amount !== undefined) ? params.amount : params.rippleVal;
                    params.direction = params.direction || uiParams.direction || params.rippleDir || 'right';
                    params.unit = params.unit || params.rippleUnit || 'frames';
                    if (isNaN(params.amount) || params.amount === 0) {
                        if (notifications) notifications.error('Enter a valid ripple amount.');
                        return;
                    }
                    this.rippleMove(params);
                    break;

                default:
                    console.warn('[SenseyFlow.Timeline] Unknown action:', action);
                    break;
            }
        },

        /**
         * Send timeline command to host bridge
         * @param {string} actionName 
         * @param {Object} [params={}] 
         * @returns {Promise<Object>}
         */
        _callTimeline: function (actionName, params) {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Communication bridge unavailable.');
                return Promise.resolve({ success: false, message: 'Bridge unavailable.' });
            }

            var command = 'timeline.' + actionName;

            return bridge.call(command, params || {})
                .then(function (res) {
                    if (!notifications) return res;

                    if (res && res.success) {
                        notifications.success(res.message || 'Operation succeeded.');
                    } else if (res && res.message) {
                        notifications.warning(res.message);
                    } else {
                        notifications.error('Timeline operation failed.');
                    }
                    return res;
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Timeline error: ' + (err.message || String(err)));
                    }
                    return { success: false, message: err.message };
                });
        },

        // Shorthand methods
        nextLayer: function (params) { return this._callTimeline('nextLayer', params); },
        prevLayer: function (params) { return this._callTimeline('prevLayer', params); },
        goToIn: function (params) { return this._callTimeline('goToIn', params); },
        goToMid: function (params) { return this._callTimeline('goToMid', params); },
        goToOut: function (params) { return this._callTimeline('goToOut', params); },
        split: function (params) { return this._callTimeline('split', params); },
        sequence: function (params) { return this._callTimeline('sequence', params); },
        offset: function (params) { return this._callTimeline('offset', params); },
        stagger: function (params) { return this._callTimeline('stagger', params); },
        splitLeft: function (params) { return this._callTimeline('splitLeft', params); },
        splitRight: function (params) { return this._callTimeline('splitRight', params); },
        trimWorkArea: function (params) { return this._callTimeline('trimWorkArea', params); },
        trimLeft: function (params) { return this._callTimeline('trimLeft', params); },
        trimRight: function (params) { return this._callTimeline('trimRight', params); },
        extendToComp: function (params) { return this._callTimeline('extendToComp', params); },
        setDuration: function (params) { return this._callTimeline('setDuration', params); },
        shiftIn: function (params) { return this._callTimeline('shiftIn', params); },
        shiftOut: function (params) { return this._callTimeline('shiftOut', params); },
        shiftLeft: function (params) { return this._callTimeline('shiftLeft', params); },
        shiftRight: function (params) { return this._callTimeline('shiftRight', params); },
        rippleMove: function (params) { return this._callTimeline('rippleMove', params); },
        solo: function (params) {
            var btn = document.getElementById('btn-reverse');
            return this._callTimeline('solo', params || {})
                .then(function (res) {
                    if (btn && res && res.data && typeof res.data.solo === 'boolean') {
                        btn.classList.toggle('active', res.data.solo);
                    }
                    return res;
                });
        },
        toggleSolo: function (params) { return this.solo(params); }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Timeline = Timeline;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Timeline;
    }
})(typeof window !== 'undefined' ? window : this);
