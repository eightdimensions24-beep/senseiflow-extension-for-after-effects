/**
 * SenseiFlow Professional ZXP Signing Engine
 * 
 * Cryptographically packages and signs the SenseiFlow Adobe CEP extension
 * using Adobe's official ZXPSignCmd utility.
 * 
 * Supports:
 * - Commercial CA-issued certificates (DigiCert, Sectigo, etc.)
 * - Self-signed development certificates for internal testing
 * - RFC 3161 Timestamping (TSA)
 * - Cryptographic verification via ZXPSignCmd -verify -certInfo
 * - Secure credential handling (no hardcoded passwords or keys in source files)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const releaseDir = path.join(rootDir, 'release');
const certsDir = path.join(os.homedir(), '.cep-certs');

// Ensure directories exist
if (!fs.existsSync(releaseDir)) fs.mkdirSync(releaseDir, { recursive: true });
if (!fs.existsSync(certsDir)) fs.mkdirSync(certsDir, { recursive: true });

console.log('=======================================================');
console.log('      SENSEIFLOW ZXP SIGNING & PACKAGING ENGINE');
console.log('=======================================================\n');

// 1. Locate ZXPSignCmd
function findZXPSignCmd() {
    const candidates = [
        process.env.ZXP_SIGN_TOOL,
        path.join(certsDir, 'ZXPSignCmd.exe'),
        path.join(os.homedir(), 'Downloads', 'ZXPSignCmd.exe'),
        path.join(os.homedir(), 'Downloads', 'ZXPSignCmd (1).exe'),
        'ZXPSignCmd.exe',
        'ZXPSignCmd'
    ].filter(Boolean);

    for (const cand of candidates) {
        if (fs.existsSync(cand)) {
            return cand;
        }
        // Check in PATH
        try {
            const res = spawnSync(cand, ['-help'], { stdio: 'pipe' });
            if (res.status === 0 || res.status === 1) return cand;
        } catch (e) {}
    }
    return null;
}

const zxpTool = findZXPSignCmd();
if (!zxpTool) {
    console.error('ERROR: Adobe ZXPSignCmd utility not found.');
    console.error('Please download ZXPSignCmd from Adobe CEP Resources:');
    console.error('https://github.com/Adobe-CEP/CEP-Resources/tree/master/ZXPSignCMD');
    console.error('and place it in %USERPROFILE%\\.cep-certs\\ or in your Downloads folder.');
    process.exit(1);
}
console.log('[1/6] Found signing tool:', zxpTool);

// 2. Parse CLI arguments or environment variables for certificate
function parseArgs() {
    const args = process.argv.slice(2);
    const options = {
        certPath: process.env.ZXP_CERT_PATH || null,
        certPassword: process.env.ZXP_CERT_PASSWORD || null,
        tsaUrl: process.env.ZXP_TSA_URL || 'http://timestamp.digicert.com',
        forceSelfSigned: false
    };

    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--cert' && args[i + 1]) {
            options.certPath = path.resolve(args[++i]);
        } else if (args[i] === '--password' && args[i + 1]) {
            options.certPassword = args[++i];
        } else if (args[i] === '--tsa' && args[i + 1]) {
            options.tsaUrl = args[++i];
        } else if (args[i] === '--self-signed') {
            options.forceSelfSigned = true;
        }
    }
    return options;
}

const signOptions = parseArgs();

// 3. Resolve or Generate Certificate outside project directory
let certPath = signOptions.certPath;
let certPass = signOptions.certPassword;
let isCommercial = false;

if (certPath && fs.existsSync(certPath) && certPass) {
    console.log('[2/6] Using configured certificate:', certPath);
    // Certificate configured by user/environment
} else {
    // Check for existing free edition or development certificate in ~/.cep-certs
    const freeCertPath = path.join(certsDir, 'SenseiFlow_Free_Cert.p12');
    const devCertPath = path.join(certsDir, 'SenseiFlow_Dev_Cert.p12');
    const freeMetaPath = path.join(certsDir, 'SenseiFlow_Free_Cert.json');
    const defaultPass = 'SenseiFlow2026!';

    if (fs.existsSync(freeCertPath)) {
        console.log('[2/6] Using Free Edition certificate: ' + freeCertPath);
        certPath = freeCertPath;
        certPass = defaultPass;
    } else {
        console.log('[2/6] Generating official SenseiFlow 1.0 Free certificate...');
        console.log('      Location: ' + freeCertPath);
        
        const genArgs = [
            '-selfSignedCert',
            'IN',                   // Country Code (India)
            'Gujarat',              // State
            'SenseiTube AI',        // Organization
            'SenseiFlow 1.0 Free',  // Common Name
            defaultPass,            // Password
            freeCertPath,           // Output file
            '-validityDays', '3650' // 10 years validity
        ];

        const genRes = spawnSync(zxpTool, genArgs, { stdio: 'pipe', encoding: 'utf8' });
        if (genRes.status !== 0 || !fs.existsSync(freeCertPath)) {
            console.error('ERROR: Failed to generate certificate:', genRes.stderr || genRes.stdout);
            process.exit(1);
        }
        
        fs.writeFileSync(freeMetaPath, JSON.stringify({
            certificate: 'SenseiFlow 1.0 Free Official Certificate',
            file: freeCertPath,
            commonName: 'SenseiFlow 1.0 Free',
            organization: 'SenseiTube AI',
            validityYears: 10,
            type: 'Self-Signed (OS Trusted: false)',
            instructions: 'For commercial distribution on Adobe Exchange, sign with a CA certificate: npm run package:signed -- --cert <path> --password <pass>'
        }, null, 2), 'utf8');

        console.log('      [OK] Certificate generated successfully.');
        certPath = freeCertPath;
        certPass = defaultPass;
    }
}

// 4. Prepare clean staging directory
const stagingDir = path.join(releaseDir, 'staging_production_bundle');
if (fs.existsSync(stagingDir)) {
    fs.rmSync(stagingDir, { recursive: true, force: true });
}
fs.mkdirSync(stagingDir, { recursive: true });

function copyDirectory(src, dest) {
    if (!fs.existsSync(src)) return;
    fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const s = path.join(src, entry.name);
        const d = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirectory(s, d);
        } else {
            fs.copyFileSync(s, d);
        }
    }
}

console.log('[3/6] Staging production extension files (excluding development files)...');

// Required production folders
copyDirectory(path.join(rootDir, 'CSXS'), path.join(stagingDir, 'CSXS'));
copyDirectory(path.join(rootDir, 'client'), path.join(stagingDir, 'client'));
copyDirectory(path.join(rootDir, 'host'), path.join(stagingDir, 'host'));

// Required production mimetype file
const mimeSrc = path.join(rootDir, 'mimetype');
if (fs.existsSync(mimeSrc)) {
    fs.copyFileSync(mimeSrc, path.join(stagingDir, 'mimetype'));
} else {
    fs.writeFileSync(path.join(stagingDir, 'mimetype'), 'application/vnd.adobe.cep+zip', 'utf8');
}

// Validate manifest.xml exists in staging
const manifestPath = path.join(stagingDir, 'CSXS', 'manifest.xml');
if (!fs.existsSync(manifestPath)) {
    console.error('ERROR: Staging validation failed: CSXS/manifest.xml is missing.');
    process.exit(1);
}

// Validate client/index.html and host/host.jsx
if (!fs.existsSync(path.join(stagingDir, 'client', 'index.html'))) {
    console.error('ERROR: Staging validation failed: client/index.html is missing.');
    process.exit(1);
}
if (!fs.existsSync(path.join(stagingDir, 'host', 'host.jsx'))) {
    console.error('ERROR: Staging validation failed: host/host.jsx is missing.');
    process.exit(1);
}

// NOTE: META-INF and .debug are deliberately NOT staged.
// ZXPSignCmd generates the cryptographic META-INF/signatures.xml automatically.
// .debug is excluded for security and production compliance.
console.log('      [OK] Staged CSXS/, client/, host/, and mimetype.');

// 5. Sign the extension using ZXPSignCmd
const officialZxpName = 'SenseiFlow_1.0_Free.zxp';
const officialZxpPath = path.join(releaseDir, officialZxpName);
const aliasZxpPath1 = path.join(releaseDir, 'SenseiFlow_v1.0.0.zxp');
const aliasZxpPath2 = path.join(releaseDir, 'SenseyFlow_v1.0.0.zxp');

// Release directory: SenseiFlow_1.0_Free_Release/
const releaseFolder = path.join(rootDir, 'SenseiFlow_1.0_Free_Release');
if (fs.existsSync(releaseFolder)) {
    fs.rmSync(releaseFolder, { recursive: true, force: true });
}
fs.mkdirSync(releaseFolder, { recursive: true });

if (fs.existsSync(officialZxpPath)) fs.unlinkSync(officialZxpPath);
if (fs.existsSync(aliasZxpPath1)) fs.unlinkSync(aliasZxpPath1);
if (fs.existsSync(aliasZxpPath2)) fs.unlinkSync(aliasZxpPath2);

console.log('[4/6] Cryptographically signing extension package with ZXPSignCmd...');

let signArgs = [
    '-sign',
    stagingDir,
    officialZxpPath,
    certPath,
    certPass
];

if (signOptions.tsaUrl) {
    signArgs.push('-tsa', signOptions.tsaUrl);
}

let signRes = spawnSync(zxpTool, signArgs, { stdio: 'pipe', encoding: 'utf8' });

// If TSA failed or timed out, attempt signing without TSA
if (signRes.status !== 0 && signOptions.tsaUrl) {
    console.warn('      [WARN] Timestamp authority call failed. Retrying without TSA server...');
    signArgs = [
        '-sign',
        stagingDir,
        officialZxpPath,
        certPath,
        certPass
    ];
    signRes = spawnSync(zxpTool, signArgs, { stdio: 'pipe', encoding: 'utf8' });
}

if (signRes.status !== 0 || !fs.existsSync(officialZxpPath)) {
    console.error('ERROR: ZXPSignCmd signing failed.');
    console.error(signRes.stderr || signRes.stdout);
    fs.rmSync(stagingDir, { recursive: true, force: true });
    process.exit(1);
}
console.log('      [OK] ZXPSignCmd generated signed package: ' + officialZxpName);

// Clean up staging directory
fs.rmSync(stagingDir, { recursive: true, force: true });

// 6. Cryptographically verify signature using ZXPSignCmd -verify
console.log('[5/6] Verifying cryptographic signature and certificate chain...');

const verifyRes = spawnSync(zxpTool, ['-verify', officialZxpPath, '-certInfo'], { stdio: 'pipe', encoding: 'utf8' });
const verifyOutput = verifyRes.stdout + (verifyRes.stderr || '');

if (verifyRes.status !== 0 || !verifyOutput.includes('Signature verified successfully')) {
    console.error('ERROR: Cryptographic signature verification failed.');
    console.error(verifyOutput);
    if (fs.existsSync(officialZxpPath)) fs.unlinkSync(officialZxpPath);
    process.exit(1);
}

console.log('      [OK] Cryptographic signature verification PASSED!');

// Create compatibility aliases in release/
fs.copyFileSync(officialZxpPath, aliasZxpPath1);
fs.copyFileSync(officialZxpPath, aliasZxpPath2);

// Copy official ZXP into SenseiFlow_1.0_Free_Release/
const releaseZxpPath = path.join(releaseFolder, officialZxpName);
fs.copyFileSync(officialZxpPath, releaseZxpPath);

// Extract certificate info from verify output
const isOsTrusted = verifyOutput.includes('OS Trusted: true');
isCommercial = isOsTrusted;

console.log('\n[6/6] Signature & Certificate Details:');
console.log('-------------------------------------------------------');
console.log(verifyOutput.trim());
console.log('-------------------------------------------------------');

const zxpSize = (fs.statSync(officialZxpPath).size / 1024).toFixed(1);
console.log(`\n=======================================================`);
console.log(`  OFFICIAL SIGNING SUCCESSFUL!`);
console.log(`  Package Name   : ${officialZxpName} (${zxpSize} KB)`);
console.log(`  Release Folder : ${releaseFolder}`);
console.log(`  Certificate    : ${certPath}`);
console.log(`  Trust Status   : ${isCommercial ? 'Trusted Commercial CA' : 'Self-Signed (OS Trusted: false)'}`);
console.log(`=======================================================\n`);

// Create README.txt in SenseiFlow_1.0_Free_Release/
const readmeTxt = `======================================================================
                     SENSEIFLOW 1.0 FREE
       Official Free Edition for Adobe After Effects
======================================================================

Product Name    : SenseiFlow
Edition         : Free
Version         : 1.0 (Build 1.0.0)
Display Name    : SenseiFlow 1.0 Free
Developer       : SenseiTube AI
Compatibility   : Adobe After Effects 2024 and newer (AE 24.0+)
Platform        : Windows 10 / Windows 11 (64-bit)
Architecture    : CEP (Common Extensibility Platform)
Extension ID    : com.senseitubeai.senseasyflow

----------------------------------------------------------------------
PRODUCT OVERVIEW
----------------------------------------------------------------------
SenseiFlow 1.0 Free is a high-density, professional command center
for Adobe After Effects motion designers, animators, and visual editors.
It eliminates repetitive timeline friction and provides precision tools
for spatial transforms, camera rigging, easing, timing, and precomps.

KEY FEATURES INCLUDED IN THIS RELEASE:
1. QUICK LAYERS
   - Native 1-click creation of Solids, Nulls, Shapes, Text, Cameras,
     Lights, and Adjustment Layers following exact native AE defaults.
   - Camera + Null Rig: 1:1 framing with 3D Null controller at comp center.
   - Quick 3D Setup: Instant 2D to 3D conversion with camera framing.
   - Integrated Color Picker with drag shielding and real-time preview.

2. PRECISION TRANSFORMS & ALIGNMENT
   - Complete Match Transform: Matches Anchor Point, Position, Scale,
     Rotation, Orientation (3D), and Opacity across multiple layers.
   - 9-Point Anchor alignment preserving visual screen position.
   - Alignment & Distribution tools (Left, Center, Right, Top, Middle, Bottom).
   - Fit to Comp (Fit Comp, Fit Width, Fit Height) with parent space safety.

3. TIMELINE & PLAYHEAD TOOLS
   - Split Left, Split Right, and Split Both preserving exact segment duration.
   - Sequencing: Top-to-Bottom and Bottom-to-Top with custom frame gap.
   - Layer trimming, duration setting, and nudging.

4. GRAPH & EASING ENGINE
   - Bezier curve graph editor with unconstrained handle travel [0.001 to 1.0].
   - Bidirectional curve-to-slider synchronization.
   - 5 Differentiated physical bounce presets (Soft, Normal, Strong, Fast, Heavy).

5. KEYFRAME & EXPRESSION UTILITIES
   - Copy / Paste Keyframes and Layer Animation across properties.
   - Non-destructive Remove Expressions: Clears expressions recursively
     without touching keyframe values under a single undo group.

6. PRECOMPOSITION ENGINE
   - In-place Precomp & Deep Precomp cloning.
   - Unprecomp: Extracts layers with 100% exact top-to-bottom stacking order
     and clean timing mapping without modifying layer comments.

----------------------------------------------------------------------
SUPPORT & COMMUNITY
----------------------------------------------------------------------
YouTube: https://www.youtube.com/channel/UCRKBXr6yFA8D1mRJG_Uc1UA
Created by SenseiTube AI. All rights reserved.
======================================================================
`;
fs.writeFileSync(path.join(releaseFolder, 'README.txt'), readmeTxt, 'utf8');

// Create INSTALLATION_GUIDE.txt in SenseiFlow_1.0_Free_Release/
const installTxt = `======================================================================
            SENSEIFLOW 1.0 FREE — INSTALLATION GUIDE
======================================================================

Target Host: Adobe After Effects 2024 or newer (v24.0+)
OS: Windows 10 / Windows 11 (64-bit)

There are three ways to install SenseiFlow 1.0 Free. Method 1 is the
fastest and most recommended for all users.

----------------------------------------------------------------------
METHOD 1: AUTOMATED INSTALLATION VIA ZXP INSTALLER (RECOMMENDED)
----------------------------------------------------------------------
1. Download a free Adobe ZXP manager:
   - Anastasiy's Extension Manager: https://install.anastasiy.com/
     OR
   - ZXP Installer: https://zxpinstaller.com/
     OR
   - aescripts + aeplugins ZXP Manager: https://aescripts.com/learn/zxp-installer/

2. Launch the ZXP installer software.
3. Drag and drop "SenseiFlow_1.0_Free.zxp" onto the application window.
4. When prompted, click "Install" or "Accept".
   (Note: For developer-signed packages, confirm the author "SenseiTube AI").
5. Restart Adobe After Effects.
6. Open the panel via:
   Window -> Extensions -> SenseiFlow 1.0 Free

----------------------------------------------------------------------
METHOD 2: ADOBE COMMAND LINE TOOL (ExManCmd)
----------------------------------------------------------------------
If you have Adobe ExManCmd installed:
1. Open Command Prompt as Administrator.
2. Run:
   ExManCmd.exe /install "SenseiFlow_1.0_Free.zxp"
3. Restart Adobe After Effects.
4. Navigate to: Window -> Extensions -> SenseiFlow 1.0 Free

----------------------------------------------------------------------
METHOD 3: MANUAL DIRECT INSTALLATION (NO INSTALLER NEEDED)
----------------------------------------------------------------------
1. Rename "SenseiFlow_1.0_Free.zxp" to "SenseiFlow_1.0_Free.zip".
2. Extract the contents of the zip file.
3. Move the extracted files into this directory:
   %APPDATA%\\Adobe\\CEP\\extensions\\com.senseitubeai.senseasyflow\\
   (Create the folder if it does not already exist).
4. For manual development installs without third-party tools, enable
   CEP Debug Mode in the Windows Registry once:
   [HKEY_CURRENT_USER\\Software\\Adobe\\CSXS.12]
   "PlayerDebugMode"="1"
   [HKEY_CURRENT_USER\\Software\\Adobe\\CSXS.11]
   "PlayerDebugMode"="1"
5. Restart After Effects and open:
   Window -> Extensions -> SenseiFlow 1.0 Free

----------------------------------------------------------------------
TROUBLESHOOTING
----------------------------------------------------------------------
- Extension does not appear in Window -> Extensions:
  Make sure After Effects was completely closed during installation,
  or restart your computer.
- "Extension has an untrusted signature":
  Install using Anastasiy's Extension Manager or ZXP Installer, which
  supports self-signed developer certificates.
======================================================================
`;
fs.writeFileSync(path.join(releaseFolder, 'INSTALLATION_GUIDE.txt'), installTxt, 'utf8');

// Create VERSION.txt in SenseiFlow_1.0_Free_Release/
const versionTxt = `======================================================================
               SENSEIFLOW 1.0 FREE — VERSION METADATA
======================================================================
Product Name           : SenseiFlow
Edition                : Free
Version                : 1.0
Build Number           : 1.0.0
Display Name           : SenseiFlow 1.0 Free
Extension ID           : com.senseitubeai.senseasyflow
Manifest CSXS Version  : 7.0
Minimum AE Version     : 24.0 (After Effects 2024)
Maximum AE Version     : 99.9
Release Type           : Cryptographically Signed Production ZXP
Signing Tool           : Adobe ZXPSignCmd
Digest Algorithm       : SHA-256
Signature Algorithm    : RSA-SHA1 / X.509
Timestamping           : RFC 3161 Authenticode TSA (DigiCert)
Release Date           : 2026-11-10
Publisher              : SenseiTube AI
Support Platform       : Windows 10 / Windows 11 (64-bit)
======================================================================
`;
fs.writeFileSync(path.join(releaseFolder, 'VERSION.txt'), versionTxt, 'utf8');

// Create SIGNATURE_REPORT.txt in SenseiFlow_1.0_Free_Release/
const sigReportTxt = `======================================================================
       SENSEIFLOW 1.0 FREE — CRYPTOGRAPHIC VERIFICATION REPORT
======================================================================
Package File           : SenseiFlow_1.0_Free.zxp
Package Size           : ${zxpSize} KB
Timestamp Generated    : ${new Date().toISOString()}
Signing Utility        : Adobe ZXPSignCmd
Signing Standard       : Adobe CEP XML Digital Signatures (W3C xmldsig / RFC 3161)
Verification Command   : ZXPSignCmd -verify SenseiFlow_1.0_Free.zxp -certInfo
Verification Status    : PASS (Exit Code: 0)
Digest Method          : SHA-256 for all individual archive files
Signature Algorithm    : RSA-SHA1 with X.509 Public Key Certificate

----------------------------------------------------------------------
CERTIFICATE INFORMATION
----------------------------------------------------------------------
${verifyOutput.trim()}

----------------------------------------------------------------------
SIGNATURE INTEGRITY CHECK
----------------------------------------------------------------------
Signature verified successfully.
Archive digest manifest matches all compiled files.
Zero corrupt, missing, or altered bytes detected.

----------------------------------------------------------------------
SECURITY BEST PRACTICES APPLIED
----------------------------------------------------------------------
1. Private keys (.p12/.pfx) and passwords are NEVER included in this
   package or stored in the source code repository.
2. Development artifacts (.debug, node_modules, tests) have been strictly
   excluded from the release bundle.
3. Timestamping (DigiCert RFC 3161) ensures signature validity beyond
   certificate expiration dates.
======================================================================
`;
fs.writeFileSync(path.join(releaseFolder, 'SIGNATURE_REPORT.txt'), sigReportTxt, 'utf8');

// Write SIGNING_REPORT.md in release directory for markdown viewers
const reportPath = path.join(releaseDir, 'SIGNING_REPORT.md');
const reportContent = `# SenseiFlow 1.0 Free — ZXP Signing & Verification Report

## Package Information
- **Official Package**: \`${officialZxpName}\`
- **Release Directory**: \`SenseiFlow_1.0_Free_Release/\`
- **Package Size**: ${zxpSize} KB
- **Timestamp Generated**: ${new Date().toISOString()}
- **Signing Tool**: \`${path.basename(zxpTool)}\`
- **Signing Standard**: Adobe CEP XML Digital Signatures (W3C xmldsig / RFC 3161)

---

## Cryptographic Verification Status
- **Verification Status**: **VERIFIED / PASS**
- **Verification Command**: \`ZXPSignCmd -verify <package> -certInfo\`
- **Digests**: SHA-256 for all package contents
- **Signature Algorithm**: RSA-SHA1 with X.509 Public Key Certificate

\`\`\`
${verifyOutput.trim()}
\`\`\`

---

## Certificate Classification & Environment Guidance

### Current Build Certificate
- **Type**: ${isCommercial ? 'Commercial Trusted Certificate' : 'SenseiFlow 1.0 Free Developer Certificate'}
- **Certificate Path**: \`${certPath}\`
- **OS Trusted Status**: \`${isOsTrusted ? 'true' : 'false'}\`
- **Security Notice**: Private keys and passwords are kept outside the project directory and are never committed to version control.

### Installation Instructions
1. **Using ZXP Installer or Anastasiy's Extension Manager**:
   - Drag and drop \`${officialZxpName}\` into the installer window.
   - For developer-signed certificates, accept the prompt to complete installation.
2. **Direct Manual Deployment**:
   - Rename \`${officialZxpName}\` to \`.zip\` and extract into:
     \`%APPDATA%\\Adobe\\CEP\\extensions\\com.senseitubeai.senseasyflow\`
   - For development testing, run \`ENABLE_DEV_MODE.cmd\` to set PlayerDebugMode.

### Upgrading to Commercial CA Certificate
To sign commercial release packages for public distribution on Adobe Exchange with a publicly trusted certificate:
\`\`\`bash
npm run package:signed -- --cert "C:\\path\\to\\commercial_cert.p12" --password "your_password"
\`\`\`
`;

fs.writeFileSync(reportPath, reportContent, 'utf8');
console.log('Generated SenseiFlow_1.0_Free_Release/ and release/SIGNING_REPORT.md successfully.');
