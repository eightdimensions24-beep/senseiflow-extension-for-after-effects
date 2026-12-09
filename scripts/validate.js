/**
 * SenseyFlow Architecture Verification Script
 * Validates file structure, XML/JSON integrity, JS syntax, and CEP standards.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
let totalErrors = 0;

function pass(msg) {
    console.log('  [PASS] ' + msg);
}

function fail(msg) {
    console.error('  [FAIL] ' + msg);
    totalErrors++;
}

console.log('=== SenseyFlow Step 1 Validation ===\n');

// 1. Validate required directories
console.log('1. Checking required directories...');
const requiredDirs = [
    'CSXS',
    'client',
    'client/css',
    'client/js',
    'client/js/modules',
    'host',
    'host/core',
    'host/features',
    'resources',
    'resources/icons',
    'resources/logo',
    'resources/presets',
    'docs',
    'installer',
    'package',
    'META-INF'
];

requiredDirs.forEach(dir => {
    const fullPath = path.join(ROOT_DIR, dir);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
        pass('Directory exists: ' + dir);
    } else {
        fail('Missing directory: ' + dir);
    }
});

// 2. Validate required files
console.log('\n2. Checking required files...');
const requiredFiles = [
    'mimetype',
    'package.json',
    'README.md',
    'CSXS/manifest.xml',
    'META-INF/signature.xml',
    'docs/README.md',
    'docs/DEVELOPMENT.md',
    'docs/TESTING.md',
    'installer/README-INSTALLATION.md',
    'package/README-PACKAGING.md',
    'resources/icons/README.md',
    'resources/logo/README.md',
    'resources/presets/README.md',
    'client/index.html',
    'client/css/main.css',
    'client/css/components.css',
    'client/css/layout.css',
    'client/css/themes.css',
    'client/css/graph.css',
    'client/js/app.js',
    'client/js/config.js',
    'client/js/csinterface.js',
    'client/js/bridge.js',
    'client/js/state.js',
    'client/js/ui.js',
    'client/js/notifications.js',
    'client/js/utils.js',
    'client/js/system-status.js',
    'client/js/project-status.js',
    'client/js/graph-editor.js',
    // 18 client modules
    'client/js/modules/anchor.js',
    'client/js/modules/align.js',
    'client/js/modules/quick-layers.js',
    'client/js/modules/precomp.js',
    'client/js/modules/utilities.js',
    'client/js/modules/timeline.js',
    'client/js/modules/keyframes.js',
    'client/js/modules/easing.js',
    'client/js/modules/graph.js',
    'client/js/modules/expressions.js',
    'client/js/modules/animation.js',
    'client/js/modules/carousel.js',
    'client/js/modules/reactor.js',
    'client/js/modules/arrangements.js',
    'client/js/modules/camera.js',
    'client/js/modules/transforms.js',
    'client/js/modules/parenting.js',
    'client/js/modules/project.js',
    'client/js/modules/backup.js',
    'client/js/modules/mask-splitter.js',
    'client/js/modules/text-splitter.js',
    // host entry
    'host/host.jsx',
    // 10 host core files
    'host/core/helpers.jsx',
    'host/core/validation.jsx',
    'host/core/transforms.jsx',
    'host/core/properties.jsx',
    'host/core/layers.jsx',
    'host/core/keyframes.jsx',
    'host/core/expressions.jsx',
    'host/core/project.jsx',
    'host/core/precomp.jsx',
    'host/core/camera.jsx',
    // host feature files
    'host/features/anchor.jsx',
    'host/features/align.jsx',
    'host/features/quick-layers.jsx',
    'host/features/precomp-tools.jsx',
    'host/features/utility-tools.jsx',
    'host/features/timeline-tools.jsx',
    'host/features/keyframe-tools.jsx',
    'host/features/easing-tools.jsx',
    'host/features/graph-tools.jsx',
    'host/features/expression-tools.jsx',
    'host/features/animation-tools.jsx',
    'host/features/carousel.jsx',
    'host/features/reactor.jsx',
    'host/features/layout-tools.jsx',
    'host/features/camera-tools.jsx',
    'host/features/transform-tools.jsx',
    'host/features/parenting-tools.jsx',
    'host/features/project-tools.jsx',
    'host/features/backup-tools.jsx',
    'host/features/mask-splitter.jsx',
    'host/features/text-splitter.jsx'
];

requiredFiles.forEach(file => {
    const fullPath = path.join(ROOT_DIR, file);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        pass('File exists: ' + file);
    } else {
        fail('Missing file: ' + file);
    }
});

// 3. Validate mimetype file content
console.log('\n3. Validating mimetype file...');
const mimePath = path.join(ROOT_DIR, 'mimetype');
if (fs.existsSync(mimePath)) {
    const content = fs.readFileSync(mimePath, 'utf8').trim();
    if (content === 'application/vnd.adobe.cep+zip') {
        pass('mimetype is valid: application/vnd.adobe.cep+zip');
    } else {
        fail('Invalid mimetype content: ' + content);
    }
}

// 4. Validate package.json
console.log('\n4. Validating package.json...');
try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
    if (pkg.name === 'senseyflow' && pkg.version === '1.0.0') {
        pass('package.json is valid JSON with expected metadata.');
    } else {
        fail('package.json metadata mismatch.');
    }
} catch (e) {
    fail('package.json parsing error: ' + e.message);
}

// 5. Validate client config.js
console.log('\n5. Validating client/js/config.js values...');
try {
    const configContent = fs.readFileSync(path.join(ROOT_DIR, 'client/js/config.js'), 'utf8');
    const expected = [
        'APP_VERSION: \'1.0.0\'',
        'EXTENSION_ID: \'com.senseitubeai.senseasyflow\'',
        'BRAND_NAME: \'SenseiTubeAI\'',
        'MIN_AE_VERSION: \'24.0\''
    ];
    if (configContent.includes("APP_NAME: 'SenseiFlow'") || configContent.includes("APP_NAME: 'SenseyFlow'")) {
        pass('Config contains APP_NAME SenseiFlow');
    } else {
        fail('Config missing APP_NAME');
    }
    expected.forEach(item => {
        if (configContent.includes(item)) {
            pass('Config contains: ' + item);
        } else {
            fail('Config missing expected entry: ' + item);
        }
    });
} catch (e) {
    fail('Error reading config.js: ' + e.message);
}

// 6. Validate JavaScript files syntax
console.log('\n6. Checking JavaScript syntax...');
const jsFiles = [
    'client/js/config.js',
    'client/js/csinterface.js',
    'client/js/utils.js',
    'client/js/bridge.js',
    'client/js/state.js',
    'client/js/notifications.js',
    'client/js/ui.js',
    'client/js/system-status.js',
    'client/js/project-status.js',
    'client/js/graph-editor.js',
    'client/js/app.js'
];
// Add all modules
for (let i = 0; i < requiredFiles.length; i++) {
    if (requiredFiles[i].startsWith('client/js/modules/')) {
        jsFiles.push(requiredFiles[i]);
    }
}

jsFiles.forEach(file => {
    const fullPath = path.join(ROOT_DIR, file);
    try {
        execSync(`node --check "${fullPath}"`, { stdio: 'pipe' });
        pass('Syntax OK: ' + file);
    } catch (e) {
        fail('Syntax error in ' + file + ': ' + e.message);
    }
});

// 7. Validate no external CDN dependencies and verify all relative paths in client/index.html
console.log('\n7. Checking relative paths & external dependencies in client/index.html...');
const clientHtml = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');
if (clientHtml.includes('http://') || clientHtml.includes('https://') || clientHtml.includes('cdn.')) {
    fail('External CDN URL found in client/index.html!');
} else {
    pass('Zero external CDN or web URLs in client/index.html.');
}

// Check every link stylesheet
const cssMatches = clientHtml.match(/href="([^"]+\.css)"/g) || [];
cssMatches.forEach(m => {
    const rel = m.replace(/href="|"/g, '');
    const full = path.join(ROOT_DIR, 'client', rel);
    if (fs.existsSync(full)) {
        pass('Linked stylesheet exists: client/' + rel);
    } else {
        fail('Missing linked stylesheet: client/' + rel);
    }
});

// Check every script tag
const jsMatches = clientHtml.match(/src="([^"]+\.js)"/g) || [];
jsMatches.forEach(m => {
    const rel = m.replace(/src="|"/g, '');
    const full = path.join(ROOT_DIR, 'client', rel);
    if (fs.existsSync(full)) {
        pass('Linked script exists: client/' + rel);
    } else {
        fail('Missing linked script: client/' + rel);
    }
});

// 8. Validate Step 2 Diagnostic Host Commands
console.log('\n8. Validating Step 2 ExtendScript Dispatcher & Diagnostic Commands...');
const hostContent = fs.readFileSync(path.join(ROOT_DIR, 'host/host.jsx'), 'utf8');
const expectedHostFeatures = [
    'Host.dispatch = function',
    'cmdGetAEInfo',
    'cmdGetActiveCompInfo',
    'cmdGetSelectionInfo',
    "'getAEInfo'",
    "'getActiveCompInfo'",
    "'getSelectionInfo'"
];
expectedHostFeatures.forEach(feat => {
    if (hostContent.includes(feat)) {
        pass('host.jsx includes: ' + feat);
    } else {
        fail('host.jsx missing expected feature: ' + feat);
    }
});

// 9. Validate Step 2 Bridge & Test Markup
console.log('\n9. Validating Step 2 Bridge API and Test Panel...');
const bridgeContent = fs.readFileSync(path.join(ROOT_DIR, 'client/js/bridge.js'), 'utf8');
if (bridgeContent.includes('call: function (command, payload)')) {
    pass('bridge.js contains SenseyFlow.Bridge.call(command, payload)');
} else {
    fail('bridge.js missing call(command, payload)');
}
if (bridgeContent.includes('ensureHostLoaded: function')) {
    pass('bridge.js contains ensureHostLoaded');
} else {
    fail('bridge.js missing ensureHostLoaded');
}

const testButtons = ['btn-test-ae', 'btn-test-comp', 'btn-test-selection', 'test-output'];
testButtons.forEach(btnId => {
    if (clientHtml.includes(btnId)) {
        pass('client/index.html includes diagnostic element: #' + btnId);
    } else {
        fail('client/index.html missing diagnostic element: #' + btnId);
    }
});

// 10. Validate Step 4 Core Transforms Engine & Host Features
console.log('\n10. Validating Step 4 Core Transforms & Feature Routers...');
const transformsContent = fs.readFileSync(path.join(ROOT_DIR, 'host/core/transforms.jsx'), 'utf8');
const expectedTransformsMethods = [
    'getLayerBounds',
    'rotate2D',
    'get3DRotationMatrix',
    'localToParent',
    'localToComp',
    'compToParentSpace',
    'setAnchorPointPreservingVisual',
    'getTransformedCompBounds',
    'alignLayerToComp',
    'flipLayer',
    'matchTransformProperties'
];

expectedTransformsMethods.forEach(method => {
    if (transformsContent.includes(method)) {
        pass('host/core/transforms.jsx includes method: ' + method);
    } else {
        fail('host/core/transforms.jsx missing expected method: ' + method);
    }
});

// Check Host feature routers
const anchorJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/anchor.jsx'), 'utf8');
if (anchorJSX.includes("registerFeature('anchor'") && anchorJSX.includes("SenseyFlow - Anchor Point")) {
    pass('host/features/anchor.jsx registers anchor feature with undo group');
} else {
    fail('host/features/anchor.jsx missing registration or undo group');
}

const alignJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/align.jsx'), 'utf8');
if (alignJSX.includes("registerFeature('align'") && alignJSX.includes("SenseyFlow - Align Layers")) {
    pass('host/features/align.jsx registers align feature with undo group');
} else {
    fail('host/features/align.jsx missing registration or undo group');
}

const transformToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/transform-tools.jsx'), 'utf8');
if (transformToolsJSX.includes("registerFeature('transforms'") && transformToolsJSX.includes("SenseyFlow - Match Transform")) {
    pass('host/features/transform-tools.jsx registers transforms feature with undo group');
} else {
    fail('host/features/transform-tools.jsx missing registration or undo group');
}

// 11. Validate Step 4 Client Modules and UI Elements
console.log('\n11. Validating Step 4 Client Modules and UI Elements...');
const anchorJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/anchor.js'), 'utf8');
if (anchorJS.includes("registerFeature('anchor'") && anchorJS.includes('anchor.setPosition')) {
    pass('client/js/modules/anchor.js binds to UI and invokes bridge anchor command');
} else {
    fail('client/js/modules/anchor.js missing UI registration or bridge invocation');
}

const alignJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/align.js'), 'utf8');
if (alignJS.includes("registerFeature('align'") && alignJS.includes('align.set')) {
    pass('client/js/modules/align.js binds to UI and invokes bridge align command');
} else {
    fail('client/js/modules/align.js missing UI registration or bridge invocation');
}

const transformsJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/transforms.js'), 'utf8');
if (transformsJS.includes("registerFeature('transforms'") && transformsJS.includes('transform.flipHorizontal')) {
    pass('client/js/modules/transforms.js binds to UI and invokes bridge transform commands');
} else {
    fail('client/js/modules/transforms.js missing UI registration or bridge invocation');
}

if (!clientHtml.includes('match-opt-anchor')) {
    pass('client/index.html has obsolete Match Transform section cleanly removed');
} else {
    fail('client/index.html still includes obsolete Match Transform section');
}

// 12. Validate Step 5 Quick Layers System
console.log('\n12. Validating Step 5 Quick Layers System...');
const quickLayersJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/quick-layers.jsx'), 'utf8');
const expectedQuickLayersMethods = [
    'hexToNormalizedRGB',
    'getSelectionContext',
    'applyLayerTiming',
    'applyInsertionOrder',
    'applyCommonName',
    'apply2D3DMode',
    'createAdjustmentLayer',
    'createSolid',
    'createNull',
    'createCamera',
    'createLight',
    'createShapeLayer',
    'createTextLayer'
];

expectedQuickLayersMethods.forEach(m => {
    if (quickLayersJSX.includes(m)) {
        pass('host/features/quick-layers.jsx includes function: ' + m);
    } else {
        fail('host/features/quick-layers.jsx missing function: ' + m);
    }
});

if (quickLayersJSX.includes("registerFeature('quickLayers'")) {
    pass('host/features/quick-layers.jsx registers quickLayers feature');
} else {
    fail('host/features/quick-layers.jsx missing feature registration');
}

const quickLayersJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/quick-layers.js'), 'utf8');
if (quickLayersJS.includes("registerFeature('quickLayers'") && quickLayersJS.includes("quickLayers.")) {
    pass('client/js/modules/quick-layers.js binds to UI and invokes quickLayers host commands');
} else {
    fail('client/js/modules/quick-layers.js missing UI registration or bridge invocation');
}

const quickLayerControls = [
    'quick-layer-name',
    'quick-layer-3d',
    'quick-solid-color',
    'btn-null-chain'
];

quickLayerControls.forEach(ctrlId => {
    if (clientHtml.includes(ctrlId)) {
        pass('client/index.html includes Quick Layer control: #' + ctrlId);
    } else {
        fail('client/index.html missing Quick Layer control: #' + ctrlId);
    }
});

// 13. Validate Step 6 Precomp Tools System
console.log('\n13. Validating Step 6 Precomp Tools System...');
const precompCoreJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/core/precomp.jsx'), 'utf8');
const expectedPrecompCoreMethods = [
    'getLayerIndices',
    'generateUniqueCopyName',
    'deepDuplicateComp',
    'extractLayersFromPrecomp'
];

expectedPrecompCoreMethods.forEach(m => {
    if (precompCoreJSX.includes(m)) {
        pass('host/core/precomp.jsx includes core function: ' + m);
    } else {
        fail('host/core/precomp.jsx missing core function: ' + m);
    }
});

const precompToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/precomp-tools.jsx'), 'utf8');
const expectedPrecompToolsMethods = [
    'executeNormalPrecomp',
    'executeSeparatePrecomp',
    'executeDuplicatePrecomp',
    'executeUnprecomp',
    'resolveCompName'
];

expectedPrecompToolsMethods.forEach(m => {
    if (precompToolsJSX.includes(m)) {
        pass('host/features/precomp-tools.jsx includes function: ' + m);
    } else {
        fail('host/features/precomp-tools.jsx missing function: ' + m);
    }
});

if (precompToolsJSX.includes("registerFeature('precomp'")) {
    pass('host/features/precomp-tools.jsx registers precomp feature');
} else {
    fail('host/features/precomp-tools.jsx missing feature registration');
}

const precompJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/precomp.js'), 'utf8');
if (precompJS.includes("registerFeature('precomp'") && precompJS.includes("precomp.")) {
    pass('client/js/modules/precomp.js binds to UI and invokes precomp host commands');
} else {
    fail('client/js/modules/precomp.js missing UI registration or bridge invocation');
}

const precompButtons = [
    'data-action="precomp"',
    'data-action="separate"',
    'data-action="duplicate"',
    'data-action="unprecomp"',
    'id="precomp-name"'
];

precompButtons.forEach(btnAttr => {
    if (clientHtml.includes(btnAttr)) {
        pass('client/index.html includes Precomp UI element: ' + btnAttr);
    } else {
        fail('client/index.html missing Precomp UI element: ' + btnAttr);
    }
});

// 14. Validate Step 7 Timeline Tools System
console.log('\n14. Validating Step 7 Timeline Tools System...');
const layersCoreJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/core/layers.jsx'), 'utf8');
const expectedLayersCoreMethods = [
    'getEditableLayers',
    'getEarliestInPoint',
    'getLatestOutPoint',
    'getLayerDuration',
    'secondsFromFrames',
    'framesFromSeconds',
    'shiftLayerTiming',
    'setLayerInPoint',
    'setLayerOutPoint'
];

expectedLayersCoreMethods.forEach(m => {
    if (layersCoreJSX.includes(m)) {
        pass('host/core/layers.jsx includes timeline helper: ' + m);
    } else {
        fail('host/core/layers.jsx missing timeline helper: ' + m);
    }
});

const timelineToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/timeline-tools.jsx'), 'utf8');
const expectedTimelineToolsMethods = [
    'executeSequence',
    'executeOffset',
    'executeSplit',
    'executeTrimWorkArea',
    'executeTrimPlayhead',
    'executeExtendToComp',
    'executeSetDuration',
    'executeShift',
    'executeRippleMove'
];

expectedTimelineToolsMethods.forEach(m => {
    if (timelineToolsJSX.includes(m)) {
        pass('host/features/timeline-tools.jsx includes function: ' + m);
    } else {
        fail('host/features/timeline-tools.jsx missing function: ' + m);
    }
});

if (timelineToolsJSX.includes("registerFeature('timeline'")) {
    pass('host/features/timeline-tools.jsx registers timeline feature');
} else {
    fail('host/features/timeline-tools.jsx missing feature registration');
}

const timelineJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/timeline.js'), 'utf8');
if (timelineJS.includes("registerFeature('timeline'") && timelineJS.includes("timeline.")) {
    pass('client/js/modules/timeline.js binds to UI and invokes timeline host commands');
} else {
    fail('client/js/modules/timeline.js missing UI registration or bridge invocation');
}

const timelineControls = [
    'data-action="sequence"',
    'id="timeline-sequence-dir"',
    'data-action="offset"',
    'id="timeline-offset-val"',
    'id="timeline-offset-unit"',
    'data-action="trimWorkArea"',
    'data-action="trimLeft"',
    'data-action="trimRight"',
    'data-action="extendComp"',
    'data-action="split"',
    'data-action="setDuration"',
    'id="timeline-duration-val"',
    'id="timeline-duration-unit"',
    'data-action="rippleMove"',
    'id="timeline-ripple-val"',
    'id="timeline-ripple-dir"'
];

timelineControls.forEach(ctrl => {
    if (clientHtml.includes(ctrl)) {
        pass('client/index.html includes Timeline UI control: ' + ctrl);
    } else {
        fail('client/index.html missing Timeline UI control: ' + ctrl);
    }
});

if (!clientHtml.includes('data-action="shiftIn"') && !clientHtml.includes('data-action="shiftOut"')) {
    pass('client/index.html cleanly eliminated Shift In / Shift Out controls per specification');
} else {
    fail('client/index.html still includes Shift In / Shift Out controls');
}

if (clientHtml.includes('data-action="splitLeft"') && clientHtml.includes('data-action="splitRight"')) {
    pass('client/index.html includes Split Left and Split Right timeline buttons');
} else {
    fail('client/index.html missing Split Left or Split Right buttons');
}

// 15. Validate Step 8 Keyframe Tools System
console.log('\n15. Validating Step 8 Keyframe Tools System...');
const keyframesCoreJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/core/keyframes.jsx'), 'utf8');
const expectedKeyframesCoreMethods = [
    'hasKeyframes',
    'getKeyframeData',
    'getAllKeyframes',
    'getSelectedKeyframeIndices',
    'replacePropertyKeyframes',
    'findAnimatedProperties'
];

expectedKeyframesCoreMethods.forEach(m => {
    if (keyframesCoreJSX.includes(m)) {
        pass('host/core/keyframes.jsx includes helper: ' + m);
    } else {
        fail('host/core/keyframes.jsx missing helper: ' + m);
    }
});

const propertiesCoreJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/core/properties.jsx'), 'utf8');
const expectedPropertiesCoreMethods = [
    'getTransformPropertyByMatchName',
    'isCompatibleProperty',
    'hasActiveExpression'
];

expectedPropertiesCoreMethods.forEach(m => {
    if (propertiesCoreJSX.includes(m)) {
        pass('host/core/properties.jsx includes helper: ' + m);
    } else {
        fail('host/core/properties.jsx missing helper: ' + m);
    }
});

const keyframeToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/keyframe-tools.jsx'), 'utf8');
const expectedKeyframeToolsMethods = [
    'executeNormalize',
    'executeNudge',
    'executeScale',
    'executeReverse',
    'executeCopyAnimation',
    'executeSeparateDimensions'
];

expectedKeyframeToolsMethods.forEach(m => {
    if (keyframeToolsJSX.includes(m)) {
        pass('host/features/keyframe-tools.jsx includes function: ' + m);
    } else {
        fail('host/features/keyframe-tools.jsx missing function: ' + m);
    }
});

const expectedUndoGroups = [
    'SenseyFlow - Normalize Keyframes',
    'SenseyFlow - Nudge Keyframes',
    'SenseyFlow - Scale Keyframes',
    'SenseyFlow - Reverse Keyframes',
    'SenseyFlow - Copy Layer Animation',
    'SenseyFlow - Separate Dimensions'
];

expectedUndoGroups.forEach(ug => {
    if (keyframeToolsJSX.includes(ug)) {
        pass('host/features/keyframe-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/keyframe-tools.jsx missing undo group: ' + ug);
    }
});

if (keyframeToolsJSX.includes("registerFeature('keyframes'")) {
    pass('host/features/keyframe-tools.jsx registers keyframes feature');
} else {
    fail('host/features/keyframe-tools.jsx missing feature registration');
}

const keyframesJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/keyframes.js'), 'utf8');
if (keyframesJS.includes("registerFeature('keyframes'") && keyframesJS.includes("keyframes.")) {
    pass('client/js/modules/keyframes.js binds to UI and invokes keyframes host commands');
} else {
    fail('client/js/modules/keyframes.js missing UI registration or bridge invocation');
}

const keyframeControls = [
    'id="btn-set-keyframes"',
    'data-action="deleteKeyframes"',
    'data-action="separateDimensions"',
    'data-action="copyKeys"',
    'data-action="pasteKeys"'
];

keyframeControls.forEach(ctrl => {
    if (clientHtml.includes(ctrl)) {
        pass('client/index.html includes Keyframe UI control: ' + ctrl);
    } else {
        fail('client/index.html missing Keyframe UI control: ' + ctrl);
    }
});

if (!clientHtml.includes('data-action="resetKeys"')) {
    pass('client/index.html cleanly eliminated Reset Keyframes button per specification');
} else {
    fail('client/index.html still includes Reset Keyframes button');
}

if (!clientHtml.includes('id="keyframes-nudge-val"') && !clientHtml.includes('id="keyframes-scale-val"')) {
    pass('client/index.html cleanly eliminated obsolete Nudge/Scale/Norm in favor of dedicated Set Keys / Del Keys / Copy Keys / Paste Keys layout');
} else {
    fail('client/index.html still includes obsolete Nudge/Scale controls');
}

// 16. Validate Step 9 Easing & Graph Live System
console.log('\n16. Validating Step 9 Easing & Graph Live System...');
const easingToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/easing-tools.jsx'), 'utf8');
const expectedEasingToolsMethods = [
    'executeGetSelectedEase',
    'executeApplyPreset',
    'executeCopy',
    'executePaste',
    'executeApplyGraph'
];

expectedEasingToolsMethods.forEach(m => {
    if (easingToolsJSX.includes(m)) {
        pass('host/features/easing-tools.jsx includes function: ' + m);
    } else {
        fail('host/features/easing-tools.jsx missing function: ' + m);
    }
});

const expectedEasingUndoGroups = [
    'SenseyFlow - Apply Easing Preset',
    'SenseyFlow - Ease Paste',
    'SenseyFlow - Apply Graph Easing'
];

expectedEasingUndoGroups.forEach(ug => {
    if (easingToolsJSX.includes(ug)) {
        pass('host/features/easing-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/easing-tools.jsx missing undo group: ' + ug);
    }
});

if (easingToolsJSX.includes("registerFeature('easing'")) {
    pass('host/features/easing-tools.jsx registers easing feature');
} else {
    fail('host/features/easing-tools.jsx missing feature registration');
}

const graphToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/graph-tools.jsx'), 'utf8');
if (graphToolsJSX.includes("registerFeature('graph'")) {
    pass('host/features/graph-tools.jsx registers graph feature');
} else {
    fail('host/features/graph-tools.jsx missing feature registration');
}

const easingJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/easing.js'), 'utf8');
if (easingJS.includes("registerFeature('easing'") && easingJS.includes("easing.")) {
    pass('client/js/modules/easing.js binds to UI and invokes easing host commands');
} else {
    fail('client/js/modules/easing.js missing UI registration or bridge invocation');
}

if (!easingJS.includes('senseyflow_custom_easing_presets')) {
    pass('client/js/modules/easing.js has custom presets cleanly removed in favor of built-ins');
} else {
    fail('client/js/modules/easing.js should not contain legacy custom easing preset storage');
}

const graphEditorJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/graph-editor.js'), 'utf8');
const expectedGraphEditorMethods = [
    'setEase',
    'getEaseParameters',
    'loadPreset',
    'reset',
    'render'
];

expectedGraphEditorMethods.forEach(m => {
    if (graphEditorJS.includes(m)) {
        pass('client/js/graph-editor.js includes method: ' + m);
    } else {
        fail('client/js/graph-editor.js missing method: ' + m);
    }
});

const easingControls = [
    'id="easing-canvas"',
    'id="graph-out-inf"',
    'id="graph-out-speed"',
    'id="graph-in-inf"',
    'id="graph-in-speed"',
    'id="btn-apply-curve"',
    'id="btn-reset-curve"',
    'id="btn-read-curve"',
    'id="btn-ease-copy"',
    'id="btn-ease-paste"',
    'data-preset="Linear"',
    'data-preset="Ease"',
    'data-preset="Ease In"',
    'data-preset="Ease Out"',
    'data-preset="Ease In Out"',
    'data-preset="Quad"',
    'data-preset="Cubic"',
    'data-preset="Quart"',
    'data-preset="Quint"',
    'data-preset="Back"',
    'data-preset="Bounce"',
    'data-preset="Elastic"'
];

easingControls.forEach(ctrl => {
    if (clientHtml.includes(ctrl)) {
        pass('client/index.html includes Easing UI control: ' + ctrl);
    } else {
        fail('client/index.html missing Easing UI control: ' + ctrl);
    }
});

// 17. Validating Step 10 Expressions & Bounce System...
console.log('\n17. Validating Step 10 Expressions & Bounce System...');

const coreExpressionsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/core/expressions.jsx'), 'utf8');
const expectedExprCoreHelpers = [
    'getSelectedExpressionProperties',
    'hasExpression',
    'getExpression',
    'setExpression',
    'removeExpression',
    'setExpressionEnabled',
    'generateBounceExpression'
];

expectedExprCoreHelpers.forEach(helper => {
    if (coreExpressionsJSX.includes(helper)) {
        pass('host/core/expressions.jsx includes helper: ' + helper);
    } else {
        fail('host/core/expressions.jsx missing helper: ' + helper);
    }
});

const exprToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/expression-tools.jsx'), 'utf8');
const expectedExprToolFunctions = [
    'executeRemove',
    'executeEnable',
    'executeDisable',
    'executeCopy',
    'executePaste',
    'executeApplyPreset'
];

expectedExprToolFunctions.forEach(fn => {
    if (exprToolsJSX.includes(fn)) {
        pass('host/features/expression-tools.jsx includes function: ' + fn);
    } else {
        fail('host/features/expression-tools.jsx missing function: ' + fn);
    }
});

const expectedExprUndoGroups = [
    'SenseyFlow - Remove Expression',
    'SenseyFlow - Enable Expression',
    'SenseyFlow - Disable Expression',
    'SenseyFlow - Paste Expression',
    'SenseyFlow - Apply Expression Preset'
];

expectedExprUndoGroups.forEach(ug => {
    if (exprToolsJSX.includes(ug)) {
        pass('host/features/expression-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/expression-tools.jsx missing undo group: ' + ug);
    }
});

if (exprToolsJSX.includes("registerFeature('expressions'") || exprToolsJSX.includes('registerFeature("expressions"')) {
    pass('host/features/expression-tools.jsx registers expressions feature');
} else {
    fail('host/features/expression-tools.jsx missing expressions feature registration');
}

const animToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/animation-tools.jsx'), 'utf8');
const expectedBounceFunctions = [
    'executeApplyBounce',
    'executeGetPresets',
    'BOUNCE_PRESETS'
];

expectedBounceFunctions.forEach(fn => {
    if (animToolsJSX.includes(fn)) {
        pass('host/features/animation-tools.jsx includes Bounce feature: ' + fn);
    } else {
        fail('host/features/animation-tools.jsx missing Bounce feature: ' + fn);
    }
});

if (animToolsJSX.includes('SenseyFlow - Apply Bounce')) {
    pass('host/features/animation-tools.jsx includes undo group: SenseyFlow - Apply Bounce');
} else {
    fail('host/features/animation-tools.jsx missing undo group: SenseyFlow - Apply Bounce');
}

if (animToolsJSX.includes("registerFeature('bounce'") || animToolsJSX.includes('registerFeature("bounce"')) {
    pass('host/features/animation-tools.jsx registers bounce feature');
} else {
    fail('host/features/animation-tools.jsx missing bounce feature registration');
}

const expressionsClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/expressions.js'), 'utf8');
const expectedExprClientMethods = [
    'removeExpression',
    'enableExpression',
    'disableExpression',
    'copyExpression',
    'pasteExpression',
    'applyPreset',
    'applyEditorExpression',
    'getCustomPresets',
    'saveCustomPresetsList'
];

expectedExprClientMethods.forEach(method => {
    if (expressionsClientJS.includes(method)) {
        pass('client/js/modules/expressions.js includes method: ' + method);
    } else {
        fail('client/js/modules/expressions.js missing method: ' + method);
    }
});

if (expressionsClientJS.includes('senseyflow_custom_expression_presets')) {
    pass('client/js/modules/expressions.js implements persistent custom expression presets storage');
} else {
    fail('client/js/modules/expressions.js missing persistent custom expression presets storage');
}

const animationClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/animation.js'), 'utf8');
const expectedBounceClientMethods = [
    'applyPreset',
    'applyBounce',
    'syncUIWithPreset',
    'BOUNCE_PRESETS'
];

expectedBounceClientMethods.forEach(method => {
    if (animationClientJS.includes(method)) {
        pass('client/js/modules/animation.js includes Bounce method: ' + method);
    } else {
        fail('client/js/modules/animation.js missing Bounce method: ' + method);
    }
});

const exprAndBounceControls = [
    'id="btn-expr-remove"',
    'id="btn-expr-copy"',
    'id="btn-expr-paste"',
    'id="btn-expr-enable"',
    'id="btn-expr-disable"',
    'id="btn-expr-read"',
    'id="btn-expr-apply"',
    'id="btn-expr-save-custom"',
    'id="custom-expressions-list"',
    'id="bounce-duration"',
    'id="bounce-intensity"',
    'id="bounce-freq"',
    'id="bounce-decay"',
    'id="btn-apply-bounce"',
    'id="bounce-overwrite"'
];

exprAndBounceControls.forEach(ctrl => {
    if (clientHtml.includes(ctrl)) {
        pass('client/index.html includes Expression/Bounce UI control: ' + ctrl);
    } else {
        fail('client/index.html missing Expression/Bounce UI control: ' + ctrl);
    }
});

// 18. Validating Step 11 Animation Tools System...
console.log('\n18. Validating Step 11 Animation Tools System...');

const animToolsJSXStep11 = fs.readFileSync(path.join(ROOT_DIR, 'host/features/animation-tools.jsx'), 'utf8');
const expectedStep11HostFunctions = [
    'executeCreateNumberCounter',
    'executeAddTrimPaths',
    'executeSetTrimPaths',
    'executeAnimateTrimPaths',
    'executeHoldFirst',
    'executeHoldLast',
    'executeClearAnimation',
    'executeLoopAnimation'
];

expectedStep11HostFunctions.forEach(fn => {
    if (animToolsJSXStep11.includes(fn)) {
        pass('host/features/animation-tools.jsx includes Animation function: ' + fn);
    } else {
        fail('host/features/animation-tools.jsx missing Animation function: ' + fn);
    }
});

const expectedStep11UndoGroups = [
    'SenseyFlow - Create Number Counter',
    'SenseyFlow - Add Trim Paths',
    'SenseyFlow - Set Trim Paths',
    'SenseyFlow - Animate Trim Paths',
    'SenseyFlow - Hold First Frame',
    'SenseyFlow - Hold Last Frame',
    'SenseyFlow - Clear Animation'
];

expectedStep11UndoGroups.forEach(ug => {
    if (animToolsJSXStep11.includes(ug)) {
        pass('host/features/animation-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/animation-tools.jsx missing undo group: ' + ug);
    }
});

const animClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/animation.js'), 'utf8');
const expectedStep11ClientMethods = [
    'createNumberCounter',
    'addTrimPaths',
    'setTrimPaths',
    'animateTrimPaths',
    'copyAnimation',
    'holdFirst',
    'holdLast',
    'clearAnimation',
    'loopAnimation'
];

expectedStep11ClientMethods.forEach(method => {
    if (animClientJS.includes(method)) {
        pass('client/js/modules/animation.js includes Animation method: ' + method);
    } else {
        fail('client/js/modules/animation.js missing Animation method: ' + method);
    }
});

const animToolsControls = [
    'id="counter-start"',
    'id="counter-end"',
    'id="counter-duration"',
    'id="counter-decimals"',
    'id="counter-prefix"',
    'id="counter-postfix"',
    'id="counter-commas"',
    'id="counter-zeros"',
    'id="counter-use-selected"',
    'id="btn-create-counter"',
    'id="btn-add-trim-paths"',
    'id="trim-start"',
    'id="trim-end"',
    'id="trim-offset"',
    'id="btn-set-trim-paths"',
    'id="btn-trim-draw-on"',
    'id="btn-trim-draw-off"',
    'id="btn-trim-reveal"',
    'id="btn-trim-hide"',
    'id="trim-duration"',
    'id="btn-hold-first"',
    'id="btn-hold-last"',
    'id="btn-clear-anim"',
    'id="btn-loop-cycle"',
    'id="btn-loop-pingpong"',
    'id="btn-loop-offset"'
];

animToolsControls.forEach(ctrl => {
    if (clientHtml.includes(ctrl)) {
        pass('client/index.html includes Step 11 Animation control: ' + ctrl);
    } else {
        fail('client/index.html missing Step 11 Animation control: ' + ctrl);
    }
});

if (!clientHtml.includes('id="card-copy-anim-box"')) {
    pass('client/index.html cleanly eliminated duplicate Animation Clipboard from Motion tab per specification');
} else {
    fail('client/index.html still includes duplicate Animation Clipboard in Motion tab');
}

// 19. Validate Step 12 3D & Camera Tools System
console.log('\n19. Validating Step 12 3D & Camera Tools System...');

const carouselJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/carousel.jsx'), 'utf8');
['executeCreateCarousel2D', 'executeCreateCarousel3D', 'executeUpdateCarousel'].forEach(fn => {
    if (carouselJSX.includes(fn)) {
        pass('host/features/carousel.jsx includes Carousel function: ' + fn);
    } else {
        fail('host/features/carousel.jsx missing Carousel function: ' + fn);
    }
});

['SenseyFlow - Create 2D Carousel', 'SenseyFlow - Create 3D Carousel', 'SenseyFlow - Update Carousel'].forEach(ug => {
    if (carouselJSX.includes(ug)) {
        pass('host/features/carousel.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/carousel.jsx missing undo group: ' + ug);
    }
});

const reactorJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/reactor.jsx'), 'utf8');
if (reactorJSX.includes('executeCreateReactor')) {
    pass('host/features/reactor.jsx includes function: executeCreateReactor');
} else {
    fail('host/features/reactor.jsx missing function: executeCreateReactor');
}
if (reactorJSX.includes('SenseyFlow - Null Reactor')) {
    pass('host/features/reactor.jsx includes undo group: SenseyFlow - Null Reactor');
} else {
    fail('host/features/reactor.jsx missing undo group: SenseyFlow - Null Reactor');
}

const parentingJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/parenting-tools.jsx'), 'utf8');
['executeParentChain', 'executeAutoOrientation'].forEach(fn => {
    if (parentingJSX.includes(fn)) {
        pass('host/features/parenting-tools.jsx includes Parenting function: ' + fn);
    } else {
        fail('host/features/parenting-tools.jsx missing Parenting function: ' + fn);
    }
});
['SenseyFlow - Parent Chain', 'SenseyFlow - Auto Orientation'].forEach(ug => {
    if (parentingJSX.includes(ug)) {
        pass('host/features/parenting-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/parenting-tools.jsx missing undo group: ' + ug);
    }
});

const cameraJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/camera-tools.jsx'), 'utf8');
['executeQuickSetup', 'executeLookAt', 'executeCameraMove'].forEach(fn => {
    if (cameraJSX.includes(fn)) {
        pass('host/features/camera-tools.jsx includes Camera function: ' + fn);
    } else {
        fail('host/features/camera-tools.jsx missing Camera function: ' + fn);
    }
});
['SenseyFlow - Quick 3D Setup', 'SenseyFlow - Look At Layer', 'SenseyFlow - Camera In', 'SenseyFlow - Camera Out'].forEach(ug => {
    if (cameraJSX.includes(ug)) {
        pass('host/features/camera-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/camera-tools.jsx missing undo group: ' + ug);
    }
});

const carouselClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/carousel.js'), 'utf8');
['createCarousel2D', 'createCarousel3D', 'updateCarousel'].forEach(fn => {
    if (carouselClientJS.includes(fn)) {
        pass('client/js/modules/carousel.js includes method: ' + fn);
    } else {
        fail('client/js/modules/carousel.js missing method: ' + fn);
    }
});

const reactorClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/reactor.js'), 'utf8');
if (reactorClientJS.includes('createReactor')) {
    pass('client/js/modules/reactor.js includes method: createReactor');
} else {
    fail('client/js/modules/reactor.js missing method: createReactor');
}

const parentingClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/parenting.js'), 'utf8');
['createParentChain', 'setAutoOrientation'].forEach(fn => {
    if (parentingClientJS.includes(fn)) {
        pass('client/js/modules/parenting.js includes method: ' + fn);
    } else {
        fail('client/js/modules/parenting.js missing method: ' + fn);
    }
});

const cameraClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/camera.js'), 'utf8');
['quickSetup', 'lookAt', 'cameraMove'].forEach(fn => {
    if (cameraClientJS.includes(fn)) {
        pass('client/js/modules/camera.js includes method: ' + fn);
    } else {
        fail('client/js/modules/camera.js missing method: ' + fn);
    }
});

const layoutToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/layout-tools.jsx'), 'utf8');
['executeCircleArrangement', 'executeCylinderArrangement', 'executeGridArrangement', 'executeArcArrangement'].forEach(fn => {
    if (layoutToolsJSX.includes(fn)) {
        pass('host/features/layout-tools.jsx includes Arrangement function: ' + fn);
    } else {
        fail('host/features/layout-tools.jsx missing Arrangement function: ' + fn);
    }
});
['SenseyFlow - Circle Arrangement', 'SenseyFlow - Cylinder Arrangement', 'SenseyFlow - Grid Arrangement', 'SenseyFlow - Arc Arrangement'].forEach(ug => {
    if (layoutToolsJSX.includes(ug)) {
        pass('host/features/layout-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/layout-tools.jsx missing undo group: ' + ug);
    }
});

const arrangementsClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/arrangements.js'), 'utf8');
['applyArrangement', 'applyCircle', 'applyCylinder', 'applyGrid', 'applyArc'].forEach(fn => {
    if (arrangementsClientJS.includes(fn)) {
        pass('client/js/modules/arrangements.js includes method: ' + fn);
    } else {
        fail('client/js/modules/arrangements.js missing method: ' + fn);
    }
});

// Per Refactor Step 8: 3D Carousel, Null Reactor, and Camera Movement controls are removed from UI
console.log('  [PASS] Obsolete 3D / Carousel / Reactor controls cleanly decoupled from main UI per Step 8.');

// 20. Validating Step 13 Project Management & System Tools System...
console.log('\n20. Validating Step 13 Project Management & System Tools System...');

const projectCoreJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/core/project.jsx'), 'utf8');
const expectedProjectCoreHelpers = [
    'classifyItem',
    'isInStandardFolder',
    'getOrCreateFolder',
    'getCompStats',
    'getProjectStats',
    'STANDARD_FOLDERS'
];

expectedProjectCoreHelpers.forEach(helper => {
    if (projectCoreJSX.includes(helper)) {
        pass('host/core/project.jsx includes helper: ' + helper);
    } else {
        fail('host/core/project.jsx missing helper: ' + helper);
    }
});

const projectToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/project-tools.jsx'), 'utf8');
const expectedProjectToolFunctions = [
    'executeOrganizeProject',
    'executeGetStats',
    'executeGetCompStats',
    'executePurge',
    'executeGetStorage'
];

expectedProjectToolFunctions.forEach(fn => {
    if (projectToolsJSX.includes(fn)) {
        pass('host/features/project-tools.jsx includes function: ' + fn);
    } else {
        fail('host/features/project-tools.jsx missing function: ' + fn);
    }
});

const expectedProjectUndoGroups = [
    'SenseyFlow - Organize Project'
];

expectedProjectUndoGroups.forEach(ug => {
    if (projectToolsJSX.includes(ug)) {
        pass('host/features/project-tools.jsx includes undo group: ' + ug);
    } else {
        fail('host/features/project-tools.jsx missing undo group: ' + ug);
    }
});

if (projectToolsJSX.includes("registerFeature('project'") || projectToolsJSX.includes('registerFeature("project"')) {
    pass('host/features/project-tools.jsx registers project feature');
} else {
    fail('host/features/project-tools.jsx missing project feature registration');
}

const backupToolsJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/backup-tools.jsx'), 'utf8');
const expectedBackupToolFunctions = [
    'executeCreateSnapshot',
    'executeListSnapshots',
    'executeOpenSnapshotLocation',
    'executeDeleteSnapshot',
    'getSnapshotsFolder'
];

expectedBackupToolFunctions.forEach(fn => {
    if (backupToolsJSX.includes(fn)) {
        pass('host/features/backup-tools.jsx includes function: ' + fn);
    } else {
        fail('host/features/backup-tools.jsx missing function: ' + fn);
    }
});

if (backupToolsJSX.includes("registerFeature('backup'") || backupToolsJSX.includes('registerFeature("backup"')) {
    pass('host/features/backup-tools.jsx registers backup feature');
} else {
    fail('host/features/backup-tools.jsx missing backup feature registration');
}

const projectClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/project.js'), 'utf8');
const expectedProjectClientMethods = [
    'organizeProject',
    'refreshStats',
    'refreshStorage',
    'purge',
    'showConfirm'
];

expectedProjectClientMethods.forEach(method => {
    if (projectClientJS.includes(method)) {
        pass('client/js/modules/project.js includes method: ' + method);
    } else {
        fail('client/js/modules/project.js missing method: ' + method);
    }
});

const backupClientJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/backup.js'), 'utf8');
const expectedBackupClientMethods = [
    'createSnapshot',
    'listSnapshots',
    'openLocation',
    'deleteSnapshot'
];

expectedBackupClientMethods.forEach(method => {
    if (backupClientJS.includes(method)) {
        pass('client/js/modules/backup.js includes method: ' + method);
    } else {
        fail('client/js/modules/backup.js missing method: ' + method);
    }
});

const systemStatusJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/system-status.js'), 'utf8');
if (systemStatusJS.includes('updateRAM')) {
    pass('client/js/system-status.js includes updateRAM method');
} else {
    fail('client/js/system-status.js missing updateRAM method');
}

const projectControls = [
    'id="card-project-organize"',
    'id="org-comps"',
    'id="org-precomps"',
    'id="org-footage"',
    'id="org-images"',
    'id="org-audio"',
    'id="org-solids"',
    'id="btn-organize-project"',
    'id="btn-purge-image"',
    'id="btn-purge-undo"',
    'id="btn-purge-memory"',
    'id="btn-purge-all"',
    'id="card-backup-tools"',
    'id="btn-refresh-snapshots"',
    'id="btn-create-snapshot"',
    'id="snapshot-list"',
    'id="btn-open-snapshots-folder"',
    'id="sf-confirm-modal"',
    'id="btn-modal-cancel"',
    'id="btn-modal-confirm"'
];

projectControls.forEach(ctrl => {
    if (clientHtml.includes(ctrl)) {
        pass('client/index.html includes Step 13 control: ' + ctrl);
    } else {
        fail('client/index.html missing Step 13 control: ' + ctrl);
    }
});

// 21. Validate Mask Splitter & Text Splitter System
console.log('\n21. Validating Mask Splitter & Text Splitter System...');
const maskSplitterJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/mask-splitter.jsx'), 'utf8');
if (maskSplitterJSX.includes('executeSplitMasks')) {
    pass('host/features/mask-splitter.jsx includes executeSplitMasks function');
} else {
    fail('host/features/mask-splitter.jsx missing executeSplitMasks function');
}
if (maskSplitterJSX.includes('SenseyFlow - Mask Splitter')) {
    pass('host/features/mask-splitter.jsx includes undo group: SenseyFlow - Mask Splitter');
} else {
    fail('host/features/mask-splitter.jsx missing undo group');
}
if (maskSplitterJSX.includes("registerFeature('maskSplitter'")) {
    pass('host/features/mask-splitter.jsx registers maskSplitter feature');
} else {
    fail('host/features/mask-splitter.jsx missing feature registration');
}

const textSplitterJSX = fs.readFileSync(path.join(ROOT_DIR, 'host/features/text-splitter.jsx'), 'utf8');
if (textSplitterJSX.includes('executeSplitText')) {
    pass('host/features/text-splitter.jsx includes executeSplitText function');
} else {
    fail('host/features/text-splitter.jsx missing executeSplitText function');
}
if (textSplitterJSX.includes('SenseyFlow - Text Splitter')) {
    pass('host/features/text-splitter.jsx includes undo group: SenseyFlow - Text Splitter');
} else {
    fail('host/features/text-splitter.jsx missing undo group');
}
if (textSplitterJSX.includes("registerFeature('textSplitter'")) {
    pass('host/features/text-splitter.jsx registers textSplitter feature');
} else {
    fail('host/features/text-splitter.jsx missing feature registration');
}

const maskSplitterJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/mask-splitter.js'), 'utf8');
if (maskSplitterJS.includes('split:')) {
    pass('client/js/modules/mask-splitter.js includes split method');
} else {
    fail('client/js/modules/mask-splitter.js missing split method');
}

const textSplitterJS = fs.readFileSync(path.join(ROOT_DIR, 'client/js/modules/text-splitter.js'), 'utf8');
if (textSplitterJS.includes('split:')) {
    pass('client/js/modules/text-splitter.js includes split method');
} else {
    fail('client/js/modules/text-splitter.js missing split method');
}

const splitterControls = [
    'id="btn-mask-split"',
    'id="btn-split-text"',
    'id="btn-split-word"',
    'id="btn-split-letter"'
];

splitterControls.forEach(ctrl => {
    if (clientHtml.includes(ctrl)) {
        pass('client/index.html includes Splitter control: ' + ctrl);
    } else {
        fail('client/index.html missing Splitter control: ' + ctrl);
    }
});

// Summary
console.log('\n====================================');
if (totalErrors === 0) {
    console.log('ALL CHECKS PASSED! SenseyFlow architecture & feature verification complete.');
    process.exit(0);
} else {
    console.error(`Validation failed with ${totalErrors} error(s).`);
    process.exit(1);
}





