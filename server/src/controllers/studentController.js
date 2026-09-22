const Student = require('../models/Student');
const Progress = require('../models/Progress');

function pad(n) {
    return String(n).padStart(2, '0');
}

function toStr(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function defaultRange(startDate, endDate) {
    const isValid = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
    const today = new Date();
    const inMonth = new Date();
    inMonth.setDate(inMonth.getDate() + 30);
    return [isValid(startDate) ? startDate : toStr(today), isValid(endDate) ? endDate : toStr(inMonth)];
}

/** Профиль курсанта или 404. */
async function getStudentOr404(req, res) {
    const student = await Student.findByUserId(req.user.id);
    if (!student) {
        res.status(404).json({ error: 'Профиль курсанта не найден' });
        return null;
    }
    return student;
}

exports.getSchedule = async (req, res) => {
    try {
        const student = await getStudentOr404(req, res);
        if (!student) return;

        const [startDate, endDate] = defaultRange(req.query.startDate, req.query.endDate);
        const schedule = await Student.getSchedule(student.id, startDate, endDate);

        res.json({ success: true, schedule });
    } catch (error) {
        console.error('Get student schedule error:', error);
        res.status(500).json({ error: 'Ошибка получения расписания' });
    }
};

exports.getProgress = async (req, res) => {
    try {
        const student = await getStudentOr404(req, res);
        if (!student) return;

        const progress = await Progress.getStats(student.id);
        res.json({ success: true, progress });
    } catch (error) {
        console.error('Get student progress error:', error);
        res.status(500).json({ error: 'Ошибка получения прогресса' });
    }
};

exports.getAttendance = async (req, res) => {
    try {
        const student = await getStudentOr404(req, res);
        if (!student) return;

        const attendance = await Student.getAttendance(student.id);
        res.json({ success: true, attendance });
    } catch (error) {
        console.error('Get student attendance error:', error);
        res.status(500).json({ error: 'Ошибка получения посещаемости' });
    }
};

/**
 * Всё для личного кабинета одним запросом:
 * профиль (часы, инструктор), ближайшие занятия, прогресс и посещаемость.
 */
exports.getOverview = async (req, res) => {
    try {
        const student = await getStudentOr404(req, res);
        if (!student) return;

        const [startDate, endDate] = defaultRange(req.query.startDate, req.query.endDate);

        const [schedule, progress, attendance] = await Promise.all([
            Student.getSchedule(student.id, startDate, endDate),
            Progress.getStats(student.id),
            Student.getAttendance(student.id),
        ]);

        res.json({
            success: true,
            profile: {
                id: student.id,
                fullName: student.full_name,
                email: student.email,
                phone: student.phone,
                instructorName: student.instructor_name || null,
                hoursCompleted: Number(student.hours_completed) || 0,
                totalHoursRequired: Number(student.total_hours_required) || 36,
                startDate: student.start_date,
                expectedEndDate: student.expected_end_date,
                isActive: student.is_active,
            },
            schedule,
            progress,
            attendance,
        });
    } catch (error) {
        console.error('Get student overview error:', error);
        res.status(500).json({ error: 'Ошибка загрузки данных кабинета' });
    }
};
