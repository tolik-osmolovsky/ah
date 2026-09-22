const express = require('express');
const router = express.Router();
const { getSchedule, getProgress, getAttendance, getOverview } = require('../controllers/studentController');
const { authenticate, checkRole } = require('../middleware/auth');

router.use(authenticate);
router.use(checkRole(['student']));

// Всё для личного кабинета одним запросом
router.get('/overview', getOverview);

router.get('/schedule', getSchedule);
router.get('/progress', getProgress);
router.get('/attendance', getAttendance);

module.exports = router;
