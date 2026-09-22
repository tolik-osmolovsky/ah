const User = require('../models/User');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const { generateToken } = require('../config/auth');

/** Создание профиля под роль; при ошибке — откатываем пользователя, чтобы не было "полуаккаунтов". */
async function createProfile(user, role) {
    try {
        if (role === 'instructor') {
            await Instructor.create({ user_id: user.id, max_hours_per_day: 12 });
        } else if (role === 'student') {
            await Student.create({
                user_id: user.id,
                start_date: new Date().toISOString().slice(0, 10),
            });
        }
    } catch (error) {
        await User.delete(user.id).catch(() => {});
        throw error;
    }
}

// Регистрация
exports.register = async (req, res) => {
    try {
        const { email, password, fullName, phone, role } = req.body;

        const existingUser = await User.findByEmail(email);
        if (existingUser) {
            return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
        }

        const user = await User.create({
            email,
            password,
            full_name: fullName,
            phone: phone || null,
            role,
        });

        await createProfile(user, role);

        const token = generateToken(user);

        res.status(201).json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                fullName: user.full_name,
                phone: user.phone,
                role: user.role,
            },
        });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
        }
        console.error('Register error:', error);
        res.status(500).json({ error: 'Ошибка регистрации' });
    }
};

// Вход
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findByEmail(email);
        if (!user) {
            return res.status(401).json({ error: 'Неверный email или пароль' });
        }

        const { comparePassword } = require('../config/auth');
        let isValid = false;
        try {
            isValid = await comparePassword(password, user.password_hash);
        } catch (err) {
            // Битый хеш в БД — считаем пароль неверным, но не роняем запрос
            console.error('Password compare error:', err.message);
            isValid = false;
        }

        if (!isValid) {
            return res.status(401).json({ error: 'Неверный email или пароль' });
        }

        const token = generateToken(user);

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                fullName: user.full_name,
                role: user.role,
                phone: user.phone,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Ошибка входа' });
    }
};

// Получение текущего пользователя
exports.getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        res.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                fullName: user.full_name,
                phone: user.phone,
                role: user.role,
                createdAt: user.created_at,
            },
        });
    } catch (error) {
        console.error('GetMe error:', error);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
};
