const express = require('express');
const router = express.Router();
const {
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    getInstructors,
    getStudents,
    getSchedules,
    getFeedback,
    updateFeedback
} = require('../controllers/adminController');
const { authenticate, checkRole } = require('../middleware/auth');
const { validate, registerValidation } = require('../middleware/validation');

// Все роуты требуют авторизации и роли админа
router.use(authenticate);
router.use(checkRole(['admin']));

// Управление пользователями
router.get('/users', getUsers);
router.post('/users', validate(registerValidation), createUser);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

// Инструктора и студенты
router.get('/instructors', getInstructors);
router.get('/students', getStudents);

// Расписание
router.get('/schedules', getSchedules);

// Обратная связь
router.get('/feedback', getFeedback);
router.put('/feedback/:id', updateFeedback);

module.exports = router;