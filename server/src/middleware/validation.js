const { body, validationResult } = require('express-validator');

const validate = (validations) => {
    return async (req, res, next) => {
        await Promise.all(validations.map(validation => validation.run(req)));

        const errors = validationResult(req);
        if (errors.isEmpty()) {
            return next();
        }

        res.status(400).json({ 
            errors: errors.array().map(err => ({
                field: err.param,
                message: err.msg
            }))
        });
    };
};

// Валидаторы
const registerValidation = [
    body('email').isEmail().withMessage('Неверный формат email'),
    body('password').isLength({ min: 6 }).withMessage('Пароль должен быть минимум 6 символов'),
    body('fullName').notEmpty().withMessage('Имя обязательно'),
    body('phone').optional().isMobilePhone().withMessage('Неверный формат телефона'),
    body('role').isIn(['student', 'instructor']).withMessage('Неверная роль')
];

const loginValidation = [
    body('email').isEmail().withMessage('Неверный формат email'),
    body('password').notEmpty().withMessage('Пароль обязателен')
];

const scheduleValidation = [
    body('studentId').isInt().withMessage('ID студента обязателен'),
    body('date').isDate().withMessage('Неверная дата'),
    body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Неверное время')
];

module.exports = {
    validate,
    registerValidation,
    loginValidation,
    scheduleValidation
};