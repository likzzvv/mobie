"""Настройки приложения, которые читаются из переменных окружения.

Ничего секретного и «машинно-зависимого» в коде не остаётся: путь к базе,
адрес и порт сервера, срок жизни токена, секрет приложения и список разрешённых
источников задаются через переменные окружения (или файл .env, который
загружается вручную). Если переменная не задана, используется безопасное
значение по умолчанию для локального запуска.
"""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _env(name: str, default: str) -> str:
    """Возвращает значение переменной окружения или запасное значение."""
    value = os.environ.get(name)
    return value if value not in (None, "") else default


def _env_path(name: str, default: Path) -> Path:
    """Путь из переменной окружения; относительный считается от корня проекта."""
    raw = os.environ.get(name)
    if not raw:
        return default
    path = Path(raw)
    return path if path.is_absolute() else BASE_DIR / path


# --- База данных ---
# По умолчанию — файл mobie.db рядом с HTML-страницами. Для хостинга путь
# задаётся переменной MOBIE_DB_PATH (например, на смонтированный том).
DB_PATH = _env_path("MOBIE_DB_PATH", BASE_DIR / "mobie.db")

# --- Сервер ---
HOST = _env("MOBIE_HOST", "127.0.0.1")
# Порт: на облачных площадках (Render, Railway, Heroku) он приходит в PORT и
# менять его нельзя — поэтому PORT имеет приоритет над MOBIE_PORT.
PORT = int(_env("PORT", _env("MOBIE_PORT", "8000")))
# В продакшене MOBIE_RELOAD=0; по умолчанию включено для удобства разработки.
RELOAD = _env("MOBIE_RELOAD", "1") not in ("0", "false", "False", "no")

# --- Учётные записи ---
# Срок жизни токена сессии в часах.
TOKEN_TTL_HOURS = int(_env("MOBIE_TOKEN_TTL_HOURS", "24"))

# Секрет приложения (например, для подписи служебных данных). В продакшене
# обязательно задаётся своим значением, иначе генерируется на запуске.
APP_SECRET = _env("MOBIE_APP_SECRET", "")

# Публичный адрес приложения — указывается в README после деплоя.
PUBLIC_URL = _env("MOBIE_PUBLIC_URL", "")
