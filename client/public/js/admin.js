// ========== АДМИН-ПАНЕЛЬ ==========

let adminCurrentSection = 'dashboard';
let adminUsersCache = [];
let adminInstructorsCache = [];
let adminStudentsCache = [];

async function loadAdminPanel() {
    const container = document.getElementById('adminContent');
    if (!container) return;

    container.innerHTML = '<p class="muted">⏳ Загрузка данных...</p>';

    try {
        const statsResult = await api('/admin/stats');
        const stats = statsResult.ok ? statsResult.data : {};

        container.innerHTML = `
            <div class="admin-container">
                <div class="admin-sidebar">
                    <h3>📋 Меню</h3>
                    <ul>
                        <li class="active" data-section="dashboard">📊 Дашборд</li>
                        <li data-section="users">👥 Пользователи</li>
                        <li data-section="instructors">👨‍🏫 Инструкторы</li>
                        <li data-section="students">🎓 Курсанты</li>
                        <li data-section="schedule">📅 Расписание</li>
                        <li data-section="feedback">💬 Обратная связь</li>
                    </ul>
                </div>
                <div class="admin-content">
                    <div id="adminSectionDashboard">
                        <h3>📊 Дашборд</h3>
                        <div class="stats-grid">
                            ${statCard(stats.totalUsers, 'Всего пользователей')}
                            ${statCard(stats.totalStudents, 'Курсантов')}
                            ${statCard(stats.totalInstructors, 'Инструкторов')}
                            ${statCard(stats.totalLessons, 'Всего занятий')}
                            ${statCard(stats.todayLessons, 'Занятий сегодня')}
                            ${statCard(stats.upcomingLessons, 'Предстоящих')}
                            ${statCard(stats.feedbackCount, 'Новых сообщений')}
                        </div>
                    </div>

                    <div id="adminSectionUsers" style="display:none;">
                        <div class="admin-header">
                            <h3>👥 Пользователи</h3>
                            <button class="btn btn-primary" type="button" onclick="showAddUserForm()">➕ Добавить</button>
                        </div>
                        <div id="usersList"></div>
                    </div>

                    <div id="adminSectionInstructors" style="display:none;">
                        <div class="admin-header">
                            <h3>👨‍🏫 Инструкторы</h3>
                            <button class="btn btn-primary" type="button" onclick="showAddUserForm('instructor')">➕ Добавить</button>
                        </div>
                        <div id="instructorsList"></div>
                    </div>

                    <div id="adminSectionStudents" style="display:none;">
                        <div class="admin-header">
                            <h3>🎓 Курсанты</h3>
                            <button class="btn btn-primary" type="button" onclick="showAddUserForm('student')">➕ Добавить</button>
                        </div>
                        <div id="studentsList"></div>
                    </div>

                    <div id="adminSectionSchedule" style="display:none;">
                        <div class="admin-header">
                            <h3>📅 Расписание</h3>
                            <div class="admin-actions">
                                <button class="btn btn-success" type="button" onclick="showGenerateScheduleForm()">🪄 Автогенерация</button>
                                <button class="btn btn-primary" type="button" onclick="showAddLessonForm()">➕ Занятие</button>
                            </div>
                        </div>
                        <div id="scheduleList"></div>
                    </div>

                    <div id="adminSectionFeedback" style="display:none;">
                        <h3>💬 Обратная связь</h3>
                        <div id="feedbackList"></div>
                    </div>
                </div>
            </div>
        `;

        container.querySelectorAll('.admin-sidebar li').forEach((item) => {
            item.addEventListener('click', function () {
                container.querySelectorAll('.admin-sidebar li').forEach((li) => li.classList.remove('active'));
                this.classList.add('active');

                const section = this.dataset.section;
                adminCurrentSection = section;

                container.querySelectorAll('[id^="adminSection"]').forEach((el) => {
                    el.style.display = 'none';
                });
                const target = document.getElementById(
                    `adminSection${section.charAt(0).toUpperCase() + section.slice(1)}`
                );
                if (target) {
                    target.style.display = 'block';
                    loadAdminSection(section);
                }
            });
        });

        loadAdminSection('dashboard');
    } catch (error) {
        container.innerHTML = `
            <div class="alert alert-danger">
                <p>❌ Ошибка загрузки: ${escapeHtml(error.message)}</p>
                <button class="btn btn-primary" type="button" onclick="loadAdminPanel()">🔄 Повторить</button>
            </div>
        `;
        console.error('Admin panel error:', error);
    }
}

