# 一键启动项目本地包内的 Breeze TTS 2.0 语音服务端（默认监听 127.0.0.1:8080）
param(
  [int]$Port = 8080,
  [switch]$Cpu
)

$ErrorActionPreference = 'Stop'
$breezeDir = Join-Path $PSScriptRoot 'breeze'
$exe = Get-ChildItem -Path $breezeDir -Recurse -Filter 'breeze-server.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
$gguf = Get-ChildItem -Path $breezeDir -Recurse -Filter '*.gguf' -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike '*mmproj*' } | Select-Object -First 1

if (-not $exe) {
  Write-Error '未找到 tts\breeze\breeze-server.exe，请先运行 .\tts\setup-breeze-tts.ps1 下载安装。'
  exit 1
}
if (-not $gguf) {
  Write-Error '未找到 tts\breeze\*.gguf 模型权重，请先运行 .\tts\setup-breeze-tts.ps1 或将 Breeze-TTS-2 GGUF 放入 tts\breeze\。'
  exit 1
}

$argsList = @($gguf.FullName, '--port', "$Port", '--webui')
if ($Cpu) { $argsList += '--cpu' }
Write-Host ("正在启动 Breeze TTS 2.0：" + $exe.Name + " " + ($argsList -join ' '))
Write-Host ("本地 API 地址：http://127.0.0.1:$Port/v1/audio/speech")
& $exe.FullName @argsList
