const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const JWT_SECRET = process.env.JWT_SECRET || 'secret_key';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';

if ((!process.env.JWT_SECRET || process.env.JWT_SECRET === 'secret_key') && process.env.NODE_ENV === 'production') {
    console.warn('⚠️  JWT_SECRET не задан в .env — используется значение по умолчанию. Задайте свой секрет!');
}

// Хеширование пароля
const hashPassword = async (password) => {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
};

// Сравнение паролей
const comparePassword = async (password, hash) => {
    return bcrypt.compare(password, hash);
};

// Генерация JWT
const generateToken = (user) => {
    return jwt.sign(
        { 
            id: user.id, 
            email: user.email, 
            role: user.role,
            fullName: user.full_name 
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRE }
    );
};

// Валидация JWT
const verifyToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        return null;
    }
};

module.exports = {
    hashPassword,
    comparePassword,
    generateToken,
    verifyToken,
    JWT_SECRET
};