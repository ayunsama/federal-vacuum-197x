# 联邦真空 197X · 本地 Breeze TTS 2.0 一键安装脚本（HoppouAI 官方 C++/Vulkan + GGUF）
# 运行后会将 Windows x64 Vulkan 版 breeze-server.exe (约 70MB) 与单文件 GGUF 权重载入本项目 tts/breeze/ 目录。
param(
  [ValidateSet('q4_k', 'q4_k-dd2', 'q6_k', 'q8_0')]
  [string]$Quant = 'q4_k',
  [switch]$BinaryOnly
)

$ErrorActionPreference = 'Stop'
$dst = Join-Path $PSScriptRoot 'breeze'
New-Item -ItemType Directory -Path $dst -Force | Out-Null

$zipUrl = 'https://github.com/HoppouAI/Breeze-TTS-2.cpp/releases/download/v0.1.7/breeze-tts-2-v0.1.7-windows-x64-vulkan.zip'
$zipPath = Join-Path $dst 'breeze-tts-2-win64-vulkan.zip'
$serverExe = Get-ChildItem -Path $dst -Recurse -Filter 'breeze-server.exe' -ErrorAction SilentlyContinue | Select-Object -First 1

if (-not $serverExe) {
  Write-Host '[1/2] 正在下载 Breeze-TTS-2.cpp v0.1.7 (Windows x64 Vulkan, 69.6 MB)...'
  curl.exe -L --retry 3 -o $zipPath $zipUrl
  if ($LASTEXITCODE -ne 0) { throw "引擎下载失败：$zipUrl" }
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
  $ggufUrl = "https://huggingface.co/HoppouAI/Breeze-TTS-2.cpp/resolve/main/$ggufName"
  if (-not (Test-Path -LiteralPath $ggufPath) -or (Get-Item -LiteralPath $ggufPath).Length -lt 1GB) {
    Write-Host "[2/2] 正在下载官方单文件 GGUF 权重 $ggufName（支持断点续传）..."
    Write-Host "      URL: $ggufUrl"
    curl.exe -L -C - --retry 5 -o $ggufPath $ggufUrl
    if ($LASTEXITCODE -ne 0) {
      throw "下载模型失败，可手动下载 $ggufUrl 并放入 $dst"
    }
    Write-Host ("[OK] 模型已就位：" + $ggufPath + " (" + [math]::Round((Get-Item -LiteralPath $ggufPath).Length/1MB, 1) + " MB)")
  } else {
    Write-Host ("[2/2] 已检测到本地模型：" + $ggufPath + " (" + [math]::Round((Get-Item -LiteralPath $ggufPath).Length/1MB, 1) + " MB)")
  }
}

Write-Host ''
Write-Host 'Breeze TTS 2.0 已载入本地安装包！'
Write-Host '可直接双击根目录「一键启动联邦真空197X.bat」同时拉起配音服务与游戏本体。'
