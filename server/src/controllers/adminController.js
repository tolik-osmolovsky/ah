const User = require('../models/User');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const pool = require('../config/database');

/** Дата "сегодня" и "сегодня + 30 дней" в формате YYYY-MM-DD. */
function defaultRange(startDate, endDate) {
    const pad = (n) => String(n).padStart(2, '0');
    const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const today = new Date();
    const inMonth = new Date();
    inMonth.setDate(inMonth.getDate() + 30);
    return [startDate || toStr(today), endDate || toStr(inMonth)];
}

function isValidDate(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

// ========== СТАТИСТИКА ДАШБОРДА ==========

exports.getStats = async (req, res) => {
    try {
        const query = `
            SELECT
                (SELECT count(*) FROM users)::int as total_users,
                (SELECT count(*) FROM students)::int as total_students,
                (SELECT count(*) FROM instructors)::int as total_instructors,
                (SELECT count(*) FROM schedules)::int as total_lessons,
                (SELECT count(*) FROM schedules
                  WHERE date = CURRENT_DATE
                    AND status IN ('scheduled', 'confirmed', 'completed'))::int as today_lessons,
                (SELECT count(*) FROM schedules
                  WHERE date >= CURRENT_DATE AND status = 'scheduled')::int as upcoming_lessons,
                (SELECT count(*) FROM feedback WHERE status = 'new')::int as feedback_count
        `;
        const result = await pool.query(query);
        const s = result.rows[0];

        res.json({
            success: true,
            totalUsers: s.total_users,
            totalStudents: s.total_students,
            totalInstructors: s.total_instructors,
            totalLessons: s.total_lessons,
            todayLessons: s.today_lessons,
            upcomingLessons: s.upcoming_lessons,
            feedbackCount: s.feedback_count,
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({ error: 'Ошибка получения статистики' });
    }
};

// ========== ПОЛЬЗОВАТЕЛИ ==========

exports.getUsers = async (req, res) => {
    try {
        const { role } = req.query;
        const users = await User.getAll(role && ['admin', 'instructor', 'student'].includes(role) ? role : null);
        res.json({ success: true, users });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ error: 'Ошибка получения пользователей' });
    }
};

exports.createUser = async (req, res) => {
    const { email, password, fullName, phone, role } = req.body;

    try {
        const existing = await User.findByEmail(email);
        if (existing) {
            return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
        }

        const user = await User.create({
            email,
            password,
            full_name: fullName,
            phone: phone || null,
            role,
        });

        try {
            if (role === 'instructor') {
                await Instructor.create({ user_id: user.id, max_hours_per_day: 12 });
            } else if (role === 'student') {
                await Student.create({ user_id: user.id, start_date: new Date().toISOString().slice(0, 10) });
            }
        } catch (profileError) {
            // Не оставляем пользователя без профиля: откатываем создание
            await User.delete(user.id).catch(() => {});
            throw profileError;
        }

        res.status(201).json({ success: true, user });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
        }
        console.error('Create user error:', error);
        res.status(500).json({ error: 'Ошибка создания пользователя' });
    }
};

exports.updateUser = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (id === req.user.id && req.body.role && req.body.role !== 'admin') {
            return res.status(400).json({ error: 'Нельзя понизить собственную роль' });
        }

        const user = await User.update(id, req.body);
        if (!user) {
            return res.status(400).json({ error: 'Некорректные данные для обновления' });
        }

        res.json({ success: true, user });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
        }
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Ошибка обновления пользователя' });
    }
};

exports.deleteUser = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (id === req.user.id) {
            return res.status(400).json({ error: 'Нельзя удалить собственную учётную запись' });
        }

        const user = await User.delete(id);
        if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

        res.json({ success: true, message: 'Пользователь удалён' });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ error: 'Ошибка удаления пользователя' });
    }
};

// ========== ИНСТРУКТОРЫ И КУРСАНТЫ ==========

exports.getInstructors = async (req, res) => {
    try {
        const instructors = await Instructor.getAll();
        res.json({ success: true, instructors });
    } catch (error) {
        console.error('Get instructors error:', error);
        res.status(500).json({ error: 'Ошибка получения инструкторов' });
    }
};

exports.deleteInstructor = async (req, res) => {
    const client = await pool.connect();
    try {
        const id = Number(req.params.id);
        const instructor = await Instructor.findById(id);
        if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });

        // Всё в одной транзакции: курсанты освобождаются, занятия и профиль удаляются
        await client.query('BEGIN');
        await client.query('UPDATE students SET instructor_id = NULL WHERE instructor_id = $1', [id]);
        await client.query('DELETE FROM schedules WHERE instructor_id = $1', [id]);
        await client.query('DELETE FROM instructors WHERE id = $1', [id]);
        await client.query('DELETE FROM users WHERE id = $1', [instructor.user_id]);
        await client.query('COMMIT');

        res.json({ success: true, message: 'Инструктор удалён' });
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('Delete instructor error:', error);
        res.status(500).json({ error: 'Ошибка удаления инструктора' });
    } finally {
        client.release();
    }
};

