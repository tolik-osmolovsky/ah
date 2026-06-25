const Schedule = require('../models/Schedule');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const ScheduleGenerator = require('../services/scheduleGenerator');

// Создание занятия (только админ)
exports.createSchedule = async (req, res) => {
    try {
        const { instructorId, studentId, date, startTime, notes } = req.body;
        const endTime = calculateEndTime(startTime, 1.5); // 1.5 часа

        // Проверка доступности
        const isAvailable = await Schedule.checkAvailability(instructorId, date, startTime);
        if (!isAvailable) {
            return res.status(400).json({ error: 'Время занято' });
        }

        // Проверка лимита часов
        const dailyHours = await Schedule.getDailyHours(instructorId, date);
        if (dailyHours + 1.5 > 12) {
            return res.status(400).json({ error: 'Превышен лимит часов инструктора (12 часов)' });
        }

        const schedule = await Schedule.create({
            instructor_id: instructorId,
            student_id: studentId,
            date,
            start_time: startTime,
            end_time: endTime,
            notes
        });

        res.status(201).json({
            success: true,
            schedule
        });

    } catch (error) {
        console.error('Create schedule error:', error);
        res.status(500).json({ error: 'Ошибка создания занятия' });
    }
};

// Отмена занятия
exports.cancelSchedule = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        const schedule = await Schedule.cancel(id, reason);
        if (!schedule) {
            return res.status(404).json({ error: 'Занятие не найдено' });
        }

        res.json({
            success: true,
            schedule
        });

    } catch (error) {
        console.error('Cancel schedule error:', error);
        res.status(500).json({ error: 'Ошибка отмены занятия' });
    }
};

// Отметка посещения
exports.markAttendance = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body; // 'completed' или 'no_show'

        const schedule = await Schedule.markAttendance(id, status);
        if (!schedule) {
            return res.status(404).json({ error: 'Занятие не найдено' });
        }

        // Обновление часов студента
        if (status === 'completed') {
            await Student.updateHours(schedule.student_id);
        }

        res.json({
            success: true,
            schedule
        });

    } catch (error) {
        console.error('Mark attendance error:', error);
        res.status(500).json({ error: 'Ошибка отметки посещения' });
    }
};

// Автоматическая генерация расписания
exports.generateSchedule = async (req, res) => {
    try {
        const { instructorId, startDate, endDate } = req.body;

        const generator = new ScheduleGenerator(require('../config/database'));
        const schedules = await generator.generateSchedule(instructorId, startDate, endDate);

        res.json({
            success: true,
            generated: schedules.length,
            schedules
        });

    } catch (error) {
        console.error('Generate schedule error:', error);
        res.status(500).json({ error: 'Ошибка генерации расписания' });
    }
};

// Вспомогательная функция
function calculateEndTime(startTime, hours) {
    const [h, m] = startTime.split(':').map(Number);
    const totalMinutes = h * 60 + m + hours * 60;
    const endH = Math.floor(totalMinutes / 60);
    const endM = totalMinutes % 60;
    return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}