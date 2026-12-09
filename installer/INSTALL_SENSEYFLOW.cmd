@echo off
setlocal EnableDelayedExpansion

echo =======================================================
echo          SENSEYFLOW - EXTENSION INSTALLER
echo          Target: Adobe After Effects 2024+
echo =======================================================
echo.

:: 1. Detect Source Directory
set "SOURCE_DIR="
if exist "%~dp0..\CSXS\manifest.xml" (
    set "SOURCE_DIR=%~dp0.."
) else if exist "%~dp0CSXS\manifest.xml" (
    set "SOURCE_DIR=%~dp0"
) else if exist "%~dp0com.senseitubeai.senseasyflow\CSXS\manifest.xml" (
    set "SOURCE_DIR=%~dp0com.senseitubeai.senseasyflow"
)

if "%SOURCE_DIR%"=="" (
    echo [ERROR] Could not locate SenseyFlow extension source files!
    echo Ensure this installer is run inside the SenseyFlow folder.
    echo.
    pause
    exit /b 1
)

:: 2. Target Directory (User-level CEP - No Admin elevation required)
set "TARGET_DIR=%APPDATA%\Adobe\CEP\extensions\com.senseitubeai.senseasyflow"
set "EXT_ROOT=%APPDATA%\Adobe\CEP\extensions"

echo [1/4] Checking After Effects status...
tasklist /FI "IMAGENAME eq AfterFX.exe" 2>NUL | find /I /N "AfterFX.exe" >NUL
if !errorlevel! equ 0 (
    echo   [!] After Effects is currently running.
    echo       Please restart After Effects after this installation completes.
) else (
    echo   [OK] After Effects is closed.
)
echo.

echo [2/4] Preparing installation directory...
if not exist "%EXT_ROOT%" (
    mkdir "%EXT_ROOT%" >nul 2>&1
)

if exist "%TARGET_DIR%" (
    echo   Existing installation detected. Updating files safely...
) else (
    mkdir "%TARGET_DIR%" >nul 2>&1
    echo   Created new extension directory.
)
echo.

echo [3/4] Copying extension files...
:: Copy core directories
robocopy "%SOURCE_DIR%\CSXS" "%TARGET_DIR%\CSXS" /E /NFL /NDL /NJH /NJS >nul
robocopy "%SOURCE_DIR%\client" "%TARGET_DIR%\client" /E /NFL /NDL /NJH /NJS >nul
robocopy "%SOURCE_DIR%\host" "%TARGET_DIR%\host" /E /NFL /NDL /NJH /NJS >nul
if exist "%SOURCE_DIR%\META-INF" (
    robocopy "%SOURCE_DIR%\META-INF" "%TARGET_DIR%\META-INF" /E /NFL /NDL /NJH /NJS >nul
)
if exist "%SOURCE_DIR%\.debug" (
    copy /y "%SOURCE_DIR%\.debug" "%TARGET_DIR%\.debug" >nul 2>&1
)
if exist "%SOURCE_DIR%\mimetype" (
    copy /y "%SOURCE_DIR%\mimetype" "%TARGET_DIR%\mimetype" >nul 2>&1
)

echo   [OK] Core files copied successfully.
echo.

echo [4/4] Verifying installation integrity...
if exist "%TARGET_DIR%\CSXS\manifest.xml" if exist "%TARGET_DIR%\client\index.html" if exist "%TARGET_DIR%\host\host.jsx" (
    echo   [OK] Verification passed! All core components present.
    echo.
    echo =======================================================
    echo   INSTALLATION COMPLETE!
    echo.
    echo   Installed to:
    echo   %TARGET_DIR%
    echo.
    echo   HOW TO USE IN AFTER EFFECTS:
    echo   1. (Re)Start Adobe After Effects.
    echo   2. Navigate to: Window -^> Extensions -^> SenseiFlow 1.0 Free
    echo.
    echo   NOTE: If this is an unsigned package on a dev machine,
    echo   run ENABLE_DEV_MODE.cmd once to enable CEP debug mode.
    echo =======================================================
) else (
    echo   [ERROR] Verification failed. Some required files were not copied properly.
    echo   Please check folder permissions and try running again.
)

echo.
pause
