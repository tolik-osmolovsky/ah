const pool = require('../config/database');

class ReportGenerator {
    // Отчет по курсанту
    async generateStudentReport(studentId, startDate, endDate) {
        const student = await this.getStudentInfo(studentId);
        const progress = await this.getStudentProgress(studentId);
        const attendance = await this.getStudentAttendance(studentId, startDate, endDate);
        const schedules = await this.getStudentSchedules(studentId, startDate, endDate);

        return {
            student,
            progress,
            attendance,
            schedules,
            summary: {
                total_lessons: attendance.total || 0,
                completed_lessons: attendance.completed || 0,
                attendance_rate: attendance.total > 0 
                    ? ((attendance.completed / attendance.total) * 100).toFixed(2)
                    : 0,
                total_hours: (attendance.total || 0) * 1.5,
                completed_hours: (attendance.completed || 0) * 1.5,
                skills_progress: progress
            }
        };
    }

    // Отчет по инструктору
    async generateInstructorReport(instructorId, startDate, endDate) {
        const instructor = await this.getInstructorInfo(instructorId);
        const students = await this.getInstructorStudents(instructorId);
        const schedules = await this.getInstructorSchedules(instructorId, startDate, endDate);
        const stats = this.calculateStats(schedules);

        return {
            instructor,
            students,
            schedules,
            stats: {
                ...stats,
                total_students: students.length,
                active_students: students.filter(s => s.is_active).length
            }
        };
    }

    // Отчет по автомобилю
    async generateCarReport(carNumber, startDate, endDate) {
        const query = `
            SELECT 
                i.car_brand,
                i.car_model,
                i.car_number,
                u.full_name as instructor_name,
                COUNT(s.id) as total_lessons,
                SUM(CASE WHEN s.status = 'completed' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN s.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
                SUM(CASE WHEN s.status = 'no_show' THEN 1 ELSE 0 END) as no_shows
            FROM instructors i
            JOIN users u ON i.user_id = u.id
            LEFT JOIN schedules s ON i.id = s.instructor_id
            WHERE i.car_number = $1
            AND s.date BETWEEN $2 AND $3
            GROUP BY i.id, i.car_brand, i.car_model, i.car_number, u.full_name
        `;
        
        const result = await pool.query(query, [carNumber, startDate, endDate]);
        return result.rows[0] || null;
    }

    // Вспомогательные методы
    async getStudentInfo(studentId) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone
            FROM students s
            JOIN users u ON s.user_id = u.id
            WHERE s.id = $1
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows[0];
    }

    async getStudentProgress(studentId) {
        const query = `
            SELECT 
                skill_type,
                COUNT(*) as lessons,
                ROUND(AVG(score), 2) as avg_score,
                MAX(score) as max_score,
                MIN(score) as min_score
            FROM progress
            WHERE student_id = $1
            GROUP BY skill_type
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows;
    }

    async getStudentAttendance(studentId, startDate, endDate) {
        const query = `
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
                SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END) as no_shows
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
        const completed = schedules.filter(s => s.status === 'completed').length;
        const cancelled = schedules.filter(s => s.status === 'cancelled').length;
        const noShows = schedules.filter(s => s.status === 'no_show').length;

        return {
            total_lessons: total,
            completed: completed,
            cancelled: cancelled,
            no_shows: noShows,
            completion_rate: total > 0 ? ((completed / total) * 100).toFixed(2) : 0,
            total_hours: total * 1.5,
            completed_hours: completed * 1.5
        };
    }
}

module.exports = ReportGenerator;