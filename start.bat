@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PORT=8000"
set "URL=http://localhost:%PORT%/index.html"

where python >nul 2>&1
if errorlevel 1 (
    echo [错误] 未找到 python，请先安装 Python 并勾选 "Add python.exe to PATH"
    pause
    exit /b 1
)

netstat -ano | findstr ":%PORT%" | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
    echo 正在后台启动服务器（最小化窗口）...
    start "kebiao-server" /min python -m http.server %PORT%
    timeout /t 1 /nobreak >nul
) else (
    echo 端口 %PORT% 已有服务，直接复用
)

set "EDGE="
where msedge >nul 2>&1 && set "EDGE=msedge"
if not defined EDGE if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if defined EDGE (
    start "" "%EDGE%" "%URL%"
) else (
    start "" "%URL%"
)
echo 已打开 %URL%
