/**
 * Идемпотентный сид базы данных (npm run seed).
 *
 * Что делает:
 *  1. Создаёт/чинит демонстрационные аккаунты с известными паролями.
 *  2. Заменяет битые хеши паролей (например, "1234567" вместо bcrypt) рабочими.
 *  3. Добавляет занятия на БЛИЖАЙШИЕ дни, если расписание пустое —
 *     иначе дашборды выглядят пустыми (старые данные были на июнь-июль 2026).
 *  4. Добавляет пару оценок прогресса, если их нет.
 *
 * Запуск:  cd server && npm run seed
 */
require('dotenv').config();
const bcrypt = require('bcrypt');
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dosaaf',
});

const DEMO_USERS = [
    { email: 'admin@dosaaf.by', password: 'admin123', role: 'admin', fullName: 'Администратор' },
    { email: 'ivanov@example.com', password: 'instructor123', role: 'instructor', fullName: 'Иванов Иван Иванович' },
    { email: 'petrov@example.com', password: 'instructor123', role: 'instructor', fullName: 'Петров Петр Петрович' },
    { email: 'sidorov@example.com', password: 'instructor123', role: 'instructor', fullName: 'Сидоров Сидор Сидорович' },
    { email: 'student1@example.com', password: 'student123', role: 'student', fullName: 'Козлов Андрей Сергеевич' },
    { email: 'student2@example.com', password: 'student123', role: 'student', fullName: 'Смирнова Елена Дмитриевна' },
    { email: 'student3@example.com', password: 'student123', role: 'student', fullName: 'Волков Максим Александрович' },
];

const SKILL_TYPES = ['parking', 'city_driving', 'highway', 'maneuvers', 'theory'];

const pad = (n) => String(n).padStart(2, '0');
const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function addDays(base, days) {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d;
}

