const pool = require('../config/database');

class Student {
    static async create(data) {
        const { user_id, instructor_id, start_date, expected_end_date, total_hours_required } = data;
        
        const query = `
            INSERT INTO students (user_id, instructor_id, start_date, expected_end_date, total_hours_required)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `;
        
        const result = await pool.query(query, [user_id, instructor_id, start_date, expected_end_date, total_hours_required]);
        return result.rows[0];
    }

    static async findByUserId(userId) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone, i.user_id as instructor_user_id,
                   i.car_brand, i.car_model, i.car_number
            FROM students s
            JOIN users u ON s.user_id = u.id
            LEFT JOIN instructors i ON s.instructor_id = i.id
            WHERE s.user_id = $1
        `;
        const result = await pool.query(query, [userId]);
        return result.rows[0];
    }

    static async findById(id) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone
            FROM students s
            JOIN users u ON s.user_id = u.id
            WHERE s.id = $1
        `;
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async getSchedule(studentId, startDate, endDate) {
        const query = `
            SELECT s.*, u.full_name as instructor_name
            FROM schedules s
            JOIN instructors i ON s.instructor_id = i.id
            JOIN users u ON i.user_id = u.id
            WHERE s.student_id = $1 
            AND s.date BETWEEN $2 AND $3
            AND s.status != 'cancelled'
            ORDER BY s.date, s.start_time
        `;
        const result = await pool.query(query, [studentId, startDate, endDate]);
        return result.rows;
    }

    static async getProgress(studentId) {
        const query = `
            SELECT 
                skill_type,
                AVG(score) as average_score,
                COUNT(*) as lessons_count,
                MAX(date) as last_update
            FROM progress
            WHERE student_id = $1
            GROUP BY skill_type
            ORDER BY skill_type
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows;
    }

    static async updateHours(studentId) {
        const query = `
            UPDATE students 
            SET hours_completed = (
                SELECT COUNT(*) * 1.5 
                FROM schedules 
                WHERE student_id = $1 AND status = 'completed'
            )
            WHERE id = $1
            RETURNING *
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows[0];
    }

    static async getAttendance(studentId) {
        const query = `
            SELECT 
                COUNT(*) as total_lessons,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as attended,
                SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END) as no_shows,
                SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
            FROM schedules
            WHERE student_id = $1
            AND date <= CURRENT_DATE
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows[0];
    }

    static async getAll() {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone,
                   iu.full_name as instructor_name
            FROM students s
            JOIN users u ON s.user_id = u.id
            LEFT JOIN instructors i ON s.instructor_id = i.id
            LEFT JOIN users iu ON i.user_id = iu.id
            ORDER BY u.full_name
        `;
        const result = await pool.query(query);
        return result.rows;
    }
}

module.exports = Student;