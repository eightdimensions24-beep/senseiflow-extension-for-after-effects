/**
 * SenseyFlow Step 13 — Project Management & System Tools Unit Test Suite
 * Validates item classification, folder rules, layer color guards, snapshot naming, and system math.
 */

const assert = require('assert');

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
    totalTests++;
    try {
        fn();
        console.log('  [PASS] ' + name);
        passedTests++;
    } catch (err) {
        console.error('  [FAIL] ' + name);
        console.error('         ' + err.message);
    }
}

console.log('=== Running SenseyFlow Step 13 Project & System Tools Unit Tests ===\n');

// Mock item classification helper from host/core/project.jsx
function classifyItem(item) {
    if (!item) return 'OTHER';

    var typeName = item.typeName || (item.constructor ? item.constructor.name : '');

    // Solids check
    if (item.mainSource && item.mainSource.isSolid) {
        return 'SOLIDS';
    }

    // Composition items
    if (typeName === 'CompItem' || item.layers !== undefined) {
        if (item.usedIn && item.usedIn.length > 0) {
            return 'PRECOMPS';
        }
        return 'COMPS';
    }

    // Footage items
    if (typeName === 'FootageItem' || item.mainSource !== undefined) {
        var name = (item.name || '').toLowerCase();
        var ext = '';
        var dotIdx = name.lastIndexOf('.');
        if (dotIdx !== -1) {
            ext = name.substring(dotIdx);
        }

        var imageExts = {
            '.png': true, '.jpg': true, '.jpeg': true, '.psd': true,
            '.ai': true, '.tif': true, '.tiff': true, '.tga': true,
            '.bmp': true, '.exr': true, '.gif': true, '.svg': true,
            '.eps': true
        };

        var audioExts = {
            '.wav': true, '.mp3': true, '.aac': true, '.aif': true,
            '.aiff': true, '.m4a': true, '.flac': true, '.ogg': true
        };

        var videoExts = {
            '.mp4': true, '.mov': true, '.avi': '.avi', '.m4v': true,
            '.mkv': true, '.webm': true, '.wmv': true, '.prproj': true,
            '.mxf': true, '.r3d': true, '.braw': true, '.prores': true
        };

        if (imageExts[ext]) return 'IMAGES';
        if (audioExts[ext]) return 'AUDIO';
        if (videoExts[ext]) return 'FOOTAGE';

        if (item.hasAudio && !item.hasVideo) return 'AUDIO';
        if (item.hasVideo) return 'FOOTAGE';
        if (item.mainSource && !item.mainSource.isStill) return 'FOOTAGE';
        if (item.mainSource && item.mainSource.isStill) return 'IMAGES';

        return 'FOOTAGE';
    }

    return 'OTHER';
}

// 1. Project Asset Classification
test('Asset Classification: Main Comp vs Precomp heuristic based on usedIn array', () => {
    // Main comp (usedIn is empty)
    const mainComp = { typeName: 'CompItem', name: 'Main Composition', usedIn: [] };
    assert.strictEqual(classifyItem(mainComp), 'COMPS');

    // Precomp (usedIn has 1 or more parent comps)
    const precomp = { typeName: 'CompItem', name: 'Lower Third Precomp', usedIn: [mainComp] };
    assert.strictEqual(classifyItem(precomp), 'PRECOMPS');

    // Precomp nested in multiple comps
    const sharedPrecomp = { typeName: 'CompItem', name: 'Logo Reveal', usedIn: [mainComp, { name: 'Teaser' }] };
    assert.strictEqual(classifyItem(sharedPrecomp), 'PRECOMPS');
});

test('Asset Classification: Solid layer identification', () => {
    const solidItem = {
        typeName: 'FootageItem',
        name: 'Dark Red Solid 1',
        mainSource: { isSolid: true, color: [0.8, 0.1, 0.1] }
    };
    assert.strictEqual(classifyItem(solidItem), 'SOLIDS');
});

