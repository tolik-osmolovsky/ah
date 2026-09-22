const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const scheduleController = require('../controllers/scheduleController');
const { authenticate, checkRole } = require('../middleware/auth');
const {
    validate,
    registerValidation,
    adminUserValidation,
    scheduleValidation,
    idParamValidation,
    assignValidation,
} = require('../middleware/validation');

// Все роуты требуют авторизации и роли админа
router.use(authenticate);
router.use(checkRole(['admin']));

// Статистика дашборда
router.get('/stats', adminController.getStats);

// Управление пользователями
router.get('/users', adminController.getUsers);
router.post('/users', validate(adminUserValidation), adminController.createUser);
router.put('/users/:id', validate(idParamValidation), adminController.updateUser);
router.delete('/users/:id', validate(idParamValidation), adminController.deleteUser);

// Инструкторы и курсанты
router.get('/instructors', adminController.getInstructors);
router.delete('/instructors/:id', validate(idParamValidation), adminController.deleteInstructor);
router.get('/students', adminController.getStudents);
router.delete('/students/:id', validate(idParamValidation), adminController.deleteStudent);
router.put('/students/:id/assign', validate(assignValidation), adminController.assignInstructor);

// Расписание (создание/редактирование — та же логика, что и в /api/schedule)
router.get('/schedule', adminController.getSchedules);
router.post('/schedule', validate(scheduleValidation), scheduleController.createSchedule);
router.put('/schedule/:id', validate(idParamValidation), scheduleController.updateSchedule);
router.delete('/schedule/:id', validate(idParamValidation), scheduleController.deleteSchedule);

// Обратная связь
router.get('/feedback', adminController.getFeedback);
router.get('/feedback/:id', validate(idParamValidation), adminController.getFeedbackById);
router.put('/feedback/:id', validate(idParamValidation), adminController.updateFeedback);
router.put('/feedback/:id/read', validate(idParamValidation), (req, res, next) => {
    req.body = { status: 'read' };
    next();
}, adminController.updateFeedback);
router.delete('/feedback/:id', validate(idParamValidation), adminController.deleteFeedback);

module.exports = router;
