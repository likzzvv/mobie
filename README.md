# Mobie — вариант 21, группа В

## О проекте
Mobie — адаптивный каталог фильмов и сериалов. Посетитель может изучать подборку, искать и фильтровать карточки, открывать подробности произведения и сохранять позиции в список «Посмотреть позже». Каталог хранится в базе SQLite и отдаётся через REST API, список пользователя сохраняется на сервере; без запущенного сервера страницы работают на локальных данных и `localStorage`.

## Страницы
- `index.html` — главная страница, подборка популярных фильмов и переход в каталог.
- `catalog.html` — каталог с поиском, фильтрацией по жанру и типу, сортировкой.
- `movie.html?id=...` — подробная информация о выбранном фильме или сериале, характеристики и добавление в список.
- `watchlist.html` — сохранённые позиции, удаление отдельных позиций и очистка списка.
- `contacts.html` — контактная информация, форма обратной связи с собственной валидацией и блок текущей погоды из Open-Meteo.
- `account.html` — регистрация и вход (ПР 3), профиль пользователя с количеством сохранённых позиций.

## Адрес приложения

Исходный код: https://github.com/likzzvv/mobie

Локально приложение поднимается по HTTPS через Docker Compose и открывается на
`https://localhost` (Caddy выдаёт внутренний сертификат). Для публичного адреса
достаточно своего домена в `MOBIE_DOMAIN`, либо деплоя на Render — домен
`*.onrender.com` с сертификатом создаётся автоматически.

**Тестовая учётная запись:** логин `tester`, пароль `mobie12345`. Аккаунт
создаётся один раз через «Зарегистрироваться» на `account.html`; в базе хранится
только bcrypt-хеш пароля.

**Результаты живой проверки (Docker + Caddy, `https://localhost`):**

| Проверка | Результат |
|---|---|
| `GET /api/health` по HTTPS | `200 {"status":"ok","movies":15}` |
| Заголовок `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `GET /` по HTTPS | `200`, страница отдаётся |
| `POST /api/register` | `201`, токен выдан |
| `POST /api/login` (верный / неверный пароль) | `200` / `401` |
| `GET /api/me` (с токеном / без) | `200` / `401` |
| `POST /api/watchlist/{id}` (есть / нет фильма) | `201` / `404` |
| Список: добавить 2 → убрать 1 → очистить | `2` → `1` → `0` |
| `http://localhost/` | `308` редирект на HTTPS |

## Запуск

### Вариант 0 — Docker + HTTPS (ПР 4, рекомендуемый)

```bash
# 1. Настройки окружения
cp .env.example .env
#    в .env задайте MOBIE_DOMAIN, MOBIE_APP_SECRET, MOBIE_PUBLIC_URL

# 2. Сборка и запуск (приложение + Caddy с автоматическим HTTPS)
docker compose up -d --build

# 3. Проверка
docker compose ps
curl -fsS https://localhost/api/health     # локально: {"status":"ok","movies":15}

# 4. Логи и остановка
docker compose logs -f web
docker compose down
```

Что делает `docker compose`:

| Файл | Роль |
|---|---|
| `Dockerfile` | образ `python:3.12-slim`, фиксированные зависимости, `HEALTHCHECK` на `/api/health` |
| `docker-compose.yml` | сервис `web` (FastAPI, слушает только внутреннюю сеть) + `caddy` (порты 80/443) |
| `Caddyfile` | автоматический сертификат Let's Encrypt для `$MOBIE_DOMAIN`, HSTS и заголовки безопасности, `no-store` для `/api/*` |
| `.env.example` | все переменные окружения (`MOBIE_DB_PATH`, `MOBIE_HOST/PORT/RELOAD`, `MOBIE_TOKEN_TTL_HOURS`, `MOBIE_APP_SECRET`, `MOBIE_PUBLIC_URL`, `MOBIE_DOMAIN`) |
| `.dockerignore`, `.gitignore` | в образ и репозиторий не попадают `.env`, `*.db`, `__pycache__`, сертификаты Caddy |

База лежит в томе `mobie_data` (`/data/mobie.db`), поэтому данные сохраняются
между перезапусками контейнера.

Если хостинг не поддерживает Docker — можно развернуть на любом VPS с Python 3.12:
`pip install -r requirements.txt`, затем `python run.py` (за `MOBIE_HOST=0.0.0.0`)
и настроить HTTPS любым обратным прокси (Caddy/Nginx + certbot).

### Вариант 0.1 — Render (облако, HTTPS из коробки)

