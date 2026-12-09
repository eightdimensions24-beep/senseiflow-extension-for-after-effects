@echo off
setlocal EnableDelayedExpansion

echo =======================================================
echo   SenseyFlow - Disable CEP PlayerDebugMode (Windows)
echo   Target: Adobe After Effects 2024+ (CSXS 7 - 17)
echo =======================================================
echo.

set SUCCESS_COUNT=0

for %%V in (7 8 9 10 11 12 13 14 15 16 17) do (
    reg add "HKEY_CURRENT_USER\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 0 /f >nul 2>&1
    if !errorlevel! equ 0 (
        echo   [OK] Disabled PlayerDebugMode for CSXS.%%V
        set /a SUCCESS_COUNT+=1
    )
)

echo.
echo =======================================================
echo   PlayerDebugMode successfully DISABLED.
echo   CEP extensions will now require valid signatures.
echo =======================================================
echo.
pause
