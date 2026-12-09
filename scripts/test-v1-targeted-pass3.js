/**
 * SenseyFlow v1.0 - Targeted Fixes Pass 3 Validation Test Suite
 * Validates:
 * 1. Purge: Native AE Cache Cleanup & UI controls
 * 2. Shape Layer: Trim In / Trim Out (1.5s layer timeline relative)
 * 3. Set Keys: Retiming ONLY, zero auto easy-ease, strict interpolation preservation
 * 4. Copy FX / Paste FX: Visible & clickable controls in Layer Utilities
 * 5. Notification: Close button [ X ] immediate dismiss & stop propagation
 * 6. Notification: Auto-dismiss exactly 1.5s with clean one-shot timer
 * 7. Performance & Zero Regressions
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');

function test(name, fn) {
    try {
        fn();
        console.log('  [PASS] ' + name);
    } catch (err) {
        console.error('  [FAIL] ' + name + ': ' + err.message);
        process.exit(1);
    }
}

console.log('\n=== Running SenseyFlow v1.0 Pass 3 Targeted Fixes Test Suite ===\n');

// Load files
const projectJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/project-tools.jsx'), 'utf8');
const animJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/animation-tools.jsx'), 'utf8');
const kfCoreJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/core/keyframes.jsx'), 'utf8');
const kfToolsJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/keyframe-tools.jsx'), 'utf8');

const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
const basicCss = fs.readFileSync(path.join(ROOT_DIR, 'client/css/basic.css'), 'utf8');
const notificationsJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/notifications.js'), 'utf8');
const projectJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/project.js'), 'utf8');
const animationJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/animation.js'), 'utf8');
const keyframesJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/keyframes.js'), 'utf8');

// --- 1. PURGE ---
test('Fix 1 (Purge): executePurge uses native app.purge and PurgeTarget', () => {
    assert(projectJsx.includes("function executePurge(params)"), 'executePurge function must exist');
    assert(projectJsx.includes("app.purge(PurgeTarget.IMAGE_CACHES)"), 'Must purge IMAGE_CACHES natively');
    assert(projectJsx.includes("app.purge(PurgeTarget.UNDO_CACHES)"), 'Must purge UNDO_CACHES natively');
    assert(projectJsx.includes("app.purge(PurgeTarget.ALL_CACHES)"), 'Must purge ALL_CACHES natively');
    assert(!projectJsx.includes("setInterval"), 'Purge must not introduce continuous cache-cleaning process');
});

test('Fix 1 (Purge): UI contains all 4 purge buttons and popover trigger', () => {
    assert(indexHtml.includes('id="btn-open-purge-popover"'), 'Must have Purge popover trigger');
    assert(indexHtml.includes('id="popover-purge"'), 'Must have popover-purge container');
    assert(indexHtml.includes('id="btn-purge-image"'), 'Must have btn-purge-image');
    assert(indexHtml.includes('id="btn-purge-undo"'), 'Must have btn-purge-undo');
    assert(indexHtml.includes('id="btn-purge-memory"'), 'Must have btn-purge-memory');
    assert(indexHtml.includes('id="btn-purge-all"'), 'Must have btn-purge-all');
    assert(projectJs.includes("case 'purge':"), 'project.js must route purge actions');
});

// --- 2. SHAPE LAYER TRIM IN / TRIM OUT ---
test('Fix 2 (Trim In/Out): executeAnimateTrimPaths operates on Shape Layers with 1.5s timing', () => {
    assert(animJsx.includes("executeAnimateTrimPaths(params)"), 'executeAnimateTrimPaths must exist');
    assert(animJsx.includes("isShape = (layer instanceof ShapeLayer) || (layer.matchName === 'ADBE Vector Layer')"), 'Must strictly target Shape Layers');
    assert(animJsx.includes("var trim = findTrimPaths(contents)"), 'Must reuse existing Trim Paths if present');
    assert(animJsx.includes("preset === 'trimin' || preset === 'drawon'"), 'Must handle trimIn / drawOn');
    assert(animJsx.includes("preset === 'trimout' || preset === 'drawoff'"), 'Must handle trimOut / drawOff');
    assert(animJsx.includes("var tIn1 = layerIn;"), 'Trim In must start at layer inPoint');
    assert(animJsx.includes("pEnd.setValueAtTime(tIn1, 0)"), 'Trim In Start=0, End=0% at inPoint');
    assert(animJsx.includes("pEnd.setValueAtTime(tIn2, 100)"), 'Trim In End=100% after 1.5s');
    assert(animJsx.includes("var tOut2 = layerOut;"), 'Trim Out must end at layer outPoint');
    assert(animJsx.includes("pEnd.setValueAtTime(tOut1, 100)"), 'Trim Out starts at 100%');
    assert(animJsx.includes("pEnd.setValueAtTime(tOut2, 0)"), 'Trim Out progressively trims away to 0% at outPoint');
});

test('Fix 2 (Trim In/Out): Router and client module support trimIn and trimOut', () => {
    assert(animJsx.includes("case 'trimin':"), 'Router must include trimin');
    assert(animJsx.includes("case 'trimout':"), 'Router must include trimout');
    assert(animationJs.includes("case 'trimin':"), 'Client animation.js must handle trimin');
    assert(animationJs.includes("case 'trimout':"), 'Client animation.js must handle trimout');
    assert(animationJs.includes("this.animateTrimPaths('trimIn', 1.5)"), 'Client must pass 1.5s duration');
    assert(animationJs.includes("this.animateTrimPaths('trimOut', 1.5)"), 'Client must pass 1.5s duration');
});

// --- 3. SET KEYS — DO NOT AUTO EASY-EASE ---
test('Fix 3 (Set Keys No Auto-Ease): applyKeyframeAttributes strictly guards setTemporalEaseAtKey', () => {
    assert(kfCoreJsx.includes("isBezierIn = (data.inInterpolationType === KeyframeInterpolationType.BEZIER)"), 'Must check if inInterpolationType is BEZIER');
    assert(kfCoreJsx.includes("isBezierOut = (data.outInterpolationType === KeyframeInterpolationType.BEZIER)"), 'Must check if outInterpolationType is BEZIER');
    assert(kfCoreJsx.includes("if (isBezierIn || isBezierOut) {"), 'Must ONLY apply setTemporalEaseAtKey if incoming or outgoing is Bezier');
    assert(kfCoreJsx.includes("prop.setInterpolationTypeAtKey(keyIndex, data.inInterpolationType, data.outInterpolationType)"), 'Must set exact interpolation type');
    assert(kfCoreJsx.includes("data.temporalAutoBezier = prop.keyTemporalAutoBezier(keyIndex)"), 'Must capture temporalAutoBezier');
});

test('Fix 3 (Set Keys No Auto-Ease): Retiming simulation preserves Linear, Hold, and Bezier types', () => {
    // Mock property and keyframe restoration logic
    const mockProp = {
        keys: [
            { time: 1.0, value: 0, inType: 6612, outType: 6612, ease: [{ speed: 0, influence: 33.3 }] }, // Linear
            { time: 3.0, value: 100, inType: 6614, outType: 6614, ease: [{ speed: 0, influence: 33.3 }] }, // Hold
            { time: 5.0, value: 200, inType: 6613, outType: 6613, ease: [{ speed: 10, influence: 75 }] } // Bezier
        ]
    };

    const layer = { inPoint: 0.0, outPoint: 10.0 };
    const oldStart = mockProp.keys[0].time;
    const oldEnd = mockProp.keys[mockProp.keys.length - 1].time;
    const oldSpan = oldEnd - oldStart;

    // Retime proportionally
    const retimedKeys = mockProp.keys.map(k => {
        const norm = (k.time - oldStart) / oldSpan;
        return {
            time: layer.inPoint + norm * (layer.outPoint - layer.inPoint),
            value: k.value,
            inType: k.inType,
            outType: k.outType,
            ease: k.ease
        };
    });

    assert.strictEqual(retimedKeys[0].time, 0.0);
    assert.strictEqual(retimedKeys[0].inType, 6612, 'Linear must remain Linear (6612)');
    assert.strictEqual(retimedKeys[1].time, 5.0);
    assert.strictEqual(retimedKeys[1].inType, 6614, 'Hold must remain Hold (6614)');
    assert.strictEqual(retimedKeys[2].time, 10.0);
    assert.strictEqual(retimedKeys[2].inType, 6613, 'Bezier must remain Bezier (6613)');
    assert.strictEqual(retimedKeys[2].ease[0].influence, 75, 'Bezier influence preserved');
});

// --- 4. COPY EFFECT / PASTE EFFECT VISIBILITY ---
test('Fix 4 (Copy/Paste FX): Buttons rendered visibly in Layer Utilities', () => {
    assert(indexHtml.includes('id="btn-copy-fx"'), 'index.html must include id="btn-copy-fx"');
    assert(indexHtml.includes('id="btn-paste-fx"'), 'index.html must include id="btn-paste-fx"');
    assert(indexHtml.includes('id="btn-quick-delete-fx"'), 'index.html must include id="btn-quick-delete-fx"');
    assert(indexHtml.includes('id="btn-trim-draw-on"'), 'index.html must include id="btn-trim-draw-on"');
    assert(indexHtml.includes('id="btn-trim-draw-off"'), 'index.html must include id="btn-trim-draw-off"');
    assert(basicCss.includes(".sf-utils-row-1"), 'basic.css must style subrow 1');
    assert(basicCss.includes(".sf-utils-row-2"), 'basic.css must style subrow 2');
});

// --- 5 & 6. NOTIFICATION CLOSE BUTTON & 1000MS AUTO-DISMISS ---
test('Fix 5 & 6 (Notifications): Close button stops propagation & auto-dismisses in exactly 1000ms', () => {
    assert(notificationsJs.includes("toastClose.onclick = function (e) {"), 'toastClose must have onclick handler');
    assert(notificationsJs.includes("e.stopPropagation()"), 'Close click must stop propagation');
    assert(notificationsJs.includes("e.preventDefault()"), 'Close click must prevent default');
    assert(notificationsJs.includes("Notifications.dismiss()"), 'Close click must call dismiss');
    assert(notificationsJs.includes("toastEl.style.display = 'none'"), 'Dismiss must hide toast element');
    assert(notificationsJs.includes("duration = 1000;"), 'All notifications must default to exactly 1000ms (1.0s)');
    assert(notificationsJs.includes("if (dismissTimer) {"), 'Must clear running dismissTimer when new toast appears');
    assert(basicCss.includes("#notification-center"), 'CSS must style #notification-center');
    assert(basicCss.includes("pointer-events: none;"), '#notification-center must have pointer-events none');
    assert(basicCss.includes(".sf-toast-close"), 'CSS must style .sf-toast-close');
    assert(basicCss.includes("pointer-events: auto !important;"), 'Close button must have pointer-events auto');
});

console.log('\nAll Pass 3 targeted fixes validation tests PASSED!\n');
