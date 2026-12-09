# SenseyFlow — Installation & Setup Guide
**Target: Adobe After Effects 2024+ (Windows 10 / 11)**  
*Extension ID: `com.senseitubeai.senseasyflow`*

---

## System Requirements

- **Operating System**: Windows 10 or Windows 11 (64-bit)
- **Host Application**: Adobe After Effects 2024 (v24.0) or higher
- **Privileges**: Standard User (Administrator elevation is **not** required)
- **Network**: None required (100% offline installation and operation)

---

## Method 1: Automatic 1-Click Installation (Recommended)

The easiest and safest way to install SenseyFlow:

### Step 1: Close After Effects
Make sure Adobe After Effects is completely closed before installing.

### Step 2: Run the Installer
1. Open the SenseyFlow folder (or extracted release package).
2. Double-click **`INSTALL_SENSEYFLOW.cmd`** (or right-click and select *Run*).
3. The script will automatically:
   - Detect your Windows CEP extensions directory (`%APPDATA%\Adobe\CEP\extensions`).
   - Copy the complete extension files safely.
   - Verify file integrity and confirm installation.

### Step 3: Enable Developer Mode (For Unsigned / Dev Packages)
If you are installing an unsigned development package:
1. Double-click **`ENABLE_DEV_MODE.cmd`** in the `installer/` or `release/` folder.
2. This safely sets `PlayerDebugMode = 1` in your Windows user registry for CEP versions 7 through 17.

### Step 4: Launch After Effects & Open Panel
1. Launch **Adobe After Effects**.
2. Go to the top menu bar:
   - **`Window` → `Extensions` → `SenseyFlow`**
3. Dock the SenseyFlow panel anywhere in your After Effects workspace (e.g. adjacent to the Timeline or Project panel).

---

## Method 2: Manual Installation

If you prefer to copy files manually without running batch scripts:

1. Open File Explorer and navigate to your user CEP extensions directory:
   ```
   %APPDATA%\Adobe\CEP\extensions\
   ```
   *(Paste this path into your File Explorer address bar and press Enter).*
2. If the `extensions` folder does not exist inside `Adobe\CEP\`, create it.
3. Copy the entire **`com.senseitubeai.senseasyflow`** folder directly into:
   ```
   %APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow\
   ```
4. Verify the folder structure looks like this:
   ```
   %APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow\
   ├── CSXS\
   │   └── manifest.xml
   ├── client\
   │   ├── index.html
   │   ├── css\
   │   └── js\
   ├── host\
   │   ├── host.jsx
   │   ├── core\
   │   └── features\
   └── .debug
   ```
5. Ensure CEP `PlayerDebugMode` is set to `1` in the Windows Registry (or run `ENABLE_DEV_MODE.cmd`).
6. Launch After Effects and access via **`Window` → `Extensions` → `SenseyFlow`**.

---

## Updating SenseyFlow

When a new update is released:
1. Close After Effects.
2. Run **`INSTALL_SENSEYFLOW.cmd`** from the new package.
3. The installer will safely update the files.
4. **Preset Protection**: Your custom Easing and Expression presets are stored in your user profile's local storage and will **not** be lost or deleted during updates.

---

## Uninstallation

To remove SenseyFlow from your system:

### Automatic Uninstaller:
1. Run **`UNINSTALL_SENSEYFLOW.cmd`**.
2. Press **`Y`** to confirm.
3. The script will cleanly remove only the `com.senseitubeai.senseasyflow` folder.

### Manual Uninstallation:
1. Close After Effects.
2. Navigate to:
   ```
   %APPDATA%\Adobe\CEP\extensions\
   ```
3. Delete the folder named **`com.senseitubeai.senseasyflow`**.
4. (Optional) Run **`DISABLE_DEV_MODE.cmd`** if you wish to turn off CEP PlayerDebugMode.
