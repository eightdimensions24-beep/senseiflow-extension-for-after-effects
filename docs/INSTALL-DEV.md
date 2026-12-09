# SenseyFlow — Development Installation & Preview Guide (Windows 10 / 11)

This guide provides exact step-by-step instructions for loading and previewing the **SenseyFlow** CEP panel inside **Adobe After Effects 2024+** during development.

---

## 1. Enable CEP Debug Mode (Unsigned Extensions)

Adobe After Effects blocks unsigned CEP extensions by default. You must enable `PlayerDebugMode` in the Windows Registry for the CSXS versions used by After Effects 2024 and 2025.

Open **PowerShell** (or Command Prompt) and run the following commands:

```powershell
reg add "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode /t REG_SZ /d 1 /f
reg add "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d 1 /f
reg add "HKCU\Software\Adobe\CSXS.13" /v PlayerDebugMode /t REG_SZ /d 1 /f
```

*Note: This setting persists across reboots and allows your local development panel to load without an official Adobe code-signing certificate.*

---

## 2. Where to Place the Extension Folder

The extension bundle directory (`com.senseitubeai.senseasyflow`) must be located inside the Adobe CEP extensions folder.

### Exact Target Folder Path:
```text
%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow
```
*(Full typical path: `C:\Users\<YourUsername>\AppData\Roaming\Adobe\CEP\extensions\com.senseitubeai.senseasyflow`)*

### Recommended Method: Create a Directory Junction (Symlink)
Rather than manually copying files every time you make an edit, create a directory junction. This links the active project workspace directly into Adobe's extension path:

1. Ensure the parent `extensions` directory exists:
   ```powershell
   New-Item -ItemType Directory -Force -Path "$env:APPDATA\Adobe\CEP\extensions"
   ```

2. Create the junction link using `cmd /c mklink /J`:
   ```powershell
   cmd /c mklink /J "$env:APPDATA\Adobe\CEP\extensions\com.senseitubeai.senseasyflow" "$PWD"
   ```
   *(Run this command from inside your project repository folder).*

### Alternative Method: Direct Folder Copy
If you prefer not to use symlinks, copy the entire `com.senseitubeai.senseasyflow` folder into:
`%APPDATA%\Adobe\CEP\extensions\`

---

## 3. Verify Folder Contents

Inside `%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow\`, ensure the root structure is:

```text
com.senseitubeai.senseasyflow/
├── CSXS/
│   └── manifest.xml
├── client/
│   ├── index.html
│   ├── css/
│   └── js/
├── host/
│   └── host.jsx
├── mimetype
└── package.json
```

---

## 4. Launch & Open the Extension in After Effects

1. **Close and Restart Adobe After Effects** (if it is currently running).
2. Create or open any project.
3. In the top application menu bar, navigate to:
   ```text
   Window > Extensions > SenseyFlow
   ```
4. The **SenseyFlow** panel will open. You can dock it anywhere in your workspace (e.g. alongside Effect Controls, Composition, or Timeline).

---

## 5. Troubleshooting: If the Extension Does Not Appear

If **SenseyFlow** is not visible under `Window > Extensions`:

1. **Verify Registry Settings**:
   Run this in PowerShell to confirm that `PlayerDebugMode` is indeed set to `1`:
   ```powershell
   reg query "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode
   reg query "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode
   ```
   If either returns an error or a value other than `1`, re-run the `reg add` commands from Section 1.

2. **Verify the Path and Folder Name**:
   Ensure the directory name inside `%APPDATA%\Adobe\CEP\extensions\` is exactly:
   `com.senseitubeai.senseasyflow`
   and that `CSXS\manifest.xml` is located directly at:
   `%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow\CSXS\manifest.xml`

3. **Check After Effects Version**:
   SenseyFlow's manifest specifies AE version `[24.0, 99.9]`. Ensure you are running **Adobe After Effects 2024 (v24.0) or newer**.

4. **Remote Debugging (CEF DevTools)**:
   You can inspect the panel's console by opening Chrome or Edge and navigating to `http://localhost:8088` if `.debug` is enabled, or right-clicking within the panel and choosing **Inspect**.
