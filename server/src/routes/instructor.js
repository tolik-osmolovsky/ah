const express = require('express');
const router = express.Router();
const {
    getProfile,
    getSchedule,
    getStudents,
    getStudentProgress,
    updateStudentProgress,
    getReport,
} = require('../controllers/instructorController');
const { authenticate, checkRole } = require('../middleware/auth');
const { validate, progressValidation } = require('../middleware/validation');

// Все роуты требуют авторизации и роли инструктора (или админа)
router.use(authenticate);
router.use(checkRole(['instructor', 'admin']));

// Профиль
router.get('/profile', getProfile);

// Расписание
router.get('/schedule', getSchedule);

// Курсанты
router.get('/students', getStudents);

// Прогресс курсанта
router.get('/students/:studentId/progress', validate(progressValidation.slice(0, 1)), getStudentProgress);

// Обновление прогресса
router.post('/students/:studentId/progress', validate(progressValidation), updateStudentProgress);

// Отчёты
router.get('/reports', getReport);

module.exports = router;
