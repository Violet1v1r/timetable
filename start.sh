#!/usr/bin/env bash
# 一键启动：后台拉起本地服务器，并自动在浏览器打开课表页面
# 适用：Termux（安卓）/ Linux / macOS
# 依赖：python；Termux 自动打开浏览器需 termux-api（pkg install termux-api）
set -u

PORT=8000
URL="http://localhost:${PORT}/index.html"
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR" || { echo "无法进入目录：$DIR"; exit 1; }

if ! command -v python >/dev/null 2>&1; then
  echo "未安装 Python。Termux 请先执行：pkg install python"
  exit 1
fi

# 端口已有服务则复用，否则后台启动
if python -c "import socket; import sys; sys.exit(0 if socket.socket().connect_ex(('127.0.0.1', ${PORT})) == 0 else 1)" 2>/dev/null; then
  echo "端口 ${PORT} 已有服务在运行，直接复用"
else
  python -m http.server "$PORT" >/dev/null 2>&1 &
  echo $! > .kb-server.pid
  sleep 1
  echo "服务器已启动：http://localhost:${PORT}"
fi

# 自动打开浏览器
if command -v termux-open-url >/dev/null 2>&1; then
  termux-open-url "$URL"
  echo "已在浏览器打开 $URL"
else
  echo "请手动在浏览器打开：$URL"
  echo "（Termux 如需自动打开，先执行 pkg install termux-api）"
fi
