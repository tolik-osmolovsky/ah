const express = require('express');
const router = express.Router();
const { getSchedule, getProgress, getAttendance } = require('../controllers/studentController');
const { authenticate, checkRole } = require('../middleware/auth');

router.use(authenticate);
router.use(checkRole(['student']));

router.get('/schedule', getSchedule);
router.get('/progress', getProgress);
router.get('/attendance', getAttendance);

module.exports = router;
