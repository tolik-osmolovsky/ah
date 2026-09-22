// ========== КАБИНЕТ ИНСТРУКТОРА ==========

const SKILL_OPTIONS = [
    { value: 'parking', label: '🅿️ Парковка' },
    { value: 'city_driving', label: '🏙️ Вождение в городе' },
    { value: 'highway', label: '🛣️ Трасса' },
    { value: 'maneuvers', label: '🔄 Манёвры' },
    { value: 'theory', label: '📚 Теория' },
];

async function loadInstructorDashboard() {
    const [scheduleRes, studentsRes] = await Promise.all([
        api('/instructor/schedule?startDate=' + getToday() + '&endDate=' + getWeekEnd(14)),
        api('/instructor/students'),
    ]);

    renderInstructorSchedule(scheduleRes.ok ? scheduleRes.data.schedule : []);
    renderStudentsList(studentsRes.ok ? studentsRes.data.students : []);

    if (!scheduleRes.ok) {
        const el = document.getElementById('instructorSchedule');
        if (el) el.innerHTML = `<p class="error">${escapeHtml(scheduleRes.data.error || 'Ошибка загрузки')}</p>`;
    }
    if (!studentsRes.ok) {
        const el = document.getElementById('instructorStudents');
        if (el) el.innerHTML = `<p class="error">${escapeHtml(studentsRes.data.error || 'Ошибка загрузки')}</p>`;
    }
}

function renderInstructorSchedule(schedule) {
    const container = document.getElementById('instructorSchedule');
    if (!container) return;

    if (!schedule || schedule.length === 0) {
        container.innerHTML = '<p class="muted">Занятий на ближайшие дни нет</p>';
        return;
    }

    container.innerHTML = `
        <div class="schedule-grid">
            ${schedule
                .map((item) =>
                    scheduleItemHtml(
                        item,
                        item.status === 'scheduled' || item.status === 'confirmed'
                            ? `
                                <button type="button" class="btn btn-sm btn-success"
                                        title="Проведено" onclick="markAttendance(${item.id}, 'completed')">✅</button>
                                <button type="button" class="btn btn-sm btn-danger"
                                        title="Неявка" onclick="markAttendance(${item.id}, 'no_show')">❌</button>
                                <button type="button" class="btn btn-sm btn-warning"
                                        title="Отменить" onclick="cancelLesson(${item.id})">✖</button>
                            `
                            : ''
                    )
                )
                .join('')}
        </div>
    `;
}

function renderStudentsList(students) {
    const container = document.getElementById('instructorStudents');
    if (!container) return;

    if (!students || students.length === 0) {
        container.innerHTML = '<p class="muted">У вас пока нет курсантов</p>';
        return;
    }

    container.innerHTML = `
        <div class="students-grid">
            ${students
                .map((student) => {
                    const done = Number(student.hours_completed) || 0;
                    const total = Number(student.total_hours_required) || 36;
                    const percent = Math.min(100, Math.round((done / total) * 100));
                    return `
                        <div class="student-card">
                            <h4>${escapeHtml(student.full_name)}</h4>
                            <div class="progress-bar" title="${done} из ${total} ч">
                                <div class="progress-fill" style="width: 0%" data-width="${percent}%"></div>
                            </div>
                            <p class="muted">⏱ ${done}/${total} ч · 📚 ${Number(student.lessons_completed) || 0} занятий</p>
                            <div class="student-actions">
                                <button type="button" class="btn btn-sm btn-primary"
                                        onclick="viewStudentProgress(${student.id})">📊 Прогресс</button>
                                <button type="button" class="btn btn-sm btn-success"
                                        onclick="showProgressForm(${student.id}, '${escapeAttr(student.full_name)}')">⭐ Оценить</button>
                            </div>
                        </div>
                    `;
                })
                .join('')}
        </div>
    `;

    requestAnimationFrame(() => {
        container.querySelectorAll('.progress-fill').forEach((bar) => {
            bar.style.width = bar.dataset.width;
        });
    });
}

/** Экранирование значения для одиночных кавычек в inline-атрибутах. */
function escapeAttr(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;');
}

// ========== ОТМЕТКИ ==========

async function markAttendance(scheduleId, status) {
    const label = status === 'completed' ? 'проведено' : 'неявка';
    if (!confirm(`Отметить занятие как ${label}?`)) return;

    const result = await api(`/schedule/${scheduleId}/attendance`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
    });

    if (result.ok) {
        toast('Отметка сохранена ✅', 'success');
        await refreshAfterScheduleChange();
    } else {
        toast(result.data.error || 'Ошибка обновления', 'error');
    }
}

async function cancelLesson(scheduleId) {
    const reason = prompt('Причина отмены:');
    if (reason === null) return;

    const result = await api(`/schedule/${scheduleId}/cancel`, {
        method: 'PUT',
        body: JSON.stringify({ reason }),
    });

    if (result.ok) {
        toast('Занятие отменено', 'info');
        await refreshAfterScheduleChange();
    } else {
        toast(result.data.error || 'Ошибка отмены', 'error');
    }
}

/** Обновляем данные без перезагрузки страницы (токен и вход не сбрасываются). */
async function refreshAfterScheduleChange() {
    await loadInstructorDashboard();
    const schedulePage = document.getElementById('schedulePage');
    if (schedulePage && schedulePage.style.display === 'block') {
        await loadSchedule();
    }
}

