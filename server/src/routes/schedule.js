const express = require('express');
const router = express.Router();
const { 
    createSchedule, 
    cancelSchedule, 
    markAttendance,
    generateSchedule 
} = require('../controllers/scheduleController');
const { authenticate, checkRole } = require('../middleware/auth');
const { validate, scheduleValidation } = require('../middleware/validation');

// Все роуты требуют авторизации
router.use(authenticate);

// Создание занятия (только админ)
router.post('/create', checkRole(['admin']), validate(scheduleValidation), createSchedule);

// Отмена занятия
router.put('/:id/cancel', cancelSchedule);

// Отметка посещения
router.put('/:id/attendance', markAttendance);

// Автогенерация расписания (только админ)
router.post('/generate', checkRole(['admin']), generateSchedule);

module.exports = router;