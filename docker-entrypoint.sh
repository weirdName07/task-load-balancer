#!/bin/sh
set -e

echo "[entrypoint] waiting for db to be available..."
python3 /app/db/wait_for_db.py

echo "[entrypoint] running migrations"
python3 /app/db/migrate.py

echo "[entrypoint] starting uvicorn"
exec uvicorn server.main:app --host 0.0.0.0 --port 8000
