/**
 * Build script to generate ZXP and Full Source ZIP artifacts
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const releaseDir = path.join(rootDir, 'release');
const stagingZxp = path.join(releaseDir, 'staging_zxp');

function copyDir(src, dest) {
    if (!fs.existsSync(src)) return;
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const s = path.join(src, entry.name);
        const d = path.join(dest, entry.name);
        if (entry.isDirectory()) copyDir(s, d);
        else fs.copyFileSync(s, d);
    }
}

// 1. Generate genuinely signed ZXP package via ZXPSignCmd
console.log('Generating cryptographically signed production ZXP package...');
execSync('node ' + path.join(__dirname, 'sign-zxp.js'), { stdio: 'inherit' });

// 2. Create Full Source ZIP (SenseyFlow_v1.0_Fixed_Source.zip)
const stagingSrc = path.join(releaseDir, 'staging_src', 'senseiflowwww');
if (fs.existsSync(path.join(releaseDir, 'staging_src'))) fs.rmSync(path.join(releaseDir, 'staging_src'), { recursive: true, force: true });
fs.mkdirSync(stagingSrc, { recursive: true });

const excludeFolders = new Set(['node_modules', '.git', 'release', 'scratch', 'SenseiFlow_1.0_Free_Release']);
for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (excludeFolders.has(entry.name)) continue;
    const s = path.join(rootDir, entry.name);
    const d = path.join(stagingSrc, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
}

const srcZipPath = path.join(releaseDir, 'SenseyFlow_v1.0_Fixed_Source.zip');
if (fs.existsSync(srcZipPath)) fs.unlinkSync(srcZipPath);
const psCmdSrc = `powershell -NoProfile -Command "Compress-Archive -Path '${stagingSrc}' -DestinationPath '${srcZipPath}' -Force"`;
execSync(psCmdSrc, { stdio: 'inherit' });
fs.rmSync(path.join(releaseDir, 'staging_src'), { recursive: true, force: true });
console.log('Created Full Source ZIP:', srcZipPath, (fs.statSync(srcZipPath).size / 1024).toFixed(1), 'KB');
