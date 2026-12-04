'use strict';

const DAY_MS = 86_400_000;
const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const MAX_TIMETABLE_LENGTH = 500_000;

function today() {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function isoDate(date) {
    return date.toISOString().slice(0, 10);
}

function parseDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.getTime()) || isoDate(date) !== value ? null : date;
}

function dayOfWeek(date) {
    return date.getUTCDay() || 7;
}

function addDays(date, count) {
    return new Date(date.getTime() + count * DAY_MS);
}

function monday(date) {
    return addDays(date, 1 - dayOfWeek(date));
}

function teachingWeek(firstMonday, date) {
    return Math.floor((date - firstMonday) / (7 * DAY_MS)) + 1;
}

function matchesWeek(course, week) {
    return course.weeks.some(([first, last]) => week >= first && week <= last);
}

function classTime(schedule, course) {
    return `${schedule.periods[course.first - 1].start}–${schedule.periods[course.last - 1].end}`;
}

function directText(element) {
    return Array.from(element.childNodes)
        .filter(node => node.nodeType === Node.TEXT_NODE)
        .map(node => node.textContent).join('').trim();
}

function parseTimetable(html) {
    if (!html.trim()) throw new Error('课表文件为空。');
    if (html.length > MAX_TIMETABLE_LENGTH) throw new Error('课表文件太大，请检查文件内容。');

    // Template contents stay inert. Only extracted text is displayed by the app.
    const template = document.createElement('template');
    template.innerHTML = html;
    const table = template.content.firstElementChild;
    if (template.content.children.length !== 1 || !table || table.tagName !== 'TBODY') {
        throw new Error('课表格式有误。文件应包含模板中从 <tbody> 到 </tbody> 的完整片段。');
    }

    const rows = Array.from(table.rows);
    const header = rows.shift();
    if (!header || header.cells.length !== 8 || header.cells[0].textContent.trim() !== '节次/星期'
            || WEEKDAYS.some((day, index) => header.cells[index + 1].dataset.week !== String(index + 1)
                || header.cells[index + 1].textContent.trim() !== `星期${day}`)) {
        throw new Error('未找到模板中的节次和星期表头。');
    }

    const periods = rows.map((row, index) => {
        const cell = row.cells[0];
        const unit = index + 1;
        const time = cell && cell.textContent.trim().match(/^第\s*(\d+)\s*节\s*([0-2]\d:[0-5]\d)\s*-\s*([0-2]\d:[0-5]\d)$/);
        if (!time || Number(cell.dataset.unit) !== unit || Number(time[1]) !== unit
                || time[2] >= time[3] || time[3] >= '24:00') {
            throw new Error(`第 ${unit} 节的时间格式有误。`);
        }
        return { start: time[2], end: time[3] };
    });
    if (!periods.length) throw new Error('未找到任何节次时间。');

    const items = Array.from(table.querySelectorAll('.mtt_arrange_item'));
    if (!items.length) throw new Error('未找到任何课程安排。');

    let lastWeek = 0;
    const courses = items.map((item, index) => {
        const cell = item.closest('td[data-role="item"]');
        const nameElement = item.querySelector('.mtt_item_kcmc');
        const name = nameElement && directText(nameElement);
        const teacher = item.querySelector('.mtt_item_jxbmc');
        const room = item.querySelector('.mtt_item_room');
        const parts = room && directText(room).match(/^(.+?)[,，]\s*星期\s*([1-7])\s*[,，]\s*第\s*(\d+)\s*节(?:\s*-\s*第\s*(\d+)\s*节)?\s*[,，]\s*(.*)$/s);
        const error = () => new Error(`第 ${index + 1} 条安排${name ? `「${name}」` : ''}的格式有误。`);
        if (!cell || !name || !teacher || !parts) throw error();

        const [, weekLabel, dayText, firstText, lastText, location] = parts;
        const day = Number(dayText);
        const first = Number(firstText);
        // The template's data-end-unit can repeat the start even for a four-period class.
        const last = Number(lastText || firstText);
        if (day !== Number(cell.dataset.week) || first !== Number(cell.dataset.beginUnit)
                || first < 1 || last < first || last > periods.length) throw error();

        const weeks = weekLabel.split(/[,，]/).map(value => {
            const range = value.trim().match(/^(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s*周?$/);
            if (!range) throw error();
            const firstWeek = Number(range[1]);
            const endWeek = Number(range[2] || range[1]);
            if (firstWeek < 1 || endWeek < firstWeek) throw error();
            lastWeek = Math.max(lastWeek, endWeek);
            return [firstWeek, endWeek];
        });
        return { name, teacher: teacher.textContent.trim(), location: location.trim(), day, first, last, weeks, weekLabel };
    });
    courses.sort((left, right) => left.day - right.day || left.first - right.first);
    return { periods, courses, lastWeek };
}