function statCard(value, label) {
    return `
        <div class="stat-card">
            <span class="stat-number">${Number(value) || 0}</span>
            <span class="stat-label">${escapeHtml(label)}</span>
        </div>
    `;
}

async function loadAdminSection(section) {
    switch (section) {
        case 'users':
            await loadUsers();
            break;
        case 'instructors':
            await loadInstructors();
            break;
        case 'students':
            await loadStudents();
            break;
        case 'schedule':
            await loadAdminSchedule();
            break;
        case 'feedback':
            await loadAdminFeedback();
            break;
        default:
            break;
    }
}

// ========== ПОЛЬЗОВАТЕЛИ ==========

async function loadUsers() {
    const container = document.getElementById('usersList');
    if (!container) return;

    container.innerHTML = '<p class="muted">Загрузка...</p>';

    const result = await api('/admin/users');
    if (!result.ok) {
        container.innerHTML = `<p class="error">${escapeHtml(result.data.error || 'Ошибка загрузки')}</p>`;
        return;
    }

    const users = result.data.users || [];
    adminUsersCache = users;

    if (users.length === 0) {
        container.innerHTML = '<p class="muted">Нет пользователей</p>';
        return;
    }

    container.innerHTML = tableHtml(
        ['ID', 'Имя', 'Email', 'Роль', 'Телефон', 'Действия'],
        users.map(
            (u) => `
            <tr>
                <td>${u.id}</td>
                <td>${escapeHtml(u.full_name || u.fullName || '-')}</td>
                <td>${escapeHtml(u.email)}</td>
                <td><span class="badge badge-${escapeHtml(u.role)}">${escapeHtml(u.role)}</span></td>
                <td>${escapeHtml(u.phone || '-')}</td>
                <td>
                    <button class="btn btn-sm btn-warning" type="button" onclick="editUser(${u.id})" title="Редактировать">✏️</button>
                    <button class="btn btn-sm btn-danger" type="button" onclick="deleteUser(${u.id})" title="Удалить">🗑️</button>
                </td>
            </tr>`,
        )
    );
}

function tableHtml(headers, rows) {
    return `
        <div class="admin-table-wrapper">
            <table class="admin-table">
                <thead>
                    <tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
                </thead>
                <tbody>${rows.join('')}</tbody>
            </table>
        </div>
    `;
}

/** Модальное окно добавления пользователя (роль можно предвыбрать). */
function showAddUserForm(predefinedRole) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeAddUserModal">&times;</span>
            <h2>Добавить пользователя</h2>
            <form id="addUserForm">
                <div class="form-group">
                    <label>ФИО</label>
                    <input type="text" id="addUserName" required maxlength="255">
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="addUserEmail" required>
                </div>
                <div class="form-group">
                    <label>Пароль (мин. 6 символов)</label>
                    <input type="password" id="addUserPassword" required minlength="6" autocomplete="new-password">
                </div>
                <div class="form-group">
                    <label>Телефон</label>
                    <input type="tel" id="addUserPhone" maxlength="20" placeholder="+375291234567">
                </div>
                <div class="form-group">
                    <label>Роль</label>
                    <select id="addUserRole">
                        <option value="student">Курсант</option>
                        <option value="instructor">Инструктор</option>
                        <option value="admin">Администратор</option>
                    </select>
                </div>
                <button type="submit" class="btn btn-primary">Сохранить</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);

    if (predefinedRole) modal.querySelector('#addUserRole').value = predefinedRole;

    modal.querySelector('#closeAddUserModal').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    modal.querySelector('#addUserForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const data = {
            fullName: modal.querySelector('#addUserName').value.trim(),
            email: modal.querySelector('#addUserEmail').value.trim(),
            password: modal.querySelector('#addUserPassword').value,
            phone: modal.querySelector('#addUserPhone').value.trim() || undefined,
            role: modal.querySelector('#addUserRole').value,
        };

        const result = await api('/admin/users', { method: 'POST', body: JSON.stringify(data) });

        if (result.ok) {
            toast('Пользователь добавлен 👍', 'success');
            modal.remove();
            loadUsers();
        } else {
            toast(result.data.error || result.data.errors?.[0]?.message || 'Ошибка добавления', 'error');
        }
    });
}

