const express = require('express');
const router = express.Router();
const { register, login, getMe } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate, registerValidation, loginValidation } = require('../middleware/validation');
const { rateLimit } = require('../middleware/rateLimit');

// Защита от перебора паролей: не больше 20 попыток в минуту с одного IP
const authLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, keyPrefix: 'auth' });

// Регистрация (админа можно создать только из админ-панели)
router.post('/register', authLimiter, validate(registerValidation), register);

// Вход
router.post('/login', authLimiter, validate(loginValidation), login);

// Получение текущего пользователя
router.get('/me', authenticate, getMe);

module.exports = router;
