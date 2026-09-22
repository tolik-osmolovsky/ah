const { Pool } = require('pg');

// Пул соединений с PostgreSQL.
// Настройки берутся из .env, но имеют безопасные значения по умолчанию,
// чтобы приложение не падало при неполном .env.
const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dosaaf',
    max: 10,                       // максимум соединений в пуле
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// Без обработчика события "error" пул уронил бы процесс Node при обрыве соединения.
pool.on('error', (err) => {
    console.error('❌ Неожиданная ошибка пула PostgreSQL:', err.message);
});

/**
 * Проверка подключения к базе данных.
 * @returns {Promise<boolean>} true, если подключение успешно
 */
async function checkConnection() {
    try {
        const client = await pool.connect();
        client.release();
        console.log('✅ PostgreSQL подключён (' + (process.env.DB_NAME || 'dosaaf') + ')');
        return true;
    } catch (err) {
        console.error('❌ PostgreSQL недоступен:', err.message);
        console.error('   Проверьте, что сервис запущен и данные в .env верны.');
        return false;
    }
}

module.exports = pool;
module.exports.checkConnection = checkConnection;
