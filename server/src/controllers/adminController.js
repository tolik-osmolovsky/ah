const User = require('../models/User');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const Schedule = require('../models/Schedule');
const Progress = require('../models/Progress');

// Получение всех пользователей
exports.getUsers = async (req, res) => {
    try {
        const { role } = req.query;
        const users = await User.getAll(role);

        res.json({
            success: true,
            users
        });

    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ error: 'Ошибка получения пользователей' });
    }
};

// Создание пользователя (админ)
exports.createUser = async (req, res) => {
    try {
        const { email, password, fullName, phone, role } = req.body;

        const user = await User.create({
            email,
            password,
            full_name: fullName,
            phone,
            role
        });

        if (role === 'instructor') {
            await Instructor.create({
                user_id: user.id,
                max_hours_per_day: 12
            });
        } else if (role === 'student') {
            await Student.create({
                user_id: user.id
            });
        }

        res.status(201).json({
            success: true,
            user
        });

    } catch (error) {
        console.error('Create user error:', error);
        res.status(500).json({ error: 'Ошибка создания пользователя' });
    }
};

// Обновление пользователя
exports.updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;

        const user = await User.update(id, data);
        if (!user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        res.json({
            success: true,
            user
        });

    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Ошибка обновления пользователя' });
    }
};

// Удаление пользователя
exports.deleteUser = async (req, res) => {
    try {
        const { id } = req.params;

        const user = await User.delete(id);
        if (!user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        res.json({
            success: true,
            message: 'Пользователь удален'
        });

    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ error: 'Ошибка удаления пользователя' });
    }
};

// Получение всех инструкторов
exports.getInstructors = async (req, res) => {
    try {
        const instructors = await Instructor.getAll();

        res.json({
            success: true,
            instructors
        });

    } catch (error) {
        console.error('Get instructors error:', error);
        res.status(500).json({ error: 'Ошибка получения инструкторов' });
    }
};

// Получение всех студентов
exports.getStudents = async (req, res) => {
    try {
        const students = await Student.getAll();

        res.json({
            success: true,
            students
        });

    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({ error: 'Ошибка получения студентов' });
    }
};

// Получение всех занятий
exports.getSchedules = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const query = `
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
        `;
        
        const pool = require('../config/database');
        const result = await pool.query(query, [startDate, endDate]);

        res.json({
            success: true,
            schedules: result.rows
        });

    } catch (error) {
        console.error('Get schedules error:', error);
        res.status(500).json({ error: 'Ошибка получения расписания' });
    }
};

// Получение обратной связи
exports.getFeedback = async (req, res) => {
    try {
        const { status } = req.query;
        
        let query = `
            SELECT f.*, u.full_name, u.email
            FROM feedback f
            JOIN users u ON f.user_id = u.id
        `;
        
        const params = [];
        if (status) {
            query += ' WHERE f.status = $1';
            params.push(status);
        }
        
        query += ' ORDER BY f.created_at DESC';
        
        const pool = require('../config/database');
        const result = await pool.query(query, params);

        res.json({
            success: true,
            feedback: result.rows
        });

    } catch (error) {
        console.error('Get feedback error:', error);
        res.status(500).json({ error: 'Ошибка получения обратной связи' });
    }
};

// Обновление статуса обратной связи
exports.updateFeedback = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const pool = require('../config/database');
        const query = `
            UPDATE feedback 
            SET status = $1
            WHERE id = $2
            RETURNING *
        `;
        
        const result = await pool.query(query, [status, id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Обращение не найдено' });
        }

        res.json({
            success: true,
            feedback: result.rows[0]
        });

    } catch (error) {
        console.error('Update feedback error:', error);
        res.status(500).json({ error: 'Ошибка обновления обращения' });
    }
};