# Onboarding Guide: Quiet Campus

## Overview
Quiet Campus is a school management system that manages student/teacher records, orders, expenses, deadlines, print requests, and fee payments. It has a React + Vite frontend and an Express + Node.js backend connected to local PostgreSQL. Access is role-based: students, teachers, owners, and admins each have distinct panels and permissions.

## Tech Stack
| Layer | Technology | Version |
|-------|-----------|---------|
| Language | TypeScript | 5.x |
| Frontend Framework | React 18 + Vite 5 | - |
| Styling | Tailwind CSS 3.4 | - |
| Backend | Node.js + Express 4.21 | - |
| Database | PostgreSQL | 16 |
| ORM/Query | pg client (raw SQL) | - |
| Auth | JWT (jsonwebtoken) + bcrypt | - |
| Testing | Vitest + jsdom | - |

## Architecture
**Monorepo structure**: single repository with `frontend/`, `backend/`, and `database/` areas. The backend (`backend/src/index.js`) is an Express app that connects directly to local PostgreSQL. The frontend (`frontend/src/main.tsx` → `frontend/src/App.tsx`) is a React app that consumes `/api/*` endpoints. In development, Express hosts Vite and the API on the same origin at `http://localhost:3000`; PostgreSQL listens locally on port 5432. In production, Vercel serves the static `dist/` bundle and routes `/api/*` to the Node server via `vercel.json`.

**Data flow**: Frontend API calls (`frontend/src/lib/api.ts`) → same-origin Express routes (`backend/src/routes/`) → PostgreSQL via pg pool (`database/database.js`). Auth: login → JWT issued → subsequent requests include `Authorization: Bearer <token>` header → Express `authenticate` middleware verifies token → role-based authorization via `authorize(...roles)`.

## Key Entry Points
- **Frontend render**: `frontend/src/main.tsx` — `ReactDOM.createRoot(document.getElementById('root'))`
- **App shell**: `frontend/src/App.tsx` — role-based rendering (student/teacher/admin/owner)
- **API routes**: `backend/src/routes/auth.js`, `backend/src/routes/panels.js`, `backend/src/routes/campus.js`, etc.
- **API wrapper**: `frontend/src/lib/api.ts` — `apiRequest()` with auto-auth header
- **Database pool**: `database/database.js` — pg Pool from local `PG*` settings
- **Migrations**: `database/migrations/001_*.sql`, `002_*.sql`, `003_*.sql`
- **Vite config**: `vite.config.ts` — React plugin + test environment
- **Entry HTML**: `frontend/index.html` — Vite entry page with the React root div

## Request Lifecycle (example: student orders)
1. Student visits app → login → JWT stored in `localStorage`
2. Student adds items to cart → `handleAddToCart` in `App.tsx`
3. On checkout → `handleCheckout` calls `apiRequest('/api/campus/orders', {method: 'POST', body: ...})`
4. `apiRequest` fetches `API_BASE_URL + '/api/campus/orders'` with `Authorization: Bearer <token>` header
5. Vite proxies to Express → `campusRoutes` → `authorize('student')` → validates ownership → `orderRoutes.post()` → inserts order into DB → returns success
6. Frontend clears cart

## Conventions
- **File naming**: camelCase components/pages (`FoodMenu.tsx`, `Overview.tsx`); PascalCase types/interfaces
- **Error handling**: Express `try/catch`; `ApiError` class with status codes; frontend maps to error toasts
- **Testing**: Vitest tests in `frontend/src/components/__tests__/` and `backend/src/middleware/__tests__/`; run with `npm test`
- **Env**: Copy `.env.example` → `.env`; set local `PG*` settings, `JWT_SECRET` (≥32 chars), seed vars. Never commit `.env`.
- **Git**: Standard branching; commit messages follow Conventional Commits where detectable

## Common Tasks
- **Run dev server**: `npm run dev` (frontend + API on localhost:3000)
- **Run API only**: `npm run dev:api`
- **Run tests**: `npm test` (Vitest)
- **Build for production**: `npm run build` → `dist/` + `backend/src/index.js`
- **Preview build**: `npm run preview`
- **DB migrations**: `npm run db:migrate` (runs `node database/scripts/migrate.js` which applies `.sql` files from `database/migrations/`)
- **Seed system accounts**: `npm run db:seed:system` (creates admin/owner accounts)
- **Lint**: `npm run lint` (if configured; currently not in scripts)

## Where to Look
| I want to... | Look at... |
|--------------|-----------|
| Add an API endpoint | `backend/src/routes/` — add route + register in `backend/src/index.js` |
| Add a UI page | `frontend/src/pages/` — add component + link in `frontend/src/App.tsx` |
| Add a database table | Create migration in `database/migrations/` + run `npm run db:migrate` |
| Add a test | `vitest` in `frontend/src/components/__tests__/` or `backend/src/middleware/__tests__/` |
| Change build config | `vite.config.ts` |
| Change Tailwind colors/palette | `tailwind.config.js` |
| Add a new role/panel | Study existing panels in `backend/src/routes/panels.js` + `backend/src/middleware/auth.js` + update `frontend/src/App.tsx` role logic |

## Unknowns / Flagged Areas
- Test coverage is moderate; some route handlers lack unit tests.
- No CI/CD configuration detected beyond `vercel.json`; no GitHub Actions or Docker CI found.
- Lint script not defined in `package.json` — add if desired.
- The singleton admin/owner constraints (PostgreSQL triggers) require exactly one admin and one owner at all times — seed commands enforce this.
