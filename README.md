# Hoops Backend

Django REST API backend for the Hoops project. The React frontend lives in a separate repository; this service exposes JSON APIs over HTTP with JWT authentication and PostgreSQL persistence.

## Prerequisites

- Python 3.12+
- PostgreSQL 16+ (local install or Docker)

## Quick start

From the repository root:

```bash
# Start PostgreSQL (Docker)
docker compose up -d db

# Backend setup
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp env.example .env
# Edit .env if your database host, port, or credentials differ

python manage.py migrate
python manage.py runserver
```

The API listens at `http://127.0.0.1:8000/`.

## Environment variables

Copy `backend/env.example` to `backend/.env` and adjust as needed.

| Variable | Description |
| --- | --- |
| `SECRET_KEY` | Django secret key |
| `DEBUG` | Enable debug mode (`True`/`False`) |
| `ALLOWED_HOSTS` | Comma-separated hostnames |
| `DATABASE_HOST` | PostgreSQL host |
| `DATABASE_PORT` | PostgreSQL port |
| `DATABASE_NAME` | Database name |
| `DATABASE_USER` | Database user |
| `DATABASE_PASSWORD` | Database password |
| `FRONTEND_ORIGIN` | React app origin for CORS (e.g. `http://localhost:3000`) |
| `LOG_LEVEL` | Logging level (`INFO`, `DEBUG`, etc.) |

## API skeleton

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health/` | Public | Health and database connectivity |
| `POST` | `/api/auth/token/` | Public | Obtain JWT access/refresh pair |
| `POST` | `/api/auth/token/refresh/` | Public | Refresh access token |
| `GET` | `/api/auth/status/` | Bearer JWT | Verify authentication |

Error responses use JSON: `{"detail": "<message>", "code": "<code>"}`.

## Development commands

Run from the `backend/` directory with the virtual environment activated:

```bash
# Apply migrations
python manage.py migrate

# Development server
python manage.py runserver

# Lint
ruff check .

# Tests (full suite)
pytest

# Task management API tests only
pytest api/tests/test_task_create.py api/tests/test_task_detail.py api/tests/test_task_list.py api/tests/test_task_status.py -v
```

### Automated tests

Tests use [pytest](https://docs.pytest.org/) and [pytest-django](https://pytest-django.readthedocs.io/) against Django REST Framework. Task management coverage lives under `backend/api/tests/`:

| Module | Endpoints / behaviour |
| --- | --- |
| `test_task_create.py` | `POST /api/tasks/` — success, validation, auth, permissions |
| `test_task_list.py` | `GET /api/tasks/` — sorting, status filter, overdue flag, empty list |
| `test_task_detail.py` | `GET/PATCH/DELETE /api/tasks/<id>/` — view, edit, delete, errors |
| `test_task_status.py` | Status-only `PATCH` — workflow transitions, validation, permissions |

Successful and error paths assert documented HTTP status codes and response bodies. When a test fails, pytest prints a short traceback (`--tb=short`) and logs an `ERROR` line to the console via the `api.tests` logger (node id and failure details) to simplify CI and local debugging.

## Production

```bash
gunicorn config.wsgi:application --bind 0.0.0.0:8000
```