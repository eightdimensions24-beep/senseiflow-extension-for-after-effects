@echo off
setlocal EnableDelayedExpansion

echo =======================================================
echo         SENSEYFLOW - EXTENSION UNINSTALLER
echo =======================================================
echo.

set "TARGET_USER=%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow"
set "FOUND=0"

if exist "%TARGET_USER%" (
    set "FOUND=1"
    echo Found user installation:
    echo   %TARGET_USER%
)

if "%FOUND%"=="0" (
    echo [INFO] SenseyFlow is not currently installed in the user extensions directory.
    echo.
    pause
    exit /b 0
)

echo.
set /p "CONFIRM=Are you sure you want to uninstall SenseyFlow? (Y/N): "
if /i not "%CONFIRM%"=="Y" (
    echo Uninstall canceled.
    echo.
    pause
    exit /b 0
)

echo.
echo Removing SenseyFlow extension...
if exist "%TARGET_USER%" (
    rmdir /s /q "%TARGET_USER%" >nul 2>&1
    if not exist "%TARGET_USER%" (
        echo   [OK] Removed: %TARGET_USER%
    ) else (
        echo   [WARN] Could not completely remove directory. Some files may be locked by After Effects.
    )
)

echo.
echo =======================================================
echo   UNINSTALLATION COMPLETE.
echo   SenseyFlow extension files have been removed.
echo   (Your project files and snapshots were NOT modified).
echo =======================================================
echo.
pause
