# Билеты ПДД

Тренажёр экзаменационных билетов: React-клиент, REST API на Express и чат Socket.IO. Пользователи, билеты и история чата хранятся в MongoDB. Журнал попыток — в PostgreSQL.

## Роли

- Пользователь проходит билет без правильных ответов, видит свои попытки и пишет в чат.
- Администратор добавляет билеты и вопросы. Верные ответы доступны только в редакторе и в разборе после сдачи.

Зачёт: не больше 2 ошибок. Если в билете меньше 10 вопросов — не больше 1, и нельзя сдать билет, ответив неверно на все вопросы. Пустой билет сдать нельзя. Число вопросов всегда равно длине массива вопросов.

Учётки после `npm run seed`: `admin@test.com` и `user@test.com`, пароль `123456`.

## Запуск

1. Скопируйте `.env.example` в `.env` и укажите `JWT_SECRET`, `MONGO_URI` и параметры PostgreSQL.
2. Создайте базу PostgreSQL (`pdd_db` или имя из `PG_DATABASE`). Таблица `Attempts` создаётся при старте сервера.
3. Установите зависимости и заполните MongoDB:

```bash
npm install
npm run seed
```

4. В втором терминале запустите клиент:

```bash
cd client
npm install
npm run dev
```

5. Сервер API и WebSocket:

```bash
npm run dev
```

Клиент открывается на `http://localhost:5173`, сервер слушает порт `3000`. Если PostgreSQL не запущена, билеты и чат работают, но попытка не попадает в журнал: разбор ответов при этом всё равно показывается.

## Запуск в Docker

Нужен Docker Desktop. На этом компьютере программа и образы лежат на диске D: `D:\Docker\Docker` и `D:\Docker\wsl`. Установщик включил компонент Windows «Virtual Machine Platform». После этого компьютер нужно один раз перезагрузить: без перезагрузки Docker пишет, что виртуализация выключена.

Из Беларуси Docker Hub часто недоступен. В Docker Desktop откройте Settings, раздел Docker Engine, и оставьте в конфигурации зеркала:

```json
{
  "registry-mirrors": [
    "https://mirror.gcr.io",
    "https://dockerhub.timeweb.cloud"
  ]
}
```

Нажмите Apply & restart и дождитесь статуса Engine running. В корне проекта:

```bash
docker compose up --build
```

Сайт открывается на `http://localhost`. Проверка сервера: `http://localhost:5000/health`. Список контейнеров: `docker ps`.

Вход после первого запуска: `admin@test.com` и `user@test.com`, пароль `123456`. Повторный `docker compose up` этих пользователей не удаляет. Остановить: `docker compose down`. Данные MongoDB и PostgreSQL остаются в томах. `docker compose down -v` удаляет тома вместе с билетами и попытками.

Адреса баз внутри сети Docker заданы в `.env.docker`: MongoDB — сервис `mongo`, PostgreSQL — сервис `postgres`. Это не тот файл `.env`, которым пользуется обычный `npm run dev`.
