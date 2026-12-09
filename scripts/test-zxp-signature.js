/**
 * SenseiFlow 1.0 Free — ZXP Cryptographic Signature Verification Suite
 * Validates the genuine signed production ZXP package using Adobe's ZXPSignCmd.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');
const { spawnSync, execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const releaseDir = path.join(rootDir, 'release');
const releaseFolder = path.join(rootDir, 'SenseiFlow_1.0_Free_Release');
const officialZxpPath = path.join(releaseFolder, 'SenseiFlow_1.0_Free.zxp');
const releaseZxpPath = path.join(releaseDir, 'SenseiFlow_1.0_Free.zxp');
const legacyZxpPath = path.join(releaseDir, 'SenseiFlow_v1.0.0.zxp');
const certsDir = path.join(os.homedir(), '.cep-certs');

console.log('=== Running SenseiFlow 1.0 Free ZXP Signature Verification ===\n');

// 1. ZXP Archive Exists in SenseiFlow_1.0_Free_Release/ and release/
assert(fs.existsSync(officialZxpPath), 'SenseiFlow_1.0_Free.zxp must exist in SenseiFlow_1.0_Free_Release/');
assert(fs.existsSync(releaseZxpPath), 'SenseiFlow_1.0_Free.zxp must exist in release/');
const stat = fs.statSync(officialZxpPath);
assert(stat.size > 100 * 1024, 'ZXP file must be larger than 100KB (actual: ' + (stat.size / 1024).toFixed(1) + ' KB)');
console.log('  [PASS] Official ZXP package exists and size is valid (' + (stat.size / 1024).toFixed(1) + ' KB)');

// 2. Validate SenseiFlow_1.0_Free_Release/ folder structure
assert(fs.existsSync(path.join(releaseFolder, 'README.txt')), 'Release folder must contain README.txt');
assert(fs.existsSync(path.join(releaseFolder, 'INSTALLATION_GUIDE.txt')), 'Release folder must contain INSTALLATION_GUIDE.txt');
assert(fs.existsSync(path.join(releaseFolder, 'VERSION.txt')), 'Release folder must contain VERSION.txt');
assert(fs.existsSync(path.join(releaseFolder, 'SIGNATURE_REPORT.txt')), 'Release folder must contain SIGNATURE_REPORT.txt');
console.log('  [PASS] Release folder structure verified (README, INSTALLATION_GUIDE, VERSION, SIGNATURE_REPORT)');

// 3. Locate ZXPSignCmd
const candidates = [
    process.env.ZXP_SIGN_TOOL,
    path.join(certsDir, 'ZXPSignCmd.exe'),
    path.join(os.homedir(), 'Downloads', 'ZXPSignCmd.exe'),
    path.join(os.homedir(), 'Downloads', 'ZXPSignCmd (1).exe')
].filter(Boolean);

let zxpTool = null;
for (const cand of candidates) {
    if (fs.existsSync(cand)) {
        zxpTool = cand;
        break;
    }
}
assert(zxpTool, 'ZXPSignCmd must be available to verify signatures');
console.log('  [PASS] ZXPSignCmd located: ' + zxpTool);

// 4. Cryptographic Verification via ZXPSignCmd -verify
const verifyRes = spawnSync(zxpTool, ['-verify', officialZxpPath, '-certInfo'], { stdio: 'pipe', encoding: 'utf8' });
const output = verifyRes.stdout + (verifyRes.stderr || '');

assert.strictEqual(verifyRes.status, 0, 'ZXPSignCmd -verify exit code must be 0');
assert(output.includes('Signature verified successfully'), 'Signature verification must report: Signature verified successfully');
assert(output.includes('Signing Certificate: Valid'), 'Signing Certificate must report Valid');
assert(!output.includes('Revoked: true'), 'Certificate must not be revoked');
console.log('  [PASS] Cryptographic signature verified successfully via ZXPSignCmd');

// 5. Archive Internal Layout & Manifest Verification
const listCmd = `tar -tf "${officialZxpPath}"`;
const listing = execSync(listCmd, { encoding: 'utf8' }).split(/\r?\n/);

assert(listing.includes('mimetype'), 'ZXP must contain mimetype');
assert(listing.includes('CSXS/manifest.xml'), 'ZXP must contain CSXS/manifest.xml');
assert(listing.includes('client/index.html'), 'ZXP must contain client/index.html');
assert(listing.includes('host/host.jsx'), 'ZXP must contain host/host.jsx');
assert(listing.includes('META-INF/signatures.xml'), 'ZXP must contain META-INF/signatures.xml');

// Security & Production Cleanliness Check: No development files inside production ZXP
assert(!listing.includes('.debug'), 'Production signed ZXP must NOT contain .debug file');
assert(!listing.some(f => f.includes('node_modules')), 'ZXP must NOT contain node_modules');
assert(!listing.some(f => f.includes('.git')), 'ZXP must NOT contain git metadata');
assert(!listing.some(f => f.includes('.p12') || f.includes('.pfx')), 'ZXP must NEVER contain private keys or certificates');

// Verify manifest content extracted directly from ZXP
const manifestXml = execSync(`tar -xOf "${officialZxpPath}" CSXS/manifest.xml`, { encoding: 'utf8' });
assert(manifestXml.includes('ExtensionBundleId="com.senseitubeai.senseasyflow"'), 'ZXP manifest must contain ExtensionBundleId="com.senseitubeai.senseasyflow"');
assert(manifestXml.includes('ExtensionBundleName="SenseiFlow 1.0 Free"'), 'ZXP manifest must contain ExtensionBundleName="SenseiFlow 1.0 Free"');
assert(manifestXml.includes('<Menu>SenseiFlow 1.0 Free</Menu>'), 'ZXP manifest must contain <Menu>SenseiFlow 1.0 Free</Menu>');
assert(manifestXml.includes('Host Name="AEFT" Version="[24.0,99.9]"'), 'ZXP manifest must support AE 24.0+');

console.log('  [PASS] Production bundle layout & manifest verified (SenseiFlow 1.0 Free, com.senseitubeai.senseasyflow, AE 24.0+)');

// 6. Digital Signatures XML Content Validation
const sigContent = execSync(`tar -xOf "${officialZxpPath}" META-INF/signatures.xml`, { encoding: 'utf8' });
assert(sigContent.includes('<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"'), 'signatures.xml must contain W3C xmldsig Signature block');
assert(sigContent.includes('<DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>'), 'Signatures must use SHA-256 digests');
assert(sigContent.includes('<SignatureValue'), 'signatures.xml must contain SignatureValue');
assert(sigContent.includes('<X509Certificate>'), 'signatures.xml must contain embedded X509 public key certificate');

console.log('  [PASS] META-INF/signatures.xml cryptographic blocks (SHA-256 digests, RSA signature, X.509 cert) verified');

console.log('\n====================================');
console.log('ALL 6 ZXP SIGNATURE VERIFICATION CHECKS PASSED!\n');
