"""Сервер Mobie (ПР 3–4): FastAPI + SQLite, готовый к развёртыванию.

Обработчики:
  GET    /api/movies                 — список элементов каталога;
  GET    /api/movies/{movie_id}      — один элемент по идентификатору;
  POST   /api/register               — регистрация пользователя;
  POST   /api/login                  — вход и выдача токена;
  GET    /api/me                     — профиль вошедшего пользователя;
  GET    /api/watchlist              — «Посмотреть позже» пользователя;
  POST   /api/watchlist/{movie_id}   — добавить позицию;
  DELETE /api/watchlist/{movie_id}   — убрать позицию;
  DELETE /api/watchlist              — очистить список.

Статические страницы и ассеты раздаются тем же сервером, поэтому сайт и API
работают по одному адресу (без CORS-проблем).
"""

import sqlite3

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .auth import create_token, get_current_user, hash_password, verify_password
from .config import APP_SECRET, PUBLIC_URL
from .db import BASE_DIR, get_connection, init_db

app = FastAPI(title="Mobie API", version="4.0")


@app.middleware("http")
async def add_security_headers(request, call_next):
    """Добавляет базовые заголовки безопасности ко всем ответам.

    Дополнительная страховка к заголовкам из Caddyfile — на случай запуска
    без обратного прокси (локально или на площадке без HTTPS-прокси).
    """
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    return response


class RegisterPayload(BaseModel):
    username: str = Field(min_length=2, max_length=40)
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class LoginPayload(BaseModel):
    username: str
    password: str


def row_to_movie(row: sqlite3.Row) -> dict:
    """Преобразует строку таблицы movies в словарь для клиента."""
    return {
        "id": row["id"],
        "title": row["title"],
        "genre": row["genre"],
        "genreFull": row["genre_full"],
        "year": row["year"],
        "rating": row["rating"],
        "type": row["type"],
        "duration": row["duration"],
        "poster": row["poster"],
        "description": row["description"],
        "director": row["director"],
        "cast": row["cast"],
        "country": row["country"],
        "age": row["age"],
    }


def cleanup_expired_sessions() -> None:
    """Удаляет из базы просроченные токены сессий.

    Вызывается на старте, чтобы таблица sessions не росла бесконечно.
    """
    from datetime import datetime, timezone

    with get_connection() as connection:
        connection.execute(
            "DELETE FROM sessions WHERE expires_at < ?",
            (datetime.now(timezone.utc).isoformat(),),
        )


@app.on_event("startup")
def on_startup() -> None:
    """Создаёт таблицы, наполняет каталог и чистит старые сессии."""
    init_db()
    cleanup_expired_sessions()
    if not APP_SECRET:
        import secrets
        import logging

        logging.getLogger("mobie").warning(
            "MOBIE_APP_SECRET не задан — сгенерировано временное значение. "
            "Для продакшена задайте секрет в .env."
        )
        globals()["_RUNTIME_SECRET"] = secrets.token_urlsafe(32)
    if PUBLIC_URL:
        import logging

        logging.getLogger("mobie").info("Mobie доступен по адресу: %s", PUBLIC_URL)


@app.get("/api/health", tags=["service"])
def health() -> dict:
    """Проверка живости: используется Docker HEALTHCHECK и мониторингом."""
    with get_connection() as connection:
        movies_total = connection.execute(
            "SELECT COUNT(*) AS total FROM movies"
        ).fetchone()["total"]
    return {"status": "ok", "movies": movies_total}


@app.get("/api/movies")
def list_movies() -> list[dict]:
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM movies ORDER BY rating DESC, title ASC"
        ).fetchall()
    return [row_to_movie(row) for row in rows]


@app.get("/api/movies/{movie_id}")
def get_movie(movie_id: str) -> dict:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM movies WHERE id = ?", (movie_id,)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Фильм не найден")
    return row_to_movie(row)


@app.post("/api/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterPayload) -> dict:
    password_hash = hash_password(payload.password)
    with get_connection() as connection:
        exists = connection.execute(
            "SELECT 1 FROM users WHERE username = ? OR email = ?",
            (payload.username, payload.email),
        ).fetchone()
        if exists:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Пользователь с таким именем или e-mail уже существует",
            )
        cursor = connection.execute(
            "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
            (payload.username, payload.email, password_hash),
        )
        user_id = cursor.lastrowid
    token = create_token(user_id)
    return {
        "token": token,
        "user": {"id": user_id, "username": payload.username, "email": payload.email},
    }


@app.post("/api/login")
def login(payload: LoginPayload) -> dict:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT id, username, email, password_hash FROM users WHERE username = ?",
            (payload.username,),
        ).fetchone()
    if row is None or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверное имя пользователя или пароль",
        )
    token = create_token(row["id"])
    return {
        "token": token,
        "user": {"id": row["id"], "username": row["username"], "email": row["email"]},
    }


@app.get("/api/me")
def me(user: dict = Depends(get_current_user)) -> dict:
    return {"user": user}


@app.get("/api/watchlist")
def get_watchlist(user: dict = Depends(get_current_user)) -> list[dict]:
    with get_connection() as connection:
        rows = connection.execute(
            """SELECT movies.* FROM watchlist
               JOIN movies ON movies.id = watchlist.movie_id
               WHERE watchlist.user_id = ?
               ORDER BY watchlist.added_at DESC""",
            (user["id"],),
        ).fetchall()
    return [row_to_movie(row) for row in rows]


@app.post("/api/watchlist/{movie_id}", status_code=status.HTTP_201_CREATED)
def add_to_watchlist(movie_id: str, user: dict = Depends(get_current_user)) -> dict:
    with get_connection() as connection:
        movie = connection.execute(
            "SELECT 1 FROM movies WHERE id = ?", (movie_id,)
        ).fetchone()
        if movie is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Фильм не найден")
        connection.execute(
            "INSERT OR IGNORE INTO watchlist (user_id, movie_id) VALUES (?, ?)",
            (user["id"], movie_id),
        )
    return {"saved": True, "movie_id": movie_id}


@app.delete("/api/watchlist/{movie_id}")
def remove_from_watchlist(movie_id: str, user: dict = Depends(get_current_user)) -> dict:
    with get_connection() as connection:
        connection.execute(
            "DELETE FROM watchlist WHERE user_id = ? AND movie_id = ?",
            (user["id"], movie_id),
        )
    return {"removed": True, "movie_id": movie_id}


@app.delete("/api/watchlist")
def clear_watchlist(user: dict = Depends(get_current_user)) -> dict:
    with get_connection() as connection:
        connection.execute("DELETE FROM watchlist WHERE user_id = ?", (user["id"],))
    return {"cleared": True}


# --- Статические страницы сайта (ПР 1–2) ---
app.mount("/css", StaticFiles(directory=str(BASE_DIR / "css")), name="css")
app.mount("/js", StaticFiles(directory=str(BASE_DIR / "js")), name="js")
app.mount("/img", StaticFiles(directory=str(BASE_DIR / "img")), name="img")


@app.get("/", include_in_schema=False)
def index_page() -> FileResponse:
    return FileResponse(BASE_DIR / "index.html")


@app.get("/{page_name}.html", include_in_schema=False)
def html_page(page_name: str) -> FileResponse:
    """Отдаёт любую страницу проекта (index, catalog, movie, watchlist, contacts)."""
    target = BASE_DIR / f"{page_name}.html"
    if not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Страница не найдена")
    return FileResponse(target)
