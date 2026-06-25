const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const Progress = require('../models/Progress');
const Schedule = require('../models/Schedule');

// Получение профиля инструктора
exports.getProfile = async (req, res) => {
    try {
        const instructor = await Instructor.findByUserId(req.user.id);
        if (!instructor) {
            return res.status(404).json({ error: 'Инструктор не найден' });
        }

        res.json({
            success: true,
            instructor
        });

    } catch (error) {
        console.error('Get instructor profile error:', error);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
};

// Получение расписания инструктора
exports.getSchedule = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const instructor = await Instructor.findByUserId(req.user.id);

        if (!instructor) {
            return res.status(404).json({ error: 'Инструктор не найден' });
        }

        const schedule = await Instructor.getSchedule(instructor.id, startDate, endDate);

        res.json({
            success: true,
            schedule
        });

    } catch (error) {
        console.error('Get instructor schedule error:', error);
        res.status(500).json({ error: 'Ошибка получения расписания' });
    }
};

// Получение курсантов инструктора
exports.getStudents = async (req, res) => {
    try {
        const instructor = await Instructor.findByUserId(req.user.id);
        if (!instructor) {
            return res.status(404).json({ error: 'Инструктор не найден' });
        }

        const students = await Instructor.getStudents(instructor.id);

        res.json({
            success: true,
            students
        });

    } catch (error) {
        console.error('Get instructor students error:', error);
        res.status(500).json({ error: 'Ошибка получения курсантов' });
    }
};

// Получение прогресса курсанта
exports.getStudentProgress = async (req, res) => {
    try {
        const { studentId } = req.params;
        
        // Проверяем, что курсант принадлежит этому инструктору
        const instructor = await Instructor.findByUserId(req.user.id);
        const student = await Student.findById(studentId);
        
        if (!student || student.instructor_id !== instructor.id) {
            return res.status(403).json({ error: 'Доступ запрещен' });
        }

        const progress = await Progress.getStats(studentId);
        const attendance = await Student.getAttendance(studentId);

        res.json({
            success: true,
            progress,
            attendance,
            student
        });

    } catch (error) {
        console.error('Get student progress error:', error);
        res.status(500).json({ error: 'Ошибка получения прогресса' });
    }
};

// Обновление прогресса курсанта
exports.updateStudentProgress = async (req, res) => {
    try {
        const { studentId } = req.params;
        const { skillType, score, notes, scheduleId } = req.body;

        // Проверка доступа
        const instructor = await Instructor.findByUserId(req.user.id);
        const student = await Student.findById(studentId);
        
        if (!student || student.instructor_id !== instructor.id) {
            return res.status(403).json({ error: 'Доступ запрещен' });
        }

        const progress = await Progress.create({
            student_id: studentId,
            schedule_id: scheduleId,
            skill_type: skillType,
            score,
            instructor_notes: notes
        });

        res.json({
            success: true,
            progress
        });

    } catch (error) {
        console.error('Update student progress error:', error);
        res.status(500).json({ error: 'Ошибка обновления прогресса' });
    }
};

// Получение отчета
exports.getReport = async (req, res) => {
    try {
        const { type, id, startDate, endDate } = req.query;
        // type: 'student', 'instructor', 'car'
        
        let report = {};
        
        if (type === 'student') {
            // Отчет по курсанту
            report = await generateStudentReport(id, startDate, endDate);
        } else if (type === 'instructor') {
            // Отчет по инструктору
            report = await generateInstructorReport(id, startDate, endDate);
        } else if (type === 'car') {
            // Отчет по автомобилю
            report = await generateCarReport(id, startDate, endDate);
        }

        res.json({
            success: true,
            report
        });

    } catch (error) {
        console.error('Get report error:', error);
        res.status(500).json({ error: 'Ошибка формирования отчета' });
    }
};

// Вспомогательные функции для отчетов
async function generateStudentReport(studentId, startDate, endDate) {
    const student = await Student.findById(studentId);
    const progress = await Progress.getStats(studentId);
    const attendance = await Student.getAttendance(studentId);
    const schedules = await Student.getSchedule(studentId, startDate, endDate);

    return {
        student,
        progress,
        attendance,
        schedules,
        summary: {
            total_hours: attendance.total_lessons * 1.5,
            attendance_rate: attendance.total_lessons > 0 
                ? (attendance.attended / attendance.total_lessons * 100).toFixed(2) + '%'
                : '0%'
        }
    };
}

async function generateInstructorReport(instructorId, startDate, endDate) {
    const instructor = await Instructor.findById(instructorId);
    const students = await Instructor.getStudents(instructorId);
    const schedules = await Instructor.getSchedule(instructorId, startDate, endDate);
    
    const totalHours = schedules.length * 1.5;
    const completed = schedules.filter(s => s.status === 'completed').length;
    
    return {
        instructor,
        students,
        schedules,
        summary: {
            total_lessons: schedules.length,
            completed_lessons: completed,
            total_hours: totalHours,
            completion_rate: schedules.length > 0 
                ? (completed / schedules.length * 100).toFixed(2) + '%'
                : '0%',
            active_students: students.length
        }
    };
}

async function generateCarReport(instructorId, startDate, endDate) {
    const instructor = await Instructor.findById(instructorId);
    const schedules = await Instructor.getSchedule(instructorId, startDate, endDate);
    
    return {
        car: {
            brand: instructor.car_brand,
            model: instructor.car_model,
            number: instructor.car_number
        },
        instructor: {
            name: instructor.full_name
        },
        usage: {
            total_lessons: schedules.length,
            total_hours: schedules.length * 1.5,
            completed: schedules.filter(s => s.status === 'completed').length,
            cancelled: schedules.filter(s => s.status === 'cancelled').length
        }
    };
}