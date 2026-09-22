const Schedule = require('../models/Schedule');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const ScheduleGenerator = require('../services/scheduleGenerator');

const DEFAULT_LESSON_HOURS = 1.5;
const DEFAULT_MAX_HOURS_PER_DAY = 12;

/** Время окончания занятия (время начала + длительность в часах). */
function calculateEndTime(startTime, hours) {
    const [h, m] = startTime.split(':').map(Number);
    const totalMinutes = h * 60 + m + Math.round(hours * 60);
    const endH = Math.floor(totalMinutes / 60);
    const endM = totalMinutes % 60;
    return `${String(endH % 24).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

function hoursBetween(startTime, endTime) {
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    return (eh * 60 + em - (sh * 60 + sm)) / 60;
}

/**
 * Проверка прав на управление занятием:
 *  - админ — всегда,
 *  - инструктор — только свои занятия,
 *  - курсант — только своё занятие (может отменить своё).
 */
async function canManageSchedule(req, schedule) {
    if (req.user.role === 'admin') return true;

    if (req.user.role === 'instructor') {
        const instructor = await Instructor.findByUserId(req.user.id);
        return !!instructor && instructor.id === schedule.instructor_id;
    }

    if (req.user.role === 'student') {
        const student = await Student.findByUserId(req.user.id);
        return !!student && student.id === schedule.student_id;
    }

    return false;
}

// Создание занятия (админ)
exports.createSchedule = async (req, res) => {
    try {
        const { instructorId, studentId, date, startTime, endTime, notes } = req.body;
        const end = endTime || calculateEndTime(startTime, DEFAULT_LESSON_HOURS);

        if (end <= startTime) {
            return res.status(400).json({ error: 'Время окончания должно быть позже времени начала' });
        }

        const instructor = await Instructor.findById(instructorId);
        if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });

        const student = await Student.findById(studentId);
        if (!student) return res.status(404).json({ error: 'Курсант не найден' });

        // Нет пересечений у инструктора
        const instructorFree = await Schedule.checkAvailability(instructorId, date, startTime, end);
        if (!instructorFree) {
            return res.status(409).json({ error: 'У инструктора уже есть занятие в это время' });
        }

        // Нет пересечений у курсанта
        const studentFree = await Schedule.isStudentFree(studentId, date, startTime, end);
        if (!studentFree) {
            return res.status(409).json({ error: 'У курсанта уже есть занятие в это время' });
        }

        // Лимит часов в день у инструктора
        const maxHours = instructor.max_hours_per_day || DEFAULT_MAX_HOURS_PER_DAY;
        const dailyHours = await Schedule.getDailyHours(instructorId, date);
        if (dailyHours + hoursBetween(startTime, end) > maxHours) {
            return res.status(400).json({
                error: `Превышен лимит инструктора: ${maxHours} ч/день (занято ${dailyHours.toFixed(1)} ч)`,
            });
        }

        const schedule = await Schedule.create({
            instructor_id: instructorId,
            student_id: studentId,
            date,
            start_time: startTime,
            end_time: end,
            notes,
        });

        res.status(201).json({ success: true, schedule });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Занятие на это время уже существует' });
        }
        console.error('Create schedule error:', error);
        res.status(500).json({ error: 'Ошибка создания занятия' });
    }
};

// Обновление занятия (админ)
exports.updateSchedule = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const schedule = await Schedule.findById(id);
        if (!schedule) return res.status(404).json({ error: 'Занятие не найдено' });

        const { date, startTime, endTime, studentId, instructorId, notes } = req.body;

        const newDate = date || toIsoDate(schedule.date);
        const newStart = startTime || schedule.start_time.slice(0, 5);
        let newEnd = endTime || schedule.end_time.slice(0, 5);
        const newInstructor = instructorId || schedule.instructor_id;
        const newStudent = studentId || schedule.student_id;

        if (newEnd <= newStart) {
            return res.status(400).json({ error: 'Время окончания должно быть позже времени начала' });
        }

        if (newInstructor !== schedule.instructor_id) {
            const instructor = await Instructor.findById(newInstructor);
            if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });
        }
        if (newStudent !== schedule.student_id) {
            const student = await Student.findById(newStudent);
            if (!student) return res.status(404).json({ error: 'Курсант не найден' });
        }

        const instructorFree = await Schedule.checkAvailability(newInstructor, newDate, newStart, newEnd, id);
        if (!instructorFree) {
            return res.status(409).json({ error: 'У инструктора уже есть занятие в это время' });
        }
        const studentFree = await Schedule.isStudentFree(newStudent, newDate, newStart, newEnd, id);
        if (!studentFree) {
            return res.status(409).json({ error: 'У курсанта уже есть занятие в это время' });
        }

        const updated = await Schedule.update(id, {
            date: newDate,
            start_time: newStart,
            end_time: newEnd,
            student_id: newStudent,
            instructor_id: newInstructor,
            notes: notes !== undefined ? notes : undefined,
        });

        res.json({ success: true, schedule: updated });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Занятие на это время уже существует' });
        }
        console.error('Update schedule error:', error);
        res.status(500).json({ error: 'Ошибка обновления занятия' });
    }
};

// Удаление занятия (админ)
exports.deleteSchedule = async (req, res) => {
    try {
        const schedule = await Schedule.remove(Number(req.params.id));
        if (!schedule) return res.status(404).json({ error: 'Занятие не найдено' });
        res.json({ success: true, message: 'Занятие удалено' });
    } catch (error) {
        console.error('Delete schedule error:', error);
        res.status(500).json({ error: 'Ошибка удаления занятия' });
    }
};

// Отмена занятия
exports.cancelSchedule = async (req, res) => {
    try {
        const schedule = await Schedule.findById(Number(req.params.id));
        if (!schedule) return res.status(404).json({ error: 'Занятие не найдено' });

        if (!(await canManageSchedule(req, schedule))) {
            return res.status(403).json({ error: 'Нельзя отменять чужие занятия' });
        }

        if (schedule.status === 'cancelled') {
            return res.status(400).json({ error: 'Занятие уже отменено' });
        }

        const { reason } = req.body || {};
        const cancelled = await Schedule.cancel(schedule.id, reason);

        res.json({ success: true, schedule: cancelled });
    } catch (error) {
        console.error('Cancel schedule error:', error);
        res.status(500).json({ error: 'Ошибка отмены занятия' });
    }
};

// Отметка посещаемости (инструктор — свои занятия, админ — любые)
exports.markAttendance = async (req, res) => {
    try {
        const { status } = req.body;
        const schedule = await Schedule.findById(Number(req.params.id));
        if (!schedule) return res.status(404).json({ error: 'Занятие не найдено' });

        if (req.user.role !== 'admin') {
            const instructor = await Instructor.findByUserId(req.user.id);
            if (!instructor || instructor.id !== schedule.instructor_id) {
                return res.status(403).json({ error: 'Отмечать посещаемость может только инструктор занятия' });
            }
        }

        const updated = await Schedule.markAttendance(schedule.id, status);

        // Часы курсанта пересчитываются при любом изменении отметки
        await Student.updateHours(schedule.student_id);

        res.json({ success: true, schedule: updated });
    } catch (error) {
        console.error('Mark attendance error:', error);
        res.status(500).json({ error: 'Ошибка отметки посещаемости' });
    }
};

// Автоматическая генерация расписания (админ)
exports.generateSchedule = async (req, res) => {
    try {
        const { instructorId, startDate, endDate, skipWeekends, workStart, workEnd } = req.body;

        if (new Date(endDate) < new Date(startDate)) {
            return res.status(400).json({ error: 'Конечная дата раньше начальной' });
        }

        const instructor = await Instructor.findById(instructorId);
        if (!instructor) return res.status(404).json({ error: 'Инструктор не найден' });

        const generator = new ScheduleGenerator(require('../config/database'));
        const schedules = await generator.generateSchedule(instructorId, startDate, endDate, {
            skipWeekends: skipWeekends === true || skipWeekends === 'true',
            workStart,
            workEnd,
            maxHoursPerDay: instructor.max_hours_per_day,
        });

        res.json({
            success: true,
            generated: schedules.length,
            schedules,
        });
    } catch (error) {
        console.error('Generate schedule error:', error);
        res.status(500).json({ error: 'Ошибка генерации расписания' });
    }
};

/** Date (из БД) → строка YYYY-MM-DD без сдвига часовых поясов. */
function toIsoDate(value) {
    if (typeof value === 'string') return value.slice(0, 10);
    const d = new Date(value);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

exports.calculateEndTime = calculateEndTime;
