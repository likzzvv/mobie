# Mobie — образ приложения (FastAPI + SQLite). ПР 4.
FROM python:3.12-slim

# Не создавать .pyc и выводить логи сразу в stdout.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Сначала зависимости — слой кэшируется, пока requirements.txt не изменится.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Затем код и статика.
COPY . .

# Папка для файла базы, чтобы её можно было смонтировать томом.
RUN mkdir -p /data
ENV MOBIE_DB_PATH=/data/mobie.db \
    MOBIE_HOST=0.0.0.0 \
    MOBIE_PORT=8000 \
    MOBIE_RELOAD=0

EXPOSE 8000

# Проверка живости контейнера: API каталога должно отвечать 200.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/movies', timeout=4).status==200 else 1)"

CMD ["python", "run.py"]
