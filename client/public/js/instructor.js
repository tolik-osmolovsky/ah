// Загрузка дашборда инструктора
document.addEventListener('DOMContentLoaded', async () => {
    if (currentUser && currentUser.role === 'instructor') {
        await loadInstructorDashboard();
    }
});

async function loadInstructorDashboard() {
    try {
        const token = localStorage.getItem('token');
        
        // Загружаем расписание
        const scheduleResponse = await fetch(`${API_URL}/instructor/schedule?startDate=${getToday()}&endDate=${getWeekEnd()}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (scheduleResponse.ok) {
            const data = await scheduleResponse.json();
            renderInstructorSchedule(data.schedule);
        }
        
        // Загружаем студентов
        const studentsResponse = await fetch(`${API_URL}/instructor/students`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (studentsResponse.ok) {
            const data = await studentsResponse.json();
            renderStudentsList(data.students);
        }
        
    } catch (error) {
        console.error('Load instructor dashboard error:', error);
    }
}

function renderInstructorSchedule(schedule) {
    const container = document.getElementById('instructorSchedule');
    if (!container) return;
    
    if (!schedule || schedule.length === 0) {
        container.innerHTML = '<p>Нет занятий на эту неделю</p>';
        return;
    }
    
    let html = '<div class="schedule-grid">';
    schedule.forEach(item => {
        html += `
            <div class="schedule-item">
                <div>
                    <span class="time">${item.date} ${item.start_time}</span>
                    <span>${item.student_name}</span>
                </div>
                <div>
                    <span class="status status-${item.status}">${getStatusText(item.status)}</span>
                    <button onclick="markAttendance(${item.id}, 'completed')" class="btn btn-sm btn-success">✅</button>
                    <button onclick="markAttendance(${item.id}, 'no_show')" class="btn btn-sm btn-danger">❌</button>
                    <button onclick="cancelLesson(${item.id})" class="btn btn-sm btn-warning">✖</button>
                </div>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

function renderStudentsList(students) {
    const container = document.getElementById('instructorStudents');
    if (!container) return;
    
    if (!students || students.length === 0) {
        container.innerHTML = '<p>Нет курсантов</p>';
        return;
    }
    
    let html = '<div class="students-grid">';
    students.forEach(student => {
        html += `
            <div class="student-card">
                <h4>${student.full_name}</h4>
                <p>Часов: ${student.hours_completed || 0}/${student.total_hours_required || 36}</p>
                <p>Занятий: ${student.lessons_completed || 0}</p>
                <button onclick="viewStudentProgress(${student.id})" class="btn btn-sm btn-primary">Прогресс</button>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

async function markAttendance(scheduleId, status) {
    if (!confirm(`Отметить занятие как ${status === 'completed' ? 'проведенное' : 'пропущенное'}?`)) return;
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/schedule/${scheduleId}/attendance`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status })
        });
        
        if (response.ok) {
            alert('Отметка обновлена');
            location.reload();
        } else {
            alert('Ошибка обновления');
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}

async function cancelLesson(scheduleId) {
    const reason = prompt('Причина отмены:');
    if (reason === null) return;
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/schedule/${scheduleId}/cancel`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ reason })
        });
        
        if (response.ok) {
            alert('Занятие отменено');
            location.reload();
        } else {
            alert('Ошибка отмены');
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}

function viewStudentProgress(studentId) {
    window.location.href = `/student-progress.html?id=${studentId}`;
}

function getToday() {
    return new Date().toISOString().split('T')[0];
}

function getWeekEnd() {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date.toISOString().split('T')[0];
}