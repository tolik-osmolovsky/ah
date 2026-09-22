const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { submitFeedback } = require('../controllers/feedbackController');
const { optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const { rateLimit } = require('../middleware/rateLimit');

const feedbackValidation = [
    body('subject').trim().notEmpty().withMessage('Тема обязательна').isLength({ max: 255 }).withMessage('Тема слишком длинная'),
    body('message').trim().notEmpty().withMessage('Сообщение обязательно').isLength({ max: 5000 }).withMessage('Сообщение слишком длинное'),
];

// Не чаще 10 сообщений в минуту
const feedbackLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, keyPrefix: 'feedback' });

router.post('/', feedbackLimiter, optionalAuth, validate(feedbackValidation), submitFeedback);

module.exports = router;
