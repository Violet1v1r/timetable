# 我的课程表（kebiao）

零依赖的单文件课程表应用：导入 WPS 导出的课表 HTML，自动生成「今日课表」和「整周课表」视图，实时显示正在上课/课间状态。无需构建、无需后端，双击即用。

## ✨ 功能

- 📅 **今日课表**：按天浏览（按钮或键盘 ←/→），自动高亮「正在上课」课程与剩余时间、进度条
- 🗓 **整周课表**：7 天 × 12 节网格视图，周次下拉切换，周末/今天着色
- ⏰ **实时状态**：上课中 / 课间倒计时 / 当天课程结束，每 30 秒自动刷新
- 📦 **数据导入**：http(s) 访问时自动加载同目录 `timetable.html`；本地 `file://` 打开时手动选择文件，一次导入后缓存到浏览器本地
- ⚙️ **时间设置**：每节时长、上午/下午/晚上第一节开始时间、开学日期（第 1 周周一），保存于浏览器本地
- 📍 **地点解析**：支持「校区-楼-教室」前缀、"线上教学"、"无" 等 WPS 导出格式
- 🎨 零依赖：单个 `index.html` 内嵌全部 CSS/JS，无 CDN、无网络请求（仅同源加载数据文件）

## 🚀 快速开始

### 方式一：本地文件（最简单）

1. 将 `index.html` 和 `timetable.html` 放在同一目录
2. 用浏览器直接打开 `index.html`
3. 点击右上角「📥」选择 `timetable.html`，之后数据会保存在浏览器本地，无需重复导入

### 方式二：本地 HTTP 服务器（手机/局域网）

`file://` 下浏览器不允许页面自动读取同目录文件，通过 http(s) 访问会自动加载 `timetable.html`：

```bash
# 在包含 index.html 和 timetable.html 的目录里启动
python -m http.server 8000
```

然后用浏览器打开 `http://localhost:8000/index.html`（局域网设备访问用 `http://<IP>:8000/index.html`）。注意：`python -m http.server` 的根路径 `/` 只会显示文件列表，不会自动跳转，请打开 `index.html`。

### 方式三：静态托管

把 `index.html` 与 `timetable.html` 一起部署到 GitHub Pages / Cloudflare Pages 等任意静态托管，访问即可自动加载数据。

### 方式四：一键启动（服务器 + 浏览器自动打开）

不想每次手动敲命令、手动输网址？项目提供了一键脚本：

**Android / Termux（手机即服务器）**

```bash
# 首次使用先安装依赖
pkg install python termux-api
# 以后每次只需一行：
bash start.sh
```

脚本会自动：在项目目录后台启动 `http.server 8000`（端口已被占用则直接复用）→ 自动在浏览器打开 `http://localhost:8000/index.html`。关闭服务用 `bash stop.sh`。

> 提示：安装 Termux:Widget 后把 `start.sh` 放进 `~/.shortcuts/`，即可在手机桌面放一个**一键启动小组件**，点一下就用。Termux 退出后后台服务器会随之停止；如需常驻可自行在脚本里加 `termux-wake-lock`。

**Windows（双击即用）**

双击 `start.bat`：自动检测 8000 端口是否已有服务 → 没有则最小化窗口启动服务器 → 用 Edge 打开课表页面（无 Edge 时用默认浏览器）。

## 📥 数据来源与格式

`timetable.html` 是 WPS 导出的课程表 HTML（导出后通常是一张表格）。页面在运行时解析其中的课程单元格，格式形如：

```text
课程代码-课程名[班级]
1-16周,星期1,第1节-第2节东校区-第一教学楼-A101
```

- 周次支持 `1-16周`、`10周`、`2周,9周` 混排
- 地点支持 `校区-楼-教室`、`线上教学-校区`、`无` 三种形式
- 同一课程分多段周次会自动合并（如 `1-8周` + `9-14周` → `1-14周`）

仓库中的 `timetable.html` 是**虚构的示例模板**（示例学生、demo 课程代码、东/西校区），可直接替换为你自己的 WPS 导出文件体验完整效果。

## 🔧 自定义

| 配置项 | 位置 | 说明 |
|---|---|---|
| 开学日期（第 1 周周一） | 页面右上角 ⚙️，或 `index.html` 中 `DEFAULT_SET.start` | 默认 `2026-09-07` |
| 每节时长 / 各时段开始时间 | 页面右上角 ⚙️，或 `DEFAULT_SET` | 默认 45 分钟，上午 08:00 / 下午 13:30 / 晚上 18:20 |
| 校区列表 | `index.html` 与 `parse.js` 中的 `CAMPUSES` | 用于识别「校区-楼-教室」前缀，按学校实际情况修改 |

## 🗂 项目结构

```text
index.html          单文件应用（内嵌 CSS/JS，运行时解析课表）
timetable.html      WPS 导出格式的课表数据（仓库内为虚构示例模板）
parse.js            离线解析脚本：timetable.html -> schedule-data.json
schedule-data.json  由 parse.js 生成的解析结果（供回归测试对照）
test-parse.js       回归测试：内嵌解析器 × schedule-data.json 一致性
start.sh / start.bat  一键启动脚本（Termux 安卓 / Windows）
stop.sh               停止 Termux 后台服务器
LICENSE             MIT 许可证
```

## 🧪 测试

```bash
node test-parse.js   # 运行回归测试（20 项断言）
node parse.js        # 修改 timetable.html 后重新生成 schedule-data.json
```

## 🔒 隐私

- 所有数据仅在浏览器本地处理：课表数据与设置保存在 `localStorage`，不向任何服务器上传
- 页面不包含任何统计、埋点、CDN 或第三方脚本
- 页面通过 http(s) 访问时仅会向**同源**请求 `timetable.html`，不会访问其他地址
- **开源前请注意**：真实课表包含姓名、学号/课程号与行踪等个人信息，提交到公开仓库前请替换为示例模板（本仓库已做处理）

## 📄 License

[MIT](./LICENSE) © 2026 Violet1v1r
