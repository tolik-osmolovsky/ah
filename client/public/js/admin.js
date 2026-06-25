// Загрузка админ-панели
document.addEventListener('DOMContentLoaded', async () => {
    if (currentUser && currentUser.role === 'admin') {
        await loadAdminPanel();
    }
});

async function loadAdminPanel() {
    // Загружаем пользователей
    await loadUsers();
    // Загружаем инструкторов
    await loadInstructors();
    // Загружаем студентов
    await loadStudents();
    // Загружаем обратную связь
    await loadFeedback();
}

async function loadUsers() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/admin/users`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderUsers(data.users);
        }
    } catch (error) {
        console.error('Load users error:', error);
    }
}

function renderUsers(users) {
    const container = document.getElementById('adminUsers');
    if (!container) return;
    
    if (!users || users.length === 0) {
        container.innerHTML = '<p>Пользователей нет</p>';
        return;
    }
    
    let html = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>ФИО</th>
                    <th>Email</th>
                    <th>Роль</th>
                    <th>Действия</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    users.forEach(user => {
        const badgeClass = `badge-${user.role}`;
        html += `
            <tr>
                <td>${user.id}</td>
                <td>${user.full_name}</td>
                <td>${user.email}</td>
                <td><span class="badge ${badgeClass}">${user.role}</span></td>
                <td class="admin-actions">
                    <button onclick="deleteUser(${user.id})" class="btn btn-sm btn-danger">🗑</button>
                </td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadInstructors() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/admin/instructors`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderInstructors(data.instructors);
        }
    } catch (error) {
        console.error('Load instructors error:', error);
    }
}

function renderInstructors(instructors) {
    const container = document.getElementById('adminInstructors');
    if (!container) return;
    
    if (!instructors || instructors.length === 0) {
        container.innerHTML = '<p>Инструкторов нет</p>';
        return;
    }
    
    let html = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>ФИО</th>
                    <th>Авто</th>
                    <th>Номер</th>
                    <th>Курсантов</th>
                    <th>Статус</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    instructors.forEach(instructor => {
        html += `
            <tr>
                <td>${instructor.full_name}</td>
                <td>${instructor.car_brand || '—'} ${instructor.car_model || ''}</td>
                <td>${instructor.car_number || '—'}</td>
                <td>${instructor.active_students || 0}</td>
                <td>${instructor.is_active ? '✅ Активен' : '❌ Неактивен'}</td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadStudents() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/admin/students`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderStudents(data.students);
        }
    } catch (error) {
        console.error('Load students error:', error);
    }
}

function renderStudents(students) {
    const container = document.getElementById('adminStudents');
    if (!container) return;
    
    if (!students || students.length === 0) {
        container.innerHTML = '<p>Студентов нет</p>';
        return;
    }
    
    let html = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>ФИО</th>
                    <th>Email</th>
                    <th>Инструктор</th>
                    <th>Часов</th>
                    <th>Статус</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    students.forEach(student => {
        html += `
            <tr>
                <td>${student.full_name}</td>
                <td>${student.email}</td>
                <td>${student.instructor_name || 'Не назначен'}</td>
                <td>${student.hours_completed || 0}/${student.total_hours_required || 36}</td>
                <td>${student.is_active ? '✅ Активен' : '❌ Неактивен'}</td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadFeedback() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/admin/feedback`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderFeedback(data.feedback);
        }
    } catch (error) {
        console.error('Load feedback error:', error);
    }
}

function renderFeedback(feedback) {
    const container = document.getElementById('adminFeedback');
    if (!container) return;
    
    if (!feedback || feedback.length === 0) {
        container.innerHTML = '<p>Нет обращений</p>';
        return;
    }
    
    let html = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>Пользователь</th>
                    <th>Тема</th>
                    <th>Сообщение</th>
                    <th>Статус</th>
                    <th>Действия</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    feedback.forEach(item => {
        html += `
            <tr>
                <td>${item.full_name}</td>
                <td>${item.subject}</td>
                <td>${item.message.substring(0, 50)}...</td>
                <td>${item.status}</td>
                <td>
                    <button onclick="updateFeedback(${item.id}, 'resolved')" class="btn btn-sm btn-success">✅ Решено</button>
                    <button onclick="updateFeedback(${item.id}, 'in_progress')" class="btn btn-sm btn-warning">⏳ В работе</button>
                </td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function deleteUser(userId) {
    if (!confirm('Удалить пользователя?')) return;
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/admin/users/${userId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            alert('Пользователь удален');
            location.reload();
        } else {
            alert('Ошибка удаления');
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}

async function updateFeedback(feedbackId, status) {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/admin/feedback/${feedbackId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status })
        });
        
        if (response.ok) {
            alert('Статус обновлен');
            location.reload();
        } else {
            alert('Ошибка обновления');
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}