/**
 * Простейший лимитер запросов в памяти (без внешних зависимостей).
 * Используется для защиты форм входа/регистрации от перебора паролей.
 */

const buckets = new Map();

const CLEANUP_INTERVAL_MS = 60 * 1000;
const MAX_BUCKET_LIFETIME_MS = 10 * 60 * 1000;

/**
 * @param {object} options
 * @param {number} options.windowMs  окно времени (по умолчанию 1 минута)
 * @param {number} options.max       максимум запросов в окне
 * @param {string} options.keyPrefix префикс ключа (несколько лимитеров не смешиваются)
 */
function rateLimit({ windowMs = 60 * 1000, max = 30, keyPrefix = 'rl' } = {}) {
    return (req, res, next) => {
        const key = `${keyPrefix}:${req.ip || req.socket.remoteAddress || 'unknown'}`;
        const now = Date.now();

        let bucket = buckets.get(key);
        if (!bucket || now - bucket.start >= windowMs) {
            bucket = { start: now, count: 0 };
            buckets.set(key, bucket);
        }

        bucket.count += 1;

        const remaining = Math.max(0, max - bucket.count);
        res.set('X-RateLimit-Limit', String(max));
        res.set('X-RateLimit-Remaining', String(remaining));

        if (bucket.count > max) {
            const retryAfterSec = Math.ceil((bucket.start + windowMs - now) / 1000);
            res.set('Retry-After', String(retryAfterSec));
            return res.status(429).json({
                error: 'Слишком много попыток. Подождите минуту и попробуйте снова.',
            });
        }

        next();
    };
}

// Периодическая уборка "протухших" записей, чтобы карта не росла бесконечно.
setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
        if (now - bucket.start > MAX_BUCKET_LIFETIME_MS) buckets.delete(key);
    }
}, CLEANUP_INTERVAL_MS).unref();

module.exports = { rateLimit };