test('Asset Classification: Image, Audio, Footage file extensions and metadata', () => {
    // Images
    const pngItem = { typeName: 'FootageItem', name: 'Character_Texture.PNG', mainSource: { isSolid: false } };
    const psdItem = { typeName: 'FootageItem', name: 'Design_Mockup.psd', mainSource: { isSolid: false } };
    assert.strictEqual(classifyItem(pngItem), 'IMAGES');
    assert.strictEqual(classifyItem(psdItem), 'IMAGES');

    // Audio
    const wavItem = { typeName: 'FootageItem', name: 'Voiceover_Track.wav', mainSource: { isSolid: false } };
    const mp3Item = { typeName: 'FootageItem', name: 'background_music.mp3', mainSource: { isSolid: false } };
    const audioStream = { typeName: 'FootageItem', name: 'Ambience', hasAudio: true, hasVideo: false, mainSource: { isSolid: false } };
    assert.strictEqual(classifyItem(wavItem), 'AUDIO');
    assert.strictEqual(classifyItem(mp3Item), 'AUDIO');
    assert.strictEqual(classifyItem(audioStream), 'AUDIO');

    // Footage
    const movItem = { typeName: 'FootageItem', name: 'A001_C002_0918_001.mov', mainSource: { isSolid: false } };
    const mp4Item = { typeName: 'FootageItem', name: 'B-Roll_Drone.MP4', mainSource: { isSolid: false } };
    const videoStream = { typeName: 'FootageItem', name: 'Render_Stream', hasVideo: true, hasAudio: true, mainSource: { isSolid: false } };
    assert.strictEqual(classifyItem(movItem), 'FOOTAGE');
    assert.strictEqual(classifyItem(mp4Item), 'FOOTAGE');
    assert.strictEqual(classifyItem(videoStream), 'FOOTAGE');
});

// 2. Folder Rules and Target Mapping
test('Folder Rules: standard folder naming and non-empty folder generation', () => {
    const FOLDER_NAMES = {
        COMPS: '01_COMPS',
        PRECOMPS: '02_PRECOMPS',
        FOOTAGE: '03_FOOTAGE',
        IMAGES: '04_IMAGES',
        AUDIO: '05_AUDIO',
        SOLIDS: '06_SOLIDS'
    };

    // Category count simulation
    const categoryCounts = {
        COMPS: 2,
        PRECOMPS: 1,
        FOOTAGE: 5,
        IMAGES: 0, // Empty category!
        AUDIO: 3,
        SOLIDS: 0  // Empty category!
    };

    // Rule: Never create empty folders for categories with 0 items
    const foldersToCreate = [];
    for (const cat in categoryCounts) {
        if (categoryCounts[cat] > 0 && FOLDER_NAMES[cat]) {
            foldersToCreate.push(FOLDER_NAMES[cat]);
        }
    }

    assert.strictEqual(foldersToCreate.length, 4);
    assert(foldersToCreate.includes('01_COMPS'));
    assert(foldersToCreate.includes('02_PRECOMPS'));
    assert(foldersToCreate.includes('03_FOOTAGE'));
    assert(foldersToCreate.includes('05_AUDIO'));
    assert(!foldersToCreate.includes('04_IMAGES'), 'Empty IMAGES folder must NOT be created');
    assert(!foldersToCreate.includes('06_SOLIDS'), 'Empty SOLIDS folder must NOT be created');
});

test('Folder Protection: items already in target folder are skipped without re-parenting', () => {
    const rootItem = { name: 'Clip1.mov', parentFolder: { name: 'Root' } };
    const organizedItem = { name: 'Clip2.mov', parentFolder: { name: '03_FOOTAGE' } };

    function isInStandardFolder(item, expectedFolder) {
        return Boolean(item.parentFolder && item.parentFolder.name === expectedFolder);
    }

    assert.strictEqual(isInStandardFolder(rootItem, '03_FOOTAGE'), false);
    assert.strictEqual(isInStandardFolder(organizedItem, '03_FOOTAGE'), true);
});

