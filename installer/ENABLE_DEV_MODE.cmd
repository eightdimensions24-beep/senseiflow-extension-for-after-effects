@echo off
setlocal EnableDelayedExpansion

echo =======================================================
echo   SenseyFlow - Enable CEP PlayerDebugMode (Windows)
echo   Target: Adobe After Effects 2024+ (CSXS 7 - 17)
echo =======================================================
echo.

set SUCCESS_COUNT=0

for %%V in (7 8 9 10 11 12 13 14 15 16 17) do (
    reg add "HKEY_CURRENT_USER\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
    if !errorlevel! equ 0 (
        echo   [OK] Enabled PlayerDebugMode for CSXS.%%V
        set /a SUCCESS_COUNT+=1
    ) else (
        echo   [SKIP] Could not set CSXS.%%V
    )
)

echo.
echo =======================================================
if %SUCCESS_COUNT% gtr 0 (
    echo   PlayerDebugMode successfully ENABLED for %SUCCESS_COUNT% CSXS versions.
    echo   You can now run unsigned CEP extensions in Adobe After Effects.
    echo   Please restart After Effects if it was already running.
) else (
    echo   Warning: Could not write to registry. Please run as Administrator if needed.
)
echo =======================================================
echo.
pause
