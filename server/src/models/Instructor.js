const pool = require('../config/database');

class Instructor {
    static async create(data) {
        const {
            user_id,
            experience = 0,
            max_hours_per_day = 12,
            car_brand = null,
            car_model = null,
            car_number = null,
        } = data;

        const query = `
            INSERT INTO instructors (user_id, experience, max_hours_per_day, car_brand, car_model, car_number)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `;

        const result = await pool.query(query, [
            user_id,
            experience,
            max_hours_per_day,
            car_brand,
            car_model,
            car_number,
        ]);
        return result.rows[0];
    }

    static async findByUserId(userId) {
        const query = `
            SELECT i.*, u.email, u.full_name, u.phone
            FROM instructors i
            JOIN users u ON i.user_id = u.id
            WHERE i.user_id = $1
        `;
        const result = await pool.query(query, [userId]);
        return result.rows[0];
    }

    static async findById(id) {
        const query = `
            SELECT i.*, u.email, u.full_name, u.phone
            FROM instructors i
            JOIN users u ON i.user_id = u.id
            WHERE i.id = $1
        `;
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async getStudents(instructorId) {
        const query = `
            SELECT s.*, u.full_name, u.email, u.phone,
                   (SELECT COUNT(*) FROM schedules
                    WHERE student_id = s.id AND status = 'completed')::int as lessons_completed
            FROM students s
            JOIN users u ON s.user_id = u.id
            WHERE s.instructor_id = $1 AND s.is_active = true
            ORDER BY u.full_name
        `;
        const result = await pool.query(query, [instructorId]);
        return result.rows;
    }

    static async getSchedule(instructorId, startDate, endDate) {
        const query = `
            SELECT s.*, u.full_name as student_name
            FROM schedules s
            JOIN students st ON s.student_id = st.id
            JOIN users u ON st.user_id = u.id
            WHERE s.instructor_id = $1
              AND s.date BETWEEN $2 AND $3
              AND s.status != 'cancelled'
            ORDER BY s.date, s.start_time
        `;
        const result = await pool.query(query, [instructorId, startDate, endDate]);
        return result.rows;
    }

    static async update(id, data) {
        const allowed = {
            experience: 'experience',
            max_hours_per_day: 'max_hours_per_day',
            car_brand: 'car_brand',
            car_model: 'car_model',
            car_number: 'car_number',
            is_active: 'is_active',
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
            UPDATE instructors
            SET ${fields.join(', ')}
            WHERE id = $${idx}
            RETURNING *
        `;
        const result = await pool.query(query, values);
        return result.rows[0] || null;
    }

    static async getAll() {
        const query = `
            SELECT i.*, u.full_name, u.email, u.phone,
                   (SELECT COUNT(*) FROM students
                    WHERE instructor_id = i.id AND is_active = true)::int as active_students,
                   (SELECT COUNT(*) FROM schedules
                    WHERE instructor_id = i.id AND date >= CURRENT_DATE
                      AND status IN ('scheduled', 'confirmed'))::int as upcoming_lessons
            FROM instructors i
            JOIN users u ON i.user_id = u.id
            WHERE i.is_active = true
            ORDER BY u.full_name
        `;
        const result = await pool.query(query);
        return result.rows;
    }
}

module.exports = Instructor;
