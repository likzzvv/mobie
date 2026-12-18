"""Хеширование паролей и токены доступа.

Пароли не хранятся в открытом виде: используется готовая библиотека bcrypt.
Собственный алгоритм хеширования не реализуется.
"""

import secrets
from datetime import datetime, timedelta, timezone

import bcrypt
from fastapi import Depends, Header, HTTPException, status

from .config import TOKEN_TTL_HOURS
from .db import get_connection

# Срок жизни токена задаётся переменной окружения MOBIE_TOKEN_TTL_HOURS.
TOKEN_TTL = timedelta(hours=TOKEN_TTL_HOURS)


def hash_password(password: str) -> str:
    """Возвращает хеш пароля (bcrypt)."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    """Проверяет пароль против сохранённого хеша."""
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_token(user_id: int) -> str:
    """Создаёт случайный токен сессии и сохраняет его в базе."""
    token = secrets.token_urlsafe(32)
    expires_at = (datetime.now(timezone.utc) + TOKEN_TTL).isoformat()
    with get_connection() as connection:
        connection.execute(
            "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
            (token, user_id, expires_at),
        )
    return token


def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    """Зависимость FastAPI: возвращает пользователя по заголовку Authorization.

    Ожидается формат `Bearer <token>`. Если токен отсутствует или истёк,
    обработчик получает ответ 401.
    """
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Требуется вход")

    token = authorization.split(" ", 1)[1].strip()
    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT users.id, users.username, users.email, sessions.expires_at
            FROM sessions JOIN users ON users.id = sessions.user_id
            WHERE sessions.token = ?
            """,
            (token,),
        ).fetchone()

    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Недействительный токен")

    if datetime.fromisoformat(row["expires_at"]) < datetime.now(timezone.utc):
        with get_connection() as connection:
            connection.execute("DELETE FROM sessions WHERE token = ?", (token,))
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Срок действия токена истёк")

    return {"id": row["id"], "username": row["username"], "email": row["email"]}


current_user = Depends(get_current_user)
