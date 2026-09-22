/**
 * Автогенератор расписания занятий.
 *
 * Логика:
 *  - берём курсантов инструктора,
 *  - раскладываем их по свободным интервалам рабочего дня,
 *  - не пересекаемся с уже существующими занятиями (инструктора и курсантов),
 *  - соблюдаем дневной лимит часов инструктора.
 */
class ScheduleGenerator {
    constructor(pool) {
        this.pool = pool;
    }

    /**
     * @param {number} instructorId
     * @param {string} startDate YYYY-MM-DD
     * @param {string} endDate   YYYY-MM-DD
     * @param {object} [options] { workStart, workEnd, skipWeekends, maxHoursPerDay }
     */
    async generateSchedule(instructorId, startDate, endDate, options = {}) {
        const students = await this.getStudents(instructorId);
        if (students.length === 0) return [];

        const workStart = Number(options.workStart) || 9;
        const workEnd = Number(options.workEnd) || 21;
        const skipWeekends = options.skipWeekends === true;
        const lessonMinutes = 90; // стандартное занятие — 1.5 часа

        const dailyLimit = await this.getDailyLimit(instructorId, options.maxHoursPerDay);

        // Занятость инструктора: Map<dateStr, [{start,end}, ...]>
        const busy = await this.getBusyIntervals(instructorId, startDate, endDate);

        const schedules = [];
        let current = this.parseDate(startDate);
        const end = this.parseDate(endDate);

        while (current <= end) {
            const dayStr = this.toIsoDate(current);
            const weekday = current.getDay();

            if (skipWeekends && (weekday === 0 || weekday === 6)) {
                current.setDate(current.getDate() + 1);
                continue;
            }

            let slotStart = workStart * 60;
            const dayEnd = workEnd * 60;
            const dayBusy = busy.get(dayStr) || [];
            let dailyMinutes = dayBusy.reduce((sum, i) => sum + (i.end - i.start), 0);

            const orderedStudents = this.shuffleArray([...students]);

            while (slotStart + lessonMinutes <= dayEnd && dailyMinutes + lessonMinutes <= dailyLimit * 60) {
                const slotEnd = slotStart + lessonMinutes;

                // Инструктор свободен?
                if (dayBusy.some((i) => slotStart < i.end && slotEnd > i.start)) {
                    slotStart = this.nextSlot(slotStart, dayBusy, dayEnd, lessonMinutes);
                    continue;
                }

                // Ищем свободного на это время курсанта
                const student = orderedStudents.find((s) => {
                    const studentDay = busy.get(this.studentKey(s.id, dayStr)) || [];
                    return !studentDay.some((i) => slotStart < i.end && slotEnd > i.start);
                });

                if (student) {
                    const startTime = this.minutesToTime(slotStart);
                    const endTime = this.minutesToTime(slotEnd);

                    schedules.push({
                        instructor_id: instructorId,
                        student_id: student.id,
                        date: dayStr,
                        start_time: startTime,
                        end_time: endTime,
                        status: 'scheduled',
                    });

                    const interval = { start: slotStart, end: slotEnd };
                    dayBusy.push(interval);
                    busy.set(this.studentKey(student.id, dayStr), [
                        ...(busy.get(this.studentKey(student.id, dayStr)) || []),
                        interval,
                    ]);
                    dailyMinutes += lessonMinutes;
                }

                slotStart = slotEnd;
            }

            current.setDate(current.getDate() + 1);
        }

        if (schedules.length > 0) {
            await this.saveSchedules(schedules);
        }

        return schedules;
    }

    studentKey(studentId, dayStr) {
        return `student:${studentId}:${dayStr}`;
    }

    /** Следующий свободный слот после пересечения. */
    nextSlot(slotStart, intervals, dayEnd, lessonMinutes) {
        const conflict = intervals.find((i) => slotStart < i.end && slotStart + lessonMinutes > i.start);
        if (!conflict) return slotStart + lessonMinutes;
        return conflict.end;
    }

    async getStudents(instructorId) {
        const query = `
            SELECT s.id, s.id as student_id, u.full_name
            FROM students s
            JOIN users u ON s.user_id = u.id
            WHERE s.instructor_id = $1 AND s.is_active = true
            ORDER BY u.full_name
        `;
        const result = await this.pool.query(query, [instructorId]);
        return result.rows;
    }

    /** Занятость инструктора и каждого курсанта на период. */
    async getBusyIntervals(instructorId, startDate, endDate) {
        const query = `
            SELECT instructor_id, student_id, date, start_time, end_time
            FROM schedules
            WHERE date BETWEEN $1 AND $2
              AND status NOT IN ('cancelled')
              AND (instructor_id = $3
                   OR student_id IN (SELECT id FROM students WHERE instructor_id = $3))
        `;
        const result = await this.pool.query(query, [startDate, endDate, instructorId]);

        const busy = new Map();

        const push = (key, interval) => {
            const list = busy.get(key) || [];
            list.push(interval);
            busy.set(key, list);
        };

        result.rows.forEach((row) => {
            const dayStr = this.toIsoDate(row.date);
            const interval = {
                start: this.timeToMinutes(row.start_time),
                end: this.timeToMinutes(row.end_time),
            };
            push(dayStr, interval);                                              // инструктор
            push(this.studentKey(row.student_id, dayStr), interval);             // курсант
        });

        return busy;
    }

    async getDailyLimit(instructorId, fallback) {
        if (fallback) return Number(fallback);
        const result = await this.pool.query(
            'SELECT max_hours_per_day FROM instructors WHERE id = $1',
            [instructorId],
        );
        return Number(result.rows[0]?.max_hours_per_day) || 12;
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
                schedule.status,
            ]);
        }
    }

    // ---------- Утилиты по времени ----------

    parseDate(str) {
        const [y, m, d] = String(str).split('-').map(Number);
        return new Date(y, (m || 1) - 1, d || 1); // локальная полночь, без сдвига UTC
    }

    toIsoDate(date) {
        const pad = (n) => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    timeToMinutes(time) {
        const [h, m] = String(time).split(':').map(Number);
        return h * 60 + m;
    }

    minutesToTime(minutes) {
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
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
