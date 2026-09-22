const pool = require('../config/database');

exports.submitFeedback = async (req, res) => {
    try {
        const { subject, message } = req.body;
        const userId = req.user ? req.user.id : null;

        const query = `
            INSERT INTO feedback (user_id, subject, message, status)
            VALUES ($1, $2, $3, 'new')
            RETURNING *
        `;

        const result = await pool.query(query, [userId, subject, message]);

        res.status(201).json({
            success: true,
            feedback: result.rows[0],
        });
    } catch (error) {
        console.error('Submit feedback error:', error);
        res.status(500).json({ error: 'Ошибка отправки сообщения' });
    }
};
