param(
  [switch]$Stop
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$dataDir = Join-Path $PSScriptRoot "data"
$pidFile = Join-Path $dataDir "tunnel.pid"
$outFile = Join-Path $dataDir "tunnel.log"
$errFile = Join-Path $dataDir "tunnel.err.log"
$urlFile = Join-Path $dataDir "tunnel-url.txt"

function Stop-Tunnel {
  if (-not (Test-Path $pidFile)) {
    Write-Host "没有正在运行的公网隧道。" -ForegroundColor DarkGray
    return
  }
  $tunnelPid = (Get-Content $pidFile -Raw).Trim()
  if ($tunnelPid -match "^\d+$") {
    Stop-Process -Id ([int]$tunnelPid) -Force -ErrorAction SilentlyContinue
  }
  Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
  Remove-Item $urlFile -Force -ErrorAction SilentlyContinue
  Write-Host "公网隧道已停止。" -ForegroundColor Green
}

if ($Stop) {
  Stop-Tunnel
  exit 0
}

if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
  Write-Host "未找到 ssh。请安装 Windows OpenSSH Client 后重试。" -ForegroundColor Red
  exit 1
}

try {
  $health = Invoke-RestMethod "http://127.0.0.1:3000/api/health" -TimeoutSec 5
  if (-not $health.ok) { throw "health check failed" }
} catch {
  Write-Host "本地服务未运行。请先双击 start-ai-learning.cmd 启动。" -ForegroundColor Red
  exit 1
}

if (Test-Path $pidFile) {
  $existing = (Get-Content $pidFile -Raw).Trim()
  if ($existing -match "^\d+$" -and (Get-Process -Id ([int]$existing) -ErrorAction SilentlyContinue)) {
    Write-Host "公网隧道已在运行（PID $existing）。" -ForegroundColor Yellow
    if (Test-Path $urlFile) {
      $savedUrl = (Get-Content $urlFile -Raw).Trim()
      Write-Host "地址: $savedUrl" -ForegroundColor Cyan
    }
    exit 0
  }
}

New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
Remove-Item $outFile, $errFile -Force -ErrorAction SilentlyContinue

$process = Start-Process -FilePath "ssh.exe" `
  -ArgumentList "-T", "-o", "StrictHostKeyChecking=accept-new", "-o", "ServerAliveInterval=30", "-o", "ServerAliveCountMax=3", "-R", "80:127.0.0.1:3000", "nokey@localhost.run" `
  -RedirectStandardOutput $outFile `
  -RedirectStandardError $errFile `
  -WindowStyle Hidden `
  -PassThru

$process.Id | Set-Content $pidFile -Encoding ascii

$url = $null
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $outFile) {
    $match = Select-String -Path $outFile -Pattern "https://[a-z0-9]+\.app\.lhr\.life" | Select-Object -First 1
    if ($match) {
      $url = $match.Matches[0].Value
      break
    }
  }
  if ($process.HasExited) { break }
}

if (-not $url) {
  Write-Host "隧道启动失败，请查看 data\tunnel.log 和 data\tunnel.err.log。" -ForegroundColor Red
  Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
  Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
  exit 1
}

$url | Set-Content $urlFile -Encoding ascii
Write-Host ""
Write-Host "公网 HTTPS 地址: $url" -ForegroundColor Green
Write-Host "手机与电脑均可打开；重启隧道后地址会变化。" -ForegroundColor DarkGray
Write-Host "停止隧道: .\start-public-tunnel.ps1 -Stop" -ForegroundColor DarkGray
