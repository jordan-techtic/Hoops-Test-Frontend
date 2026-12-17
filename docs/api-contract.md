# API contract

This document describes the HTTP JSON API as implemented in the Django backend. All paths below are relative to the API prefix unless noted.

## Overview

### Base URL

Clients should treat the service origin as a configurable base URL. The development default is:

| Variable | Default |
| --- | --- |
| `API_BASE_URL` | `http://127.0.0.1:8000` |

Example: health check → `GET {API_BASE_URL}/api/health/`.

All documented routes live under `{API_BASE_URL}/api/`.

### Authentication

The API uses [JWT](https://django-rest-framework-simplejwt.readthedocs.io/) (Simple JWT) with Bearer tokens.

1. **Obtain tokens** — `POST /api/auth/token/` with JSON `username` and `password` (no auth header). On success, the response includes `access` and `refresh` string tokens.
2. **Call protected endpoints** — send the access token in the `Authorization` header:

   ```http
   Authorization: Bearer <access_token>
   ```

3. **Refresh access** — when the access token expires, `POST /api/auth/token/refresh/` with JSON `{ "refresh": "<refresh_token>" }` to get a new `access` token.

Configured token lifetimes (from settings):

- Access token: 30 minutes
- Refresh token: 1 day
- Refresh rotation: disabled (`ROTATE_REFRESH_TOKENS` is `False`)
- Header type: `Bearer` only

Default permission for API views is authenticated; views that allow anonymous access disable authentication explicitly (see Health).

### CORS

Cross-origin requests are allowed from a single origin:

- Environment variable: `FRONTEND_ORIGIN` (default `http://localhost:3000`)
- `CORS_ALLOWED_ORIGINS` is set to `[FRONTEND_ORIGIN]`
- `CORS_ALLOW_CREDENTIALS` is `True`

Browsers sending `Origin: <FRONTEND_ORIGIN>` receive `Access-Control-Allow-Origin` echoing that origin.

### Start the server

From the repository root, with PostgreSQL running and `backend/.env` configured:

```bash
cd backend
python manage.py runserver
```

The API listens at `http://127.0.0.1:8000/` by default.

### Common response shapes

**Structured errors** (custom exception handler and most DRF errors):

```json
{
  "detail": "<human-readable message>",
  "code": "<machine-readable code>"
}
```

**Unhandled server errors** (non-DRF exceptions):

- Status: `500`
- Body: `{ "detail": "An unexpected error occurred.", "code": "server_error" }`

**Unknown API routes** (Django 404 handler for paths under the site):

- Status: `404`
- Body: `{ "detail": "Not found.", "code": "not_found" }`

Request bodies for `POST` and `PATCH` are JSON (`Content-Type: application/json`).

---

## Endpoints

### `GET /api/health/`

Liveness and PostgreSQL connectivity check.

| | |
| --- | --- |
| **Auth** | None (no `Authorization` header; authentication disabled) |

**Path / query parameters:** none.

**Success — database available**

- Status: `200`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `status` | string | `"healthy"` |
| `database` | string | `"ok"` |

**Success — database unavailable**

- Status: `503`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `status` | string | `"degraded"` |
| `database` | string | `"unavailable"` |

**Errors:** none beyond the degraded response above.

---

### `POST /api/auth/token/`

Obtain JWT access and refresh tokens (Simple JWT `TokenObtainPairView`).

| | |
| --- | --- |
| **Auth** | None |

**Path / query parameters:** none.

**Request body**

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `username` | string | yes | Django user username |
| `password` | string | yes | User password |

**Success**

- Status: `200`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `access` | string | JWT access token |
| `refresh` | string | JWT refresh token |

**Errors**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "authentication_failed" }` | Invalid username/password |
| `400` | `{ "detail": "<message>", "code": "<code>" }` | Malformed request / validation errors (formatted by the API exception handler) |

---

### `POST /api/auth/token/refresh/`

Issue a new access token from a refresh token (Simple JWT `TokenRefreshView`).

| | |
| --- | --- |
| **Auth** | None |

**Path / query parameters:** none.

**Request body**

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `refresh` | string | yes | Refresh token from token obtain |

**Success**

- Status: `200`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `access` | string | New JWT access token |

**Errors**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "<code>" }` | Invalid or expired refresh token |
| `400` | `{ "detail": "<message>", "code": "<code>" }` | Missing or invalid payload (handler-formatted) |

---

### `GET /api/auth/status/`

Verify that the request carries a valid access token and return the authenticated user.

| | |
| --- | --- |
| **Auth** | Required — `Authorization: Bearer <access_token>` |

**Path / query parameters:** none.

**Request body:** none.

**Success**

- Status: `200`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `authenticated` | boolean | Always `true` on success |
| `user_id` | integer | Primary key of the Django user |
| `username` | string | Username |

**Errors**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "not_authenticated" }` | Missing or invalid Bearer token |

---

### `GET /api/tasks/`

List tasks, newest first (`-created_at`).

| | |
| --- | --- |
| **Auth** | Required — `Authorization: Bearer <access_token>` |

**Query parameters**

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `status` | string | no | Exact match filter on task `status`. Must be non-empty and at most 64 characters. |

**Request body:** none.

**Success**

- Status: `200`
- Body: JSON **array** of task list objects:

| Field | Type | Description |
| --- | --- | --- |
| `id` | integer | Task primary key |
| `title` | string | Task title |
| `status` | string | Task status |
| `due_date` | string \| null | ISO date `YYYY-MM-DD`, or `null` |
| `is_overdue` | boolean | `true` if `due_date` is before today (UTC calendar date); `false` if `due_date` is null or today/future |

**Empty list** (no tasks, or filter matches nothing)

- Status: `404`
- Body:

```json
{
  "message": "No tasks available."
}
```

(This response does **not** use the `detail` / `code` error shape.)

**Errors**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "not_authenticated" }` | Not authenticated |
| `400` | `{ "detail": "Invalid status filter.", "code": "invalid_status" }` | `status` query is empty or longer than 64 characters |

