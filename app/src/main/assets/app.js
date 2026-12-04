'use strict';

const byId = id => document.getElementById(id);
const content = byId('schedule-content');
const dateInput = byId('browse-date');
const importForm = byId('import-form');
const preview = byId('import-preview');
const fileInput = byId('html-file');
const termInput = byId('first-monday');
const courseDialog = byId('course-dialog');
const storageKey = 'timetable';
let schedule = readSchedule();
let selected = today();
let mode = 'day';
let pendingImport = null;

function readSchedule() {
    try {
        const saved = window.TimetableStorage
            ? window.TimetableStorage.read() : localStorage.getItem(storageKey);
        return saved ? JSON.parse(saved) : null;
    } catch (_) {
        return null;
    }
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function shortDate(date) {
    return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

function dateRange(first, last) {
    const end = first.getUTCMonth() === last.getUTCMonth() && first.getUTCFullYear() === last.getUTCFullYear()
        ? `${last.getUTCDate()}日` : shortDate(last);
    return `${shortDate(first)}–${end}`;
}

function weekday(date) {
    return `星期${WEEKDAYS[dayOfWeek(date) - 1]}`;
}

function periodLabel(course) {
    return course.first === course.last ? `第 ${course.first} 节` : `第 ${course.first}–${course.last} 节`;
}

function courseTone(name) {
    let color = 0;
    for (const character of name) color = (color * 33 + character.codePointAt(0)) % 5;
    return `tone-${color}`;
}

function selectDate(date, view = mode) {
    selected = date;
    mode = view;
    render();
    window.scrollTo(0, 0);
}

function render() {
    byId('welcome').hidden = Boolean(schedule);
    byId('schedule').hidden = !schedule;
    if (!schedule) return;

    const dayMode = mode === 'day';
    const first = monday(selected);
    const last = addDays(first, 6);
    const week = teachingWeek(parseDate(schedule.firstMonday), selected);
    const inTerm = week > 0 && week <= schedule.lastWeek;
    byId('day-tab').setAttribute('aria-pressed', dayMode);
    byId('week-tab').setAttribute('aria-pressed', !dayMode);
    byId('week-label').textContent = inTerm ? `第 ${week} 教学周` : '学期外';
    byId('date-label').textContent = dayMode ? shortDate(selected) : dateRange(first, last);
    byId('date-subtitle').textContent = dayMode ? `${selected.getUTCFullYear()}年 · ${weekday(selected)}` : `${first.getUTCFullYear()}年`;
    byId('previous').setAttribute('aria-label', dayMode ? '上一天' : '上一周');
    byId('next').setAttribute('aria-label', dayMode ? '下一天' : '下一周');
    byId('jump').textContent = dayMode ? '今天' : '本周';
    dateInput.value = isoDate(selected);

    content.replaceChildren();
    if (!inTerm) {
        showEmpty('当前日期不在学期内', '点击上方日期可查看学期内的课表。');
        return;
    }
    const courses = schedule.courses.filter(course => matchesWeek(course, week));
    if (dayMode) {
        const daily = courses.filter(course => course.day === dayOfWeek(selected));
        if (daily.length) renderDay(daily);
        else showEmpty(isoDate(selected) === isoDate(today()) ? '今日无课' : '当天无课');
    } else {
        renderWeek(first, courses);
    }
}

function showEmpty(title, message) {
    const notice = element('section', undefined, 'empty');
    notice.append(element('h2', title));
    if (message) notice.append(element('p', message));
    content.append(notice);
}

function addDetails(list, fields) {
    list.replaceChildren();
    for (const [name, value] of fields) list.append(element('dt', name), element('dd', value || '未填写'));
}

function renderDay(courses) {
    const agenda = element('ul', undefined, 'agenda');
    for (const course of courses) {
        const [start, end] = classTime(schedule, course).split('–');
        const time = element('div', undefined, 'agenda-time');
        time.append(element('strong', start), element('span', end));
        time.setAttribute('aria-label', `${start} 至 ${end}`);

        const card = element('article', undefined, `agenda-card ${courseTone(course.name)}`);
        const details = element('dl', undefined, 'details');
        addDetails(details, [['地点', course.location], ['教师', course.teacher]]);
        card.append(element('span', periodLabel(course), 'period-label'), element('h2', course.name), details);

        const item = element('li');
        item.append(time, card);
        agenda.append(item);
    }
    content.append(agenda);
}

function renderWeek(first, courses) {
    const board = element('div', undefined, 'week-board');
    const headers = element('div', undefined, 'week-days');
    const grid = element('div', undefined, 'week-grid');
    const axis = element('div', undefined, 'period-axis');
    const currentDate = isoDate(today());
    headers.append(element('span', '节次', 'period-heading'));
    schedule.periods.forEach((period, index) => {
        const tick = element('div', String(index + 1), 'period-tick');
        tick.append(element('small', period.start));
        axis.append(tick);
    });
    grid.append(axis);

    WEEKDAYS.forEach((label, index) => {
        const date = addDays(first, index);
        const header = element('button', `周${label}`);
        header.type = 'button';
        header.append(element('small', `${date.getUTCMonth() + 1}/${date.getUTCDate()}`));
        header.setAttribute('aria-label', `查看${shortDate(date)}${weekday(date)}的日课表`);
        if (isoDate(date) === currentDate) {
            header.classList.add('today');
            header.setAttribute('aria-current', 'date');
        }
        header.onclick = () => selectDate(date, 'day');
        headers.append(header);

        const column = element('div', undefined, 'week-column');
        const laneEnds = [];
        for (const course of courses.filter(course => course.day === index + 1)) {
            const available = laneEnds.findIndex(end => end < course.first);
            const lane = available < 0 ? laneEnds.length : available;
            laneEnds[lane] = course.last;

            const button = element('button', undefined, `week-class ${courseTone(course.name)}`);
            button.type = 'button';
            if (course.first === course.last) button.classList.add('single');
            button.append(element('span', course.name.replace(/\s*\[[^\]]+\]$/, '')));
            button.setAttribute('aria-label', `${weekday(date)}，${periodLabel(course)}，${course.name}`);
            button.style.gridRow = `${course.first} / ${course.last + 1}`;
            button.style.gridColumn = String(lane + 1);
            button.onclick = () => showCourse(course, date);
            column.append(button);
        }
        column.style.setProperty('--periods', schedule.periods.length);
        column.style.setProperty('--lanes', Math.max(1, laneEnds.length));
        grid.append(column);
    });
    board.append(headers, grid);
    content.append(board);
}

function showCourse(course, date) {
    byId('course-title').textContent = course.name;
    addDetails(byId('course-details'), [
        ['上课日期', `${shortDate(date)} · ${weekday(date)}`],
        ['上课时间', `${classTime(schedule, course)} · ${periodLabel(course)}`],
        ['地点', course.location],
        ['教师', course.teacher],
    ]);
    courseDialog.showModal();
}

function showError(id, message = '') {
    const error = byId(id);
    error.textContent = message;
    error.hidden = !message;
}

function updateFileName() {
    const file = fileInput.files[0];
    byId('file-name').textContent = file ? file.name : '未选择文件';
}

function openImport() {
    pendingImport = null;
    importForm.reset();
    updateFileName();
    termInput.value = schedule ? schedule.firstMonday : isoDate(monday(today()));
    importForm.hidden = false;
    preview.hidden = true;
    showError('import-error');
    showError('save-error');
    byId('schedule-screen').hidden = true;
    byId('import-screen').hidden = false;
    window.scrollTo(0, 0);
    byId('import-title').focus();
}

function closeImport() {
    pendingImport = null;
    importForm.reset();
    byId('preview-courses').replaceChildren();
    byId('import-screen').hidden = true;
    byId('schedule-screen').hidden = false;
    byId('open-import').focus();
}

function editImport() {
    pendingImport = null;
    preview.hidden = true;
    importForm.hidden = false;
    byId('import-title').focus();
}

fileInput.addEventListener('change', () => {
    updateFileName();
    showError('import-error');
});

importForm.addEventListener('submit', async event => {
    event.preventDefault();
    showError('import-error');
    const file = fileInput.files[0];
    if (!file || !/\.html?$/i.test(file.name)) {
        showError('import-error', '请选择 .html 或 .htm 课表文件。');
        fileInput.focus();
        return;
    }
    if (file.size > MAX_TIMETABLE_LENGTH * 3 + 3) {
        showError('import-error', '课表文件太大，请检查文件内容。');
        return;
    }

    const startValue = termInput.value;
    const start = parseDate(startValue);
    if (!start || dayOfWeek(start) !== 1) {
        showError('import-error', '请选择一个周一作为第 1 周的开始日期。');
        termInput.focus();
        return;
    }

    const html = await file.text().catch(() => null);
    if (file !== fileInput.files[0] || startValue !== termInput.value || importForm.hidden) return;
    if (html === null) {
        showError('import-error', '无法读取文件，请重新选择。');
        return;
    }
    try {
        pendingImport = { ...parseTimetable(html), firstMonday: isoDate(start) };
    } catch (error) {
        showError('import-error', error.message);
        fileInput.focus();
        return;
    }

    const { courses, lastWeek } = pendingImport;
    const count = new Set(courses.map(course => course.name)).size;
    byId('preview-summary').textContent = `${count} 门课程 · ${courses.length} 条上课安排`;
    byId('preview-term').textContent = `${isoDate(start)} 至 ${isoDate(addDays(start, lastWeek * 7 - 1))} · 共 ${lastWeek} 周`;
    const items = courses.map(course => {
        const item = element('li');
        item.append(
            element('strong', course.name),
            element('span', `星期${WEEKDAYS[course.day - 1]} · ${classTime(pendingImport, course)} · ${course.weekLabel}`, 'hint'),
            element('span', `${course.teacher || '教师未填写'} · ${course.location || '地点未填写'}`, 'hint'),
        );
        return item;
    });
    byId('preview-courses').replaceChildren(...items);
    byId('replace-note').hidden = !schedule;
    showError('save-error');
    importForm.hidden = true;
    preview.hidden = false;
    byId('preview-title').focus();
});

byId('save-import').onclick = () => {
    if (!pendingImport) return;
    try {
        const data = JSON.stringify(pendingImport);
        if (window.TimetableStorage) {
            if (!window.TimetableStorage.save(data)) throw new Error('Save failed');
        } else {
            localStorage.setItem(storageKey, data);
        }
    } catch (_) {
        showError('save-error', '保存失败，请重试。原课表仍可查看。');
        return;
    }
    schedule = pendingImport;
    closeImport();
    selectDate(today(), 'day');
};

byId('open-import').onclick = openImport;
byId('close-import').onclick = closeImport;
byId('edit-import').onclick = editImport;
byId('day-tab').onclick = () => selectDate(selected, 'day');
byId('week-tab').onclick = () => selectDate(selected, 'week');
byId('previous').onclick = () => selectDate(addDays(selected, mode === 'day' ? -1 : -7));
byId('next').onclick = () => selectDate(addDays(selected, mode === 'day' ? 1 : 7));
byId('jump').onclick = () => selectDate(today());
dateInput.addEventListener('click', () => {
    if (dateInput.showPicker) dateInput.showPicker();
});
dateInput.addEventListener('change', () => {
    const date = parseDate(dateInput.value);
    if (date) selectDate(date);
    else dateInput.value = isoDate(selected);
});

window.closeOverlay = () => {
    if (courseDialog.open) courseDialog.close();
    else if (!preview.hidden) editImport();
    else if (!byId('import-screen').hidden) closeImport();
    else return false;
    return true;
};

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && byId('import-screen').hidden && !courseDialog.open) render();
});
render();
