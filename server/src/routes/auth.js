const express = require('express');
const router = express.Router();
const { register, login, getMe } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate, registerValidation, loginValidation } = require('../middleware/validation');

// Регистрация
router.post('/register', validate(registerValidation), register);

// Вход
router.post('/login', validate(loginValidation), login);

// Получение текущего пользователя
router.get('/me', authenticate, getMe);

module.exports = router;