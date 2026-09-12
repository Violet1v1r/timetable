// test-parse.js - 回归测试：校验 index.html 内嵌解析器与 schedule-data.json 的一致性
// 用法：node test-parse.js
const fs = require('fs');

let failures = 0;
function ok(cond, msg) {
  if (cond) { console.log('PASS: ' + msg); }
  else { failures++; console.error('FAIL: ' + msg); }
}

const html = fs.readFileSync('index.html', 'utf8');

// 1) 提取内联脚本并做语法检查
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
ok(!!scriptMatch, '找到内联脚本');
if (!scriptMatch) { process.exit(1); }
const fullScript = scriptMatch[1];
let syntaxOk = true;
try { new Function(fullScript); } catch (e) { syntaxOk = false; console.error('SYNTAX ERROR: ' + e.message); }
ok(syntaxOk, '内联脚本语法合法');

// 2) getElementById 目标齐全性检查
const usedIds = new Set();
const idRe = /getElementById\('([A-Za-z0-9]+)'\)/g;
let m1;
while ((m1 = idRe.exec(fullScript)) !== null) { usedIds.add(m1[1]); }
const definedIds = new Set();
const defRe = /id="([A-Za-z0-9]+)"/g;
let m2;
while ((m2 = defRe.exec(html)) !== null) { definedIds.add(m2[1]); }
let missing = [];
usedIds.forEach(function (x) { if (!definedIds.has(x)) { missing.push(x); } });
ok(missing.length === 0, '脚本引用的所有 id 均存在' + (missing.length ? '（缺失：' + missing.join(',') + '）' : ''));

// 3) 提取数据层代码块
const layerMatch = fullScript.match(/\/\* === 数据层：[\s\S]*?\*\/([\s\S]*?)\n  \/\* === 缓存与加载/);
ok(!!layerMatch, '找到数据层代码块');
if (!layerMatch) { process.exit(1); }
const layer = layerMatch[1];

// 4) 执行数据层（纯正则实现，无 DOM 依赖）
try { (0, eval)(layer); } catch (e) { console.error('EVAL ERROR: ' + e.stack); process.exit(1); }
ok(typeof parseTimetableHtml === 'function', 'parseTimetableHtml 已定义');

// 5) 单元测试：parseWeeks / parseLoc 边界情况
const g = globalThis;
ok(JSON.stringify(g.parseWeeks('1-14周')) === JSON.stringify([1,2,3,4,5,6,7,8,9,10,11,12,13,14]), 'parseWeeks 区间展开');
ok(JSON.stringify(g.parseWeeks('10周')) === JSON.stringify([10]), 'parseWeeks 单周');
ok(JSON.stringify(g.parseWeeks('2周,9周')) === JSON.stringify([2,9]), 'parseWeeks 逗号混排');
const loc1 = g.parseLoc('线上教学-东校区');
ok(loc1.online === true && loc1.campus === '东校区' && loc1.location === null, 'parseLoc 线上教学');
const loc2 = g.parseLoc('无');
ok(loc2.online === false && loc2.campus === null && loc2.location === null, 'parseLoc 无');
const loc3 = g.parseLoc('东校区-第一教学楼-A101');
ok(loc3.campus === '东校区' && loc3.location === '第一教学楼-A101', 'parseLoc 校区-楼-教室');
const loc4 = g.parseLoc('实验楼-401');
ok(loc4.campus === null && loc4.location === '实验楼-401', 'parseLoc 校区缺省');

// 6) 用真实 timetable.html 走真实解析器
const timetable = fs.readFileSync('timetable.html', 'utf8');
let parsed = null, parseErr = null;
try { parsed = g.parseTimetableHtml(timetable); } catch (e) { parseErr = e; }
ok(!parseErr, '解析 timetable.html 无异常' + (parseErr ? '：' + parseErr.message : ''));
if (parseErr) { process.exit(1); }

// 7) 与 schedule-data.json 逐条对照
const json = JSON.parse(fs.readFileSync('schedule-data.json', 'utf8'));
ok(parsed.courses.length === json.courses.length, '课程条目数一致：' + parsed.courses.length + ' vs ' + json.courses.length);
ok(parsed.term === json.term, '学期一致：' + parsed.term + ' vs ' + json.term);
ok(parsed.student === json.student, '学生一致：' + parsed.student + ' vs ' + json.student);
ok(parsed.maxWeek === json.maxWeek, 'maxWeek 一致：' + parsed.maxWeek + ' vs ' + json.maxWeek);

function canon(c) {
  return [c.code, c.name, c.classId, c.day, c.sessions.join('-'), c.weeks.join(','), c.online ? 1 : 0, c.campus || '', c.location || ''].join('|');
}
const a = json.courses.map(canon).sort();
const b = parsed.courses.map(canon).sort();
if (a.length === b.length) {
  let mismatch = -1;
  for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) { mismatch = i; break; } }
  ok(mismatch === -1, '全部课程字段逐条一致' + (mismatch >= 0 ? '（首个差异：\n  JSON: ' + a[mismatch] + '\n  解析: ' + b[mismatch] + '）' : ''));
}
const ks = parsed.courses.map(function (c) { return c.k; }).sort(function (x, y) { return x - y; });
ok(ks.length === parsed.courses.length && ks[0] === 0 && ks[ks.length - 1] === ks.length - 1, 'k 字段连续唯一（卡片点击定位用）');

// 8) 节次与星期分布抽查（与侦察结论对照）
const span4 = parsed.courses.filter(function (c) { return c.sessions[1] - c.sessions[0] === 3; });
ok(span4.length >= 2, '存在跨 4 节课程（第5-8节）：' + span4.length + ' 条');
const sat = parsed.courses.filter(function (c) { return c.day === 5; });
ok(sat.length >= 1, '周六（day=5）有课程：' + sat.length + ' 条');

console.log(failures === 0 ? 'ALL PASS' : failures + ' FAILURES');
process.exit(failures === 0 ? 0 : 1);