FastAPI — это Python-процесс, поэтому статический хостинг (GitHub Pages, Netlify
drop) приложение не запустит: нужна площадка, которая умеет собирать контейнер.
Для этого в репозитории есть `render.yaml` (Blueprint): Render собирает образ по
уже готовому `Dockerfile`, выдаёт домен вида `https://<сервис>.onrender.com` и
бесплатный HTTPS-сертификат.

Порядок развёртывания:

1. Render → New → Blueprint → выбрать репозиторий `likzzvv/mobie` (Render найдёт
   `render.yaml`).
2. Render собирает образ и разворачивает сервис; проверка живости идёт по
   `/api/health`.
3. Полученный адрес сервиса появляется в панели Render и подставляется в
   `MOBIE_PUBLIC_URL` автоматически.

| Что задаёт `render.yaml` | Значение |
|---|---|
| `runtime` | `docker` — сборка по `Dockerfile` из корня репозитория |
| `plan` / `region` | `starter` / `frankfurt` |
| `healthCheckPath` | `/api/health` |
| `MOBIE_HOST` / `MOBIE_RELOAD` | `0.0.0.0` / `0` |
| `MOBIE_DB_PATH` | `/data/mobie.db` (на постоянном диске) |
| `MOBIE_APP_SECRET` | `generateValue: true` — Render генерирует секрет сам |
| `MOBIE_PUBLIC_URL` | подставляется из `RENDER_EXTERNAL_URL` |
| `disk` | `mobie-data`, `/data`, 1 GB — иначе SQLite потеряется при рестарте |

> **Порт.** Render передаёт свой порт в переменной `PORT` и менять его нельзя,
> поэтому `server/config.py` читает `PORT` с приоритетом над `MOBIE_PORT`
> (`PORT` → `MOBIE_PORT` → `8000`). Локально и в Docker-сборке ничего не меняется.

> **Диск.** Постоянный диск доступен на платных планах (`plan: starter`).
> На бесплатном тарифе файловая система эфемерная — база будет сбрасываться при
> каждом рестарте; для сдачи ПР это допустимо, но лучше взять `starter`.

### Вариант 1 — с сервером на своей машине (ПР 3: аккаунты и база данных)
1. Из корня проекта установите зависимости:
   ```bash
   pip install -r requirements.txt
   ```
2. Запустите сервер:
   ```bash
   python run.py
   ```
   (эквивалент: `python -m uvicorn server.main:app --reload`)
3. Откройте `http://127.0.0.1:8000/`. База `mobie.db` создастся автоматически при первом запуске, каталог наполнится 15 записями.
4. Страница `account.html` — вход и регистрация. После входа список «Посмотреть позже» хранится в базе на сервере.

### Вариант 2 — без сервера (только ПР 1–2)
1. Откройте `index.html` в браузере (лучше через `python -m http.server 8000`).
2. Каталог и список работают на локальных данных и `localStorage`; регистрация и вход недоступны.

Внешняя погода требует подключения к интернету.

## Серверная часть (ПР 3)

**Стек:** FastAPI + SQLite (`sqlite3` стандартной библиотеки), хеширование паролей — `bcrypt`.

**База данных** (`mobie.db`, создаётся в `server/db.py`), четыре связанные таблицы:
- `users` — аккаунты: `id`, `username` (UNIQUE), `email` (UNIQUE), `password_hash`, `created_at`;
- `movies` — каталог (15 записей, основная таблица): `id`, `title`, `genre`, `genre_full`, `year`, `rating`, `type`, `duration`, `poster`, `description`, `director`, `cast`, `country`, `age`;
- `watchlist` — отметки «Посмотреть позже»: `user_id → users.id`, `movie_id → movies.id`, `added_at`, `UNIQUE(user_id, movie_id)` (связь многие-ко-многим с каскадным удалением);
- `sessions` — токены входа: `token` (PRIMARY KEY), `user_id → users.id`, `expires_at`.

**Обработчики API** (`server/main.py`):
| Метод и путь | Назначение |
|---|---|
| `GET /api/movies` | список элементов каталога |
| `GET /api/movies/{movie_id}` | один элемент по `id` |
| `POST /api/register` | регистрация, выдаёт токен |
| `POST /api/login` | вход, выдаёт токен |
| `GET /api/me` | профиль вошедшего пользователя |
| `GET /api/watchlist` | список пользователя |
| `POST /api/watchlist/{movie_id}` | добавить позицию |
| `DELETE /api/watchlist/{movie_id}` | убрать позицию |
| `DELETE /api/watchlist` | очистить список |
| `GET /api/health` | состояние сервиса и число записей каталога |

