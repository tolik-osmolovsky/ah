// Глобальные переменные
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
function normalizeUser(user) {
    if (!user) return null;
    return {
        ...user,
        fullName: user.fullName || user.full_name || user.email
    };
}

function getToday() {
    return new Date().toISOString().split('T')[0];
}

function getWeekEnd() {
    const date = new Date();
    date.setDate(date.getDate() + 30);
    return date.toISOString().split('T')[0];
}

function getAuthHeaders(includeJson) {
    const headers = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
}

function updateNavForUser() {
    document.getElementById('navAuth').style.display = currentUser ? 'none' : 'flex';
    document.getElementById('navUser').style.display = currentUser ? 'flex' : 'none';
    if (currentUser) {
        document.getElementById('userName').textContent = currentUser.fullName || currentUser.email;
    }
}

function hideAllDashboards() {
    ['studentDashboard', 'instructorDashboard', 'adminDashboard'].forEach(id => {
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
        const el = document.getElementById('adminDashboard');
        if (el) el.style.display = 'block';
        if (typeof loadAdminPanel === 'function') await loadAdminPanel();
    }
}

// ========== НАВИГАЦИЯ ==========
function showPage(page) {
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    const targetPage = document.getElementById(`${page}Page`);
    if (targetPage) targetPage.style.display = 'block';

    navLinks.forEach(link => {
        link.classList.toggle('active', link.dataset.page === page);
    });

    if (page === 'schedule') {
        loadSchedule();
    }
}

navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        showPage(link.dataset.page);
    });
});

// ========== МОДАЛЬНЫЕ ОКНА ==========
function showLogin() {
    loginModal.style.display = 'flex';
}

function showRegister() {
    registerModal.style.display = 'flex';
}

function closeModal(modal) {
    modal.style.display = 'none';
}

loginBtn.addEventListener('click', showLogin);
registerBtn.addEventListener('click', showRegister);
closeLoginModal.addEventListener('click', () => closeModal(loginModal));
closeRegisterModal.addEventListener('click', () => closeModal(registerModal));

document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal);
    });
});

// ========== ВЫХОД ==========
function logout() {
    localStorage.removeItem('token');
    currentUser = null;
    updateNavForUser();
    hideAllDashboards();
    showPage('home');
}

logoutBtn.addEventListener('click', logout);

// ========== ПРОВЕРКА АВТОРИЗАЦИИ ==========
async function checkAuth() {
    const token = localStorage.getItem('token');
    if (!token) {
        updateNavForUser();
        return;
    }

    try {
        const response = await fetch(`${API_URL}/auth/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            const data = await response.json();
            currentUser = normalizeUser(data.user);
            updateNavForUser();
            await initRoleDashboard();
        } else {
            localStorage.removeItem('token');
            updateNavForUser();
        }
    } catch (error) {
        console.error('Auth check error:', error);
        updateNavForUser();
    }
}

// ========== ЗАГРУЗКА РАСПИСАНИЯ ==========
async function loadSchedule() {
    const content = document.getElementById('scheduleContent');

    if (!currentUser) {
        content.innerHTML = '<p>Для просмотра расписания войдите в систему</p>';
        return;
    }

    content.innerHTML = '<p>Загрузка...</p>';

    try {
        const startDate = getToday();
        const endDate = getWeekEnd();
        let url;

        if (currentUser.role === 'student') {
            url = `${API_URL}/student/schedule?startDate=${startDate}&endDate=${endDate}`;
        } else if (currentUser.role === 'instructor' || currentUser.role === 'admin') {
            url = `${API_URL}/instructor/schedule?startDate=${startDate}&endDate=${endDate}`;
        } else {
            content.innerHTML = '<p>Расписание недоступно для вашей роли</p>';
            return;
        }

        const response = await fetch(url, {
            headers: getAuthHeaders()
        });

        if (response.ok) {
            const data = await response.json();
            renderSchedule(data.schedule);
        } else {
            const data = await response.json().catch(() => ({}));
            content.innerHTML = `<p>${data.error || 'Ошибка загрузки расписания'}</p>`;
        }
    } catch (error) {
        content.innerHTML = '<p>Ошибка соединения с сервером</p>';
    }
}

function renderSchedule(schedule) {
    const content = document.getElementById('scheduleContent');

    if (!schedule || schedule.length === 0) {
        content.innerHTML = '<p>Нет занятий</p>';
        return;
    }

    let html = '<div class="schedule-grid">';
    schedule.forEach(item => {
        const person = item.student_name
            ? `Курсант: ${item.student_name}`
            : item.instructor_name
                ? `Инструктор: ${item.instructor_name}`
                : '';

        html += `
            <div class="schedule-item">
                <div>
                    <span class="time">${item.date} ${item.start_time} - ${item.end_time || ''}</span>
                    ${person ? `<span>${person}</span>` : ''}
                </div>
                <span class="status status-${item.status}">${getStatusText(item.status)}</span>
            </div>
        `;
    });
    html += '</div>';
    content.innerHTML = html;
}

function getStatusText(status) {
    const statuses = {
        'scheduled': 'Запланировано',
        'completed': 'Проведено',
        'cancelled': 'Отменено',
        'no_show': 'Неявка'
    };
    return statuses[status] || status;
}

// ========== ОБРАТНАЯ СВЯЗЬ ==========
document.getElementById('feedbackForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const subject = document.getElementById('feedbackSubject').value.trim();
    const message = document.getElementById('feedbackMessage').value.trim();

    try {
        const response = await fetch(`${API_URL}/feedback`, {
            method: 'POST',
            headers: getAuthHeaders(true),
            body: JSON.stringify({ subject, message })
        });

        if (response.ok) {
            document.getElementById('feedbackSuccess').style.display = 'block';
            document.getElementById('feedbackForm').reset();
            setTimeout(() => {
                document.getElementById('feedbackSuccess').style.display = 'none';
            }, 3000);
        } else {
            const data = await response.json().catch(() => ({}));
            alert(data.error || data.errors?.[0]?.message || 'Ошибка отправки сообщения');
        }
    } catch (error) {
        alert('Ошибка соединения с сервером');
    }
});

// ========== ЗАПУСК ==========
document.addEventListener('DOMContentLoaded', checkAuth);
