const express = require('express');
const router = express.Router();
const {
    createSchedule,
    updateSchedule,
    deleteSchedule,
    cancelSchedule,
    markAttendance,
    generateSchedule,
} = require('../controllers/scheduleController');
const { authenticate, checkRole } = require('../middleware/auth');
const {
    validate,
    scheduleValidation,
    attendanceValidation,
    cancelValidation,
    idParamValidation,
    generateScheduleValidation,
} = require('../middleware/validation');

// Все роуты требуют авторизации
router.use(authenticate);

// Создание / редактирование / удаление / генерация — только админ
router.post('/create', checkRole(['admin']), validate(scheduleValidation), createSchedule);
router.put('/:id', checkRole(['admin']), validate(idParamValidation), updateSchedule);
router.delete('/:id', checkRole(['admin']), validate(idParamValidation), deleteSchedule);
router.post('/generate', checkRole(['admin']), validate(generateScheduleValidation), generateSchedule);

// Отмена занятия — админ, инструктор занятия или сам курсант (права проверяются в контроллере)
router.put('/:id/cancel', validate(cancelValidation), cancelSchedule);

// Отметка посещаемости — инструктор занятия или админ (права проверяются в контроллере)
router.put('/:id/attendance', validate(attendanceValidation), markAttendance);

module.exports = router;
