# 联邦真空 197X · 本地 Breeze TTS 2.0 一键安装与打包脚本
# 运行后会将轻量级 Windows x64 Vulkan 版 Breeze-TTS-2.cpp (约 70MB) 与量化 GGUF 模型载入本项目 tts/breeze/ 目录，
# 整个项目文件夹打包分发给其他玩家时，即可直接免 Python 离线配音。
param(
  [ValidateSet('Q4_0', 'Q4_MIXED', 'Q8_0')]
  [string]$Quant = 'Q4_MIXED',
  [switch]$BinaryOnly
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dst = Join-Path $PSScriptRoot 'breeze'
New-Item -ItemType Directory -Path $dst -Force | Out-Null

$zipUrl = 'https://github.com/HoppouAI/Breeze-TTS-2.cpp/releases/download/v0.1.7/breeze-tts-2-v0.1.7-windows-x64-vulkan.zip'
$zipPath = Join-Path $dst 'breeze-tts-2-win64-vulkan.zip'
$serverExe = Get-ChildItem -Path $dst -Recurse -Filter 'breeze-server.exe' -ErrorAction SilentlyContinue | Select-Object -First 1

if (-not $serverExe) {
  Write-Host '[1/2] 正在下载 Breeze-TTS-2.cpp v0.1.7 (Windows x64 Vulkan, ~70MB)...'
  Invoke-WebRequest -Uri $zipUrl -OutFile $zipPath -UseBasicParsing
  Expand-Archive -Path $zipPath -DestinationPath $dst -Force
  Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  $serverExe = Get-ChildItem -Path $dst -Recurse -Filter 'breeze-server.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $serverExe) { throw '解压后未找到 breeze-server.exe' }
  Write-Host ('[OK] 引擎就绪：' + $serverExe.FullName)
} else {
  Write-Host ('[1/2] 已检测到本地引擎：' + $serverExe.FullName)
}

if (-not $BinaryOnly) {
  $ggufName = "breeze-tts-2-$Quant.gguf"
  $ggufPath = Join-Path $dst $ggufName
  $ggufUrl = "https://huggingface.co/EvoAwaken-Workshop/Breeze-TTS-2-gguf/resolve/main/$ggufName"
  if (-not (Test-Path -LiteralPath $ggufPath)) {
    Write-Host "[2/2] 正在下载量化模型 $ggufName（支持断点续传，来自 Hugging Face）..."
    Write-Host "      URL: $ggufUrl"
    curl.exe -L -C - --retry 3 -o $ggufPath $ggufUrl
    if ($LASTEXITCODE -ne 0) {
      throw "下载模型失败，可手动下载 $ggufUrl 并放入 $dst"
    }
    Write-Host "[OK] 模型已就位：$ggufPath"
  } else {
    Write-Host "[2/2] 已检测到本地模型：$ggufPath"
  }
}

Write-Host ''
Write-Host '安装完成！现在运行 .\tts\start-breeze-tts.ps1 启动本地 Breeze TTS 2.0 语音服务（端口 8080）。'
Write-Host '（若想给特定角色定制克隆声源，请把 3~10 秒参考音频放入 tts\voices\<角色id>.wav 与同名 .txt 即可）'