// ========== ПРОГРЕСС КУРСАНТА ==========

async function viewStudentProgress(studentId) {
    const result = await api(`/instructor/students/${studentId}/progress`);

    if (!result.ok) {
        toast(result.data.error || 'Не удалось загрузить прогресс', 'error');
        return;
    }

    const { progress = [], attendance = {}, student } = result.data;
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';

    const rows = progress.length
        ? progress
            .map(
                (p) => `
            <div class="progress-item">
                <div class="progress-head">
                    <h4>${escapeHtml(getSkillName(p.skill_type))}</h4>
                    <span class="progress-score">${Math.round(Number(p.average_score) || 0)}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width:${Math.min(100, Math.round(Number(p.average_score) || 0))}%"></div>
                </div>
                <span class="muted">${Number(p.total_entries) || 0} оценок</span>
            </div>`,
            )
            .join('')
        : '<p class="muted">Оценок пока нет</p>';

    modal.innerHTML = `
        <div class="modal-content modal-wide">
            <span class="close" id="closeProgressModal">&times;</span>
            <h2>📊 ${escapeHtml(student?.full_name || 'Курсант')}</h2>
            <div class="attendance-stats">
                <div class="attendance-row"><span>Занятий прошло</span><b>${Number(attendance.total_lessons) || 0}</b></div>
                <div class="attendance-row"><span>Посещено</span><b>${Number(attendance.attended) || 0}</b></div>
                <div class="attendance-row"><span>Неявки</span><b>${Number(attendance.no_shows) || 0}</b></div>
            </div>
            <h3 class="mt">Навыки</h3>
            <div class="progress-grid">${rows}</div>
        </div>
    `;

    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#closeProgressModal').addEventListener('click', close);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });
}

/** Форма выставления оценки курсанту. */
function showProgressForm(studentId, studentName = '') {
    const existing = document.getElementById('progressFormModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'progressFormModal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeProgressForm">&times;</span>
            <h2>⭐ Оценка курсанта</h2>
            <p class="muted">${escapeHtml(studentName)}</p>
            <form id="progressForm">
                <div class="form-group">
                    <label>Навык</label>
                    <select id="progressSkill" required>
                        ${SKILL_OPTIONS.map((s) => `<option value="${s.value}">${s.label}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Оценка: <b id="progressScoreValue">75</b> / 100</label>
                    <input type="range" id="progressScore" min="0" max="100" value="75" step="1">
                </div>
                <div class="form-group">
                    <label>Комментарий инструктора</label>
                    <textarea id="progressNotes" rows="3" maxlength="1000"
                              placeholder="Что получилось, над чем поработать"></textarea>
                </div>
                <button type="submit" class="btn btn-primary">Сохранить оценку</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    const scoreInput = modal.querySelector('#progressScore');
    scoreInput.addEventListener('input', () => {
        modal.querySelector('#progressScoreValue').textContent = scoreInput.value;
    });

    modal.querySelector('#closeProgressForm').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    modal.querySelector('#progressForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const result = await api(`/instructor/students/${studentId}/progress`, {
            method: 'POST',
            body: JSON.stringify({
                skillType: modal.querySelector('#progressSkill').value,
                score: Number(scoreInput.value),
                notes: modal.querySelector('#progressNotes').value.trim() || undefined,
            }),
        });

        if (result.ok) {
            toast('Оценка сохранена ⭐', 'success');
            modal.remove();
        } else {
            toast(result.data.error || result.data.errors?.[0]?.message || 'Ошибка сохранения', 'error');
        }
    });
}

// ========== ОТЧЁТЫ ==========

/** Скачивание отчёта инструктора в формате CSV. */
async function exportReportCsv() {
    const result = await api('/instructor/reports?type=instructor');
    if (!result.ok) {
        toast(result.data.error || 'Не удалось сформировать отчёт', 'error');
        return;
    }

    const { instructor, students = [], schedules = [], stats = {} } = result.data.report;

    const lines = [
        ['Отчёт по инструктору', instructor?.full_name || ''],
        ['Период', `${result.data.period.startDate} — ${result.data.period.endDate}`],
        ['Авто', `${instructor?.car_brand || ''} ${instructor?.car_model || ''} (${instructor?.car_number || '—'})`],
        [],
        ['Всего занятий', stats.total_lessons],
        ['Проведено', stats.completed],
        ['Отменено', stats.cancelled],
        ['Неявки', stats.no_shows],
        ['Процент выполнения', `${stats.completion_rate}%`],
        ['Курсантов', stats.total_students],
        [],
        ['Дата', 'Время', 'Курсант', 'Статус'],
        ...schedules.map((s) => [s.date, `${fmtTime(s.start_time)}-${fmtTime(s.end_time)}`, s.student_name, getStatusText(s.status)]),
        [],
        ['Курсанты'],
        ['Имя', 'Email', 'Часы'],
        ...students.map((s) => [s.full_name, s.email, `${s.hours_completed || 0}/${s.total_hours_required || 36}`]),
    ];

    const csv =
        '\uFEFF' + // BOM, чтобы Excel правильно открыл кириллицу
        lines.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `otchet-instruktor-${getToday()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    toast('Отчёт скачан 📄', 'success');
}
