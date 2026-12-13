@echo off
chcp 65001 >nul
title 联邦真空 197X · 本地离线完整版启动器
cd /d "%~dp0"

echo ============================================================
echo   联邦真空 197X · 本地服务端 + Breeze TTS 2.0 一键启动器
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 18+ (https://nodejs.org/)
  pause
  exit /b 1
)

set "BREEZE_EXE="
for /r "%~dp0tts\breeze" %%F in (breeze-server.exe) do (
  if exist "%%F" set "BREEZE_EXE=%%F"
)
set "BREEZE_GGUF="
for /r "%~dp0tts\breeze" %%G in (*.gguf) do (
  if exist "%%G" set "BREEZE_GGUF=%%G"
)

if defined BREEZE_EXE (
  if defined BREEZE_GGUF (
    echo [语音引擎] 检测到安装包内置 Breeze TTS 2.0，正在后台拉起 8080 端口...
    start "Breeze TTS 2.0 (127.0.0.1:8080)" /min "%BREEZE_EXE%" "%BREEZE_GGUF%" --port 8080 --webui
    timeout /t 2 /nobreak >nul
  ) else (
    echo [提示] 未在 tts\breeze\ 检测到 GGUF 权重，将自动使用备选语音引擎。
    echo        如需离线 Breeze 2.0 配音，请运行 powershell -File tts\setup-breeze-tts.ps1
  )
) else (
  echo [提示] 未载入 Breeze TTS 2.0 引擎，将自动使用备选语音引擎。
  echo        如需载入离线 Breeze 2.0，请运行 powershell -File tts\setup-breeze-tts.ps1
)

echo [游戏本体] 正在启动本地服务端 http://127.0.0.1:19773/ ...
echo （关闭此黑色窗口将退出本地游戏服务端）
echo.
node server.cjs --open
pause
