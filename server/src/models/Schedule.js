const pool = require('../config/database');

class Schedule {
    static async create(data) {
        const { instructor_id, student_id, date, start_time, end_time, notes } = data;

        const query = `
            INSERT INTO schedules (instructor_id, student_id, date, start_time, end_time, notes)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `;

        const result = await pool.query(query, [
            instructor_id,
            student_id,
            date,
            start_time,
            end_time,
            notes || null,
        ]);
        return result.rows[0];
    }

    static async findById(id) {
        const query = `
            SELECT s.*,
                   u1.full_name as student_name,
                   u2.full_name as instructor_name,
                   st.user_id as student_user_id,
                   i.user_id as instructor_user_id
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

    /** Все занятия за период (для админ-панели). */
    static async findAll(startDate, endDate) {
        const query = `
            SELECT s.*,
                   u1.full_name as student_name,
                   u2.full_name as instructor_name
            FROM schedules s
            JOIN students st ON s.student_id = st.id
            JOIN users u1 ON st.user_id = u1.id
            JOIN instructors i ON s.instructor_id = i.id
            JOIN users u2 ON i.user_id = u2.id
            WHERE s.date BETWEEN $1 AND $2
            ORDER BY s.date, s.start_time
        `;
        const result = await pool.query(query, [startDate, endDate]);
        return result.rows;
    }

    static async update(id, data) {
        const allowed = {
            instructor_id: 'instructor_id',
            student_id: 'student_id',
            date: 'date',
            start_time: 'start_time',
            end_time: 'end_time',
            notes: 'notes',
            status: 'status',
        };

        const fields = [];
        const values = [];
        let idx = 1;

        for (const [key, value] of Object.entries(data)) {
            const column = allowed[key];
            if (!column || value === undefined) continue;
            fields.push(`${column} = $${idx}`);
            values.push(value === '' ? null : value);
            idx += 1;
        }

        if (fields.length === 0) return null;

        values.push(id);
        const query = `
            UPDATE schedules
            SET ${fields.join(', ')}
            WHERE id = $${idx}
            RETURNING *
        `;
        const result = await pool.query(query, values);
        return result.rows[0] || null;
    }

    static async remove(id) {
        const query = 'DELETE FROM schedules WHERE id = $1 RETURNING *';
        const result = await pool.query(query, [id]);
        return result.rows[0] || null;
    }

    static async cancel(id, reason) {
        const query = `
            UPDATE schedules
            SET status = 'cancelled', notes = COALESCE($1, notes)
            WHERE id = $2 AND status != 'cancelled'
            RETURNING *
        `;
        const result = await pool.query(query, [reason || null, id]);
        // Если занятие уже было отменено — возвращаем его как есть, чтобы не падать
        if (result.rows[0]) return result.rows[0];
        return this.findById(id);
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

    /**
     * Проверка свободного времени с учётом ПЕРЕСЕЧЕНИЙ интервалов:
     * старая проверка ловила только точное совпадение времени начала
     * и пропускала занятия, накладывающиеся друг на друга.
     *
     * @returns {Promise<boolean>} true — слот свободен
     */
    static async checkAvailability(instructorId, date, startTime, endTime, excludeId = null) {
        const query = `
            SELECT id FROM schedules
            WHERE instructor_id = $1
              AND date = $2
              AND status != 'cancelled'
              AND start_time < $4
              AND end_time > $3
              AND ($5::int IS NULL OR id != $5)
            LIMIT 1
        `;
        const result = await pool.query(query, [instructorId, date, startTime, endTime, excludeId]);
        return result.rows.length === 0;
    }

    /** Свободен ли курсант в этот интервал (курсант не должен водить два авто сразу). */
    static async isStudentFree(studentId, date, startTime, endTime, excludeId = null) {
        const query = `
            SELECT id FROM schedules
            WHERE student_id = $1
              AND date = $2
              AND status != 'cancelled'
              AND start_time < $4
              AND end_time > $3
              AND ($5::int IS NULL OR id != $5)
            LIMIT 1
        `;
        const result = await pool.query(query, [studentId, date, startTime, endTime, excludeId]);
        return result.rows.length === 0;
    }

    /** Сколько часов инструктор уже занят в указанную дату. */
    static async getDailyHours(instructorId, date, excludeId = null) {
        const query = `
            SELECT COALESCE(
                SUM(EXTRACT(EPOCH FROM (end_time - start_time)) / 3600),
                0
            ) as total_hours
            FROM schedules
            WHERE instructor_id = $1
              AND date = $2
              AND status IN ('scheduled', 'confirmed', 'completed')
              AND ($3::int IS NULL OR id != $3)
        `;
        const result = await pool.query(query, [instructorId, date, excludeId]);
        return parseFloat(result.rows[0].total_hours) || 0;
    }
}

module.exports = Schedule;
