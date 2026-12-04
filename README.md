# 安卓课程表

一个离线课程表应用，支持 Android 8.0 及以上。日课表显示课程名、教师、地点和时间，周课表同屏显示七天，点课程可查看详情，点星期标题可查看当天课表。两个视图分别提供「今天」和「本周」快捷按钮，也可以选日期或前后翻页。

## 安装和导入

1. 将 [timetable.apk](timetable.apk) 传到安卓手机并安装。
2. 打开应用，点「导入课表」再点「选择 HTML 文件」，选中 `.html` 或 `.htm` 文件。文件内容应为从 `<tbody>` 到 `</tbody>` 的完整课表片段，首次试用可直接选择 [假课表模板](timetable.example.html)。
3. 选择第 1 周的周一。使用假课表时可以选择 `2026-09-07`，然后查看当天的课表。
4. 点「预览课表」，核对日期和课程安排后点「确认导入」。再次导入并确认会替换已保存的课表。

应用按学期起始日换算教学周，显示当周的课程和地点。每节课的开始和结束时间取自 HTML，连堂按第一节开始到最后一节结束显示。课表保存在当前手机上。自己的课表可以在项目根目录保存为 `timetable.html`，该文件已加入 Git 忽略列表。

## 构建

准备 JDK 17、Android SDK Platform 36 和 Build Tools 36.0.0。在 Android Studio 中打开项目根目录，或设置 `ANDROID_HOME` 后在项目根目录执行以下命令。

```powershell
.\gradlew.bat :app:assembleDebug :app:lintDebug
```

macOS 和 Linux 使用 `./gradlew :app:assembleDebug :app:lintDebug`。构建产物位于 `app/build/outputs/apk/debug/app-debug.apk`。

## 浏览器自检

在项目根目录启动本地服务器。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

打开 [浏览器自检页面](http://127.0.0.1:8000/tests/check.html)。页面使用假课表模板检查导入、日周切换、换教室、连堂时间及失败重导时保留旧课表，全部通过时显示 `PASS`。