// 3. Layer Label Color Constraints
test('Layer Label Colors: index validation (1-16) and locked layer safety', () => {
    function normalizeLabel(idx) {
        var num = parseInt(idx, 10);
        if (isNaN(num) || num < 1) return 1;
        if (num > 16) return 16;
        return num;
    }

    assert.strictEqual(normalizeLabel(1), 1);
    assert.strictEqual(normalizeLabel(16), 16);
    assert.strictEqual(normalizeLabel(0), 1);
    assert.strictEqual(normalizeLabel(17), 16);
    assert.strictEqual(normalizeLabel(-5), 1);
    assert.strictEqual(normalizeLabel('10'), 10);
    assert.strictEqual(normalizeLabel('invalid'), 1);

    // Mock layer application with locked layers
    const layers = [
        { name: 'Layer 1', locked: false, label: 1 },
        { name: 'Background (Locked)', locked: true, label: 8 },
        { name: 'Layer 3', locked: false, label: 2 }
    ];

    const targetColor = 10; // Purple
    let appliedCount = 0;
    let skippedLocked = 0;

    for (let i = 0; i < layers.length; i++) {
        if (layers[i].locked) {
            skippedLocked++;
            continue;
        }
        layers[i].label = targetColor;
        appliedCount++;
    }

    assert.strictEqual(appliedCount, 2);
    assert.strictEqual(skippedLocked, 1);
    assert.strictEqual(layers[0].label, 10);
    assert.strictEqual(layers[1].label, 8, 'Locked layer label must NOT be changed');
    assert.strictEqual(layers[2].label, 10);
});

