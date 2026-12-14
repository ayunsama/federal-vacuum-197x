# 一键生成纯净可分发的《联邦真空 197X》免安装离线分发包（单文件 EXE + 内置 Breeze TTS 2.0 离线语音）
param(
  [string]$OutDir = '',
  [switch]$MakeZip
)

$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
if (-not $OutDir) { $OutDir = Join-Path (Split-Path -Parent $src) '联邦真空197X-本地完整离线包' }

$builtExe = Join-Path $src 'dist-exe\联邦真空197X.exe'
if (-not (Test-Path -LiteralPath $builtExe)) {
  Write-Host '[1/3] 未找到 dist-exe\联邦真空197X.exe，正在自动编译单文件 EXE...'
  Set-Location -LiteralPath $src
  node build-exe.mjs
  if ($LASTEXITCODE -ne 0) { throw '编译单文件 EXE 失败' }
}

Write-Host ('[2/3] 正在生成纯净离线分发目录：' + $OutDir)
if (Test-Path -LiteralPath $OutDir) { Remove-Item -LiteralPath $OutDir -Recurse -Force }
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

Copy-Item -LiteralPath $builtExe -Destination (Join-Path $OutDir '联邦真空197X.exe') -Force

# 仅拷贝离线语音引擎与自定义克隆声源目录（不暴露源码，解压即玩）
$ttsBreeze = Join-Path $src 'tts\breeze'
$ttsVoices = Join-Path $src 'tts\voices'
if (Test-Path -LiteralPath $ttsBreeze) {
  Write-Host '      正在复制离线语音引擎与模型（tts\breeze，约 2.5 GB，请稍候）...'
  New-Item -ItemType Directory -Path (Join-Path $OutDir 'tts') -Force | Out-Null
  Copy-Item -LiteralPath $ttsBreeze -Destination (Join-Path $OutDir 'tts\breeze') -Recurse -Force
}
if (Test-Path -LiteralPath $ttsVoices) {
  New-Item -ItemType Directory -Path (Join-Path $OutDir 'tts') -Force | Out-Null
  Copy-Item -LiteralPath $ttsVoices -Destination (Join-Path $OutDir 'tts\voices') -Recurse -Force
}

$readme = @"
《联邦真空 · 197X》本地免安装完整离线版 游玩说明
================================================

1. 启动游戏：
   直接双击「联邦真空197X.exe」即可自动打开浏览器开玩（免安装 Node.js）。
   游戏会自动识别同级 tts\breeze\ 目录并在后台静默拉起本地离线配音引擎；
   关闭游戏黑框窗口时会自动停止后台语音进程。

2. 模型与存档：
   - 存档与模型配置会自动保存在本目录的 saves\ 文件夹内；
   - 可先用「本地演示」免费体验，也可点击右上角「模型设置」填入任意 OpenAI 兼容 API（无网页跨域限制）。

3. 仅轻量分享（无需 2.5 GB 离线语音时）：
   只需单独把「联邦真空197X.exe」发给朋友即可直接游玩（自动改用免费在线 Edge 配音）。
"@
[System.IO.File]::WriteAllText((Join-Path $OutDir '游玩说明.txt'), $readme, [System.Text.UTF8Encoding]::new($true))

$totalMB = [math]::Round(((Get-ChildItem -Path $OutDir -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB), 1)
Write-Host ("[3/3] 打包完成：" + $OutDir + "（总计 " + $totalMB + " MB）")
Write-Host '      玩家解压后直接双击「联邦真空197X.exe」即可开玩！'

if ($MakeZip) {
  $zipOut = $OutDir + '.zip'
  if (Test-Path -LiteralPath $zipOut) { Remove-Item -LiteralPath $zipOut -Force }
  Write-Host ('正在压缩为 ZIP 分发包（含 2.4GB 模型约需 1~2 分钟）：' + $zipOut)
  Compress-Archive -Path (Join-Path $OutDir '*') -DestinationPath $zipOut -CompressionLevel Optimal
  Write-Host ('[OK] ZIP 打包完成：' + $zipOut)
}
Start-Process explorer.exe -ArgumentList ('"' + $OutDir + '"')
