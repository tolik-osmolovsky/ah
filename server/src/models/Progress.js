const pool = require('../config/database');

class Progress {
    static async create(data) {
        const { student_id, schedule_id, skill_type, score, instructor_notes } = data;
        
        const query = `
            INSERT INTO progress (student_id, schedule_id, skill_type, score, instructor_notes)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `;
        
        const result = await pool.query(query, [student_id, schedule_id, skill_type, score, instructor_notes]);
        return result.rows[0];
    }

    static async findByStudent(studentId) {
        const query = `
            SELECT * FROM progress
            WHERE student_id = $1
            ORDER BY date DESC
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows;
    }

    static async getStats(studentId) {
        const query = `
            SELECT 
                skill_type,
                COUNT(*) as total_entries,
                ROUND(AVG(score), 2) as average_score,
                MAX(score) as max_score,
                MIN(score) as min_score,
                MAX(date) as last_update
            FROM progress
            WHERE student_id = $1
            GROUP BY skill_type
            ORDER BY skill_type
        `;
        const result = await pool.query(query, [studentId]);
        return result.rows;
    }

    static async getRecent(studentId, limit = 10) {
        const query = `
            SELECT p.*, s.date as lesson_date
            FROM progress p
            LEFT JOIN schedules s ON p.schedule_id = s.id
            WHERE p.student_id = $1
            ORDER BY p.date DESC
            LIMIT $2
        `;
        const result = await pool.query(query, [studentId, limit]);
        return result.rows;
    }
}

module.exports = Progress;