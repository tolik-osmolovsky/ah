// ========== ЛИЧНЫЙ КАБИНЕТ КУРСАНТА ==========

async function loadStudentDashboard() {
    const result = await api('/student/overview?startDate=' + getToday() + '&endDate=' + getWeekEnd());

    if (!result.ok) {
        ['studentHours', 'studentSchedule', 'studentProgress', 'studentAttendance'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = `<p class="error">${escapeHtml(result.data.error || 'Ошибка загрузки')}</p>`;
        });
        return;
    }

    const { profile, schedule, progress, attendance } = result.data;

    renderStudentHours(profile, schedule);
    renderStudentSchedule(schedule);
    renderStudentProgress(progress);
    renderStudentAttendance(attendance);
}

// ---------- Часы вождения: кольцо прогресса + отсчёт ----------

function renderStudentHours(profile, schedule) {
    const container = document.getElementById('studentHours');
    if (!container) return;

    const done = Number(profile.hoursCompleted) || 0;
    const total = Number(profile.totalHoursRequired) || 36;
    const percent = Math.min(100, Math.round((done / total) * 100));

    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percent / 100) * circumference;

    const nextLesson = findNextLesson(schedule);
    const countdownHtml = nextLesson
        ? `<div class="countdown" id="lessonCountdown" data-iso="${escapeHtml(nextLesson.iso)}">
               <span class="countdown-label">Следующее занятие</span>
               <span class="countdown-value">${escapeHtml(fmtDayLabel(nextLesson.date))}, ${escapeHtml(fmtTime(nextLesson.start_time))}</span>
               <span class="countdown-timer">⏳ ${escapeHtml(countdownText(nextLesson.iso))}</span>
           </div>`
        : `<div class="countdown muted">Ближайших занятий нет — свяжитесь с инструктором</div>`;

    container.innerHTML = `
        <div class="hours-wrap">
            <svg class="ring" viewBox="0 0 130 130" width="150" height="150" role="img"
                 aria-label="Прогресс ${percent}%">
                <circle class="ring-bg" cx="65" cy="65" r="${radius}"></circle>
                <circle class="ring-fill" cx="65" cy="65" r="${radius}"
                        stroke-dasharray="${circumference.toFixed(1)}"
                        stroke-dashoffset="${circumference.toFixed(1)}"
                        data-offset="${offset.toFixed(1)}"></circle>
                <text x="65" y="61" text-anchor="middle" class="ring-number">${escapeHtml(done)}</text>
                <text x="65" y="82" text-anchor="middle" class="ring-total">из ${escapeHtml(total)} ч</text>
            </svg>
            <div class="hours-meta">
                <div class="hours-percent">${percent}%</div>
                <div class="muted">Пройдено часов практики</div>
                ${profile.instructorName
                    ? `<div class="hours-instructor">👨‍🏫 ${escapeHtml(profile.instructorName)}</div>`
                    : '<div class="hours-instructor warning">Инструктор не назначен</div>'}
            </div>
        </div>
        ${countdownHtml}
    `;

    // Плавная анимация заполнения кольца
    requestAnimationFrame(() => {
        const ring = container.querySelector('.ring-fill');
        if (ring) ring.style.strokeDashoffset = ring.dataset.offset;
    });
}

function findNextLesson(schedule) {
    if (!Array.isArray(schedule)) return null;
    const now = Date.now();
    const upcoming = schedule
        .filter((s) => s.status === 'scheduled' || s.status === 'confirmed')
        .map((s) => ({ ...s, iso: lessonIso(s) }))
        .filter((s) => s.iso && s.iso.getTime() > now)
        .sort((a, b) => a.iso - b.iso);
    return upcoming[0] || null;
}

