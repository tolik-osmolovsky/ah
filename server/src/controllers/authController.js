const User = require('../models/User');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const { generateToken } = require('../config/auth');

// Регистрация
exports.register = async (req, res) => {
    try {
        const { email, password, fullName, phone, role } = req.body;

        // Проверка существующего пользователя
        const existingUser = await User.findByEmail(email);
        if (existingUser) {
            return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
        }

        // Создание пользователя
        const user = await User.create({
            email,
            password,
            full_name: fullName,
            phone,
            role
        });

        // Создание профиля в зависимости от роли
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

        // Генерация токена
        const token = generateToken(user);

        res.status(201).json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                fullName: user.full_name,
                role: user.role
            }
        });

    } catch (error) {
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

        // Проверка пароля через bcrypt
        const { comparePassword } = require('../config/auth');
        const isValid = await comparePassword(password, user.password_hash);
        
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
                phone: user.phone
            }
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
                createdAt: user.created_at
            }
        });

    } catch (error) {
        console.error('GetMe error:', error);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
};