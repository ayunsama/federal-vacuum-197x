@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ====================================================
echo   正在生成《联邦真空 197X》免安装离线分发包...
echo ====================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0打包本地离线安装包.ps1"
echo.
pause
