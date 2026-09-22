// ========== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ==========
const API_URL = '/api';
let currentUser = null;

// DOM элементы
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const logoutBtn = document.getElementById('logoutBtn');
const closeLoginModal = document.getElementById('closeLoginModal');
const closeRegisterModal = document.getElementById('closeRegisterModal');
const loginModal = document.getElementById('loginModal');
const registerModal = document.getElementById('registerModal');
const navLinks = document.querySelectorAll('.nav-link');

// ========== УТИЛИТЫ ==========

/** Экранирование HTML — защита от XSS при вставке данных в innerHTML. */
function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Короткий псевдоним, чтобы не писать escapeHtml(...) в каждой строке
const esc = escapeHtml;

/** Дата из БД/ISO → "22.09.2026" (локальная, без сдвига часовых поясов). */
function fmtDate(value) {
    if (!value) return '—';
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** "2026-09-22" → "22 сен" (для заголовков дней). */
function fmtDayLabel(value) {
    const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00`)
        : new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** "09:00:00" / "09:00" → "09:00". */
function fmtTime(value) {
    if (!value) return '';
    return String(value).slice(0, 5);
}

function normalizeUser(user) {
    if (!user) return null;
    return {
        ...user,
        role: user.role,
        fullName: user.fullName || user.full_name || user.email,
    };
}

function getToday() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getWeekEnd(daysAhead = 30) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getAuthHeaders(includeJson) {
    const headers = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
}

/** Универсальный запрос к API: возвращает {ok, status, data}. */
async function api(path, options = {}) {
    try {
        const response = await fetch(`${API_URL}${path}`, {
            ...options,
            headers: getAuthHeaders(options.body ? true : false),
        });
        const data = await response.json().catch(() => ({}));
        return { ok: response.ok, status: response.status, data };
    } catch (error) {
        return { ok: false, status: 0, data: { error: 'Ошибка соединения с сервером' } };
    }
}

// ========== УВЕДОМЛЕНИЯ (вместо грубых alert) ==========

function toast(message, type = 'info', duration = 3200) {
    const container = document.getElementById('toastContainer');
    if (!container) {
        alert(message);
        return;
    }

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(el);

    requestAnimationFrame(() => el.classList.add('toast-show'));

    const hide = () => {
        el.classList.remove('toast-show');
        setTimeout(() => el.remove(), 300);
    };
    setTimeout(hide, duration);
    el.addEventListener('click', hide);
}

// ========== ТЁМНАЯ ТЕМА ==========

const THEME_KEY = 'dosaaf-theme';

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('themeToggle');
    if (btn) {
        btn.textContent = theme === 'dark' ? '☀️' : '🌙';
        btn.title = theme === 'dark' ? 'Светлая тема' : 'Тёмная тема';
    }
}

function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
}

document.getElementById('themeToggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
    toast(next === 'dark' ? 'Включена тёмная тема 🌙' : 'Включена светлая тема ☀️');
});

// ========== НАВИГАЦИЯ ==========

function updateNavForUser() {
    document.getElementById('navAuth').style.display = currentUser ? 'none' : 'flex';
    document.getElementById('navUser').style.display = currentUser ? 'flex' : 'none';
    if (currentUser) {
        document.getElementById('userName').textContent = currentUser.fullName || currentUser.email;
    }

    const adminNavLink = document.getElementById('adminNavLink');
    if (adminNavLink) {
        adminNavLink.style.display = (currentUser && currentUser.role === 'admin') ? 'inline-block' : 'none';
    }
}

function hideAllDashboards() {
    ['studentDashboard', 'instructorDashboard', 'adminDashboard'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
}

async function initRoleDashboard() {
    hideAllDashboards();
    if (!currentUser) return;

    if (currentUser.role === 'student') {
        const el = document.getElementById('studentDashboard');
        if (el) el.style.display = 'block';
        if (typeof loadStudentDashboard === 'function') await loadStudentDashboard();
    } else if (currentUser.role === 'instructor') {
        const el = document.getElementById('instructorDashboard');
        if (el) el.style.display = 'block';
        if (typeof loadInstructorDashboard === 'function') await loadInstructorDashboard();
    } else if (currentUser.role === 'admin') {
        toast(`Здравствуйте, ${currentUser.fullName}! Это админ-панель 👋`, 'success');
    }
}

function showPage(page) {
    if (page === 'admin' && (!currentUser || currentUser.role !== 'admin')) {
        toast('Доступ запрещён! Только для администраторов.', 'error');
        return;
    }

    document.querySelectorAll('.page').forEach((p) => {
        p.style.display = 'none';
        p.classList.remove('active');
    });

    const targetPage = document.getElementById(`${page}Page`);
    if (targetPage) {
        targetPage.style.display = 'block';
        targetPage.classList.add('active');
    }

    navLinks.forEach((link) => {
        link.classList.toggle('active', link.dataset.page === page);
    });

    if (page === 'schedule') loadSchedule();

    if (page === 'admin' && currentUser && currentUser.role === 'admin' && typeof loadAdminPanel === 'function') {
        loadAdminPanel();
    }

    if (page === 'quiz' && typeof initQuiz === 'function') initQuiz();

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        showPage(link.dataset.page);
    });
});

// ========== МОДАЛЬНЫЕ ОКНА ==========

function showLogin() {
    loginModal.style.display = 'flex';
    setTimeout(() => document.getElementById('loginEmail')?.focus(), 50);
}

function showRegister() {
    registerModal.style.display = 'flex';
    setTimeout(() => document.getElementById('registerName')?.focus(), 50);
}

function closeModal(modal) {
    if (modal) modal.style.display = 'none';
}

loginBtn.addEventListener('click', showLogin);
registerBtn.addEventListener('click', showRegister);
closeLoginModal.addEventListener('click', () => closeModal(loginModal));
closeRegisterModal.addEventListener('click', () => closeModal(registerModal));

document.querySelectorAll('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal);
    });
});

// Закрытие по Escape (и динамически созданных модалок тоже)
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach((modal) => {
            if (modal.style.display === 'flex' && modal.id) closeModal(modal);
        });
        // динамические модалки без id закрываются только по крестику/фону
    }
});

// ========== ВЫХОД ==========

function logout() {
    localStorage.removeItem('token');
    currentUser = null;
    updateNavForUser();
    hideAllDashboards();
    showPage('home');
    toast('Вы вышли из системы', 'info');
}

logoutBtn.addEventListener('click', logout);

// ========== ПРОВЕРКА АВТОРИЗАЦИИ ==========

async function checkAuth() {
    const token = localStorage.getItem('token');
    if (!token) {
        updateNavForUser();
        return;
    }

    const result = await api('/auth/me');

    if (result.ok) {
        currentUser = normalizeUser(result.data.user);
        updateNavForUser();
        await initRoleDashboard();
    } else {
        if (result.status === 401 || result.status === 403) {
            localStorage.removeItem('token');
        }
        updateNavForUser();
    }
}

// ========== РАСПИСАНИЕ ==========

async function loadSchedule() {
    const content = document.getElementById('scheduleContent');
    if (!content) return;

    if (!currentUser) {
        content.innerHTML = '<p class="muted">Для просмотра расписания войдите в систему</p>';
        return;
    }

    content.innerHTML = '<p class="muted">Загрузка...</p>';

    const startDate = getToday();
    const endDate = getWeekEnd();
    let path;

    if (currentUser.role === 'student') {
        path = `/student/schedule?startDate=${startDate}&endDate=${endDate}`;
    } else if (currentUser.role === 'instructor') {
        path = `/instructor/schedule?startDate=${startDate}&endDate=${endDate}`;
    } else if (currentUser.role === 'admin') {
        path = `/admin/schedule?startDate=${startDate}&endDate=${endDate}`;
    } else {
        content.innerHTML = '<p>Расписание недоступно для вашей роли</p>';
        return;
    }

    const result = await api(path);

    if (!result.ok) {
        content.innerHTML = `<p class="error">${escapeHtml(result.data.error || 'Ошибка загрузки расписания')}</p>`;
        return;
    }

    renderSchedule(result.data.schedule || []);
}

function renderSchedule(schedule) {
    const content = document.getElementById('scheduleContent');

    if (!schedule || schedule.length === 0) {
        content.innerHTML = '<p class="muted">На выбранный период занятий нет 🗓️</p>';
        return;
    }

    // Группировка по датам
    const groups = new Map();
    schedule.forEach((item) => {
        const key = typeof item.date === 'string' ? item.date.slice(0, 10) : String(item.date);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    });

    let html = '<div class="schedule-days">';
    for (const [day, items] of groups) {
        html += `
            <div class="schedule-day">
                <h4>${escapeHtml(fmtDayLabel(day))}</h4>
                <div class="schedule-grid">
                    ${items.map((item) => scheduleItemHtml(item)).join('')}
                </div>
            </div>
        `;
    }
    html += '</div>';

    content.innerHTML = html;
}

/** Единый вид карточки занятия (используется в расписании и дашбордах). */
function scheduleItemHtml(item, extraActionsHtml = '') {
    const person = item.student_name
        ? `Курсант: ${item.student_name}`
        : item.instructor_name
            ? `Инструктор: ${item.instructor_name}`
            : '';

    return `
        <div class="schedule-item">
            <div class="schedule-info">
                <span class="time">🕒 ${escapeHtml(fmtTime(item.start_time))} – ${escapeHtml(fmtTime(item.end_time))}</span>
                ${person ? `<span class="person">${escapeHtml(person)}</span>` : ''}
                ${item.notes ? `<span class="notes">${escapeHtml(item.notes)}</span>` : ''}
            </div>
            <div class="schedule-side">
                <span class="status status-${escapeHtml(item.status)}">${escapeHtml(getStatusText(item.status))}</span>
                ${extraActionsHtml}
            </div>
        </div>
    `;
}

function getStatusText(status) {
    const statuses = {
        scheduled: 'Запланировано',
        confirmed: 'Подтверждено',
        completed: 'Проведено',
        cancelled: 'Отменено',
        no_show: 'Неявка',
    };
    return statuses[status] || status;
}

// ========== ОБРАТНАЯ СВЯЗЬ ==========

document.getElementById('feedbackForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const subject = document.getElementById('feedbackSubject').value.trim();
    const message = document.getElementById('feedbackMessage').value.trim();

    if (!subject || !message) {
        toast('Заполните тему и сообщение', 'error');
        return;
    }

    const result = await api('/feedback', {
        method: 'POST',
        body: JSON.stringify({ subject, message }),
    });

    if (result.ok) {
        const success = document.getElementById('feedbackSuccess');
        success.style.display = 'block';
        document.getElementById('feedbackForm').reset();
        toast('Сообщение отправлено! Мы ответим вам скоро 📬', 'success');
        setTimeout(() => {
            success.style.display = 'none';
        }, 4000);
    } else {
        const message_ =
            result.data.error ||
            result.data.errors?.[0]?.message ||
            'Ошибка отправки сообщения';
        toast(message_, 'error');
    }
});

// ========== ЗАПУСК ==========

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    checkAuth();
});
