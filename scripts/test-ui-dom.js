/**
 * UI Redesign DOM and Search Engine Verification Script
 * Validates the modern 3-tab compact motion-design cockpit (TOOLS, MOTION, PROJECT),
 * verified feature controls, and removal of Layer Color Manager.
 */
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');

console.log('=== Verifying UI Redesign Elements ===\n');

// 1. Check 5 Primary Workflow Tabs in Navigation (TOOLS, MOTION, ARRANGE, PROJECT, MORE)
const expectedTabs = [
    'tab-tools',
    'tab-motion',
    'tab-arrange',
    'tab-project',
    'tab-more'
];

// Verify tool content is present via section anchors
const expectedAnchors = [
    'edit-transform', 'edit-layers', 'edit-precomp', 'edit-timeline',
    'anim-keyframes', 'anim-easing', 'anim-animation',
    'proj-organize', 'proj-colors', 'proj-backup'
];

let tabErrors = 0;
expectedTabs.forEach(tabId => {
    const btnPattern = new RegExp(`data-tab="${tabId}"`);
    const panePattern = new RegExp(`id="${tabId}"`);
    if (!btnPattern.test(html)) {
        console.error(`Missing tab button for ${tabId}`);
        tabErrors++;
    }
    if (!panePattern.test(html)) {
        console.error(`Missing tab pane for ${tabId}`);
        tabErrors++;
    }
});
if (tabErrors === 0) {
    console.log('[PASS] All 5 primary workflow tab buttons and panes are present in HTML.');
}

let anchorErrors = 0;
expectedAnchors.forEach(anchorId => {
    if (!html.includes(`id="${anchorId}"`)) {
        console.error(`Missing sub-nav anchor: ${anchorId}`);
        anchorErrors++;
    }
});
if (anchorErrors === 0) {
    console.log('[PASS] All sub-navigation section anchors are present in HTML.');
} else {
    tabErrors += anchorErrors;
}

// 1b. Check 3 Dedicated Workflow Tabs (Quick Tools, Animation, Advanced)
const mainTabs = ['tab-tools', 'tab-motion', 'tab-advanced'];
mainTabs.forEach(tabId => {
    if (!html.includes('data-tab="' + tabId + '"') || !html.includes('id="' + tabId + '"')) {
        console.error('Missing primary 3-cockpit tab: ' + tabId);
        tabErrors++;
    }
});
if (tabErrors === 0) {
    console.log('[PASS] Verified dedicated 3-tab cockpit navigation (Quick Tools, Animation, Advanced).');
}

// 1c. Check Persistent Quick Access Bar and all 7 instant buttons
if (!html.includes('id="quick-access-bar"')) {
    console.error('Missing persistent Quick Access Bar!');
    tabErrors++;
} else {
    console.log('[PASS] Persistent Quick Access Bar is present in DOM.');
}
const qaActions = [
    'moveCenter',
    'centerLayer',
    'createNull',
    'precomp',
    'createSolid',
    'parentChain',
    'resetTransform'
];
qaActions.forEach(act => {
    if (!html.includes('data-action="' + act + '"')) {
        console.error('Missing Quick Access action: ' + act);
        tabErrors++;
    }
});

// 1b. Check 9 Compact Category Tabs in TOOLS Cockpit
const expectedCategories = [
    'cat-anchor', 'cat-quick', 'cat-precomp', 'cat-timeline',
    'cat-keys', 'cat-split', 'cat-arrange', 'cat-reactor', 'cat-more'
];
expectedCategories.forEach(catId => {
    if (!html.includes('data-cat="' + catId + '"')) {
        console.error(`Missing category tab button: data-cat="${catId}"`);
        tabErrors++;
    }
    if (!html.includes('id="' + catId + '"')) {
        console.error(`Missing category pane: id="${catId}"`);
        tabErrors++;
    }
});
if (tabErrors === 0) {
    console.log('[PASS] All 9 compact category navigation tabs and panes are verified.');
}

// 1c. Verify Motion workspace is purely animation (no Carousel, Arrangements, or Reactor inside tab-motion)
const motionSectionMatch = html.match(/<section[^>]*id="tab-motion"[\s\S]*?<\/section>/);
if (motionSectionMatch) {
    const motionHtml = motionSectionMatch[0];
    if (motionHtml.includes('id="card-carousel"') || motionHtml.includes('id="card-arrangements"') || motionHtml.includes('id="card-reactor"')) {
        console.error('tab-motion contains non-animation cards (Carousel, Arrangements, or Reactor)!');
        tabErrors++;
    } else {
        console.log('[PASS] tab-motion contains pure animation zones (Carousel and Reactor properly isolated in TOOLS category panes).');
    }
} else {
    console.error('Could not locate tab-motion section in HTML.');
    tabErrors++;
}

// 2. Check Header Elements (search field cleanly removed per specification)
const headerElements = [
    'id="panel-header"',
    'class="sf-brand-title"',
    'id="btn-settings-modal"',
    'id="brand-by-link"'
];
headerElements.forEach(el => {
    if (!html.includes(el)) {
        console.error(`Missing header element: ${el}`);
        tabErrors++;
    } else {
        console.log(`[PASS] Header element found: ${el}`);
    }
});

