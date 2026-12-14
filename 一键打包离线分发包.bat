@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$s = Get-ChildItem -LiteralPath (Get-Location).Path -Filter *.ps1 | Select-Object -First 1; if (-not $s) { Write-Error 'Pack script not found'; exit 1 }; & $s.FullName"
echo.
pause
