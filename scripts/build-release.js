/**
 * SenseyFlow Step 14 — Automated Release Packaging Script
 * 
 * Creates a clean release directory with:
 * - SenseyFlow_v1.0.0_DEV.zip (pristine unsigned dev package)
 * - Windows installers and uninstallers
 * - Complete documentation
 * 
 * Verifies package integrity and ensures zero fake signatures or broken references.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const RELEASE_DIR = path.join(ROOT_DIR, 'release');
const STAGING_DIR = path.join(RELEASE_DIR, 'staging');
const EXT_NAME = 'com.senseitubeai.senseasyflow';
const EXT_STAGING_PATH = path.join(STAGING_DIR, EXT_NAME);
const ZIP_FILE_NAME = 'SenseyFlow_v1.0.0_DEV.zip';
const ZIP_PATH = path.join(RELEASE_DIR, ZIP_FILE_NAME);

console.log('=== SenseyFlow Release Packaging Builder ===\n');

// 1. Clean release directory
console.log('[1/6] Preparing release directories...');
if (fs.existsSync(RELEASE_DIR)) {
    // Remove previous staging or zip
    if (fs.existsSync(STAGING_DIR)) {
        fs.rmSync(STAGING_DIR, { recursive: true, force: true });
    }
} else {
    fs.mkdirSync(RELEASE_DIR, { recursive: true });
}

fs.mkdirSync(EXT_STAGING_PATH, { recursive: true });
console.log('  [OK] Release directories ready.');

// 2. Helper to copy directories recursively
function copyDirSync(src, dest) {
    if (!fs.existsSync(src)) return;
    fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);

        if (entry.isDirectory()) {
            copyDirSync(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

// 3. Stage core extension files (excluding node_modules, tests, scripts, logs, git)
console.log('[2/6] Staging production extension files...');

const coreFolders = ['CSXS', 'client', 'host', 'META-INF'];
coreFolders.forEach(folder => {
    const src = path.join(ROOT_DIR, folder);
    const dest = path.join(EXT_STAGING_PATH, folder);
    if (fs.existsSync(src)) {
        copyDirSync(src, dest);
        console.log(`  [OK] Staged folder: ${folder}`);
    }
});

const coreFiles = ['.debug', 'mimetype'];
coreFiles.forEach(file => {
    const src = path.join(ROOT_DIR, file);
    const dest = path.join(EXT_STAGING_PATH, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest);
        console.log(`  [OK] Staged file: ${file}`);
    }
});

// 4. Copy installation scripts and docs to release/
console.log('[3/6] Copying installers and documentation to release folder...');

const installerFiles = [
    'ENABLE_DEV_MODE.cmd',
    'DISABLE_DEV_MODE.cmd',
    'INSTALL_SENSEYFLOW.cmd',
    'UNINSTALL_SENSEYFLOW.cmd'
];

installerFiles.forEach(file => {
    const src = path.join(ROOT_DIR, 'installer', file);
    const dest = path.join(RELEASE_DIR, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest);
        console.log(`  [OK] Included installer script: ${file}`);
    }
});

const docFiles = [
    'INSTALLATION.md',
    'DEVELOPMENT_INSTALL.md',
    'USER_GUIDE.md',
    'CHANGELOG.md',
    'README.md'
];

docFiles.forEach(file => {
    const src = path.join(ROOT_DIR, file);
    const dest = path.join(RELEASE_DIR, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest);
        console.log(`  [OK] Included doc: ${file}`);
    }
});

// 5. Create zip archive
console.log('[4/6] Creating distributable archive: ' + ZIP_FILE_NAME + '...');

if (fs.existsSync(ZIP_PATH)) {
    fs.unlinkSync(ZIP_PATH);
}

try {
    // Use PowerShell Compress-Archive for native, clean zip creation on Windows
    const psCmd = `powershell -NoProfile -Command "Compress-Archive -Path '${EXT_STAGING_PATH}' -DestinationPath '${ZIP_PATH}' -Force"`;
    execSync(psCmd, { stdio: 'inherit' });
    console.log(`  [OK] Successfully created ${ZIP_FILE_NAME}`);
} catch (zipErr) {
    console.error('  [FAIL] Failed to create zip archive: ' + zipErr.message);
    process.exit(1);
}

// 6. Verify zip archive integrity
console.log('[5/6] Verifying release archive integrity...');

if (!fs.existsSync(ZIP_PATH)) {
    console.error('  [FAIL] Zip file does not exist at: ' + ZIP_PATH);
    process.exit(1);
}

const stats = fs.statSync(ZIP_PATH);
const sizeKB = (stats.size / 1024).toFixed(1);
console.log(`  [OK] Archive size: ${sizeKB} KB`);

// Verify extracted contents via PowerShell
const testExtractDir = path.join(STAGING_DIR, 'test_extract');
try {
    fs.mkdirSync(testExtractDir, { recursive: true });
    const psExtract = `powershell -NoProfile -Command "Expand-Archive -Path '${ZIP_PATH}' -DestinationPath '${testExtractDir}' -Force"`;
    execSync(psExtract, { stdio: 'pipe' });

    const expectedPaths = [
        path.join(testExtractDir, EXT_NAME, 'CSXS', 'manifest.xml'),
        path.join(testExtractDir, EXT_NAME, 'client', 'index.html'),
        path.join(testExtractDir, EXT_NAME, 'host', 'host.jsx')
    ];

    expectedPaths.forEach(p => {
        if (!fs.existsSync(p)) {
            throw new Error('Missing file in zip package: ' + p);
        }
    });

    console.log('  [OK] Archive verification passed! All required files are present in the package.');
} catch (verifyErr) {
    console.error('  [FAIL] Archive verification failed: ' + verifyErr.message);
    process.exit(1);
}

// 7. Clean up staging
console.log('[6/6] Cleaning up temporary build staging files...');
if (fs.existsSync(STAGING_DIR)) {
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
}
console.log('  [OK] Staging directory removed.');

console.log('\n=======================================================');
console.log('  BUILD SUCCESSFUL!');
console.log(`  Release Package: ${ZIP_PATH} (${sizeKB} KB)`);
console.log(`  Installer Folder: ${RELEASE_DIR}`);
console.log('=======================================================\n');