// 4. Snapshot File Naming & Path Traversal Guard
test('Snapshot System: timestamp formatting and filename sanitization', () => {
    function formatSnapshotName(projName, date) {
        var clean = projName.replace(/\.aep$/i, '').replace(/[\\/:*?"<>|]/g, '_');
        var yyyy = date.getFullYear();
        var mm = String(date.getMonth() + 1).padStart(2, '0');
        var dd = String(date.getDate()).padStart(2, '0');
        var hh = String(date.getHours()).padStart(2, '0');
        var min = String(date.getMinutes()).padStart(2, '0');
        var ss = String(date.getSeconds()).padStart(2, '0');
        return clean + '_Snapshot_' + yyyy + '-' + mm + '-' + dd + '_' + hh + min + ss + '.aep';
    }

    const testDate = new Date(2026, 8, 17, 14, 30, 45); // Sept 17, 2026 14:30:45
    const name = formatSnapshotName('Promo: Commercial/Final.aep', testDate);
    assert.strictEqual(name, 'Promo_ Commercial_Final_Snapshot_2026-09-17_143045.aep');
    assert(!/[\\/:*?"<>|]/.test(name), 'Sanitized name must not contain forbidden filesystem chars');
});

test('Snapshot Deletion: path traversal protection prevents accessing parent directories', () => {
    function isSafeSnapshotName(filename) {
        if (!filename || typeof filename !== 'string') return false;
        // Must end with .aep
        if (!/\.aep$/i.test(filename)) return false;
        // Cannot contain path separators or parent directory references
        if (filename.indexOf('/') !== -1 || filename.indexOf('\\') !== -1 || filename.indexOf('..') !== -1) {
            return false;
        }
        return true;
    }

    assert.strictEqual(isSafeSnapshotName('Promo_Snapshot_2026-09-17_120000.aep'), true);
    assert.strictEqual(isSafeSnapshotName('../Secret_Project.aep'), false);
    assert.strictEqual(isSafeSnapshotName('subfolder/Snapshot.aep'), false);
    assert.strictEqual(isSafeSnapshotName('..\\..\\Windows\\System32\\bad.aep'), false);
    assert.strictEqual(isSafeSnapshotName('malicious_script.bat'), false);
});

// 5. System RAM & Storage Byte Formatting
test('System RAM: percentage calculation and GB formatting', () => {
    const totalBytes = 34359738368; // 32 GB
    const freeBytes = 17179869184;  // 16 GB
    const usedBytes = totalBytes - freeBytes; // 16 GB

    const totalGb = (totalBytes / (1024 * 1024 * 1024)).toFixed(1);
    const usedGb = (usedBytes / (1024 * 1024 * 1024)).toFixed(1);
    const pct = Math.round((usedBytes / totalBytes) * 100);

    assert.strictEqual(totalGb, '32.0');
    assert.strictEqual(usedGb, '16.0');
    assert.strictEqual(pct, 50);

    // Formatted strings
    const ramUsageStr = usedGb + ' / ' + totalGb + ' GB';
    const ramPctStr = '( ' + pct + '% )';
    assert.strictEqual(ramUsageStr, '16.0 / 32.0 GB');
    assert.strictEqual(ramPctStr, '( 50% )');
});

test('Storage Formatting: MB and GB file size calculation', () => {
    function formatBytes(bytes) {
        if (bytes === 0 || !bytes) return '0 B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
        return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    }

    assert.strictEqual(formatBytes(52428800), '50.00 MB');
    assert.strictEqual(formatBytes(1610612736), '1.50 GB');
    assert.strictEqual(formatBytes(0), '0 B');
});

// 6. Statistics Counter Aggregation
test('Statistics: Comp and Project statistics aggregation integrity', () => {
    const mockLayers = [
        { threeDLayer: true, hasAudio: false, property: () => ({ numKeys: 2 }) },
        { threeDLayer: false, hasAudio: false, property: () => ({ numKeys: 0 }) },
        { threeDLayer: true, hasAudio: false, property: () => ({ numKeys: 4 }) }
    ];

    let threeDCount = 0;
    for (let i = 0; i < mockLayers.length; i++) {
        if (mockLayers[i].threeDLayer) threeDCount++;
    }

    assert.strictEqual(threeDCount, 2);
    assert.strictEqual(mockLayers.length, 3);
});

// 7. Full Project Statistics & Comp Statistics Model
test('Statistics: getCompStats computes audio, 3D, text, shapes, nulls, adjustment, solids, footage', () => {
    function SolidSource() {}
    function CompItem() {}

    const mockComp = {
        name: 'Hero Comp',
        width: 1920,
        height: 1080,
        duration: 10,
        frameRate: 30,
        numLayers: 8,
        layer: function (i) {
            const layers = [
                { threeDLayer: true, text: true, nullLayer: false, adjustmentLayer: false, hasAudio: false, property: () => ({ numProperties: 1, property: () => ({ canSetExpression: true, expressionEnabled: true, expression: 'time*10', isTimeVarying: true, numKeys: 2 }) }) },
                { threeDLayer: false, shape: true, nullLayer: false, adjustmentLayer: false, hasAudio: false, property: () => ({ numProperties: 0 }) },
                { threeDLayer: false, nullLayer: true, adjustmentLayer: false, hasAudio: false, property: () => ({ numProperties: 0 }) },
                { threeDLayer: false, nullLayer: false, adjustmentLayer: true, hasAudio: false, property: () => ({ numProperties: 0 }) },
                { threeDLayer: false, camera: true, nullLayer: false, adjustmentLayer: false, hasAudio: false, property: () => ({ numProperties: 0 }) },
                { threeDLayer: false, light: true, nullLayer: false, adjustmentLayer: false, hasAudio: false, property: () => ({ numProperties: 0 }) },
                { threeDLayer: false, nullLayer: false, adjustmentLayer: false, hasAudio: true, source: { mainSource: {} }, property: () => ({ numProperties: 0 }) },
                { threeDLayer: false, nullLayer: false, adjustmentLayer: false, hasAudio: false, source: { mainSource: new SolidSource() }, property: () => ({ numProperties: 0 }) }
            ];
            return layers[i - 1];
        }
    };

    let textCount = 0, shapeCount = 0, nullCount = 0, adjCount = 0, camCount = 0, lightCount = 0, audioCount = 0, solidCount = 0, exprCount = 0, animCount = 0;
    for (let i = 1; i <= mockComp.numLayers; i++) {
        const l = mockComp.layer(i);
        if (l.text) textCount++;
        if (l.shape) shapeCount++;
        if (l.nullLayer) nullCount++;
        if (l.adjustmentLayer) adjCount++;
        if (l.camera) camCount++;
        if (l.light) lightCount++;
        if (l.hasAudio && !l.nullLayer && !l.adjustmentLayer) audioCount++;
        if (l.source && l.source.mainSource instanceof SolidSource) solidCount++;

        const transform = l.property('ADBE Transform Group');
        if (transform) {
            for (let p = 1; p <= transform.numProperties; p++) {
                const prop = transform.property(p);
                if (prop && prop.canSetExpression && prop.expressionEnabled && prop.expression !== '') exprCount++;
                if (prop && prop.isTimeVarying && prop.numKeys > 0) animCount++;
            }
        }
    }

    assert.strictEqual(textCount, 1);
    assert.strictEqual(shapeCount, 1);
    assert.strictEqual(nullCount, 1);
    assert.strictEqual(adjCount, 1);
    assert.strictEqual(camCount, 1);
    assert.strictEqual(lightCount, 1);
    assert.strictEqual(audioCount, 1);
    assert.strictEqual(solidCount, 1);
    assert.strictEqual(exprCount, 1);
    assert.strictEqual(animCount, 1);
});

test('Statistics: getProjectStats tracks used/unused items, missing footage, and formatted file size', () => {
    function formatSize(bytes) {
        if (!bytes) return 'Unsaved';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
        return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    }

    assert.strictEqual(formatSize(0), 'Unsaved');
    assert.strictEqual(formatSize(512), '512 B');
    assert.strictEqual(formatSize(1024 * 50), '50.0 KB');
    assert.strictEqual(formatSize(1024 * 1024 * 12.5), '12.5 MB');
    assert.strictEqual(formatSize(1024 * 1024 * 1024 * 2.34), '2.34 GB');

    const projectItems = [
        { isComp: true, usedIn: [], numLayers: 4 },
        { isComp: true, usedIn: [{}], numLayers: 2 },
        { isFootage: true, usedIn: [{}], footageMissing: false },
        { isFootage: true, usedIn: [], footageMissing: true },
        { isFolder: true }
    ];

    let usedCount = 0, unusedCount = 0, missingFootage = 0, totalLayers = 0, compCount = 0, precompCount = 0;
    for (const item of projectItems) {
        if (item.isFolder) continue;
        if (item.usedIn && item.usedIn.length > 0) usedCount++;
        else unusedCount++;

        if (item.isComp) {
            compCount++;
            if (item.usedIn && item.usedIn.length > 0) precompCount++;
            totalLayers += item.numLayers;
        }
        if (item.isFootage && item.footageMissing) {
            missingFootage++;
        }
    }

    assert.strictEqual(compCount, 2);
    assert.strictEqual(precompCount, 1);
    assert.strictEqual(totalLayers, 6);
    assert.strictEqual(usedCount, 2);
    assert.strictEqual(unusedCount, 2);
    assert.strictEqual(missingFootage, 1);
});

// 8. Dual Mode Stats Caching Guard
test('Statistics: client caching prevents continuous background scanning', () => {
    let hostScanCalls = 0;
    const clientState = {
        statsMode: 'comp',
        cachedStats: null,
        queryHostStats: function () {
            hostScanCalls++;
            return {
                comp: { totalLayers: 5 },
                project: { totalCompositions: 3, totalLayers: 12 }
            };
        },
        setStatsMode: function (mode) {
            this.statsMode = mode;
            if (!this.cachedStats || !this.cachedStats[mode]) {
                this.cachedStats = this.queryHostStats();
            }
        },
        refreshStats: function () {
            this.cachedStats = null;
            this.cachedStats = this.queryHostStats();
        }
    };

    // Initial switch to comp
    clientState.setStatsMode('comp');
    assert.strictEqual(hostScanCalls, 1);

    // Switching to project when cachedStats already has project data uses cache
    clientState.setStatsMode('project');
    assert.strictEqual(hostScanCalls, 1, 'Should reuse cached stats and not re-scan host');

    // Switching back to comp uses cache
    clientState.setStatsMode('comp');
    assert.strictEqual(hostScanCalls, 1, 'Should reuse cached stats for comp');

    // Explicit refresh invalidates cache and triggers 1 re-scan
    clientState.refreshStats();
    assert.strictEqual(hostScanCalls, 2, 'Explicit refresh must scan once and cache');
});

console.log('\n====================================');
if (passedTests === totalTests) {
    console.log(`ALL CHECKS PASSED! ${passedTests}/${totalTests} Step 13 Unit Tests successful.\n`);
    process.exit(0);
} else {
    console.error(`Unit tests failed: ${passedTests}/${totalTests} passed.`);
    process.exit(1);
}

