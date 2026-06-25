const Student = require('../models/Student');
const Progress = require('../models/Progress');

exports.getSchedule = async (req, res) => {
    try {
        const student = await Student.findByUserId(req.user.id);
        if (!student) {
            return res.status(404).json({ error: 'Курсант не найден' });
        }

        const { startDate, endDate } = req.query;
        const today = new Date().toISOString().split('T')[0];
        const weekEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        const schedule = await Student.getSchedule(
            student.id,
            startDate || today,
            endDate || weekEnd
        );

        res.json({ success: true, schedule });
    } catch (error) {
        console.error('Get student schedule error:', error);
        res.status(500).json({ error: 'Ошибка получения расписания' });
    }
};

exports.getProgress = async (req, res) => {
    try {
        const student = await Student.findByUserId(req.user.id);
        if (!student) {
            return res.status(404).json({ error: 'Курсант не найден' });
        }

        const progress = await Progress.getStats(student.id);
        res.json({ success: true, progress });
    } catch (error) {
        console.error('Get student progress error:', error);
        res.status(500).json({ error: 'Ошибка получения прогресса' });
    }
};

exports.getAttendance = async (req, res) => {
    try {
        const student = await Student.findByUserId(req.user.id);
        if (!student) {
            return res.status(404).json({ error: 'Курсант не найден' });
        }

        const attendance = await Student.getAttendance(student.id);
        res.json({ success: true, attendance });
    } catch (error) {
        console.error('Get student attendance error:', error);
        res.status(500).json({ error: 'Ошибка получения посещаемости' });
    }
};