**Учётные записи:** пароль хранится только как bcrypt-хеш (`server/auth.py`, `bcrypt.hashpw`), проверка — `bcrypt.checkpw`. После входа клиент получает токен (`secrets.token_urlsafe`), передаёт его в заголовке `Authorization: Bearer <token>`; данные `watchlist` доступны только владельцу. Все SQL-запросы параметризованы.

**Клиент:** `js/api.js` — общий клиент API (адрес, токен, ошибки); `js/app.js` подгружает каталог с сервера, восстанавливает сессию по токену, сохраняет/удаляет позиции через API; без сервера автоматически работает режим `localStorage` (ПР 1–2).

**Статические страницы** раздаёт тот же сервер (`/css`, `/js`, `/img`, `*.html`), поэтому сайт и API живут по одному адресу — CORS не нужен.

## Развёртывание и настройки (ПР 4)

**Настройки вне кода.** Все параметры читаются из переменных окружения в
`server/config.py` (`MOBIE_*`); в коде нет ни путей, ни секретов. Значения по
умолчанию рассчитаны на локальный запуск, для продакшена обязательны
`MOBIE_APP_SECRET`, `MOBIE_HOST=0.0.0.0`, `MOBIE_RELOAD=0`, `MOBIE_DB_PATH=/data/mobie.db`.

**Зафиксированные зависимости.** `requirements.txt` содержит точные версии
(`fastapi==0.115.6`, `uvicorn[standard]==0.34.0`, `bcrypt==4.2.1`,
`gunicorn==23.0.0`) — сборка воспроизводима на чистой машине.

**HTTPS.** Caddy в `docker-compose.yml` сам получает бесплатный сертификат
Let's Encrypt по домену из `MOBIE_DOMAIN`, редиректит HTTP → HTTPS и добавляет
`Strict-Transport-Security`. Дублирующие заголовки безопасности
(`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`) выставляет и
само приложение — на случай запуска без прокси.

**Живучесть и обслуживание.** `GET /api/health` → `{"status":"ok","movies":15}`
используется `HEALTHCHECK` в `Dockerfile`; при старте приложение чистит
просроченные токены сессий (`cleanup_expired_sessions`).

**Проверка после деплоя:**
1. `https://<домен>/` открывается без предупреждений браузера (замок в адресной строке);
2. `https://<домен>/api/health` возвращает `{"status":"ok","movies":15}`;
3. `account.html` — регистрация/вход, после входа работает «Посмотреть позже»;
4. `curl -I https://<домен>/` показывает `strict-transport-security` и редирект с `http://`.

## Реализовано
- Шесть взаимосвязанных страниц, адаптивная сетка на CSS Grid/Flexbox до 360 px.
- Каталог с поиском, фильтрацией по жанру и типу, сортировкой без перезагрузки.
- Динамическая страница по параметру `?id=` и таблица характеристик.
- Список «Посмотреть позже»: в базе для вошедшего пользователя, в `localStorage` — без сервера.
- Регистрация и вход: пароли хранятся как bcrypt-хеши, сессия по токену, личный список в базе.
- REST API на FastAPI + SQLite: каталог, аккаунты, отметки, `/api/health`.
- Мобильное меню и анимации появления элементов с учётом `prefers-reduced-motion`.
- SVG-логотип, видимый клавиатурный фокус и подписи для доступности.
- Валидация формы контактов с сообщениями об ошибках рядом с полями.
- Асинхронная загрузка погоды через Open-Meteo API.
- Развёртывание: Dockerfile, docker compose, Caddy с автоматическим HTTPS, `render.yaml` для Render.

## Структура файлов
```text
Mobie/
├── index.html
├── catalog.html
├── movie.html
├── watchlist.html
├── contacts.html
├── account.html
├── README.md
├── TZ.md
├── requirements.txt
├── run.py
├── Dockerfile            (ПР 4)
├── docker-compose.yml    (ПР 4: web + caddy)
├── Caddyfile             (ПР 4: автоматический HTTPS)
├── render.yaml           (ПР 4: деплой на Render)
├── https_check.py        (локальная проверка HTTPS-эндпоинтов)
├── .env.example          (ПР 4: переменные окружения)
├── .dockerignore
├── .gitignore
├── css/
│   └── style.css
├── js/
│   ├── api.js
│   └── app.js
├── server/
│   ├── __init__.py
│   ├── config.py
│   ├── db.py
│   ├── auth.py
│   └── main.py
├── mobie.db          (создаётся при первом запуске сервера)
└── img/
    ├── logo.svg
    └── *.jpg
```
Постеры фильмов, если они предоставлены отдельно, размещаются в `img/` с именами, указанными в массиве `MOVIES`.
