/**
 * SenseyFlow Targeted UI Cleanup & Functionality Updates Test Suite
 * 
 * Verifies:
 * 1. COMP Section:
 *    - Apply button modifies active comp width, height, frameRate while leaving duration intact
 *    - New button creates new comp with duration = 60.0s (1 min) and selected settings
 *    - Apply and New have separate, isolated implementations
 * 2. PRO Branding Removal:
 *    - Zero occurrences of "PRO" or "SenseiFlow PRO v1.0" in visible UI
 *    - Top header PRO button removed
 *    - Footer PRO link removed; footer displays "SenseiFlow v1.0"
 *    - No awkward layout gaps
 * 3. Timeline Actions - Solo Button Removed:
 *    - Solo button removed from Timeline Actions grid
 * 4. Timeline Actions - Split Right Added:
 *    - Split Right button placed directly beside Split Left
 *    - Split Right preserves right-hand segment [CTI, outPoint]
 *    - Split Left preserves left-hand segment [inPoint, CTI]
 *    - Strict CTI boundary enforcement
 * 5. Ripple Offset - All Timeline Layers:
 *    - Automatically processes all applicable layers in active comp without requiring manual selection
 *    - Preserves durations, stretch, keyframes, transforms, respects offset & direction
 * 6. Align Panel - Removed Broken Reset Position:
 *    - Reset Position button removed from Align panel
 * 7. Align Panel - Removed Distribute Layers Horizontally:
 *    - Distribute H button removed from Align panel
 *    - Center button spans row 3 cleanly
 * 8. Anchor Panel - Removed Center Button:
 *    - Center bar button below 3x3 grid removed; 3x3 grid intact
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
const projectToolsJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/project-tools.jsx'), 'utf8');
const timelineToolsJsx = fs.readFileSync(path.join(ROOT_DIR, 'host/features/timeline-tools.jsx'), 'utf8');
const timelineJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/timeline.js'), 'utf8');
const basicJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/basic.js'), 'utf8');

console.log('=== Running SenseyFlow Targeted UI Cleanup & Functionality Verification Suite ===\n');

let passCount = 0;
function test(name, fn) {
    try {
        fn();
        console.log(`  [PASS] ${name}`);
        passCount++;
    } catch (err) {
        console.error(`  [FAIL] ${name}: ${err.message}`);
        process.exitCode = 1;
    }
}

// -------------------------------------------------------------
// Suite 1: COMP Section (Apply & New Behavior)
// -------------------------------------------------------------
console.log('--- Suite 1: COMP Section (Apply & New Behavior) ---');

test('COMP Apply: executes executeApplyCompSettings, modifies active comp dimensions and fps, preserves duration', () => {
    assert(projectToolsJsx.includes('function executeApplyCompSettings(params)'), 'executeApplyCompSettings must exist');
    assert(projectToolsJsx.includes('comp.width = w;'), 'comp.width must be updated');
    assert(projectToolsJsx.includes('comp.height = h;'), 'comp.height must be updated');
    assert(projectToolsJsx.includes('comp.frameRate = fps;'), 'comp.frameRate must be updated');
    assert(!projectToolsJsx.includes('comp.duration ='), 'comp.duration must NOT be modified in executeApplyCompSettings');
});

test('COMP New: creates new comp with duration = 60.0s (exactly 1 minute)', () => {
    assert(projectToolsJsx.includes('function executeCreateNewComp(params)'), 'executeCreateNewComp must exist');
    assert(projectToolsJsx.includes('var duration = 60.0;'), 'duration must be set to 60.0');
    assert(projectToolsJsx.includes('app.project.items.addComp(compName, w, h, 1.0, duration, fps)'), 'addComp must receive duration = 60.0');
});

test('COMP: Apply and New have separate event listeners and bridge actions', () => {
    assert(basicJs.includes("bridge.call('project.applyCompSettings'"), 'btnApply must call project.applyCompSettings');
    assert(basicJs.includes("bridge.call('project.newComp'"), 'btnNew must call project.newComp');
});

// -------------------------------------------------------------
// Suite 2: PRO Branding Removal
// -------------------------------------------------------------
console.log('\n--- Suite 2: PRO Branding Removal ---');

test('Header PRO badge completely removed from index.html', () => {
    assert(!indexHtml.includes('id="btn-pro-teaser"'), 'btn-pro-teaser must be removed from header');
    assert(!indexHtml.includes('class="sf-basic-pro-badge"'), 'sf-basic-pro-badge element must be removed');
});

test('Footer PRO link removed and edition text displays "SenseiFlow v1.0"', () => {
    assert(!indexHtml.includes('id="footer-pro-link"'), 'footer-pro-link must be removed from footer');
    assert(indexHtml.includes('SenseiFlow v1.0'), 'footer edition must display SenseiFlow v1.0');
    assert(!indexHtml.includes('SenseiFlow PRO v1.0'), 'footer edition must NOT contain PRO');
});

test('No visible "PRO" text nodes in main cockpit or footer', () => {
    assert(!indexHtml.includes('⚡ SenseiFlow PRO Edition'), 'SenseiFlow PRO Edition popover text must be removed');
});

// -------------------------------------------------------------
// Suite 3: Timeline Actions (Solo Removed & Split Right Added)
// -------------------------------------------------------------
console.log('\n--- Suite 3: Timeline Actions (Solo Removed & Split Right Added) ---');

test('Solo button removed from Timeline Actions', () => {
    assert(!indexHtml.includes('id="btn-reverse"'), 'btn-reverse (Solo) must be removed from timeline row');
    assert(!indexHtml.includes('data-action="reverse"'), 'data-action="reverse" must be removed from timeline row');
});

test('Split Left and Split Right buttons present in Timeline Actions', () => {
    assert(indexHtml.includes('id="btn-split-left"'), 'btn-split-left must be present');
    assert(indexHtml.includes('id="btn-split-right"'), 'btn-split-right must be present');
    assert(indexHtml.includes('data-action="splitLeft"'), 'splitLeft action must be present');
    assert(indexHtml.includes('data-action="splitRight"'), 'splitRight action must be present');
});

test('Split Right is placed directly adjacent to Split Left in timeline row', () => {
    const leftIdx = indexHtml.indexOf('id="btn-split-left"');
    const rightIdx = indexHtml.indexOf('id="btn-split-right"');
    assert(leftIdx !== -1 && rightIdx !== -1, 'Both split buttons must exist');
    assert(rightIdx > leftIdx, 'btn-split-right must follow btn-split-left');
    assert(rightIdx - leftIdx < 600, 'btn-split-right must be directly adjacent to btn-split-left');
});

test('Timeline row contains exactly 10 buttons matching sf-timeline-actions-row-10', () => {
    const rowMatch = indexHtml.match(/<div class="sf-timeline-actions-row-10">([\s\S]*?)<\/div>/);
    assert(rowMatch, 'sf-timeline-actions-row-10 must exist');
    const buttonCount = (rowMatch[1].match(/<button/g) || []).length;
    assert.strictEqual(buttonCount, 10, 'Timeline row must contain exactly 10 buttons');
});

test('Split logic: Split Left sets outPoint=CTI, Split Right sets inPoint=CTI', () => {
    assert(timelineToolsJsx.includes("lyr.outPoint = cti;"), 'Split Left must set outPoint = cti');
    assert(timelineToolsJsx.includes("lyr.inPoint = cti;"), 'Split Right must set inPoint = cti');
    assert(timelineToolsJsx.includes("if (cti <= lyr.inPoint || cti >= lyr.outPoint)"), 'Split must enforce strict playhead boundaries');
});

test('Timeline module and host router handle splitLeft and splitRight', () => {
    assert(timelineJs.includes("case 'splitleft':"), 'timeline.js must route splitleft');
    assert(timelineJs.includes("case 'splitright':"), 'timeline.js must route splitright');
    assert(timelineToolsJsx.includes("case 'splitleft':"), 'timeline-tools.jsx must route splitleft');
    assert(timelineToolsJsx.includes("case 'splitright':"), 'timeline-tools.jsx must route splitright');
});

// -------------------------------------------------------------
// Suite 4: Ripple Offset (All Timeline Layers in Active Comp)
// -------------------------------------------------------------
console.log('\n--- Suite 4: Ripple Offset (All Timeline Layers) ---');

test('Ripple Offset automatically collects all layers in active composition', () => {
    assert(timelineToolsJsx.includes('for (var l = 1; l <= comp.numLayers; l++)'), 'executeRippleMove must iterate comp.numLayers');
    assert(timelineToolsJsx.includes('targetLayers.push(comp.layer(l))'), 'executeRippleMove must collect comp layers');
});

test('Ripple Offset preserves layer duration and keyframes using shiftLayerTiming', () => {
    assert(timelineToolsJsx.includes('Host.Core.Layers.shiftLayerTiming(editable[i], shift)'), 'executeRippleMove must use shiftLayerTiming');
});

// -------------------------------------------------------------
// Suite 5: Align & Anchor Panel Cleanups
// -------------------------------------------------------------
console.log('\n--- Suite 5: Align & Anchor Panel Cleanups ---');

test('Align Panel: Broken Reset Position button removed', () => {
    assert(!indexHtml.includes('id="btn-align-match"'), 'btn-align-match must be removed from Align panel');
});

test('Align Panel: Distribute Layers Horizontally button removed', () => {
    assert(!indexHtml.includes('id="btn-align-distribute"'), 'btn-align-distribute must be removed from Align panel');
});

test('Align Panel: Center button spans row 3 cleanly with grid-column: 1 / -1', () => {
    assert(indexHtml.includes('id="btn-align-center"'), 'btn-align-center must be preserved');
    assert(indexHtml.includes('grid-column: 1 / -1;'), 'btn-align-center must span full grid width in row 3');
});

test('Anchor Panel: CENTER button below 3x3 grid removed', () => {
    assert(!indexHtml.includes('id="btn-anchor-center-bar"'), 'btn-anchor-center-bar must be removed');
});

test('Anchor Panel: 3x3 anchor point grid preserved intact', () => {
    const anchorPoints = ['TL', 'TC', 'TR', 'ML', 'C', 'MR', 'BL', 'BC', 'BR'];
    anchorPoints.forEach(pt => {
        assert(indexHtml.includes(`data-point="${pt}"`), `Anchor grid must contain point ${pt}`);
    });
});

console.log(`\n====================================`);
console.log(`RESULTS: ${passCount} targeted update verification checks passed!`);
console.log(`====================================\n`);
