# Hoops-Test-Frontend

TypeScript React SPA for the Hoops team workspace. It talks to the Django REST API using JWT bearer authentication.

## Prerequisites

- Node.js 20 LTS or newer (verified with **24.21.0**)
- Django backend running locally (see backend repository)

## Setup

```bash
cp .env.example .env
npm install
```

Configure `VITE_API_BASE_URL` in `.env` to match the backend origin (default `http://127.0.0.1:8000`). The frontend never hard-codes the API host.

Optional: set `VITE_DESIGN_PREVIEW=true` for local UI work without the backend (mock API responses and automatic sign-in). Do not enable this in production builds.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server (default port 5173) |
| `npm run build` | Type-check and production build |
| `npm run preview` | Preview the production build |
| `npm test` | Run Vitest unit tests |
| `npm run lint` | Run Oxlint |

## Project layout

| Path | Purpose |
| --- | --- |
| `src/api/` | JSON API client and shared response types |
| `src/auth/` | JWT session storage, Zustand auth store, route guard |
| `src/config/` | Environment helpers (`VITE_API_BASE_URL`) |
| `src/forms/` | React Hook Form + Zod helpers |
| `src/layouts/` | Shared application shell |
| `src/routes/` | React Router configuration |
| `src/styles/design-tokens.css` | Theme variables (color, type, spacing, radii) |

## Authentication

1. `POST /api/auth/token/` with username and password stores access and refresh tokens in `sessionStorage`.
2. Authenticated requests send `Authorization: Bearer <access>`.
3. On `401`, the client calls `POST /api/auth/token/refresh/` once and retries the original request.

## Backend CORS

Ensure the Django `FRONTEND_ORIGIN` matches the Vite dev URL (`http://localhost:5173` by default) so credentialed requests succeed.