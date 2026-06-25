const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { submitFeedback } = require('../controllers/feedbackController');
const { optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validation');

const feedbackValidation = [
    body('subject').notEmpty().withMessage('Тема обязательна'),
    body('message').notEmpty().withMessage('Сообщение обязательно')
];

router.post('/', optionalAuth, validate(feedbackValidation), submitFeedback);

module.exports = router;
