#!/usr/bin/env bash
# 停止由 start.sh 启动的后台服务器
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR" || exit 1
if [ -f .kb-server.pid ]; then
  kill "$(cat .kb-server.pid)" 2>/dev/null && echo "服务器已停止"
  rm -f .kb-server.pid
fi
pkill -f "http.server 8000" 2>/dev/null || true
echo "完成"
