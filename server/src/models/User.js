const pool = require('../config/database');
const { hashPassword, comparePassword } = require('../config/auth');

class User {
    static async create(userData) {
        const { email, password, full_name, phone, role } = userData;
        const hashedPassword = await hashPassword(password);
        
        const query = `
            INSERT INTO users (email, password_hash, full_name, phone, role)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, email, full_name, phone, role, created_at
        `;
        
        const result = await pool.query(query, [email, hashedPassword, full_name, phone, role]);
        return result.rows[0];
    }

    static async findByEmail(email) {
        const query = 'SELECT * FROM users WHERE email = $1';
        const result = await pool.query(query, [email]);
        return result.rows[0];
    }

    static async findById(id) {
        const query = 'SELECT id, email, full_name, phone, role, created_at FROM users WHERE id = $1';
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async update(id, data) {
        const fields = [];
        const values = [];
        let idx = 1;
        
        Object.keys(data).forEach(key => {
            fields.push(`${key} = $${idx}`);
            values.push(data[key]);
            idx++;
        });
        
        values.push(id);
        const query = `
            UPDATE users 
            SET ${fields.join(', ')} 
            WHERE id = $${idx}
            RETURNING id, email, full_name, phone, role
        `;
        
        const result = await pool.query(query, values);
        return result.rows[0];
    }

    static async delete(id) {
        const query = 'DELETE FROM users WHERE id = $1 RETURNING id';
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async getAll(role = null) {
        let query = 'SELECT id, email, full_name, phone, role, created_at FROM users';
        let params = [];
        
        if (role) {
            query += ' WHERE role = $1';
            params.push(role);
        }
        
        query += ' ORDER BY created_at DESC';
        const result = await pool.query(query, params);
        return result.rows;
    }
}

module.exports = User;