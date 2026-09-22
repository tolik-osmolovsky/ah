require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const { checkConnection } = require('./src/config/database');

const app = express();
const IS_PROD = process.env.NODE_ENV === 'production';

// ---------- Middleware ----------
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            // Разрешаем инлайновые обработчики onclick в разметке
            'script-src-attr': ["'unsafe-inline'"],
        },
    },
}));

const allowedOrigins = (process.env.CORS_ORIGIN || '*')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins.includes('*') ? '*' : allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
}));

if (!IS_PROD) {
    app.use(morgan('dev'));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Запросы с недопустимым JSON не должны ронять сервер целиком
app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Некорректный JSON в запросе' });
    }
    if (err && err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Слишком большой запрос' });
    }
    next(err);
});

// Статические файлы клиента
app.use(express.static(path.join(__dirname, '../client/public')));

// ---------- Роуты API ----------
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/schedule', require('./src/routes/schedule'));
app.use('/api/instructor', require('./src/routes/instructor'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api/student', require('./src/routes/student'));
app.use('/api/feedback', require('./src/routes/feedback'));

// Проверка работоспособности
app.get('/api/health', (req, res) => {
    res.json({ success: true, status: 'ok', uptime: Math.round(process.uptime()) });
});

// Главная страница
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/public/index.html'));
});

// ---------- 404 и обработка ошибок ----------
// Для API — JSON, для страниц — отдаём index.html (SPA-поведение)
app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.method !== 'GET') {
        return res.status(404).json({ error: 'Маршрут не найден' });
    }
    res.sendFile(path.join(__dirname, '../client/public/index.html'));
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    console.error('Ошибка сервера:', err.stack || err.message || err);
    res.status(err.status || 500).json({
        error: IS_PROD ? 'Внутренняя ошибка сервера' : (err.message || 'Внутренняя ошибка сервера'),
    });
});

// ---------- Запуск ----------
const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, async () => {
    console.log(`🚀 Сервер ДОСААФ запущен на порту ${PORT}`);
    console.log(`📱 Откройте http://localhost:${PORT}`);
    await checkConnection();
});

// Корректное завершение (Ctrl+C и перезапуск nodemon)
const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = app;
