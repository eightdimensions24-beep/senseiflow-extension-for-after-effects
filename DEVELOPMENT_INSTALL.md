# SenseyFlow — Developer & Debug Installation Guide
**Adobe CEP Extension Development for Windows 10/11**

---

## 1. Developer Setup Overview

Adobe After Effects requires extensions to be cryptographically signed by default. During development and staging, Adobe provides a registry flag called **`PlayerDebugMode`** that allows After Effects to load unsigned extensions.

SenseyFlow includes automated batch tools in the `installer/` directory to manage this safely without modifying system-wide permissions or unrelated registry keys.

---

## 2. Enabling Development Mode

### Automatic Setup:
Run:
```cmd
installer\ENABLE_DEV_MODE.cmd
```

### Manual Registry Command:
To manually set `PlayerDebugMode` in Windows Command Prompt (cmd.exe):
```cmd
reg add "HKEY_CURRENT_USER\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d 1 /f
reg add "HKEY_CURRENT_USER\Software\Adobe\CSXS.14" /v PlayerDebugMode /t REG_SZ /d 1 /f
reg add "HKEY_CURRENT_USER\Software\Adobe\CSXS.16" /v PlayerDebugMode /t REG_SZ /d 1 /f
```
*(After Effects 2024+ typically runs CSXS 12 through 16 depending on the exact point release).*

---

## 3. Live Development via Symbolic Link (Symlink)

For active feature development and live editing without repeatedly copying files:

1. Open **Command Prompt as Administrator**.
2. Create a directory junction or symbolic link from your working repository to your user CEP directory:
   ```cmd
   mkdir "%APPDATA%\Adobe\CEP\extensions"
   mklink /D "%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow" "%CD%"
   ```
3. Any edits made to `client/` (HTML, CSS, JS) or `host/` (JSX) will immediately reflect upon reloading the panel.

---

## 4. Chrome Remote Debugging (DevTools)

The extension includes a `.debug` configuration file with port **`8088`** bound to `AEFT`:

```xml
<ExtensionList>
    <Extension Id="com.senseitubeai.senseasyflow">
        <HostList>
            <Host Name="AEFT" Port="8088"/>
        </HostList>
    </Extension>
</ExtensionList>
```

### To Inspect the Extension:
1. Open After Effects and launch the SenseyFlow panel (`Window` → `Extensions` → `SenseyFlow`).
2. Open any Chromium-based browser (Google Chrome, Microsoft Edge, Brave).
3. Navigate to:
   ```
   http://localhost:8088
   ```
4. Click on the **SenseyFlow** link in the browser.
5. The full Chrome DevTools panel will open:
   - **Elements Tab**: Inspect the DOM and live CSS rules.
   - **Console Tab**: View frontend JavaScript errors, state changes, and bridge communication.
   - **Sources Tab**: Set JavaScript breakpoints, inspect variables, and profile performance.

---

## 5. Enabling Host & Bridge Verbose Logging

### In Frontend:
Set `DEBUG_MODE: true` in `client/js/config.js` or evaluate in the DevTools console:
```javascript
SenseyFlow.Config.DEBUG_MODE = true;
```

### In ExtendScript Host:
Evaluate in the ExtendScript Toolkit / VS Code ExtendScript debugger or execute via DevTools console:
```javascript
SenseyFlow.Bridge.evalScript('$.global.SF_DEBUG = true;');
```
When `SF_DEBUG` is active, the host router logs command execution times, selected layer counts, and detailed error traces directly to the ExtendScript console (`$.writeln`).

---

## 6. Built-in Diagnostics Panel

SenseyFlow provides a dedicated diagnostic testing card within the extension:
1. Open the **SETTINGS** tab in the SenseyFlow panel.
2. Scroll to the **Developer & Diagnostics** card.
3. Click:
   - **TEST AE**: Verifies host bridge communication and returns application build metadata.
   - **TEST COMP**: Queries active composition name, dimensions, framerate, and duration.
   - **TEST SEL**: Queries currently selected layers and indices.
4. Output is rendered directly in the live diagnostic output terminal.

---

## 7. Disabling Development Mode

When development is complete or when testing strict production environments:
Run:
```cmd
installer\DISABLE_DEV_MODE.cmd
```
This resets `PlayerDebugMode` to `0` across all CSXS registry keys.
