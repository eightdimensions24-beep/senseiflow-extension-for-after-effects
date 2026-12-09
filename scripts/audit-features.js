const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');

const features = [
    { name: 'ANCHOR', patterns: ['data-action="centerLayer"', 'data-action="moveCenter"', 'id="btn-anchor-center"'] },
    { name: 'ALIGN', patterns: ['data-feature="align"', 'id="btn-align-center"'] },
    { name: 'QUICK LAYERS', patterns: ['data-feature="quickLayers"'] },
    { name: 'SOLID', patterns: ['data-action="createSolid"', 'id="btn-create-solid"'] },
    { name: 'NULL', patterns: ['data-action="createNull"', 'id="btn-create-null"'] },
    { name: 'ADJUSTMENT', patterns: ['data-action="createAdjustment"', 'id="btn-create-adj"'] },
    { name: 'TEXT', patterns: ['data-action="createText"', 'id="btn-create-text"'] },
    { name: 'SHAPE', patterns: ['data-action="createShape"', 'id="btn-create-shape"'] },
    { name: 'CAMERA', patterns: ['data-action="createCamera"', 'id="btn-create-cam"'] },
    { name: 'LIGHT', patterns: ['data-action="createLight"', 'id="btn-create-light"'] },
    { name: 'QUICK 3D', patterns: ['quickSetup', 'id="btn-quick-3d"'] },
    { name: 'NULL LINK', patterns: ['linkToNull', 'id="btn-quick-null-link"'] },
    { name: 'CAM + NULL', patterns: ['camNull', 'id="btn-quick-cam-null"'] },
    { name: 'RESET', patterns: ['resetTransform', 'id="btn-reset-transform"'] },
    { name: 'DELETE FX', patterns: ['deleteEffects', 'id="btn-quick-delete-fx"'] },
    { name: 'PRECOMP', patterns: ['data-action="precomp"', 'id="btn-precomp-simple"'] },
    { name: 'SEPARATE PRECOMP', patterns: ['separatePrecomp', 'id="btn-precomp-separate"'] },
    { name: 'UNPRECOMP', patterns: ['unprecomp', 'id="btn-unprecomp"'] },
    { name: 'DUPLICATE COMP', patterns: ['data-action="duplicate"', 'id="btn-dup-comp"'] },
    { name: 'IN', patterns: ['goToIn', 'id="btn-cti-in"'] },
    { name: 'MID', patterns: ['goToMid', 'id="btn-cti-mid"'] },
    { name: 'OUT', patterns: ['goToOut', 'id="btn-cti-out"'] },
    { name: 'PREV', patterns: ['prevLayer', 'id="btn-prev-layer"'] },
    { name: 'NEXT', patterns: ['nextLayer', 'id="btn-next-layer"'] },
    { name: 'SPLIT CTI', patterns: ['data-action="split"', 'id="btn-split-cti"'] },
    { name: 'TRIM WORK', patterns: ['trimWorkArea', 'id="btn-trim-workarea"'] },
    { name: 'TRIM LEFT', patterns: ['trimLeft', 'id="btn-trim-in"'] },
    { name: 'TRIM RIGHT', patterns: ['trimRight', 'id="btn-trim-out"'] },
    { name: 'EXTEND', patterns: ['extendComp', 'id="btn-extend-layer"'] },
    { name: 'SEQUENCE', patterns: ['data-action="sequence"', 'id="btn-sequence"'] },
    { name: 'STAGGER', patterns: ['data-action="stagger"', 'id="btn-stagger"'] },
    { name: 'OFFSET', patterns: ['data-action="offset"', 'id="btn-offset"'] },
    { name: 'DURATION', patterns: ['setDuration', 'id="btn-set-duration"'] },
    { name: 'RIPPLE', patterns: ['rippleMove', 'id="btn-ripple-move"'] },
    { name: 'SET KEYS', patterns: ['btn-set-keyframes', 'setKeyframes'] },
    { name: 'DELETE KEYS', patterns: ['deleteKeyframes', 'btn-delete-keyframes'] },
    { name: 'COPY FX', patterns: ['copyEffects', 'btn-copy-fx'] },
    { name: 'PASTE FX', patterns: ['pasteEffects', 'btn-paste-fx'] },
    { name: 'MASK SPLIT', patterns: ['splitMasks', 'id="btn-mask-split"'] },
    { name: 'WORD SPLIT', patterns: ['splitWord', 'id="btn-split-word"'] },
    { name: 'LETTER SPLIT', patterns: ['splitLetter', 'id="btn-split-letter"'] },
    { name: 'TEXT SPLIT', patterns: ['splitText', 'id="btn-split-text"'] },
    { name: 'NUMBER COUNTER', patterns: ['counter', 'id="card-counter"'] },
    { name: 'EASING', patterns: ['card-presets', 'applyPreset'] },
    { name: 'VALUE GRAPH', patterns: ['easing-canvas', 'card-graph-live'] },
    { name: 'TRIM PATH', patterns: ['trimPath', 'id="card-trim-path"'] },
    { name: 'EXPRESSIONS', patterns: ['id="card-expressions"', 'data-feature="expressions"'] },
    { name: 'CAROUSEL', patterns: ['id="card-carousel"', 'data-feature="carousel"'] },
    { name: 'NULL REACTOR', patterns: ['id="card-reactor"', 'data-feature="reactor"'] },
    { name: 'PROJECT TOOLS', patterns: ['card-project-organize', 'btn-organize-project'] },
    { name: 'PURGE', patterns: ['btn-purge-all', 'btn-purge-memory'] }
];

console.log('=== FEATURE AUDIT ===');
let missingCount = 0;
features.forEach(f => {
    const found = f.patterns.some(p => html.includes(p));
    if (found) {
        console.log('  [PASS] ' + f.name);
    } else {
        console.log('  [FAIL] ' + f.name + ' - NOT FOUND');
        missingCount++;
    }
});

console.log(`\nAudit complete: ${features.length - missingCount}/${features.length} features present.`);
if (missingCount > 0) process.exit(1);
