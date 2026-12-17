# Hoops frontend

React (JavaScript) SPA for the Hoops task API. Vite powers local development and production builds.

## Prerequisites

- Node.js 20+ (recommended)
- Django API running locally (see backend documentation)

## Configuration

Copy the example env file and adjust the API origin if needed:

```bash
cp .env.example .env
```

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Django API origin (API contract `API_BASE_URL`) | `http://127.0.0.1:8000` |

The dev server runs at `http://localhost:3000` by default so it matches the backend `FRONTEND_ORIGIN` default.

## Commands

From this directory (`frontend/`):

```bash
npm install
npm run dev
npm run build
npm run preview
npm test
npm run lint
```

## Project layout

| Path | Purpose |
| --- | --- |
| `src/api/` | HTTP client, error parsing, auth API helpers |
| `src/auth/` | JWT storage and `AuthProvider` |
| `src/components/` | Shared layout and form primitives |
| `src/routes/` | React Router configuration and guards |
| `src/theme/tokens.css` | Design tokens (colors, spacing, typography) |
| `src/pages/` | Route-level page shells for later tasks |

Authentication uses `POST /api/auth/token/`, attaches `Authorization: Bearer` on protected calls, and refreshes via `POST /api/auth/token/refresh/` when an access token expires.