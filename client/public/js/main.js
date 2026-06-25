// Глобальные настройки
const API_URL = 'http://localhost:3000/api';
const token = localStorage.getItem('token');

// Функции для работы с API
async function apiRequest(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        }
    };
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    const response = await fetch(`${API_URL}${endpoint}`, options);
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
}

// Функции для разных ролей
class Auth {
    static async login(email, password) {
        try {
            const data = await apiRequest('/auth/login', 'POST', { email, password });
            if (data.token) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                window.location.href = `/dashboard-${data.user.role}.html`;
            }
            return data;
        } catch (error) {
            console.error('Login error:', error);
            throw error;
        }
    }
    
    static logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
    }
}

// Класс для работы с расписанием
class ScheduleManager {
    static async getSchedule(userId, role, dateRange) {
        const endpoint = `/${role}/schedule?userId=${userId}&start=${dateRange.start}&end=${dateRange.end}`;
        return apiRequest(endpoint);
    }
    
    static async createLesson(lessonData) {
        return apiRequest('/schedule/create', 'POST', lessonData);
    }
    
    static async cancelLesson(lessonId, reason) {
        return apiRequest(`/schedule/${lessonId}/cancel`, 'PUT', { reason });
    }
}

// Класс для прогресса
class ProgressManager {
    static async getStudentProgress(studentId) {
        return apiRequest(`/progress/student/${studentId}`);
    }
    
    static async updateProgress(progressData) {
        return apiRequest('/progress/update', 'POST', progressData);
    }
}