exports.getStudents = async (req, res) => {
    try {
        const students = await Student.getAll();
        res.json({ success: true, students });
    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({ error: 'Ошибка получения курсантов' });
    }
};

exports.deleteStudent = async (req, res) => {
    const client = await pool.connect();
    try {
        const id = Number(req.params.id);
        const student = await Student.findById(id);
        if (!student) return res.status(404).json({ error: 'Курсант не найден' });

        await client.query('BEGIN');
        await client.query('DELETE FROM schedules WHERE student_id = $1', [id]);
        await client.query('DELETE FROM students WHERE id = $1', [id]);
        await client.query('DELETE FROM users WHERE id = $1', [student.user_id]);
        await client.query('COMMIT');

        res.json({ success: true, message: 'Курсант удалён' });
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('Delete student error:', error);
        res.status(500).json({ error: 'Ошибка удаления курсанта' });
    } finally {
        client.release();
    }
};

exports.assignInstructor = async (req, res) => {
    try {
        const studentId = Number(req.params.id);
        const { instructorId } = req.body;

        const student = await Student.findById(studentId);
        if (!student) return res.status(404).json({ error: 'Курсант не найден' });

        if (instructorId !== null) {
            const instructor = await Instructor.findById(instructorId);
            if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });
        }

        const updated = await Student.assignInstructor(studentId, instructorId);
        res.json({ success: true, student: updated });
    } catch (error) {
        console.error('Assign instructor error:', error);
        res.status(500).json({ error: 'Ошибка назначения инструктора' });
    }
};

// ========== РАСПИСАНИЕ ==========

exports.getSchedules = async (req, res) => {
    try {
        let { startDate, endDate } = req.query;
        [startDate, endDate] = defaultRange(
            isValidDate(startDate) ? startDate : null,
            isValidDate(endDate) ? endDate : null,
        );

        const schedules = await pool.query(
            `
            SELECT s.*,
                   u1.full_name as student_name,
                   u2.full_name as instructor_name
            FROM schedules s
            JOIN students st ON s.student_id = st.id
            JOIN users u1 ON st.user_id = u1.id
            JOIN instructors i ON s.instructor_id = i.id
            JOIN users u2 ON i.user_id = u2.id
            WHERE s.date BETWEEN $1 AND $2
            ORDER BY s.date, s.start_time
            `,
            [startDate, endDate],
        );

        // `schedule` — основное имя (его ждёт клиент), `schedules` — совместимость
        res.json({ success: true, schedule: schedules.rows, schedules: schedules.rows });
    } catch (error) {
        console.error('Get schedules error:', error);
        res.status(500).json({ error: 'Ошибка получения расписания' });
    }
};

// ========== ОБРАТНАЯ СВЯЗЬ ==========

exports.getFeedback = async (req, res) => {
    try {
        const { status } = req.query;
        const statuses = ['new', 'in_progress', 'done', 'read'];

        let query = `
            SELECT f.*, u.full_name as user_name, u.email
            FROM feedback f
            LEFT JOIN users u ON f.user_id = u.id
        `;
        const params = [];

        if (status && statuses.includes(status)) {
            query += ' WHERE f.status = $1';
            params.push(status);
        }

        query += ' ORDER BY f.created_at DESC';

        const result = await pool.query(query, params);

        // `feedbacks` — имя, которое ждёт клиент; `feedback` оставлено для совместимости
        res.json({ success: true, feedbacks: result.rows, feedback: result.rows });
    } catch (error) {
        console.error('Get feedback error:', error);
        res.status(500).json({ error: 'Ошибка получения обратной связи' });
    }
};

exports.getFeedbackById = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const result = await pool.query(
            `SELECT f.*, u.full_name as user_name, u.email
             FROM feedback f
             LEFT JOIN users u ON f.user_id = u.id
             WHERE f.id = $1`,
            [id],
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Обращение не найдено' });
        }

        res.json({ success: true, feedback: result.rows[0] });
    } catch (error) {
        console.error('Get feedback by id error:', error);
        res.status(500).json({ error: 'Ошибка получения обращения' });
    }
};

exports.updateFeedback = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const status = req.body.status;
        const allowed = ['new', 'in_progress', 'done', 'read'];

        if (!allowed.includes(status)) {
            return res.status(400).json({ error: 'Недопустимый статус обращения' });
        }

        const result = await pool.query(
            'UPDATE feedback SET status = $1 WHERE id = $2 RETURNING *',
            [status, id],
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Обращение не найдено' });
        }

        res.json({ success: true, feedback: result.rows[0] });
    } catch (error) {
        console.error('Update feedback error:', error);
        res.status(500).json({ error: 'Ошибка обновления обращения' });
    }
};

exports.deleteFeedback = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const result = await pool.query('DELETE FROM feedback WHERE id = $1 RETURNING id', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Обращение не найдено' });
        }

        res.json({ success: true, message: 'Обращение удалено' });
    } catch (error) {
        console.error('Delete feedback error:', error);
        res.status(500).json({ error: 'Ошибка удаления обращения' });
    }
};
