$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "未找到 Node.js，请先安装 Node.js 20 或更高版本。" -ForegroundColor Red
  exit 1
}

if (-not (Test-Path "node_modules")) {
  Write-Host "首次运行，正在安装依赖…" -ForegroundColor Cyan
  npm install
}

if (-not (Test-Path "dist\index.html")) {
  Write-Host "正在构建前端…" -ForegroundColor Cyan
  npm run build
}

Write-Host ""
Write-Host "启动 AI 学习工作台…" -ForegroundColor Green
Write-Host "关闭此窗口即停止服务。" -ForegroundColor DarkGray
Write-Host ""
node server/index.js
