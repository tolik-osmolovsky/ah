const { body, param, validationResult } = require('express-validator');

/**
 * Обёртка над express-validator: выполняет все проверки
 * и возвращает единообразную ошибку 400.
 *
 * В express-validator v7 поле ошибки называется `path` (раньше было `param`),
 * поэтому берём его с запасным вариантом.
 */
const validate = (validations) => {
    return async (req, res, next) => {
        await Promise.all(validations.map((validation) => validation.run(req)));

        const errors = validationResult(req);
        if (errors.isEmpty()) {
            return next();
        }

        res.status(400).json({
            error: 'Некорректные данные',
            errors: errors.array().map((err) => ({
                field: err.path || err.param || (err.location === 'body' ? 'body' : err.location),
                message: err.msg,
            })),
        });
    };
};

const SKILL_TYPES = ['parking', 'city_driving', 'highway', 'maneuvers', 'theory'];
const LESSON_STATUS = ['scheduled', 'completed', 'cancelled', 'no_show'];

// Регистрация: создать можно только курсанта или инструктора (админа заводит админ)
const registerValidation = [
    body('email').isEmail().withMessage('Неверный формат email').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Пароль должен быть минимум 6 символов'),
    body('fullName').trim().notEmpty().withMessage('Имя обязательно').isLength({ max: 255 }),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 20 }).withMessage('Слишком длинный телефон'),
    body('role').isIn(['student', 'instructor']).withMessage('Неверная роль'),
];

// Создание пользователя из админ-панели: здесь разрешён и админ
const adminUserValidation = [
    body('email').isEmail().withMessage('Неверный формат email').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Пароль должен быть минимум 6 символов'),
    body('fullName').trim().notEmpty().withMessage('Имя обязательно').isLength({ max: 255 }),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 20 }).withMessage('Слишком длинный телефон'),
    body('role').isIn(['student', 'instructor', 'admin']).withMessage('Неверная роль'),
];

const loginValidation = [
    body('email').isEmail().withMessage('Неверный формат email').normalizeEmail(),
    body('password').notEmpty().withMessage('Пароль обязателен'),
];

// Создание занятия
const scheduleValidation = [
    body('instructorId').isInt({ min: 1 }).withMessage('ID инструктора обязателен'),
    body('studentId').isInt({ min: 1 }).withMessage('ID курсанта обязателен'),
    // Дату оставляем строкой YYYY-MM-DD — так однозначно для колонок типа DATE
    body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Неверная дата (ожидается ГГГГ-ММ-ДД)'),
    body('startTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Неверное время начала'),
    body('endTime').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Неверное время окончания'),
    body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }).withMessage('Заметка слишком длинная'),
];

// Отметка посещаемости
const attendanceValidation = [
    param('id').isInt({ min: 1 }).withMessage('Неверный ID занятия'),
    body('status').isIn(LESSON_STATUS).withMessage('Недопустимый статус занятия'),
];

// Отмена занятия
const cancelValidation = [
    param('id').isInt({ min: 1 }).withMessage('Неверный ID занятия'),
    body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Причина слишком длинная'),
];

// Оценка прогресса курсанта
const progressValidation = [
    param('studentId').isInt({ min: 1 }).withMessage('Неверный ID курсанта'),
    body('skillType').isIn(SKILL_TYPES).withMessage('Неизвестный навык'),
    body('score').isInt({ min: 0, max: 100 }).withMessage('Оценка должна быть от 0 до 100'),
    body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
    body('scheduleId').optional({ values: 'falsy' }).isInt({ min: 1 }),
];

// ID из параметров пути
const idParamValidation = [param('id').isInt({ min: 1 }).withMessage('Неверный ID')];

// Назначение инструктора курсанту (можно снять назначение передав instructorId: null)
const assignValidation = [
    param('id').isInt({ min: 1 }).withMessage('Неверный ID курсанта'),
    body('instructorId')
        .custom((value) => value === null || Number.isInteger(value))
        .withMessage('ID инструктора должен быть числом'),
];

// Генерация расписания
const generateScheduleValidation = [
    body('instructorId').isInt({ min: 1 }).withMessage('ID инструктора обязателен'),
    body('startDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Неверная начальная дата'),
    body('endDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Неверная конечная дата'),
    body('skipWeekends')
        .optional()
        .custom((v) => typeof v === 'boolean' || v === 'true' || v === 'false')
        .withMessage('skipWeekends должен быть true/false'),
];

module.exports = {
    validate,
    SKILL_TYPES,
    LESSON_STATUS,
    registerValidation,
    adminUserValidation,
    loginValidation,
    scheduleValidation,
    attendanceValidation,
    cancelValidation,
    progressValidation,
    idParamValidation,
    assignValidation,
    generateScheduleValidation,
};
