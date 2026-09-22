const pool = require('../config/database');

/**
 * Генератор отчётов. Единственное место, где считаются сводки —
 * контроллеры только возвращают результат наружу.
 */
class ReportGenerator {
    // Отчёт по курсанту
    async generateStudentReport(studentId, startDate, endDate) {
        const student = await this.getStudentInfo(studentId);
        if (!student) return null;

        const [progress, attendance, schedules] = await Promise.all([
            this.getStudentProgress(studentId),
            this.getStudentAttendance(studentId, startDate, endDate),
            this.getStudentSchedules(studentId, startDate, endDate),
        ]);

        const total = attendance.total || 0;
        const completed = attendance.completed || 0;

        return {
            student,
            progress,
            attendance,
            schedules,
            summary: {
                total_lessons: total,
                completed_lessons: completed,
                cancelled_lessons: attendance.cancelled || 0,
                no_shows: attendance.no_shows || 0,
                attendance_rate: total > 0 ? ((completed / total) * 100).toFixed(2) : 0,
                total_hours: this.round(total * 1.5),
                completed_hours: this.round(completed * 1.5),
                hours_completed: Number(student.hours_completed) || 0,
                hours_required: Number(student.total_hours_required) || 36,
                skills_progress: progress,
            },
        };
    }

    // Отчёт по инструктору
    async generateInstructorReport(instructorId, startDate, endDate) {
        const instructor = await this.getInstructorInfo(instructorId);
        if (!instructor) return null;

        const [students, schedules] = await Promise.all([
            this.getInstructorStudents(instructorId),
            this.getInstructorSchedules(instructorId, startDate, endDate),
        ]);

        const stats = this.calculateStats(schedules);

        return {
            instructor,
            students,
            schedules,
            stats: {
                ...stats,
                total_students: students.length,
                active_students: students.filter((s) => s.is_active).length,
            },
        };
    }

    // Отчёт по автомобилю (по номеру авто)
    async generateCarReport(carNumber, startDate, endDate) {
        const query = `
            SELECT
                i.id as instructor_id,
                i.car_brand,
                i.car_model,
                i.car_number,
                u.full_name as instructor_name,
                COUNT(s.id)::int as total_lessons,
                (COUNT(s.id) FILTER (WHERE s.status = 'completed'))::int as completed,
                (COUNT(s.id) FILTER (WHERE s.status = 'cancelled'))::int as cancelled,
                (COUNT(s.id) FILTER (WHERE s.status = 'no_show'))::int as no_shows
            FROM instructors i
            JOIN users u ON i.user_id = u.id
            LEFT JOIN schedules s ON i.id = s.instructor_id AND s.date BETWEEN $2 AND $3
            WHERE i.car_number = $1
            GROUP BY i.id, i.car_brand, i.car_model, i.car_number, u.full_name
        `;
        const result = await pool.query(query, [carNumber, startDate, endDate]);
        return result.rows[0] || null;
    }

    // Отчёт по автомобилю инструктора
    async generateCarReportByInstructor(instructorId, startDate, endDate) {
        const instructor = await this.getInstructorInfo(instructorId);
        if (!instructor || !instructor.car_number) return null;

        const report = await this.generateCarReport(instructor.car_number, startDate, endDate);
        if (!report) {
            // У авто ещё не было занятий — всё равно отдаём карточку
            return {
                instructor_id: instructor.id,
                car_brand: instructor.car_brand,
                car_model: instructor.car_model,
                car_number: instructor.car_number,
                instructor_name: instructor.full_name,
                total_lessons: 0,
                completed: 0,
                cancelled: 0,
                no_shows: 0,
            };
        }
        return report;
    }

    // Вспомогательные методы
    async getStudentInfo(studentId) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone, iu.full_name as instructor_name
            FROM students s
            JOIN users u ON s.user_id = u.id
            LEFT JOIN instructors i ON s.instructor_id = i.id
            LEFT JOIN users iu ON i.user_id = iu.id
            WHERE s.id = $1
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows[0];
    }

    async getStudentProgress(studentId) {
        const query = `
            SELECT
                skill_type,
                COUNT(*)::int as lessons,
                ROUND(AVG(score), 2) as avg_score,
                MAX(score)::int as max_score,
                MIN(score)::int as min_score
            FROM progress
            WHERE student_id = $1
            GROUP BY skill_type
            ORDER BY skill_type
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows;
    }

    async getStudentAttendance(studentId, startDate, endDate) {
        const query = `
            SELECT
                COUNT(*)::int as total,
                (COUNT(*) FILTER (WHERE status = 'completed'))::int as completed,
                (COUNT(*) FILTER (WHERE status = 'cancelled'))::int as cancelled,
                (COUNT(*) FILTER (WHERE status = 'no_show'))::int as no_shows
            FROM schedules
            WHERE student_id = $1
              AND date BETWEEN $2 AND $3
        `;
        const result = await pool.query(query, [studentId, startDate, endDate]);
        return result.rows[0];
    }

    async getStudentSchedules(studentId, startDate, endDate) {
        const query = `
            SELECT s.*, u.full_name as instructor_name
            FROM schedules s
            JOIN instructors i ON s.instructor_id = i.id
            JOIN users u ON i.user_id = u.id
            WHERE s.student_id = $1
              AND s.date BETWEEN $2 AND $3
            ORDER BY s.date, s.start_time
        `;
        const result = await pool.query(query, [studentId, startDate, endDate]);
        return result.rows;
    }

    async getInstructorInfo(instructorId) {
        const query = `
            SELECT i.*, u.full_name, u.email, u.phone
            FROM instructors i
            JOIN users u ON i.user_id = u.id
            WHERE i.id = $1
        `;
        const result = await pool.query(query, [instructorId]);
        return result.rows[0];
    }

    async getInstructorStudents(instructorId) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone
            FROM students s
            JOIN users u ON s.user_id = u.id
            WHERE s.instructor_id = $1
              AND s.is_active = true
            ORDER BY u.full_name
        `;
        const result = await pool.query(query, [instructorId]);
        return result.rows;
    }

    async getInstructorSchedules(instructorId, startDate, endDate) {
        const query = `
            SELECT s.*, u.full_name as student_name
            FROM schedules s
            JOIN students st ON s.student_id = st.id
            JOIN users u ON st.user_id = u.id
            WHERE s.instructor_id = $1
              AND s.date BETWEEN $2 AND $3
            ORDER BY s.date, s.start_time
        `;
        const result = await pool.query(query, [instructorId, startDate, endDate]);
        return result.rows;
    }

    calculateStats(schedules) {
        const total = schedules.length;
        const completed = schedules.filter((s) => s.status === 'completed').length;
        const cancelled = schedules.filter((s) => s.status === 'cancelled').length;
        const noShows = schedules.filter((s) => s.status === 'no_show').length;

        return {
            total_lessons: total,
            completed,
            cancelled,
            no_shows: noShows,
            completion_rate: total > 0 ? ((completed / total) * 100).toFixed(2) : 0,
            total_hours: this.round(total * 1.5),
            completed_hours: this.round(completed * 1.5),
        };
    }

    round(value) {
        return Math.round(value * 100) / 100;
    }
}

module.exports = ReportGenerator;
