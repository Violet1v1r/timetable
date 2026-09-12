// parse.js - 解析 timetable.html -> schedule-data.json
const fs = require('fs');
const html = fs.readFileSync('timetable.html', 'utf8');
const CAMPUSES = ['东校区', '西校区'];
const cellRe = /<td[^>]*\bid="([C-I])(\d+)-0-7304"[^>]*showashtml="true"[^>]*>([\s\S]*?)<\/td>/g;
const items = [];
let m;
while ((m = cellRe.exec(html)) !== null) {
  const content = m[3];
  const chunks = content.split(/<br\s*\/?>\s*<br\s*\/?>/);
  for (const chunk of chunks) {
    if (!chunk.trim()) continue;
    const parts = chunk.split(/<br\s*\/?>/);
    const nameLine = parts[0].trim();
    let spanLine = parts.slice(1).join('').replace(/<[^>]*>/g, '').replace(/,+$/, '').trim();
    const nm = nameLine.match(/^([A-Za-z0-9]+)-(.+?)\[([^\]]*)\]$/);
    if (!nm) { console.error('NAME FAIL: ' + nameLine); continue; }
    const sm = spanLine.match(/^(.+),星期(\d),第(\d+)节-第(\d+)节(.*)$/);
    if (!sm) { console.error('SPAN FAIL: ' + spanLine); continue; }
    const weeksText = sm[1];
    const day = parseInt(sm[2], 10) - 1;
    const s1 = parseInt(sm[3], 10);
    const s2 = parseInt(sm[4], 10);
    const locRaw = sm[5].trim();
    const weeks = [];
    for (const part of weeksText.split(',')) {
      const t = part.replace('周', '');
      if (t.indexOf('-') >= 0) {
        const seg = t.split('-').map(Number);
        for (let w = seg[0]; w <= seg[1]; w++) weeks.push(w);
      } else {
        weeks.push(parseInt(t, 10));
      }
    }
    let online = false, campus = null, location = null;
    if (locRaw.indexOf('线上教学') === 0) {
      online = true;
      campus = locRaw.split('-')[1] || null;
    } else if (locRaw === '无') {
      location = null;
    } else {
      const segs = locRaw.split('-');
      if (CAMPUSES.indexOf(segs[0]) >= 0) {
        campus = segs[0];
        location = segs.slice(1).join('-');
      } else {
        location = locRaw;
      }
    }
    items.push({ code: nm[1], name: nm[2].trim(), classId: nm[3], day, sessions: [s1, s2], weeks, online, campus, location });
  }
}
const merged = [];
for (const it of items) {
  const key = it.name + '|' + it.classId + '|' + it.day + '|' + it.sessions.join('-') + '|' + it.online + '|' + (it.campus || '') + '|' + (it.location || '');
  const found = merged.find(function (x) { return x.key === key; });
  if (found) {
    const set = {};
    found.weeks.forEach(function (w) { set[w] = 1; });
    it.weeks.forEach(function (w) { set[w] = 1; });
    found.weeks = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  } else {
    merged.push(Object.assign({ key: key }, it));
  }
}
merged.forEach(function (x) { delete x.key; });
let maxWeek = 0;
merged.forEach(function (c) { c.weeks.forEach(function (w) { if (w > maxWeek) maxWeek = w; }); });
// 学期与学生信息从 timetable.html 中解析，避免在代码里硬编码个人信息
const bodyText = html.replace(/<[^>]*>/g, '');
const termMatch = bodyText.match(/20\d{2}\s*-\s*20\d{2}\s*学年第\s*\d+\s*学期/);
const stuMatch = bodyText.match(/学生\s*[:：]\s*([^\s　]+)/);
const out = { term: termMatch ? termMatch[0].replace(/\s+/g, '') : '未知学期', student: stuMatch ? stuMatch[1] : '未知', termStart: '2026-09-07', maxWeek: maxWeek, courses: merged };
fs.writeFileSync('schedule-data.json', JSON.stringify(out, null, 2), 'utf8');
console.log('entries=' + merged.length + ' maxWeek=' + maxWeek);