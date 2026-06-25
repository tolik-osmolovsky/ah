const pool = require('../config/database');

class Schedule {
    static async create(data) {
        const { instructor_id, student_id, date, start_time, end_time, notes } = data;
        
        const query = `
            INSERT INTO schedules (instructor_id, student_id, date, start_time, end_time, notes)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `;
        
        const result = await pool.query(query, [instructor_id, student_id, date, start_time, end_time, notes]);
        return result.rows[0];
    }

    static async findById(id) {
        const query = `
            SELECT s.*, 
                   u1.full_name as student_name,
                   u2.full_name as instructor_name
            FROM schedules s
            JOIN students st ON s.student_id = st.id
            JOIN users u1 ON st.user_id = u1.id
            JOIN instructors i ON s.instructor_id = i.id
            JOIN users u2 ON i.user_id = u2.id
            WHERE s.id = $1
        `;
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async update(id, data) {
        const fields = [];
        const values = [];
        let idx = 1;
        
        Object.keys(data).forEach(key => {
            if (key !== 'id') {
                fields.push(`${key} = $${idx}`);
                values.push(data[key]);
                idx++;
            }
        });
        
        values.push(id);
        const query = `
            UPDATE schedules 
            SET ${fields.join(', ')} 
            WHERE id = $${idx}
            RETURNING *
        `;
        
        const result = await pool.query(query, values);
        return result.rows[0];
    }

    static async cancel(id, reason) {
        const query = `
            UPDATE schedules 
            SET status = 'cancelled', notes = $1
            WHERE id = $2
            RETURNING *
        `;
        const result = await pool.query(query, [reason, id]);
        return result.rows[0];
    }

    static async markAttendance(id, status) {
        const query = `
            UPDATE schedules 
            SET status = $1
            WHERE id = $2
            RETURNING *
        `;
        const result = await pool.query(query, [status, id]);
        return result.rows[0];
    }

    static async checkAvailability(instructorId, date, startTime) {
        const query = `
            SELECT * FROM schedules
            WHERE instructor_id = $1 
            AND date = $2 
            AND start_time = $3
            AND status != 'cancelled'
        `;
        const result = await pool.query(query, [instructorId, date, startTime]);
        return result.rows.length === 0;
    }

    static async getDailyHours(instructorId, date) {
        const query = `
            SELECT SUM(EXTRACT(HOUR FROM (end_time - start_time)) + 
                       EXTRACT(MINUTE FROM (end_time - start_time)) / 60) as total_hours
            FROM schedules
            WHERE instructor_id = $1 
            AND date = $2
            AND status IN ('scheduled', 'completed')
        `;
        const result = await pool.query(query, [instructorId, date]);
        return parseFloat(result.rows[0].total_hours) || 0;
    }
}

module.exports = Schedule;