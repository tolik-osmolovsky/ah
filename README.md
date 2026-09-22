# Автошкола ДОСААФ — веб-приложение

Учебный проект: сайт автошколы с тремя ролями (администратор, инструктор, курсант),
расписанием занятий, посещаемостью, отчётами и тестом ПДД.

- **Сервер**: Node.js + Express + PostgreSQL (пакет `pg`)
- **Клиент**: vanilla JS SPA (без сборщика), лежит в `client/public`
- **База**: PostgreSQL, база данных `dosaaf`

---

## Требования

- Node.js 18+ (проверено на Node 24)
- PostgreSQL 14+ (проверено на PostgreSQL 18), служба запущена

## Установка и запуск

```bash
# 1. Перейти в папку сервера
cd server

# 2. Установить зависимости
npm install

# 3. Проверить настройки подключения
#    файл server/.env (образец — server/.env.example)
#    по умолчанию: localhost:5432, база dosaaf, пользователь postgres

# 4. Подготовить базу (схема + демо-данные)
npm run seed        # идемпотентно: чинит пароли, создаёт аккаунты и расписание

# 5. Запустить сервер
npm start           # или: npm run dev (с автоперезагрузкой)

# 6. Открыть сайт
#    http://localhost:3000
```

Из корня проекта доступны те же команды: `npm run seed`, `npm start`, `npm run dev`.

### Первоначальная инициализация базы (если база пустая)

```bash
psql -U postgres -d dosaaf -f database/schema.sql
npm run seed
```

## Демо-аккаунты

| Роль            | Логин                | Пароль         |
|-----------------|----------------------|----------------|
| Администратор   | `admin@dosaaf.by`    | `admin123`     |
| Инструктор      | `ivanov@example.com` | `instructor123`|
| Курсант         | `student1@example.com` | `student123` |
| Курсант         | `student2@example.com` | `student123` |
| Курсант         | `sidorov@example.com`  | `student123` |

> Команда `npm run seed` безопасно перезапускается: существующие аккаунты не ломаются,
> а битые хеши паролей восстанавливаются.

## Возможности

**Администратор**
- Дашборд со статистикой (пользователи, занятия, часы, прогресс)
- Управление пользователями, инструкторами, курсантами
- Назначение инструктора курсанту
- Расписание: ручное создание, изменение, удаление и автогенерация
- Просмотр и удаление обращений из формы обратной связи

**Инструктор**
- Своё расписание и список курсантов
- Отметка посещаемости и оценка выполнения приёма навыков (экзаменационный лист)
- Отчёты с выгрузкой в CSV
- Отметка прогресса курсанта

**Курсант**
- Обзор: кольцо часов (из 56 по программе), обратный отсчёт до следующего занятия,
  прогресс-бары по темам
- Своё расписание и история занятий
- Запись на свободные занятия, отзыв о работе сайта

**Все роли**
- 🎓 **Тест ПДД** — 24 вопроса, таймер на 5 минут, подсказки, разбор ошибок,
  рекорд сохраняется в localStorage, конфетти при результате 100%
- 🌙 **Тёмная тема** — переключатель в шапке, выбор сохраняется
- 🔔 **Toast-уведомления** — вместо нативных `alert`
- Валидация форм на клиенте и на сервере, rate-limit на входе

## Структура проекта

```
Стася/
├── client/public/          # статика: index.html, css/, js/
├── server/
│   ├── server.js           # точка входа Express
│   ├── .env                # настройки (не коммитить секретов!)
│   └── src/
│       ├── config/         # пул подключений к PostgreSQL
│       ├── db/             # подключение, запросы
│       ├── models/         # SQL-модели
│       ├── controllers/    # бизнес-логика
│       ├── routes/         # API /api/*
│       ├── middleware/     # auth, роли, валидация, rate-limit
│       ├── services/       # генератор расписания, отчёты
│       └── scripts/seed.js # наполнение базы
├── database/schema.sql     # схема БД
├── api-test.js             # 72 API-теста
└── package.json            # скрипты запуска из корня
```

## Проверка

```bash
node api-test.js   # прогон API (сервер должен быть запущен)
```

После правок полезно убедиться, что синтаксис в порядке:

```bash
node --check server/server.js
```

## API (кратко)

- `GET /api/health` — проверка сервера и базы
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`
- `GET /api/student/overview`, `GET /api/student/schedule`, `POST /api/student/schedule/:id/book`
- `GET /api/instructor/students`, `GET /api/instructor/schedule`, `POST /api/instructor/schedule/:id/attendance`, `GET /api/instructor/reports`
- `GET /api/admin/stats`, `/api/admin/users`, `/api/admin/instructors`, `/api/admin/students`, `/api/admin/schedule`, `/api/admin/feedbacks`
- `GET /api/schedule`, `GET /api/schedule/free`, `POST /api/feedback`

## Настройка через `.env` (server/.env)

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=dosaaf
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=смените-на-свой-секрет
CORS_ORIGIN=http://localhost:3000
```