---

### `POST /api/tasks/`

Create a task owned by the authenticated user.

| | |
| --- | --- |
| **Auth** | Required — `Authorization: Bearer <access_token>` |
| **Permission** | Django permission `api.add_task` (`CanCreateTask`) |

**Path / query parameters:** none.

**Request body**

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | string | yes | Length 3–120 inclusive |
| `description` | string | no | Stored on the model; max length 500 |
| `status` | string | no | Max length 64 on the model |
| `due_date` | string \| null | no | ISO date `YYYY-MM-DD`, or `null` |

**Success**

- Status: `201`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `id` | integer | Created task id |
| `title` | string | |
| `description` | string | |
| `status` | string | |
| `due_date` | string \| null | `YYYY-MM-DD` or `null` |

**Errors**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "not_authenticated" }` | Not authenticated |
| `403` | `{ "detail": "User does not have permission to create tasks.", "code": "permission_denied" }` | Authenticated but missing `api.add_task` |
| `400` | `{ "detail": "Title is required or invalid length.", "code": "invalid_title" }` | Missing `title`, or length under 3 or over 120 characters |

---

### `GET /api/tasks/{id}/`

Retrieve one task by primary key.

| | |
| --- | --- |
| **Auth** | Required — `Authorization: Bearer <access_token>` |

**Path parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | integer | Task primary key |

**Request body:** none.

**Success**

- Status: `200`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `id` | integer | |
| `title` | string | |
| `description` | string | |
| `status` | string | |
| `due_date` | string \| null | `YYYY-MM-DD` or `null` |

**Errors**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "not_authenticated" }` | Not authenticated |
| `404` | `{ "detail": "Not found.", "code": "not_found" }` | No task with that `id` |

---

### `PATCH /api/tasks/{id}/`

Update a task. Behaviour depends on the JSON keys sent:

1. **Status-only workflow** — body is exactly `{ "status": "<value>" }` (no other keys). Advances status along the cycle `todo` → `in_progress` → `done` → `todo`. Requires `api.change_task`.
2. **Full update** — any other body shape (including multiple fields). Requires all of `title`, `description`, `status`, and `due_date`. Requires `api.change_task` (`CanEditTask`). This is a **full** update (`partial=False`); omitted fields are not merged.

Allowed status values for the workflow path: `todo`, `in_progress`, `done`.

| | |
| --- | --- |
| **Auth** | Required — `Authorization: Bearer <access_token>` |

**Path parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | integer | Task primary key |

#### Status-only PATCH

**Request body**

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `status` | string | yes | Must equal the **next** status in the sequence for the task’s current status |

**Success**

- Status: `200`
- Body:

| Field | Type | Description |
| --- | --- | --- |
| `success` | boolean | `true` |
| `message` | string | `"Task status updated successfully."` |

**Errors (status-only)**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "not_authenticated" }` | Not authenticated |
| `403` | `{ "detail": "User does not have permission to change task status.", "code": "permission_denied" }` | Missing `api.change_task` |
| `404` | `{ "detail": "Not found.", "code": "not_found" }` | Unknown task `id` |
| `400` | `{ "detail": "Invalid status.", "code": "invalid_task_status" }` | Invalid status value, wrong transition, or status not in `todo` / `in_progress` / `done` |

#### Full PATCH

**Request body** (all fields required in the JSON object)

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `title` | string | yes | Length 3–100 inclusive |
| `description` | string | yes | Max length 500 (may be empty string) |
| `status` | string | yes | Non-empty, max length 64 |
| `due_date` | string \| null | yes | ISO date `YYYY-MM-DD`, or `null` |

**Success**

- Status: `200`
- Body: same shape as **GET** task detail (full task object).

**Errors (full update)**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "not_authenticated" }` | Not authenticated |
| `403` | `{ "detail": "User does not have permission to edit tasks.", "code": "permission_denied" }` | Missing `api.change_task` |
| `404` | `{ "detail": "Not found.", "code": "not_found" }` | Unknown task `id` |
| `400` | `{ "detail": "Invalid input data.", "code": "invalid_input" }` | Missing field, invalid title/description/status/due_date, or model `clean_for_update` validation failure |

---

### `DELETE /api/tasks/{id}/`

Delete a task.

| | |
| --- | --- |
| **Auth** | Required — `Authorization: Bearer <access_token>` |
| **Permission** | Django permission `api.delete_task` (`CanDeleteTask`) |

**Path parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | integer | Task primary key |

**Request body:** none.

**Success**

- Status: `204`
- Body: empty

**Errors**

| Status | Body | When |
| --- | --- | --- |
| `401` | `{ "detail": "<message>", "code": "not_authenticated" }` | Not authenticated |
| `403` | `{ "detail": "User does not have permission to delete tasks.", "code": "permission_denied" }` | Missing `api.delete_task` |
| `404` | `{ "detail": "Not found.", "code": "not_found" }` | Unknown task `id` |