#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "未找到 Node.js，请先安装 Node.js 20 或更高版本。" >&2
  exit 1
fi

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "已根据 .env.example 自动创建本地 .env 配置文件。"
fi

if [ ! -d "node_modules" ]; then
  echo "首次运行，正在安装依赖…"
  npm install
fi

if [ ! -f "dist/index.html" ]; then
  echo "正在构建前端生产资源…"
  npm run build
fi

echo ""
echo "启动 AI 学习工作台（Ctrl+C 停止服务）…"
exec node server/index.js
