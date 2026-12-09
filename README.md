# SenseiFlow for After Effects (`v1.0.0`)

SenseiFlow is a powerful, modular Adobe After Effects CEP extension (**SenseiFlow 1.0 Free** / **SenseyFlow**) designed to streamline motion design workflows with intelligent animation tools, graph & easing controls, smart layer utilities, advanced motion features, and a unified tab-based workspace.

Developed by **SenseiTubeAI** • [Visit SenseiTubeAI on YouTube](https://www.youtube.com/channel/UCRKBXr6yFA8D1mRJG_Uc1UA)

---

## Overview

SenseiFlow runs 100% locally inside Adobe After Effects using Chromium Embedded Framework (CEF) for the frontend (`client/`) and ExtendScript `ES3` (`host/`) for After Effects DOM automation—with zero external APIs, cloud dependencies, or telemetry.

---

## Key Features & Studio Architecture

### 1. MAIN Tab (Smart Layer, Alignment & Timeline Utilities)
- **Transform & Alignment Tools:** 9-point Anchor Point alignment, 6-direction Composition alignment, Flip Horizontal/Vertical, Fit to Comp, and Match Transform with property checkboxes (`align.js`, `anchor.js`, `transforms.js`).
- **Quick Layers:** 1-click creation of Adjustment Layers, Solids (with native color picker), Nulls, Cameras, Lights, Shapes, and Text with custom naming (`quick-layers.js`).
- **Precomp Tools:** Normal Precomp, Separate Precomp, Duplicate Precomp (independent unlinked copy), and Unprecomp preserving transforms and parent hierarchies (`precomp.js`).
- **Timeline Tools:** Sequence Layers, Reverse Sequence, Frame Offset, Split Layers at playhead, Trim to Work Area/Playhead, Extend to Comp, Set Duration, Shift In/Out, and Ripple Move (`timeline.js`).
- **Keyframe Tools:** Normalize Animation, Keyframe Nudge (`±1F`, `±5F`, Custom), Keyframe Scale (`50%`, `200%`, Custom), Reverse Keyframes, Copy Layer Animation, and Separate Dimensions (`keyframes.js`).

### 2. EASING Tab (Graph & Easing)
- **Curve Presets:** Linear, Ease, Ease In, Ease Out, Ease In Out, Hard In, Hard Out (`easing.js`).
- **Ease Copy & Paste:** Transfer speed and influence curves across different properties.
- **Graph Live:** Interactive Bezier curve editor with real-time tangent handles (`graph-editor.js`, `graph.js`).
- **Custom Graph Presets:** Save, rename, and delete custom curve profiles.

### 3. ANIMATION Tab (Motion Studio & Advanced Tools)
- **Number Counter:** Dynamic counting text animations with Prefix, Suffix, Duration, and Decimals (`animation.js`).
- **Trim Paths:** 1-click Draw On (`0–100%`), Draw Off, and Ping-Pong stroke animations on shape layers.
- **2D & 3D Carousels & Arrangements:** Distribute layers along 2D circular arcs or 3D cylindrical carousels (`X`/`Y`/`Z` axis) with tangential Euler orientation (`carousel.js`, `arrangements.js`).
- **Null Reactor Rig:** Multi-layer reactive controller rig with Influence, Position, Scale, Rotation, and Opacity sliders (`reactor.js`).
- **Camera & 3D Rigging:** Quick 3D Setup, Look At This Layer, Parent Chain (`chain.js`), Auto-Orientation (`parenting.js`), and Quick Camera In/Out (`camera.js`).
- **Shape, Text & Mask Splitters:** Text Splitter (`text-splitter.js`) and Mask Splitter (`mask-splitter.js`).

### 4. EXPRESSIONS Tab (Expressions & Presets)
- **Expression Controls:** Remove, Copy, Paste, Enable, and Disable expressions (`expressions.js`).
- **Built-in Presets:** Loop, Ping Pong, Loop Offset, Wiggle, Smooth Wiggle, Random, Float, Bounce, Time Float, and Inertial Bounce.
- **Inline Expression Editor:** Read, preview, edit, and apply expressions directly from After Effects.

### 5. PROJECT Tab (Project Utilities & Backups)
- **Organize Project:** Sort project items into `01_COMPS`, `02_PRECOMPS`, `03_FOOTAGE`, `04_IMAGES`, `05_AUDIO`, and `06_SOLIDS` without breaking composition links (`project.js`).
- **Live Statistics & System Metrics:** Real-time layer/asset counts and OS memory/disk metrics via Node.js in CEP (`utilities.js`).
- **Cache Purge & Layer Label Colors:** Purge Image Cache, Undo History, All Memory, or All Memory & Disk; apply 16 native AE label colors.
- **Project Snapshots:** Timestamped `.aep` backups in `SenseyFlow_Snapshots` (`backup.js`).

### 6. SETTINGS Tab
- **Appearance:** Dark Charcoal, SenseyFlow High-Contrast Purple, and Light AE themes.
- **Preferences & Diagnostics:** Micro-animations, motion reduction, toast notifications, and AE/Comp/Selection connectivity diagnostics.

---

## Requirements & Compatibility

Verified from `CSXS/manifest.xml` and `package.json`:
- **Extension Name:** SenseiFlow 1.0 Free (`com.senseitubeai.senseasyflow`)
- **Version:** `1.0.0`
- **Supported After Effects:** Adobe After Effects `24.0` – `99.9` (`AEFT` 2024+)
- **CEP Runtime:** `CSXS` `7.0`+
- **Operating System:** Windows 10 / Windows 11 (64-bit) — includes 1-click `.cmd` installers and dev-mode scripts

---

## Installation & Usage

1. Close Adobe After Effects completely.
2. Run **`INSTALL_SENSEYFLOW.cmd`** (or follow [INSTALLATION.md](INSTALLATION.md) for manual CEP folder placement).
3. If using an unsigned development build, run **`ENABLE_DEV_MODE.cmd`** once (see [DEVELOPMENT_INSTALL.md](DEVELOPMENT_INSTALL.md)).
4. Launch Adobe After Effects and open **Window → Extensions → SenseiFlow 1.0 Free**.
5. For full feature walkthroughs, see [USER_GUIDE.md](USER_GUIDE.md) and [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

---

## Project Structure

```text
senseiflow-extension-for-after-effects/
├── .debug                        # CEP remote debugging configuration
├── .gitignore
├── CHANGELOG.md                  # v1.0.0 release notes
├── DEVELOPMENT_INSTALL.md        # Developer & Chrome DevTools debug guide
├── INSTALLATION.md               # Installation & uninstallation guide
├── USER_GUIDE.md                 # Complete user manual
├── INSTALL_SENSEYFLOW.cmd        # Windows 1-click installer
├── UNINSTALL_SENSEYFLOW.cmd      # Windows uninstaller
├── ENABLE_DEV_MODE.cmd           # Enable CSXS PlayerDebugMode
├── DISABLE_DEV_MODE.cmd          # Disable CSXS PlayerDebugMode
├── mimetype                      # CEP package mimetype
├── package.json                  # Metadata & Node validation scripts
├── README.md
├── CSXS/
│   └── manifest.xml              # CEP manifest (com.senseitubeai.senseasyflow)
├── META-INF/
├── client/
│   ├── index.html                # Panel UI entry point
│   ├── css/                      # Layout, components, graph, and theme styles
│   └── js/
│       ├── app.js, basic.js, bridge.js, config.js, csinterface.js, graph-editor.js
│       └── modules/              # 21 modular frontend feature controllers
├── host/
│   ├── host.jsx                  # ExtendScript entry point
│   ├── core/                     # Core AE helpers, transforms, spatial, precomp, validation
│   └── features/                 # 23 ExtendScript feature modules
├── docs/                         # Troubleshooting and technical documentation
├── installer/                    # Windows installation helper scripts
├── resources/                    # Extension icons and assets
└── scripts/                      # Node.js validation and test suites
```

---

## Development & Testing

Run the Node.js validation and unit/integration test scripts defined in `package.json`:

```powershell
npm test
```

---

## License & Credits

Developed by **SenseiTubeAI**.  
*Targeting Adobe After Effects 2024+ (Windows 10/11) • All Rights Reserved.*