async function ensureUser(user) {
    const existing = await pool.query('SELECT id, password_hash FROM users WHERE lower(email) = lower($1)', [user.email]);

    if (existing.rows.length === 0) {
        const hash = await bcrypt.hash(user.password, 10);
        const inserted = await pool.query(
            `INSERT INTO users (email, password_hash, full_name, phone, role)
             VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [user.email, hash, user.fullName, null, user.role],
        );
        const id = inserted.rows[0].id;

        if (user.role === 'instructor') {
            await pool.query(
                'INSERT INTO instructors (user_id, max_hours_per_day, experience) VALUES ($1, 12, 5)',
                [id],
            );
        } else if (user.role === 'student') {
            await pool.query(
                'INSERT INTO students (user_id, start_date, total_hours_required) VALUES ($1, $2, 36)',
                [id, toStr(new Date())],
            );
        }
        console.log(`➕ создан аккаунт ${user.email}`);
        return id;
    }

    const row = existing.rows[0];
    let hashValid = false;
    if (/^\$2[aby]\$\d\d\$/.test(row.password_hash || '')) {
        try {
            hashValid = await bcrypt.compare(user.password, row.password_hash);
        } catch (e) {
            hashValid = false;
        }
    }

    if (!hashValid) {
        const hash = await bcrypt.hash(user.password, 10);
        await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, row.id]);
        console.log(`🔁 восстановлен пароль для ${user.email}`);
    }

    // Профиль должен существовать под роль
    if (user.role === 'instructor') {
        await pool.query(
            `INSERT INTO instructors (user_id, max_hours_per_day)
             SELECT $1, 12
             WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE user_id = $1)`,
            [row.id],
        );
    } else if (user.role === 'student') {
        await pool.query(
            `INSERT INTO students (user_id, start_date, total_hours_required)
             SELECT $1, $2, 36
             WHERE NOT EXISTS (SELECT 1 FROM students WHERE user_id = $1)`,
            [row.id, toStr(new Date())],
        );
    }

    return row.id;
}

async function repairBrokenPasswords() {
    const result = await pool.query('SELECT id, email, password_hash FROM users');
    let fixed = 0;

    for (const user of result.rows) {
        const hash = user.password_hash || '';
        if (/^\$2[aby]\$\d\d\$/.test(hash)) continue;
        const newHash = await bcrypt.hash('password123', 10);
        await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, user.id]);
        console.log(`🔧 исправлен битый хеш пароля: ${user.email} (пароль: password123)`);
        fixed += 1;
    }
    return fixed;
}

async function ensureSchedule() {
    const future = await pool.query(
        `SELECT count(*)::int as n FROM schedules WHERE date >= CURRENT_DATE AND status != 'cancelled'`,
    );
    if (future.rows[0].n > 0) {
        console.log(`📅 будущих занятий уже есть: ${future.rows[0].n} — расписание не трогаем`);
        return 0;
    }

    const instructors = await pool.query(
        `SELECT i.id FROM instructors i JOIN users u ON i.user_id = u.id WHERE i.is_active = true ORDER BY i.id`,
    );
    const students = await pool.query(
        `SELECT s.id, s.instructor_id FROM students s JOIN users u ON s.user_id = u.id
         WHERE s.is_active = true ORDER BY s.id`,
    );

    if (instructors.rows.length === 0 || students.rows.length === 0) {
        console.log('⚠️  нет инструкторов или курсантов — расписание не создаём');
        return 0;
    }

    const today = new Date();
    let created = 0;
    const slots = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00', '18:30'];

    // Пара проведённых занятий в прошлом — чтобы статистика не была пустой
    for (let d = 7; d >= 3; d -= 2) {
        const student = students.rows[created % students.rows.length];
        const instructorId = student.instructor_id || instructors.rows[0].id;
        const start = slots[created % slots.length];
        const end = addMinutes(start, 90);
        await pool.query(
            `INSERT INTO schedules (instructor_id, student_id, date, start_time, end_time, status, notes)
             VALUES ($1, $2, $3, $4, $5, 'completed', 'Проведено (демо)')
             ON CONFLICT (instructor_id, date, start_time) DO NOTHING`,
            [instructorId, student.id, toStr(addDays(today, -d)), start, end],
        );
        created += 1;
    }

    // Занятия на ближайшие 10 дней
    let counter = 0;
    for (let d = 0; d <= 10; d++) {
        const date = addDays(today, d);
        const weekday = date.getDay();
        if (weekday === 0) continue; // воскресенье — выходной

        for (const student of students.rows) {
            if (counter % 3 === (d + student.id) % 3) continue; // часть занятий пропускаем, чтобы не забивать день
            const instructorId = student.instructor_id || instructors.rows[0].id;
            const start = slots[(counter + student.id) % slots.length];
            const end = addMinutes(start, 90);

            const free = await pool.query(
                `SELECT 1 FROM schedules
                 WHERE instructor_id = $1 AND date = $2
                   AND status != 'cancelled'
                   AND start_time < $4 AND end_time > $3
                 LIMIT 1`,
                [instructorId, toStr(date), start, end],
            );
            if (free.rows.length > 0) continue;

            await pool.query(
                `INSERT INTO schedules (instructor_id, student_id, date, start_time, end_time, status, notes)
                 VALUES ($1, $2, $3, $4, $5, 'scheduled', 'Занятие по вождению (демо)')
                 ON CONFLICT (instructor_id, date, start_time) DO NOTHING`,
                [instructorId, student.id, toStr(date), start, end],
            );
            counter += 1;
            created += 1;
        }
        counter += 1;
    }

    console.log(`📅 добавлено демонстрационных занятий: ${created}`);
    return created;
}

async function ensureProgress() {
    const hasProgress = await pool.query('SELECT count(*)::int as n FROM progress');
    if (hasProgress.rows[0].n > 0) {
        console.log(`📊 оценок уже есть: ${hasProgress.rows[0].n}`);
        return 0;
    }

    const students = await pool.query('SELECT id FROM students ORDER BY id LIMIT 5');
    let created = 0;

    for (const student of students.rows) {
        for (const skill of SKILL_TYPES.slice(0, 4)) {
            const score = 55 + Math.floor(Math.random() * 40);
            await pool.query(
                `INSERT INTO progress (student_id, skill_type, score, instructor_notes)
                 VALUES ($1, $2, $3, $4)`,
                [student.id, skill, score, 'Демо-оценка'],
            );
            created += 1;
        }
    }

    console.log(`📊 добавлено демо-оценок: ${created}`);
    return created;
}

async function ensureFeedback() {
    const hasFeedback = await pool.query('SELECT count(*)::int as n FROM feedback');
    if (hasFeedback.rows[0].n > 0) return 0;

    const student = await pool.query(
        `SELECT u.id FROM students s JOIN users u ON s.user_id = u.id ORDER BY s.id LIMIT 1`,
    );
    if (student.rows.length === 0) return 0;

    await pool.query(
        `INSERT INTO feedback (user_id, subject, message, status) VALUES ($1, $2, $3, 'new')`,
        [
            student.rows[0].id,
            'Вопрос по расписанию',
            'Здравствуйте! Можно ли перенести занятие на вечернее время? (демо-сообщение)',
        ],
    );
    console.log('💬 добавлено демо-обращение');
    return 1;
}

function addMinutes(hhmm, minutes) {
    const [h, m] = hhmm.split(':').map(Number);
    const total = h * 60 + m + minutes;
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

async function main() {
    console.log('🌱 Инициализация базы данных...\n');

    try {
        await pool.query('SELECT 1');
    } catch (err) {
        console.error('❌ Нет подключения к PostgreSQL:', err.message);
        process.exit(1);
    }

    const fixed = await repairBrokenPasswords();
    for (const user of DEMO_USERS) {
        await ensureUser(user);
    }

    await ensureSchedule();
    await ensureProgress();
    await ensureFeedback();

    console.log('\n✅ Готово! Доступные аккаунты:');
    console.log('   Админ:        admin@dosaaf.by      / admin123');
    console.log('   Инструктор:   ivanov@example.com   / instructor123');
    console.log('   Курсант:      student1@example.com / student123');
    if (fixed > 0) console.log(`   (исправлено битых паролей: ${fixed}, у них пароль password123)`);

    await pool.end();
}

main().catch(async (err) => {
    console.error('❌ Ошибка сида:', err);
    await pool.end().catch(() => {});
    process.exit(1);
});
