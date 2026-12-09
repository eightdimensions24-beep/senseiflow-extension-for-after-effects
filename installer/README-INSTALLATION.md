# SenseyFlow Installation Guide

## Quick 1-Click Installation (Windows)

1. Close Adobe After Effects.
2. Double-click **`INSTALL_SENSEYFLOW.cmd`** in this folder (or the root directory).
3. If using an unsigned build on your development machine, double-click **`ENABLE_DEV_MODE.cmd`** once.
4. Launch After Effects and navigate to: **`Window` → `Extensions` → `SenseyFlow`**.

---

## Available Installer Tools

- **`INSTALL_SENSEYFLOW.cmd`**: Zero-dependency 1-click installer copying extension files to `%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow`.
- **`UNINSTALL_SENSEYFLOW.cmd`**: Clean uninstaller removing only the SenseyFlow extension folder.
- **`ENABLE_DEV_MODE.cmd`**: Sets `PlayerDebugMode = 1` in the Windows Registry across CSXS versions 7 through 17.
- **`DISABLE_DEV_MODE.cmd`**: Resets `PlayerDebugMode = 0` in the Windows Registry across CSXS versions 7 through 17.

---

## Detailed Guides

- [Complete User Installation Guide](../INSTALLATION.md)
- [Developer & Debugging Guide](../DEVELOPMENT_INSTALL.md)
- [Troubleshooting Guide](../docs/TROUBLESHOOTING.md)
