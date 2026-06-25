// Загрузка дашборда курсанта
document.addEventListener('DOMContentLoaded', async () => {
    if (currentUser && currentUser.role === 'student') {
        await loadStudentDashboard();
    }
});

async function loadStudentDashboard() {
    try {
        const token = localStorage.getItem('token');
        
        // Загружаем ближайшие занятия
        const scheduleResponse = await fetch(`${API_URL}/student/schedule?startDate=${getToday()}&endDate=${getWeekEnd()}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (scheduleResponse.ok) {
            const data = await scheduleResponse.json();
            renderStudentSchedule(data.schedule);
        }
        
        // Загружаем прогресс
        const progressResponse = await fetch(`${API_URL}/student/progress`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (progressResponse.ok) {
            const data = await progressResponse.json();
            renderStudentProgress(data.progress);
        }
        
        // Загружаем статистику посещаемости
        const attendanceResponse = await fetch(`${API_URL}/student/attendance`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (attendanceResponse.ok) {
            const data = await attendanceResponse.json();
            renderStudentAttendance(data.attendance);
        }
        
    } catch (error) {
        console.error('Load student dashboard error:', error);
    }
}

function renderStudentSchedule(schedule) {
    const container = document.getElementById('studentSchedule');
    if (!container) return;
    
    if (!schedule || schedule.length === 0) {
        container.innerHTML = '<p>Нет ближайших занятий</p>';
        return;
    }
    
    let html = '<div class="schedule-grid">';
    schedule.slice(0, 5).forEach(item => {
        html += `
            <div class="schedule-item">
                <div>
                    <span class="time">${item.date} ${item.start_time}</span>
                    <span>Инструктор: ${item.instructor_name}</span>
                </div>
                <span class="status status-${item.status}">${getStatusText(item.status)}</span>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

function renderStudentProgress(progress) {
    const container = document.getElementById('studentProgress');
    if (!container) return;
    
    if (!progress || progress.length === 0) {
        container.innerHTML = '<p>Нет данных о прогрессе</p>';
        return;
    }
    
    let html = '<div class="progress-grid">';
    progress.forEach(item => {
        html += `
            <div class="progress-item">
                <h4>${getSkillName(item.skill_type)}</h4>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${item.average_score}%"></div>
                </div>
                <span>${item.average_score}% (${item.total_entries} занятий)</span>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

function renderStudentAttendance(attendance) {
    const container = document.getElementById('studentAttendance');
    if (!container) return;
    
    if (!attendance) {
        container.innerHTML = '<p>Нет данных</p>';
        return;
    }
    
    const total = attendance.total_lessons || 0;
    const attended = attendance.attended || 0;
    const rate = total > 0 ? ((attended / total) * 100).toFixed(1) : 0;
    
    container.innerHTML = `
        <div class="attendance-stats">
            <div>Всего занятий: ${total}</div>
            <div>Посещено: ${attended}</div>
            <div>Пропущено: ${attendance.no_shows || 0}</div>
            <div>Посещаемость: ${rate}%</div>
        </div>
    `;
}

function getSkillName(skill) {
    const names = {
        'parking': 'Парковка',
        'city_driving': 'Город',
        'highway': 'Трасса',
        'maneuvers': 'Маневры',
        'theory': 'Теория'
    };
    return names[skill] || skill;
}