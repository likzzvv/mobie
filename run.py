"""Точка входа: запуск сервера Mobie.

Настройки берутся из переменных окружения (см. server/config.py и .env.example):
  MOBIE_HOST         — адрес прослушивания (по умолчанию 127.0.0.1);
  MOBIE_PORT         — порт (по умолчанию 8000);
  MOBIE_RELOAD       — авто-перезагрузка (0 в продакшене);
  MOBIE_DB_PATH      — путь к файлу базы данных;
  MOBIE_TOKEN_TTL_HOURS — срок жизни токена сессии.

Запуск:  python run.py
Или:     python -m uvicorn server.main:app --host 0.0.0.0 --port 8000
"""

import uvicorn

from server.config import HOST, PORT, RELOAD

if __name__ == "__main__":
    uvicorn.run("server.main:app", host=HOST, port=PORT, reload=RELOAD)