function editUser(id) {
    const user = adminUsersCache.find((u) => u.id === id);
    if (!user) return;

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeEditUserModal">&times;</span>
            <h2>Редактировать пользователя</h2>
            <form id="editUserForm">
                <div class="form-group">
                    <label>ФИО</label>
                    <input type="text" id="editUserName" required value="${escapeAttr(user.full_name || '')}" maxlength="255">
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="editUserEmail" required value="${escapeAttr(user.email || '')}">
                </div>
                <div class="form-group">
                    <label>Телефон</label>
                    <input type="tel" id="editUserPhone" maxlength="20" value="${escapeAttr(user.phone || '')}">
                </div>
                <div class="form-group">
                    <label>Роль</label>
                    <select id="editUserRole">
                        <option value="student">Курсант</option>
                        <option value="instructor">Инструктор</option>
                        <option value="admin">Администратор</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Новый пароль <span class="muted">(оставьте пустым, чтобы не менять)</span></label>
                    <input type="password" id="editUserPassword" minlength="6" autocomplete="new-password">
                </div>
                <button type="submit" class="btn btn-primary">Сохранить</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#editUserRole').value = user.role || 'student';

    modal.querySelector('#closeEditUserModal').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    modal.querySelector('#editUserForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            fullName: modal.querySelector('#editUserName').value.trim(),
            email: modal.querySelector('#editUserEmail').value.trim(),
            phone: modal.querySelector('#editUserPhone').value.trim() || null,
            role: modal.querySelector('#editUserRole').value,
        };
        const newPassword = modal.querySelector('#editUserPassword').value;
        if (newPassword) payload.password = newPassword;

        const result = await api(`/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) });

        if (result.ok) {
            toast('Данные обновлены ✅', 'success');
            modal.remove();
            loadUsers();
        } else {
            toast(result.data.error || result.data.errors?.[0]?.message || 'Ошибка обновления', 'error');
        }
    });
}

async function deleteUser(id) {
    const user = adminUsersCache.find((u) => u.id === id);
    const name = user ? user.full_name || user.email : '';
    if (!confirm(`Удалить пользователя ${name}? Вместе с ним удалятся его занятия.`)) return;

    const result = await api(`/admin/users/${id}`, { method: 'DELETE' });

    if (result.ok) {
        toast('Пользователь удалён', 'info');
        loadUsers();
    } else {
        toast(result.data.error || 'Ошибка удаления', 'error');
    }
}

// ========== ИНСТРУКТОРЫ ==========

async function loadInstructors() {
    const container = document.getElementById('instructorsList');
    if (!container) return;

    container.innerHTML = '<p class="muted">Загрузка...</p>';

    const result = await api('/admin/instructors');
    if (!result.ok) {
        container.innerHTML = `<p class="error">${escapeHtml(result.data.error || 'Ошибка загрузки')}</p>`;
        return;
    }

    const instructors = result.data.instructors || [];
    adminInstructorsCache = instructors;

    if (instructors.length === 0) {
        container.innerHTML = '<p class="muted">Нет инструкторов</p>';
        return;
    }

    container.innerHTML = tableHtml(
        ['ID', 'Имя', 'Email', 'Авто', 'Курсантов', 'Предстоящих', 'Действия'],
        instructors.map(
            (i) => `
            <tr>
                <td>${i.id}</td>
                <td>${escapeHtml(i.full_name || '-')}</td>
                <td>${escapeHtml(i.email)}</td>
                <td>${escapeHtml([i.car_brand, i.car_model].filter(Boolean).join(' ') || '—')}
                    ${i.car_number ? `<span class="muted">(${escapeHtml(i.car_number)})</span>` : ''}</td>
                <td>${Number(i.active_students) || 0}</td>
                <td>${Number(i.upcoming_lessons) || 0}</td>
                <td>
                    <button class="btn btn-sm btn-danger" type="button" onclick="deleteInstructor(${i.id})" title="Удалить">🗑️</button>
                </td>
            </tr>`,
        )
    );
}

async function deleteInstructor(id) {
    const instructor = adminInstructorsCache.find((i) => i.id === id);
    if (!confirm(`Удалить инструктора ${instructor ? instructor.full_name : ''}? Его курсанты останутся без инструктора, занятия будут удалены.`)) return;

    const result = await api(`/admin/instructors/${id}`, { method: 'DELETE' });

    if (result.ok) {
        toast('Инструктор удалён', 'info');
        loadInstructors();
    } else {
        toast(result.data.error || 'Ошибка удаления', 'error');
    }
}

// ========== КУРСАНТЫ ==========

async function loadStudents() {
    const container = document.getElementById('studentsList');
    if (!container) return;

    container.innerHTML = '<p class="muted">Загрузка...</p>';

    const result = await api('/admin/students');
    if (!result.ok) {
        container.innerHTML = `<p class="error">${escapeHtml(result.data.error || 'Ошибка загрузки')}</p>`;
        return;
    }

    const students = result.data.students || [];
    adminStudentsCache = students;

    if (students.length === 0) {
        container.innerHTML = '<p class="muted">Нет курсантов</p>';
        return;
    }

    container.innerHTML = tableHtml(
        ['ID', 'Имя', 'Email', 'Инструктор', 'Часы', 'Действия'],
        students.map((s) => {
            const done = Number(s.hours_completed) || 0;
            const total = Number(s.total_hours_required) || 36;
            return `
            <tr>
                <td>${s.id}</td>
                <td>${escapeHtml(s.full_name || '-')}</td>
                <td>${escapeHtml(s.email)}</td>
                <td>${escapeHtml(s.instructor_name || 'Не назначен')}</td>
                <td>${done}/${total}</td>
                <td>
                    <button class="btn btn-sm btn-warning" type="button"
                            onclick="assignInstructor(${s.id})" title="Назначить инструктора">👨‍🏫</button>
                    <button class="btn btn-sm btn-danger" type="button"
                            onclick="deleteStudent(${s.id})" title="Удалить">🗑️</button>
                </td>
            </tr>`;
        })
    );
}

/** Назначение инструктора через выпадающий список (вместо ввода ID вручную). */
async function assignInstructor(studentId) {
    const student = adminStudentsCache.find((s) => s.id === studentId);
    if (!student) return;

    let instructors = adminInstructorsCache;
    if (instructors.length === 0) {
        const result = await api('/admin/instructors');
        instructors = result.ok ? result.data.instructors : [];
        adminInstructorsCache = instructors;
    }

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeAssignModal">&times;</span>
            <h2>👨‍🏫 Назначить инструктора</h2>
            <p class="muted">${escapeHtml(student.full_name || '')}</p>
            <form id="assignForm">
                <div class="form-group">
                    <label>Инструктор</label>
                    <select id="assignInstructorSelect">
                        <option value="">— не назначен —</option>
                        ${instructors
                            .map(
                                (i) =>
                                    `<option value="${i.id}" ${student.instructor_id === i.id ? 'selected' : ''}>
                                        ${escapeHtml(i.full_name)} ${i.car_number ? `· ${escapeHtml(i.car_number)}` : ''}
                                     </option>`,
                            )
                            .join('')}
                    </select>
                </div>
                <button type="submit" class="btn btn-primary">Сохранить</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#closeAssignModal').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    modal.querySelector('#assignForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const value = modal.querySelector('#assignInstructorSelect').value;

        const result = await api(`/admin/students/${studentId}/assign`, {
            method: 'PUT',
            body: JSON.stringify({ instructorId: value ? Number(value) : null }),
        });

        if (result.ok) {
            toast('Инструктор назначен 👨‍🏫', 'success');
            modal.remove();
            loadStudents();
        } else {
            toast(result.data.error || 'Ошибка назначения', 'error');
        }
    });
}

async function deleteStudent(id) {
    const student = adminStudentsCache.find((s) => s.id === id);
    if (!confirm(`Удалить курсанта ${student ? student.full_name : ''}? Его занятия и оценки будут удалены.`)) return;

    const result = await api(`/admin/students/${id}`, { method: 'DELETE' });

    if (result.ok) {
        toast('Курсант удалён', 'info');
        loadStudents();
    } else {
        toast(result.data.error || 'Ошибка удаления', 'error');
    }
}

// ========== РАСПИСАНИЕ ==========

async function loadAdminSchedule() {
    const container = document.getElementById('scheduleList');
    if (!container) return;

    container.innerHTML = '<p class="muted">Загрузка...</p>';

    const result = await api(`/admin/schedule?startDate=${getToday()}&endDate=${getWeekEnd()}`);

    if (!result.ok) {
        container.innerHTML = `<p class="error">${escapeHtml(result.data.error || 'Ошибка загрузки')}</p>`;
        return;
    }

    const schedule = result.data.schedule || [];

    if (schedule.length === 0) {
        container.innerHTML = '<p class="muted">Нет занятий на ближайшие 30 дней</p>';
        return;
    }

    container.innerHTML = tableHtml(
        ['Дата', 'Время', 'Курсант', 'Инструктор', 'Статус', 'Действия'],
        schedule.map(
            (item) => `
            <tr>
                <td>${escapeHtml(fmtDate(item.date))}</td>
                <td>${escapeHtml(fmtTime(item.start_time))} – ${escapeHtml(fmtTime(item.end_time))}</td>
                <td>${escapeHtml(item.student_name || '-')}</td>
                <td>${escapeHtml(item.instructor_name || '-')}</td>
                <td><span class="status status-${escapeHtml(item.status)}">${escapeHtml(getStatusText(item.status))}</span></td>
                <td>
                    <button class="btn btn-sm btn-warning" type="button" onclick="editLesson(${item.id})" title="Редактировать">✏️</button>
                    <button class="btn btn-sm btn-danger" type="button" onclick="deleteLesson(${item.id})" title="Удалить">🗑️</button>
                </td>
            </tr>`,
        )
    );

    container.dataset.schedule = JSON.stringify(schedule);
}

/** Кэш людей для выпадающих списков в формах занятий. */
async function loadPeopleForSelects() {
    if (adminStudentsCache.length === 0) {
        const r = await api('/admin/students');
        if (r.ok) adminStudentsCache = r.data.students || [];
    }
    if (adminInstructorsCache.length === 0) {
        const r = await api('/admin/instructors');
        if (r.ok) adminInstructorsCache = r.data.instructors || [];
    }
    return { students: adminStudentsCache, instructors: adminInstructorsCache };
}

async function showAddLessonForm() {
    const { students, instructors } = await loadPeopleForSelects();

    if (!students.length || !instructors.length) {
        toast('Сначала добавьте хотя бы одного курсанта и инструктора', 'error');
        return;
    }

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeAddLessonModal">&times;</span>
            <h2>➕ Новое занятие</h2>
            <form id="addLessonForm">
                <div class="form-group">
                    <label>Курсант</label>
                    <select id="addLessonStudent" required>
                        ${students
                            .map((s) => `<option value="${s.id}">${escapeHtml(s.full_name)}</option>`)
                            .join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Инструктор</label>
                    <select id="addLessonInstructor" required>
                        ${instructors
                            .map((i) => `<option value="${i.id}">${escapeHtml(i.full_name)}</option>`)
                            .join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Дата</label>
                    <input type="date" id="addLessonDate" required value="${getToday()}">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Начало</label>
                        <input type="time" id="addLessonStart" required value="10:00">
                    </div>
                    <div class="form-group">
                        <label>Конец <span class="muted">(по умолчанию 1.5 ч)</span></label>
                        <input type="time" id="addLessonEnd">
                    </div>
                </div>
                <div class="form-group">
                    <label>Заметка</label>
                    <input type="text" id="addLessonNotes" maxlength="1000" placeholder="Например: отработка парковки">
                </div>
                <button type="submit" class="btn btn-primary">Создать занятие</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#closeAddLessonModal').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    modal.querySelector('#addLessonForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            studentId: Number(modal.querySelector('#addLessonStudent').value),
            instructorId: Number(modal.querySelector('#addLessonInstructor').value),
            date: modal.querySelector('#addLessonDate').value,
            startTime: modal.querySelector('#addLessonStart').value,
            endTime: modal.querySelector('#addLessonEnd').value || undefined,
            notes: modal.querySelector('#addLessonNotes').value.trim() || undefined,
        };

        const result = await api('/admin/schedule', { method: 'POST', body: JSON.stringify(payload) });

        if (result.ok) {
            toast('Занятие создано 📅', 'success');
            modal.remove();
            loadAdminSchedule();
        } else {
            toast(result.data.error || result.data.errors?.[0]?.message || 'Ошибка добавления', 'error');
        }
    });
}

async function editLesson(id) {
    const container = document.getElementById('scheduleList');
    const schedule = JSON.parse(container?.dataset?.schedule || '[]');
    const lesson = schedule.find((s) => s.id === id);
    if (!lesson) return;

    const { students, instructors } = await loadPeopleForSelects();

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeEditLessonModal">&times;</span>
            <h2>✏️ Редактировать занятие</h2>
            <form id="editLessonForm">
                <div class="form-group">
                    <label>Курсант</label>
                    <select id="editLessonStudent" required>
                        ${students
                            .map(
                                (s) =>
                                    `<option value="${s.id}" ${s.id === lesson.student_id ? 'selected' : ''}>${escapeHtml(s.full_name)}</option>`,
                            )
                            .join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Инструктор</label>
                    <select id="editLessonInstructor" required>
                        ${instructors
                            .map(
                                (i) =>
                                    `<option value="${i.id}" ${i.id === lesson.instructor_id ? 'selected' : ''}>${escapeHtml(i.full_name)}</option>`,
                            )
                            .join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Дата</label>
                    <input type="date" id="editLessonDate" required value="${escapeAttr(
                        typeof lesson.date === 'string' ? lesson.date.slice(0, 10) : getToday(),
                    )}">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Начало</label>
                        <input type="time" id="editLessonStart" required value="${escapeAttr(fmtTime(lesson.start_time))}">
                    </div>
                    <div class="form-group">
                        <label>Конец</label>
                        <input type="time" id="editLessonEnd" value="${escapeAttr(fmtTime(lesson.end_time))}">
                    </div>
                </div>
                <div class="form-group">
                    <label>Заметка</label>
                    <input type="text" id="editLessonNotes" maxlength="1000" value="${escapeAttr(lesson.notes || '')}">
                </div>
                <button type="submit" class="btn btn-primary">Сохранить</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#closeEditLessonModal').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    modal.querySelector('#editLessonForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            studentId: Number(modal.querySelector('#editLessonStudent').value),
            instructorId: Number(modal.querySelector('#editLessonInstructor').value),
            date: modal.querySelector('#editLessonDate').value,
            startTime: modal.querySelector('#editLessonStart').value,
            endTime: modal.querySelector('#editLessonEnd').value || undefined,
            notes: modal.querySelector('#editLessonNotes').value.trim() || undefined,
        };

        const result = await api(`/admin/schedule/${id}`, { method: 'PUT', body: JSON.stringify(payload) });

        if (result.ok) {
            toast('Занятие обновлено ✅', 'success');
            modal.remove();
            loadAdminSchedule();
        } else {
            toast(result.data.error || result.data.errors?.[0]?.message || 'Ошибка обновления', 'error');
        }
    });
}

async function deleteLesson(id) {
    if (!confirm('Удалить занятие?')) return;

    const result = await api(`/admin/schedule/${id}`, { method: 'DELETE' });

    if (result.ok) {
        toast('Занятие удалено', 'info');
        loadAdminSchedule();
    } else {
        toast(result.data.error || 'Ошибка удаления', 'error');
    }
}

/** Автогенерация расписания под инструктора на период. */
async function showGenerateScheduleForm() {
    const { instructors } = await loadPeopleForSelects();

    if (!instructors.length) {
        toast('Сначала добавьте инструктора', 'error');
        return;
    }

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeGenerateModal">&times;</span>
            <h2>🪄 Автогенерация расписания</h2>
            <p class="muted">Занятия расставляются только в свободные слоты инструктора и курсантов.</p>
            <form id="generateForm">
                <div class="form-group">
                    <label>Инструктор</label>
                    <select id="generateInstructor" required>
                        ${instructors.map((i) => `<option value="${i.id}">${escapeHtml(i.full_name)}</option>`).join('')}
                    </select>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>С</label>
                        <input type="date" id="generateStart" required value="${getToday()}">
                    </div>
                    <div class="form-group">
                        <label>По</label>
                        <input type="date" id="generateEnd" required value="${getWeekEnd(7)}">
                    </div>
                </div>
                <div class="form-group">
                    <label><input type="checkbox" id="generateSkipWeekends"> Пропускать выходные (сб/вс)</label>
                </div>
                <button type="submit" class="btn btn-primary">Сгенерировать</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#closeGenerateModal').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    modal.querySelector('#generateForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            instructorId: Number(modal.querySelector('#generateInstructor').value),
            startDate: modal.querySelector('#generateStart').value,
            endDate: modal.querySelector('#generateEnd').value,
            skipWeekends: modal.querySelector('#generateSkipWeekends').checked,
        };

        const result = await api('/schedule/generate', { method: 'POST', body: JSON.stringify(payload) });

        if (result.ok) {
            toast(`Создано занятий: ${result.data.generated} 🪄`, 'success');
            modal.remove();
            loadAdminSchedule();
        } else {
            toast(result.data.error || result.data.errors?.[0]?.message || 'Ошибка генерации', 'error');
        }
    });
}

// ========== ОБРАТНАЯ СВЯЗЬ ==========

async function loadAdminFeedback() {
    const container = document.getElementById('feedbackList');
    if (!container) return;

    container.innerHTML = '<p class="muted">Загрузка...</p>';

    const result = await api('/admin/feedback');

    if (!result.ok) {
        container.innerHTML = `<p class="error">${escapeHtml(result.data.error || 'Ошибка загрузки')}</p>`;
        return;
    }

    const feedbacks = result.data.feedbacks || [];

    if (feedbacks.length === 0) {
        container.innerHTML = '<p class="muted">Сообщений нет</p>';
        return;
    }

    container.innerHTML = tableHtml(
        ['ID', 'Пользователь', 'Тема', 'Сообщение', 'Статус', 'Дата', 'Действия'],
        feedbacks.map((f) => {
            const message = String(f.message || '');
            const statusClass =
                f.status === 'new' ? 'badge-new' : f.status === 'read' || f.status === 'done' ? 'badge-read' : 'badge-instructor';
            return `
            <tr>
                <td>${f.id}</td>
                <td>${escapeHtml(f.user_name || 'Аноним')}</td>
                <td>${escapeHtml(f.subject)}</td>
                <td>${escapeHtml(message.substring(0, 60))}${message.length > 60 ? '…' : ''}</td>
                <td><span class="badge ${statusClass}">${escapeHtml(f.status || 'new')}</span></td>
                <td>${escapeHtml(f.created_at ? String(f.created_at).slice(0, 10) : '-')}</td>
                <td>
                    <button class="btn btn-sm btn-primary" type="button" onclick="viewFeedback(${f.id})" title="Открыть">👁️</button>
                    <button class="btn btn-sm btn-success" type="button" onclick="markFeedbackRead(${f.id})" title="Прочитано">✅</button>
                    <button class="btn btn-sm btn-danger" type="button" onclick="deleteFeedback(${f.id})" title="Удалить">🗑️</button>
                </td>
            </tr>`;
        })
    );
}

async function viewFeedback(id) {
    const result = await api(`/admin/feedback/${id}`);

    if (!result.ok) {
        toast('Не удалось загрузить сообщение', 'error');
        return;
    }

    const f = result.data.feedback;
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" id="closeFeedbackModal">&times;</span>
            <h2>📬 Сообщение #${f.id}</h2>
            <p class="muted">
                От: <b>${escapeHtml(f.user_name || 'Аноним')}</b>
                ${f.email ? ` · ${escapeHtml(f.email)}` : ''}
                <br>Дата: ${escapeHtml(String(f.created_at || '').slice(0, 10))}
                · Статус: <span class="badge badge-instructor">${escapeHtml(f.status)}</span>
            </p>
            <p><b>${escapeHtml(f.subject)}</b></p>
            <div class="feedback-body">${escapeHtml(f.message)}</div>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#closeFeedbackModal').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

async function markFeedbackRead(id) {
    const result = await api(`/admin/feedback/${id}/read`, { method: 'PUT' });

    if (result.ok) {
        toast('Сообщение отмечено как прочитанное', 'success');
        loadAdminFeedback();
    } else {
        toast(result.data.error || 'Ошибка', 'error');
    }
}

async function deleteFeedback(id) {
    if (!confirm('Удалить сообщение?')) return;

    const result = await api(`/admin/feedback/${id}`, { method: 'DELETE' });

    if (result.ok) {
        toast('Сообщение удалено', 'info');
        loadAdminFeedback();
    } else {
        toast(result.data.error || 'Ошибка удаления', 'error');
    }
}