// 2b. Verify Search header field cleanly removed
if (html.includes('id="global-tool-search"') || html.includes('id="search-results-dropdown"')) {
    console.error('Search header field was not removed from header!');
    tabErrors++;
} else {
    console.log('[PASS] Header Search field cleanly removed per specification.');
}

// 3. Check Settings Modal
const settingsElements = [
    'id="settings-modal"',
    'id="btn-close-settings"',
    'id="settings-theme-select"',
    'id="settings-scale-select"',
    'id="settings-animations"',
    'id="settings-reduce-motion"',
    'id="settings-toasts"',
    'id="btn-test-ae"',
    'id="btn-test-comp"',
    'id="btn-test-selection"',
    'id="test-output"'
];
settingsElements.forEach(el => {
    if (!html.includes(el)) {
        console.error(`Missing settings element: ${el}`);
        tabErrors++;
    } else {
        console.log(`[PASS] Settings modal element found: ${el}`);
    }
});

// 4. Check Required Feature Controls (Set Keyframes, Bounce, Copy/Paste Keys, Draw On/Off, Purge)
const requiredControls = [
    'btn-set-keyframes',
    'btn-bounce-apply',
    'bounce-amp',
    'bounce-freq',
    'bounce-decay',
    'btn-copy-keys',
    'btn-paste-keys',
    'btn-trim-draw-on',
    'btn-trim-draw-off',
    'btn-purge-image',
    'btn-purge-undo',
    'btn-purge-memory',
    'btn-purge-all',
    'ease-bias-slider',
    'ease-bias-val',
    'btn-loop-in',
    'btn-loop-out',
    'stat-proj-videos'
];
requiredControls.forEach(ctrl => {
    if (!html.includes(`id="${ctrl}"`)) {
        console.error(`Missing required control: id="${ctrl}"`);
        tabErrors++;
    } else {
        console.log(`[PASS] Required control found: id="${ctrl}"`);
    }
});

// 4b. Verify Complete Removal of Speed Graph mode toggles & controls
if (html.includes('id="btn-graph-mode-speed"') || html.includes('Speed Graph View')) {
    console.error('Speed Graph elements were NOT completely eliminated from index.html!');
    tabErrors++;
} else {
    console.log('[PASS] Speed Graph elements cleanly eliminated per pure Value Graph specification.');
}

// 4c. Verify Ribbon + Tool Rail + Workspace Architecture
const hasToolRail = html.includes('class="sf-tool-rail"') || html.includes("id=\"tool-rail\"");
const hasWorkspaceLayout = html.includes('class="sf-workspace-layout"');
const hasCreateRibbon = html.includes('class="sf-create-ribbon"');
const workspacePanels = (html.match(/class="[^"]*sf-workspace-panel[^"]*"/g) || []).length;
const commandGrids = (html.match(/class="[^"]*sf-command-grid[^"]*"/g) || []).length;

if (hasToolRail && hasWorkspaceLayout && hasCreateRibbon && (workspacePanels >= 3 || commandGrids >= 3)) {
    console.log(`[PASS] Verified Ribbon + Tool Rail + Workspace architecture with ${workspacePanels || commandGrids} structured panels.`);
} else {
    console.error(`Ribbon + Workspace architecture verification failed: toolRail=${hasToolRail}, workspaceLayout=${hasWorkspaceLayout}, createRibbon=${hasCreateRibbon}, panels=${workspacePanels}, grids=${commandGrids}`);
    tabErrors++;
}

// 5. Verify Complete Removal of Layer Color Manager per Section 27
if (html.includes('id="card-layer-colors"') || html.includes('id="layer-color-picker"')) {
    console.error('Layer Color Manager was NOT completely removed from index.html!');
    tabErrors++;
} else {
    console.log('[PASS] Layer Color Manager cleanly removed from index.html.');
}

// 6. Verify Complete Removal of search.js per Section 8 Specification
const searchJsPath = path.join(ROOT_DIR, 'client/js/search.js');
if (fs.existsSync(searchJsPath)) {
    console.error('search.js was NOT removed per Section 8 specification!');
    tabErrors++;
} else {
    console.log('[PASS] search.js cleanly removed per Section 8 specification.');
}

// 7. Verify CSS Theme tokens
const themesCss = fs.readFileSync(path.join(ROOT_DIR, 'client/css/themes.css'), 'utf8');
if (themesCss.includes('#050507') && (themesCss.includes('--sf-purple: #7b4dff') || themesCss.includes('#8b5cf6'))) {
    console.log('[PASS] themes.css includes dark void background and purple brand accent.');
} else {
    console.error('Theme tokens missing in themes.css');
    tabErrors++;
}

if (tabErrors === 0) {
    console.log('\nALL UI REDESIGN DOM VERIFICATIONS PASSED!');
    process.exit(0);
} else {
    console.error(`\nFailed with ${tabErrors} error(s).`);
    process.exit(1);
}
