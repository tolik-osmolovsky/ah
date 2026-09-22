const pool = require('../config/database');

class Student {
    static async create(data) {
        const { user_id, instructor_id, start_date, expected_end_date, total_hours_required } = data;

        const query = `
            INSERT INTO students (user_id, instructor_id, start_date, expected_end_date, total_hours_required)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `;

        const result = await pool.query(query, [
            user_id,
            instructor_id || null,
            start_date || null,
            expected_end_date || null,
            total_hours_required || 36,
        ]);
        return result.rows[0];
    }

    static async findByUserId(userId) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone, i.user_id as instructor_user_id,
                   iu.full_name as instructor_name,
                   i.car_brand, i.car_model, i.car_number
            FROM students s
            JOIN users u ON s.user_id = u.id
            LEFT JOIN instructors i ON s.instructor_id = i.id
            LEFT JOIN users iu ON i.user_id = iu.id
            WHERE s.user_id = $1
        `;
        const result = await pool.query(query, [userId]);
        return result.rows[0];
    }

    static async findById(id) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone,
                   iu.full_name as instructor_name
            FROM students s
            JOIN users u ON s.user_id = u.id
            LEFT JOIN instructors i ON s.instructor_id = i.id
            LEFT JOIN users iu ON i.user_id = iu.id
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

    /**
     * Пересчёт пройденных часов из фактической длительности проведённых занятий
     * (раньше умножалось количество занятий на 1.5 часа, что врало при других длительностях).
     */
    static async updateHours(studentId) {
        const query = `
            UPDATE students
            SET hours_completed = COALESCE((
                SELECT ROUND(
                    SUM(EXTRACT(EPOCH FROM (end_time - start_time)) / 3600)::numeric, 1
                )
                FROM schedules
                WHERE student_id = $1 AND status = 'completed'
            ), 0)
            WHERE id = $1
            RETURNING *
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows[0];
    }

    /** Назначить (или снять) инструктора курсанту. */
    static async assignInstructor(studentId, instructorId) {
        const query = `
            UPDATE students
            SET instructor_id = $1
            WHERE id = $2
            RETURNING *
        `;
        const result = await pool.query(query, [instructorId || null, studentId]);
        return result.rows[0] || null;
    }

    static async getAttendance(studentId) {
        const query = `
            SELECT
                COUNT(*)::int as total_lessons,
                (COUNT(*) FILTER (WHERE status = 'completed'))::int as attended,
                (COUNT(*) FILTER (WHERE status = 'no_show'))::int as no_shows,
                (COUNT(*) FILTER (WHERE status = 'cancelled'))::int as cancelled,
                (COUNT(*) FILTER (WHERE status = 'scheduled'))::int as scheduled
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
