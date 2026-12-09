/**
 * Responsive Layout Verification Test Suite
 * Validates responsive panel behavior, elimination of fixed pixel lockups (e.g. 431px),
 * flexbox/grid adaptation, vertical scroll integrity, and breakpoint rules.
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');
const basicCss = fs.readFileSync(path.join(ROOT_DIR, 'client/css/basic.css'), 'utf8');
const manifestXml = fs.readFileSync(path.join(ROOT_DIR, 'CSXS/manifest.xml'), 'utf8');
const notificationsJs = fs.readFileSync(path.join(ROOT_DIR, 'client/js/notifications.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'client/index.html'), 'utf8');

console.log('=== Running SenseyFlow v1.0 Responsive Layout & QA Verification ===\n');

// 1. Elimination of 431px hardcoded lockup
assert(!basicCss.includes('width: 431px'), 'basic.css must NOT contain fixed width: 431px');
assert(!basicCss.includes('max-width: 431px'), 'basic.css must NOT contain fixed max-width: 431px');
assert(!basicCss.includes('min-width: 431px'), 'basic.css must NOT contain fixed min-width: 431px');
console.log('  [PASS] Fixed 431px width lockup completely eliminated from basic.css');

// 2. Viewport & App Container Fluidity
assert(basicCss.includes('width: 100% !important;'), 'App container must use fluid width: 100%');
assert(basicCss.includes('min-width: 240px'), 'Min-width must support 240px per manifest geometry');
console.log('  [PASS] Fluid viewport and app container geometry verified (100% width, min-width: 240px)');

// 3. Cockpit Vertical Scroll & Scrollbar Styling
assert(basicCss.includes('overflow-y: auto !important;'), 'Cockpit must have overflow-y: auto');
assert(basicCss.includes('overflow-x: hidden !important;'), 'Cockpit must have overflow-x: hidden');
assert(basicCss.includes('.sf-basic-cockpit::-webkit-scrollbar'), 'Cockpit must have custom scrollbar styling');
console.log('  [PASS] Cockpit vertical scrolling and sleek custom scrollbar verified');

// 4. Responsive Grid Proportions (Top Deck, Quick Layers, Timeline, Utils)
assert(basicCss.includes('minmax(76px, 0.72fr) minmax(126px, 1.32fr) minmax(110px, 1.25fr)'), 'Top deck must use responsive minmax columns');
assert(basicCss.includes('repeat(5, minmax(0, 1fr))'), 'Quick layers must use minmax(0, 1fr) columns');
assert(basicCss.includes('repeat(10, minmax(0, 1fr))'), 'Timeline actions must use minmax(0, 1fr) columns');
assert(basicCss.includes('repeat(4, minmax(0, 1fr)) minmax(0, 1.45fr) minmax(0, 1.45fr) repeat(3, minmax(0, 1fr))'), 'Layer utils must use proportional columns');
console.log('  [PASS] Responsive grid columns and minmax proportional scaling verified');

// 5. Breakpoints for Narrow & Compact AE Panels
assert(basicCss.includes('@media (max-width: 340px)'), 'Breakpoints must include narrow panel adapter (<= 340px)');
assert(basicCss.includes('@media (max-width: 290px)'), 'Breakpoints must include compact panel adapter (<= 290px)');
assert(basicCss.includes('@media (max-width: 260px)'), 'Breakpoints must include ultra-compact adapter (<= 260px)');
assert(basicCss.includes('@media (min-width: 500px)'), 'Breakpoints must include wide panel adapter (>= 500px)');
assert(basicCss.includes('@media (min-height: 800px)'), 'Breakpoints must include tall panel adapter (>= 800px)');
console.log('  [PASS] Multi-tier responsive breakpoints verified (<=340px, <=290px, <=260px, >=500px, >=800px)');

// 6. Notification System Auto-Dismiss & State Clearing
assert(notificationsJs.includes("activeComp"), 'Notifications must observe activeComp state changes');
assert(notificationsJs.includes("Notifications.dismiss()"), 'Notifications must support dismiss');
assert(notificationsJs.includes("error: function (msg, duration) {\n            try { Notifications.show(msg, 'error', duration);"), 'error notifications must pass duration naturally without forcing 0');
console.log('  [PASS] Notification auto-dismiss and condition-change dismissal verified');

// 7. CSXS Manifest Geometry Bounds
assert(manifestXml.includes('<Width>240</Width>'), 'Manifest MinSize Width must be 240');
assert(manifestXml.includes('<Height>300</Height>'), 'Manifest MinSize Height must be 300');
assert(manifestXml.includes('<Width>900</Width>'), 'Manifest MaxSize Width must be 900');
assert(manifestXml.includes('<Height>1600</Height>'), 'Manifest MaxSize Height must be 1600');
console.log('  [PASS] CEP Manifest Min/Max geometry constraints verified (240x300 to 900x1600)');

console.log('\n====================================');
console.log('ALL 7 RESPONSIVE LAYOUT VERIFICATION CHECKS PASSED!\n');
