class ScheduleGenerator {
    constructor(pool) {
        this.pool = pool;
    }

    async generateSchedule(instructorId, startDate, endDate) {
        // Получаем свободные часы инструктора
        const instructorFreeTime = await this.getInstructorFreeTime(instructorId, startDate, endDate);
        
        // Получаем всех курсантов этого инструктора
        const students = await this.getInstructorStudents(instructorId);
        
        // Получаем свободные часы каждого курсанта
        const studentFreeTimes = {};
        for (const student of students) {
            studentFreeTimes[student.id] = await this.getStudentFreeTime(student.id, startDate, endDate);
        }
        
        // Алгоритм распределения занятий
        const schedule = [];
        const maxHoursPerDay = 12;
        let currentDayHours = 0;
        let currentDate = new Date(startDate);
        
        while (currentDate <= endDate) {
            for (const student of students) {
                // Проверяем доступность
                if (!this.isTimeAvailable(instructorFreeTime, currentDate) ||
                    !this.isTimeAvailable(studentFreeTimes[student.id], currentDate)) {
                    continue;
                }
                
                // Создаем занятие на 1.5 часа
                const lessonStart = new Date(currentDate);
                lessonStart.setHours(9, 0, 0); // Начинаем с 9:00
                
                // Проверяем лимит часов для инструктора
                if (currentDayHours + 1.5 > maxHoursPerDay) {
                    currentDayHours = 0;
                    currentDate.setDate(currentDate.getDate() + 1);
                    break;
                }
                
                // Создаем занятие
                schedule.push({
                    instructor_id: instructorId,
                    student_id: student.id,
                    date: currentDate,
                    start_time: '09:00:00',
                    end_time: '10:30:00',
                    status: 'scheduled'
                });
                
                currentDayHours += 1.5;
            }
            currentDayHours = 0;
            currentDate.setDate(currentDate.getDate() + 1);
        }
        
        // Сохраняем в БД
        await this.saveSchedule(schedule);
        return schedule;
    }

    async getInstructorFreeTime(instructorId, startDate, endDate) {
        // Логика получения занятости инструктора
        const query = `
            SELECT date, start_time, end_time 
            FROM schedules 
            WHERE instructor_id = $1 
            AND date BETWEEN $2 AND $3
            AND status != 'cancelled'
        `;
        const result = await this.pool.query(query, [instructorId, startDate, endDate]);
        return result.rows;
    }

    // ... другие методы
}

module.exports = ScheduleGenerator;