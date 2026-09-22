const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const Progress = require('../models/Progress');
const Schedule = require('../models/Schedule');
const ReportGenerator = require('../services/reportGenerator');
const { SKILL_TYPES } = require('../middleware/validation');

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

/**
 * Профиль инструктора текущего пользователя.
 * Для админа профиля инструктора нет — возвращаем null, а вызывающий код
 * обязан это учитывать (раньше это роняло запрос с TypeError).
 */
async function resolveInstructor(req) {
    return Instructor.findByUserId(req.user.id);
}

async function isAdmin(req) {
    return req.user.role === 'admin';
}

// Получение профиля инструктора
exports.getProfile = async (req, res) => {
    try {
        const instructor = await resolveInstructor(req);
        if (!instructor) {
            if (await isAdmin(req)) return res.json({ success: true, instructor: null, isAdmin: true });
            return res.status(404).json({ error: 'Инструктор не найден' });
        }
        res.json({ success: true, instructor });
    } catch (error) {
        console.error('Get instructor profile error:', error);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
};

// Получение расписания: инструктор видит своё, админ — всё
exports.getSchedule = async (req, res) => {
    try {
        const [startDate, endDate] = defaultRange(req.query.startDate, req.query.endDate);

        if (await isAdmin(req)) {
            const schedule = await Schedule.findAll(startDate, endDate);
            return res.json({ success: true, schedule });
        }

        const instructor = await resolveInstructor(req);
        if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });

        const schedule = await Instructor.getSchedule(instructor.id, startDate, endDate);
        res.json({ success: true, schedule });
    } catch (error) {
        console.error('Get instructor schedule error:', error);
        res.status(500).json({ error: 'Ошибка получения расписания' });
    }
};

// Получение курсантов: инструктор — своих, админ — всех
exports.getStudents = async (req, res) => {
    try {
        if (await isAdmin(req)) {
            const students = await Student.getAll();
            return res.json({ success: true, students });
        }

        const instructor = await resolveInstructor(req);
        if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });

        const students = await Instructor.getStudents(instructor.id);
        res.json({ success: true, students });
    } catch (error) {
        console.error('Get instructor students error:', error);
        res.status(500).json({ error: 'Ошибка получения курсантов' });
    }
};

/**
 * Проверка, что текущий пользователь может работать с этим курсантом:
 * админ — с любым, инструктор — только со своим.
 */
async function assertStudentAccess(req, student) {
    if (!student) return { allowed: false, status: 404, message: 'Курсант не найден' };
    if (await isAdmin(req)) return { allowed: true };

    const instructor = await resolveInstructor(req);
    if (!instructor) return { allowed: false, status: 404, message: 'Инструктор не найден' };
    if (student.instructor_id !== instructor.id) {
        return { allowed: false, status: 403, message: 'Доступ запрещён' };
    }
    return { allowed: true };
}

// Получение прогресса курсанта
exports.getStudentProgress = async (req, res) => {
    try {
        const student = await Student.findById(Number(req.params.studentId));
        const access = await assertStudentAccess(req, student);
        if (!access.allowed) return res.status(access.status).json({ error: access.message });

        const [progress, attendance] = await Promise.all([
            Progress.getStats(student.id),
            Student.getAttendance(student.id),
        ]);

        res.json({ success: true, progress, attendance, student });
    } catch (error) {
        console.error('Get student progress error:', error);
        res.status(500).json({ error: 'Ошибка получения прогресса' });
    }
};

// Обновление прогресса курсанта
exports.updateStudentProgress = async (req, res) => {
    try {
        const { skillType, score, notes, scheduleId } = req.body;

        if (!SKILL_TYPES.includes(skillType)) {
            return res.status(400).json({ error: 'Неизвестный тип навыка' });
        }
        const scoreNum = Number(score);
        if (!Number.isInteger(scoreNum) || scoreNum < 0 || scoreNum > 100) {
            return res.status(400).json({ error: 'Оценка должна быть числом от 0 до 100' });
        }

        const student = await Student.findById(Number(req.params.studentId));
        const access = await assertStudentAccess(req, student);
        if (!access.allowed) return res.status(access.status).json({ error: access.message });

        // Занятие, к которому привязана оценка, должно принадлежать этому курсанту
        if (scheduleId) {
            const schedule = await Schedule.findById(Number(scheduleId));
            if (!schedule || schedule.student_id !== student.id) {
                return res.status(400).json({ error: 'Занятие не относится к этому курсанту' });
            }
        }

        const progress = await Progress.create({
            student_id: student.id,
            schedule_id: scheduleId || null,
            skill_type: skillType,
            score: scoreNum,
            instructor_notes: notes || null,
        });

        res.status(201).json({ success: true, progress });
    } catch (error) {
        console.error('Update student progress error:', error);
        res.status(500).json({ error: 'Ошибка обновления прогресса' });
    }
};

// Формирование отчёта (использует ReportGenerator — единый источник логики отчётов)
exports.getReport = async (req, res) => {
    try {
        const type = req.query.type || 'instructor';
        const [startDate, endDate] = defaultRange(req.query.startDate, req.query.endDate);
        const generator = new ReportGenerator();

        let report;

        if (type === 'student') {
            const studentId = Number(req.query.id);
            if (!studentId) return res.status(400).json({ error: 'Укажите ID курсанта (id)' });

            const student = await Student.findById(studentId);
            const access = await assertStudentAccess(req, student);
            if (!access.allowed) return res.status(access.status).json({ error: access.message });

            report = await generator.generateStudentReport(studentId, startDate, endDate);
        } else if (type === 'instructor') {
            let instructorId = Number(req.query.id);
            if (!instructorId) {
                const instructor = await resolveInstructor(req);
                if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });
                instructorId = instructor.id;
            } else if (!(await isAdmin(req))) {
                const own = await resolveInstructor(req);
                if (!own || own.id !== instructorId) {
                    return res.status(403).json({ error: 'Доступ запрещён' });
                }
            }
            report = await generator.generateInstructorReport(instructorId, startDate, endDate);
        } else if (type === 'car') {
            const carNumber = req.query.carNumber;
            if (carNumber) {
                report = await generator.generateCarReport(carNumber, startDate, endDate);
            } else {
                let instructorId = Number(req.query.id);
                if (!instructorId) {
                    const own = await resolveInstructor(req);
                    if (!own) return res.status(404).json({ error: 'Инструктор не найден' });
                    instructorId = own.id;
                }
                report = await generator.generateCarReportByInstructor(instructorId, startDate, endDate);
            }
            if (!report) return res.status(404).json({ error: 'Автомобиль не найден' });
        } else {
            return res.status(400).json({ error: 'Неизвестный тип отчёта' });
        }

        res.json({ success: true, report, period: { startDate, endDate } });
    } catch (error) {
        console.error('Get report error:', error);
        res.status(500).json({ error: 'Ошибка формирования отчёта' });
    }
};
