# 一键生成纯净可分发的《联邦真空 197X》本地离线安装包（含内置 Breeze TTS 2.0 + 自定义声源目录）
param(
  [string]$OutDir = '',
  [switch]$MakeZip
)

$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
if (-not $OutDir) { $OutDir = Join-Path (Split-Path -Parent $src) '联邦真空197X-本地完整离线包' }

if (Test-Path -LiteralPath $OutDir) { Remove-Item -LiteralPath $OutDir -Recurse -Force }
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

$copyItems = @(
  'server.cjs',
  'tts-service.cjs',
  '一键启动联邦真空197X.bat',
  'data',
  'public',
  'tts'
)
foreach ($item in $copyItems) {
  $p = Join-Path $src $item
  if (Test-Path -LiteralPath $p) {
    Copy-Item -Path $p -Destination $OutDir -Recurse -Force
  }
}
$builtExe = Join-Path $src 'dist-exe\联邦真空197X.exe'
if (Test-Path -LiteralPath $builtExe) {
  Copy-Item -LiteralPath $builtExe -Destination (Join-Path $OutDir '联邦真空197X.exe') -Force
  Write-Host '[OK] 已打包单文件 联邦真空197X.exe（免装 Node.js，双击自动识别同级 tts\breeze\ 并拉起配音）'
}

$totalMB = [math]::Round(((Get-ChildItem -Path $OutDir -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB), 1)
Write-Host ("[OK] 本地离线安装包已生成：" + $OutDir + "（总计 " + $totalMB + " MB）")
Write-Host '     玩家解压后直接双击「一键启动联邦真空197X.bat」即可离线游玩 + Breeze TTS 2.0 配音！'

if ($MakeZip) {
  $zipOut = $OutDir + '.zip'
  if (Test-Path -LiteralPath $zipOut) { Remove-Item -LiteralPath $zipOut -Force }
  Write-Host ('正在压缩为 ZIP 分发包（若含 2.4GB 模型需 1~2 分钟）：' + $zipOut)
  Compress-Archive -Path (Join-Path $OutDir '*') -DestinationPath $zipOut -CompressionLevel Optimal
  Write-Host ('[OK] ZIP 打包完成：' + $zipOut)
}