/** Момент начала занятия как Date (дата YYYY-MM-DD + время HH:MM, локальное). */
function lessonIso(lesson) {
    try {
        const dateStr = typeof lesson.date === 'string'
            ? lesson.date.slice(0, 10)
            : new Date(lesson.date).toLocaleDateString('sv-SE');
        return new Date(`${dateStr}T${fmtTime(lesson.start_time) || '00:00'}:00`);
    } catch (e) {
        return null;
    }
}

function countdownText(targetDate) {
    const diff = targetDate.getTime() - Date.now();
    if (diff <= 0) return 'уже началось';
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    if (days > 0) return `через ${days} дн ${hours} ч`;
    if (hours > 0) return `через ${hours} ч ${minutes} мин`;
    return `через ${minutes} мин`;
}

// Тикаем раз в минуту, пока открыт кабинет
setInterval(() => {
    const el = document.getElementById('lessonCountdown');
    if (!el) return;
    const iso = new Date(el.dataset.iso);
    const timer = el.querySelector('.countdown-timer');
    if (timer) timer.textContent = '⏳ ' + countdownText(iso);
}, 30000);

// ---------- Ближайшие занятия ----------

function renderStudentSchedule(schedule) {
    const container = document.getElementById('studentSchedule');
    if (!container) return;

    if (!schedule || schedule.length === 0) {
        container.innerHTML = '<p class="muted">Нет ближайших занятий 🗓️</p>';
        return;
    }

    container.innerHTML = `
        <div class="schedule-grid">
            ${schedule.slice(0, 5).map((item) => scheduleItemHtml(item)).join('')}
        </div>
    `;
}

// ---------- Прогресс по навыкам ----------

function renderStudentProgress(progress) {
    const container = document.getElementById('studentProgress');
    if (!container) return;

    if (!progress || progress.length === 0) {
        container.innerHTML = '<p class="muted">Оценок пока нет — они появятся после первых занятий</p>';
        return;
    }

    container.innerHTML = `
        <div class="progress-grid">
            ${progress
                .map((item) => {
                    const score = Math.round(Number(item.average_score) || 0);
                    const cls = score >= 80 ? 'high' : score >= 60 ? 'mid' : 'low';
                    return `
                        <div class="progress-item">
                            <div class="progress-head">
                                <h4>${escapeHtml(getSkillName(item.skill_type))}</h4>
                                <span class="progress-score ${cls}">${score}%</span>
                            </div>
                            <div class="progress-bar">
                                <div class="progress-fill ${cls}" style="width: 0%" data-width="${score}%"></div>
                            </div>
                            <span class="muted">${Number(item.total_entries) || 0} оценок</span>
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

// ---------- Посещаемость ----------

function renderStudentAttendance(attendance) {
    const container = document.getElementById('studentAttendance');
    if (!container) return;

    if (!attendance) {
        container.innerHTML = '<p class="muted">Нет данных</p>';
        return;
    }

    const total = Number(attendance.total_lessons) || 0;
    const attended = Number(attendance.attended) || 0;
    const noShows = Number(attendance.no_shows) || 0;
    const rate = total > 0 ? Math.round((attended / total) * 100) : 0;
    const rateClass = rate >= 80 ? 'high' : rate >= 60 ? 'mid' : 'low';

    container.innerHTML = `
        <div class="attendance-stats">
            <div class="attendance-rate ${rateClass}">${rate}%</div>
            <div class="attendance-row"><span>Всего занятий</span><b>${total}</b></div>
            <div class="attendance-row"><span>Посещено</span><b class="high">${attended}</b></div>
            <div class="attendance-row"><span>Неявки</span><b class="${noShows > 0 ? 'low' : ''}">${noShows}</b></div>
            <div class="attendance-row"><span>Отменено</span><b>${Number(attendance.cancelled) || 0}</b></div>
        </div>
    `;
}

function getSkillName(skill) {
    const names = {
        parking: '🅿️ Парковка',
        city_driving: '🏙️ Город',
        highway: '🛣️ Трасса',
        maneuvers: '🔄 Манёвры',
        theory: '📚 Теория',
    };
    return names[skill] || skill;
}
