const pool = require('../config/database');
const { hashPassword } = require('../config/auth');

// Разрешённые для обновления поля (белый список).
// Ключи — входящие (camelCase/snake_case), значения — колонки таблицы.
const UPDATABLE_COLUMNS = {
    email: 'email',
    full_name: 'full_name',
    fullName: 'full_name',
    phone: 'phone',
    role: 'role',
    password: 'password_hash',      // пароль придёт уже хешированным
    password_hash: 'password_hash',
};

class User {
    static async create(userData) {
        const { email, password, full_name, phone, role } = userData;
        const hashedPassword = await hashPassword(password);

        const query = `
            INSERT INTO users (email, password_hash, full_name, phone, role)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, email, full_name, phone, role, created_at
        `;

        const result = await pool.query(query, [email, hashedPassword, full_name, phone || null, role]);
        return result.rows[0];
    }

    static async findByEmail(email) {
        const query = 'SELECT * FROM users WHERE lower(email) = lower($1)';
        const result = await pool.query(query, [email]);
        return result.rows[0];
    }

    static async findById(id) {
        const query = 'SELECT id, email, full_name, phone, role, created_at FROM users WHERE id = $1';
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    /**
     * Безопасное обновление пользователя:
     *  - используются только известные поля (нет SQL-инъекций),
     *  - пароль автоматически хешируется,
     *  - пустой набор полей не создаёт сломанный SQL.
     */
    static async update(id, data = {}) {
        const fields = [];
        const values = [];
        let idx = 1;

        for (const [key, value] of Object.entries(data)) {
            const column = UPDATABLE_COLUMNS[key];
            if (!column || value === undefined) continue;

            let stored = value;
            if (column === 'password_hash') {
                if (!value || String(value).length < 6) continue; // не тихо затираем коротким паролем
                stored = await hashPassword(String(value));
            }

            fields.push(`${column} = $${idx}`);
            values.push(stored === '' ? null : stored);
            idx += 1;
        }

        if (fields.length === 0) return null;

        values.push(id);
        const query = `
            UPDATE users
            SET ${fields.join(', ')}
            WHERE id = $${idx}
            RETURNING id, email, full_name, phone, role, created_at
        `;

        const result = await pool.query(query, values);
        return result.rows[0] || null;
    }

    static async delete(id) {
        const query = 'DELETE FROM users WHERE id = $1 RETURNING id';
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async getAll(role = null) {
        let query = 'SELECT id, email, full_name, phone, role, created_at FROM users';
        const params = [];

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
