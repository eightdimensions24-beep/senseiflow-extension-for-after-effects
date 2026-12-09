# SenseyFlow — Troubleshooting Guide

Common issues, diagnostic procedures, and solutions for **SenseyFlow** in Adobe After Effects.

---

## 1. Panel Does Not Appear in "Window → Extensions"

### Symptoms:
You open Adobe After Effects, but `SenseyFlow` is not listed under `Window → Extensions`.

### Solutions:
1. **Restart After Effects**: Extensions are discovered only at application startup. If AE was running during installation, restart it completely.
2. **Enable PlayerDebugMode**:
   - Because this is an unsigned package on your machine, After Effects blocks it unless CEP debug mode is turned on.
   - Run **`installer\ENABLE_DEV_MODE.cmd`** (or `release\ENABLE_DEV_MODE.cmd`).
   - Restart After Effects.
3. **Verify Folder Location**:
   - Open File Explorer and paste into the address bar:
     `%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow`
   - Ensure the folder exists and contains `CSXS\manifest.xml` directly inside.
   - Avoid nesting, e.g.:
     `...extensions\com.senseitubeai.senseasyflow\com.senseitubeai.senseasyflow\CSXS` (incorrect).
4. **Check After Effects Version**:
   - SenseyFlow requires **Adobe After Effects 2024 (v24.0) or higher**. Verify your version under `Help → About After Effects`.

---

## 2. Panel Opens with a Blank or Grey Screen

### Symptoms:
The panel window opens, but no buttons or text appear.

### Solutions:
1. **Use Chrome DevTools to Inspect**:
   - Open Google Chrome or Microsoft Edge.
   - Navigate to `http://localhost:8088`.
   - Click on the **SenseyFlow** link and inspect the **Console** tab for any error traces.
2. **Check Antivirus or Permissions**:
   - Ensure local files in `%APPDATA%\Adobe\CEP\extensions\` have read permissions.
3. **Corrupted Cache**:
   - Close After Effects.
   - Delete the CEP cache folder:
     `%LOCALAPPDATA%\Adobe\CEP\cache\com.senseitubeai.senseasyflow*`
   - Reopen After Effects.

---

## 3. "Host Script Not Loaded" or "AE Disconnected"

### Symptoms:
The status dot in the bottom right of the panel shows red ("AE Disconnected" or "Host Script Not Loaded"), and clicking buttons shows a bridge error.

### Solutions:
1. **Enable Scripting Permissions in AE**:
   - In After Effects, go to:
     **`Edit` → `Preferences` → `Scripting & Expressions`**
   - Check the box for:
     **`Allow Scripts to Write Files and Access Network`**
   - Click OK.
2. **Test Diagnostics**:
   - Switch to the **SETTINGS** tab inside SenseyFlow.
   - In the **Developer & Diagnostics** card, click **TEST AE**.
   - If the output shows application metadata and build numbers, the connection is working.
3. **Check for Modal Dialogs in AE**:
   - After Effects blocks ExtendScript execution while a modal dialog (such as Render Queue settings, Project Settings, or an OS file dialog) is open. Close any open dialogs.

---

## 4. Snapshots Fail or "Project Not Saved" Error

### Symptoms:
Clicking **+ Create Snapshot** displays: *"Project not saved. Please save your project before creating a snapshot."*

### Solutions:
1. **Save the Project**:
   - Newly created compositions exist only in temporary RAM until you press `Ctrl+S` and save them as an `.aep` file on disk.
   - Once saved to a valid disk location (e.g. `D:\Projects\Commercial.aep`), snapshots can be copied immediately.
2. **Permissions**:
   - Ensure your user account has write permissions to the directory where your `.aep` project file is stored.

---

## 5. Expression Errors (Red Warning Banner in AE)

### Symptoms:
Applying an expression causes a red banner across the composition viewer: *"Error at line X... Expression disabled"*.

### Solutions:
1. **Engine Compatibility**:
   - Go to **`File` → `Project Settings` → `Expressions`**.
   - Verify that the Expression Engine is set to **`JavaScript`** or **`Legacy ExtendScript`**. SenseyFlow expressions are written to run reliably on both engines.
2. **Property Compatibility**:
   - Some presets (such as 2D vs 3D Bounce) require compatible dimensions. Ensure you are applying position presets to Position properties, rotation presets to Rotation properties, etc.
3. **Use the Expression Editor**:
   - Select the property, switch to the **EXPRESSIONS** tab in SenseyFlow, click **Read from AE**, review the code, and click **Apply Expression** to test.

---

## 6. Custom Presets Not Showing After Updating

### Symptoms:
After updating the extension, previously saved custom Easing or Expression presets seem missing.

### Solutions:
- SenseyFlow preserves presets in your browser's persistent `localStorage` linked to the extension ID `com.senseitubeai.senseasyflow`.
- As long as you install to the standard directory and keep the extension ID unchanged, presets are preserved across version updates.
- If you ran a third-party cleaner (e.g. CCleaner) that wiped `%LOCALAPPDATA%`, local storage may have been cleared.

---

## 7. Need Help?

For tutorials, workflow tips, and community support, visit:
- **YouTube Channel**: [SenseiTubeAI](https://www.youtube.com/channel/UCRKBXr6yFA8D1mRJG_Uc1UA)
- Click the author link at the top right of the SenseyFlow header: **`Made by SenseiTubeAI`**.
