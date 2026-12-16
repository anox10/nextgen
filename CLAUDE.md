# Project Instructions

## Tech Stack
- **Language**: TypeScript (5.x)
- **Frontend Framework**: React 18 + Vite 5
- **Styling**: Tailwind CSS 3.4 with custom color palette (cream, slate, terracotta, sage, lavender, ink, soft, stone)
- **Backend**: Node.js + Express 4.21
- **Database**: local PostgreSQL via pg client
- **Auth**: JWT (jsonwebtoken) + bcrypt
- **Testing**: Vitest + jsdom
- **Build**: `tsc && vite build`

## Architecture
Monorepo-style fullstack: single repo with Express backend, React frontend, and PostgreSQL. In development, Express hosts Vite and the API at `http://localhost:3000`; PostgreSQL runs locally on port 5432. In production, Vercel serves the static build and routes `/api/*` to the Node entry point.

## Key Entry Points
- **Frontend**: `frontend/src/main.tsx` — React DOM render; `frontend/src/App.tsx` — app shell with role-based routing
- **Backend**: `backend/src/index.js` — Express app; `frontend/src/lib/api.ts` — fetch wrapper with auth header
- **Database**: `database/database.js` — pg Pool; migrations in `database/migrations/`
- **API Routes**: `backend/src/routes/` — `/api/auth`, `/api/panels`, `/api/admin`, `/api/campus`, `/api/students`, `/api/orders`, `/api/expenses`, `/api/deadlines`
- **Dev Commands**: `npm run dev` (frontend + API at localhost:3000), `npm run build` (production build)

## Role-Based Access
| Role | Panels | Scope |
|---|---|---|
| Student | `/api/panels/student` | Own profile and records only |
| Teacher | `/api/panels/teacher` | Own profile + assigned students |
| Owner | `/api/panels/owner` | Own profile/settings only |
| Admin | `/api/panels/admin` + `/api/admin/*` | All panels + CRUD students, teachers, owner |

Auth flow: POST `/api/auth/login` → JWT; protected routes use `authenticate` middleware; role guards via `authorize(...roles)`.

## Conventions
- **File naming**: camelCase for components/pages (`FoodMenu.tsx`, `Overview.tsx`), PascalCase for utility types
- **Error handling**: Express try/catch; ApiError class with status codes; frontend maps to toast/toast notifications
- **Testing**: Vitest tests in `frontend/src/components/__tests__/` and `backend/src/middleware/__tests__/`; run with `npm test`
- **Env**: Copy `.env.example` → `.env`; set local `PG*` values, `JWT_SECRET`, and seed vars. Never commit `.env`.

## Common Tasks
- **Run dev server**: `npm run dev` (frontend + API on localhost:3000)
- **Run API only**: `npm run dev:api`
- **Run tests**: `npm test`
- **Build for production**: `npm run build` → `dist/` + `backend/src/index.js`
- **Preview build**: `npm run preview`
- **DB migrations**: `npm run db:migrate` (runs `node database/scripts/migrate.js`)
- **Seed system accounts**: `npm run db:seed:system`

## Where to Look
| I want to... | Look at... |
|--------------|-----------|
| Add an API endpoint | `backend/src/routes/` + add route + update `backend/src/index.js` |
| Add a UI page | `frontend/src/pages/` + add link in `frontend/src/App.tsx` |
| Add a database table | Create migration in `database/migrations/` + run `npm run db:migrate` |
| Add a test | `vitest` in `frontend/src/components/__tests__/` or `backend/src/middleware/__tests__/` |
| Change build config | `vite.config.ts` |
| Change Tailwind | `tailwind.config.js` |

## Notes
- The backend enforces singleton constraints: exactly one admin and one owner account+profile via PostgreSQL triggers.
- Vite proxies `/api` and `/health` to the dev API server in `vite.config.ts`.
- The frontend uses role-based rendering in `App.tsx` — students see student panels, teachers see teacher layout + panels, admins/owners get their dedicated UIs.
- Campus features (orders, print requests, fee payments) are student-scoped via JWT + server-side `requireStudentAccess`.
- Teacher-specific features include dashboard, timetable, attendance, and assignment management.
