// Глобальные переменные
const API_URL = 'http://localhost:3000/api';
let currentUser = null;

// Проверка авторизации при загрузке
document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    if (token) {
        try {
            const response = await fetch(`${API_URL}/auth/me`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                currentUser = data.user;
                updateUIForLoggedInUser();
            } else {
                localStorage.removeItem('token');
            }
        } catch (error) {
            console.error('Auth check error:', error);
        }
    }
    
    // Обработчики навигации
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            showPage(page);
        });
    });
    
    // Обработчик формы обратной связи
    document.getElementById('feedbackForm')?.addEventListener('submit', submitFeedback);
});

// Показать страницу
function showPage(page) {
    // Скрыть все страницы
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    
    // Показать нужную
    const targetPage = document.getElementById(`${page}Page`);
    if (targetPage) {
        targetPage.style.display = 'block';
    }
    
    // Обновить активную ссылку
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.dataset.page === page);
    });
    
    // Загрузить данные для страницы
    if (page === 'schedule' && currentUser) {
        loadSchedule();
    }
}

// Обновить UI для залогиненного пользователя
function updateUIForLoggedInUser() {
    document.getElementById('navAuth').style.display = 'none';
    document.getElementById('navUser').style.display = 'flex';
    document.getElementById('userName').textContent = currentUser.fullName || currentUser.email;
}

// Выход
function logout() {
    localStorage.removeItem('token');
    currentUser = null;
    document.getElementById('navAuth').style.display = 'flex';
    document.getElementById('navUser').style.display = 'none';
    showPage('home');
    alert('Вы вышли из системы');
}

// Показать модальное окно
function showLogin() {
    document.getElementById('loginModal').style.display = 'flex';
}

function showRegister() {
    document.getElementById('registerModal').style.display = 'flex';
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

// Закрытие модалки по клику вне
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
});

// Загрузка расписания
async function loadSchedule() {
    const content = document.getElementById('scheduleContent');
    content.innerHTML = '<p>Загрузка...</p>';
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/schedule/instructor`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderSchedule(data.schedule);
        } else {
            content.innerHTML = '<p>Ошибка загрузки расписания</p>';
        }
    } catch (error) {
        content.innerHTML = '<p>Ошибка соединения</p>';
    }
}

// Отображение расписания
function renderSchedule(schedule) {
    const content = document.getElementById('scheduleContent');
    
    if (!schedule || schedule.length === 0) {
        content.innerHTML = '<p>Нет занятий</p>';
        return;
    }
    
    let html = '<div class="schedule-grid">';
    schedule.forEach(item => {
        const statusClass = `status-${item.status}`;
        html += `
            <div class="schedule-item">
                <div>
                    <span class="time">${item.date} ${item.start_time} - ${item.end_time}</span>
                    <span>${item.student_name || 'Курсант'}</span>
                </div>
                <span class="status ${statusClass}">${getStatusText(item.status)}</span>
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

// Отправка обратной связи
async function submitFeedback(e) {
    e.preventDefault();
    
    const subject = document.getElementById('feedbackSubject').value;
    const message = document.getElementById('feedbackMessage').value;
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/feedback`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ subject, message })
        });
        
        if (response.ok) {
            document.getElementById('feedbackSuccess').style.display = 'block';
            document.getElementById('feedbackForm').reset();
            setTimeout(() => {
                document.getElementById('feedbackSuccess').style.display = 'none';
            }, 3000);
        } else {
            alert('Ошибка отправки сообщения');
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}