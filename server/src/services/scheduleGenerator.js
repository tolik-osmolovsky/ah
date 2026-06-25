class ScheduleGenerator {
    constructor(pool) {
        this.pool = pool;
    }

    async generateSchedule(instructorId, startDate, endDate) {
        try {
            // Получаем студентов инструктора
            const students = await this.getStudents(instructorId);
            if (students.length === 0) {
                return [];
            }

            // Получаем занятость инструктора
            const busySlots = await this.getBusySlots(instructorId, startDate, endDate);
            
            // Генерируем расписание
            const schedules = [];
            let currentDate = new Date(startDate);
            const end = new Date(endDate);
            
            // Часы работы: 9:00 - 21:00
            const workStart = 9;
            const workEnd = 21;
            const lessonDuration = 1.5; // часы
            
            while (currentDate <= end) {
                // Пропускаем выходные (суббота и воскресенье)
                if (currentDate.getDay() === 0 || currentDate.getDay() === 6) {
                    currentDate.setDate(currentDate.getDate() + 1);
                    continue;
                }

                let currentHour = workStart;
                let dailyHours = 0;
                
                // Перемешиваем студентов для равномерного распределения
                const shuffledStudents = this.shuffleArray([...students]);
                
                for (const student of shuffledStudents) {
                    if (currentHour + lessonDuration > workEnd) {
                        break;
                    }
                    
                    // Проверяем доступность студента
                    const studentBusy = await this.isStudentBusy(student.id, currentDate);
                    if (studentBusy) {
                        continue;
                    }
                    
                    // Проверяем, не занято ли время
                    const timeKey = `${currentDate.toISOString().split('T')[0]}_${currentHour}`;
                    if (busySlots.has(timeKey)) {
                        currentHour += lessonDuration;
                        continue;
                    }
                    
                    // Создаем занятие
                    const startTime = `${String(Math.floor(currentHour)).padStart(2, '0')}:00`;
                    const endHour = currentHour + lessonDuration;
                    const endTime = `${String(Math.floor(endHour)).padStart(2, '0')}:${endHour % 1 === 0 ? '00' : '30'}`;
                    
                    schedules.push({
                        instructor_id: instructorId,
                        student_id: student.id,
                        date: currentDate.toISOString().split('T')[0],
                        start_time: startTime,
                        end_time: endTime,
                        status: 'scheduled'
                    });
                    
                    // Обновляем занятость
                    busySlots.add(timeKey);
                    currentHour += lessonDuration;
                    dailyHours += lessonDuration;
                    
                    // Проверяем лимит 12 часов
                    if (dailyHours >= 12) {
                        break;
                    }
                }
                
                currentDate.setDate(currentDate.getDate() + 1);
            }
            
            // Сохраняем в БД
            if (schedules.length > 0) {
                await this.saveSchedules(schedules);
            }
            
            return schedules;
            
        } catch (error) {
            console.error('Schedule generation error:', error);
            throw error;
        }
    }

    async getStudents(instructorId) {
        const query = `
            SELECT s.*, u.full_name
            FROM students s
            JOIN users u ON s.user_id = u.id
            WHERE s.instructor_id = $1 AND s.is_active = true
        `;
        const result = await this.pool.query(query, [instructorId]);
        return result.rows;
    }

    async getBusySlots(instructorId, startDate, endDate) {
        const query = `
            SELECT date, start_time 
            FROM schedules 
            WHERE instructor_id = $1 
            AND date BETWEEN $2 AND $3
            AND status NOT IN ('cancelled')
        `;
        const result = await this.pool.query(query, [instructorId, startDate, endDate]);
        
        const busySet = new Set();
        result.rows.forEach(row => {
            const hour = parseInt(row.start_time.split(':')[0]);
            busySet.add(`${row.date}_${hour}`);
        });
        
        return busySet;
    }

    async isStudentBusy(studentId, date) {
        const query = `
            SELECT id FROM schedules 
            WHERE student_id = $1 
            AND date = $2
            AND status NOT IN ('cancelled')
            LIMIT 1
        `;
        const result = await this.pool.query(query, [studentId, date.toISOString().split('T')[0]]);
        return result.rows.length > 0;
    }

    async saveSchedules(schedules) {
        for (const schedule of schedules) {
            const query = `
                INSERT INTO schedules 
                (instructor_id, student_id, date, start_time, end_time, status)
                VALUES ($1, $2, $3, $4, $5, $6)
                ON CONFLICT (instructor_id, date, start_time) 
                DO NOTHING
            `;
            await this.pool.query(query, [
                schedule.instructor_id,
                schedule.student_id,
                schedule.date,
                schedule.start_time,
                schedule.end_time,
                schedule.status
            ]);
        }
    }

    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }
}

module.exports = ScheduleGenerator;