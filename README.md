# School management system

## Project structure

- `frontend/` — React/Vite app, UI components, pages, and browser API client.
- `backend/` — Express API, routes, middleware, and data models.
- `database/` — PostgreSQL connection, migrations, and database maintenance scripts.
- `dist/` — generated frontend build output.

The package manifest and shared build/deployment configuration stay at the repository root.

## Stack and setup

The app uses Express, Vite, PostgreSQL, JWT, and bcrypt. In development, Express hosts the Vite frontend and API on the same address, `http://localhost:3000` by default. PostgreSQL runs locally on port `5432`.

1. Copy `.env.example` to `.env`. The defaults connect to a local PostgreSQL database at `localhost:5432`; set a random `JWT_SECRET` of at least 32 characters and unique admin seed credentials (`SEED_ADMIN_*`; the password must be at least 12 characters). Owner accounts are optional and can be created later from the admin panel. Do not commit `.env`.
2. Install dependencies: `npm install`.
3. Start the local PostgreSQL service with `docker compose up -d postgres` (or start your local PostgreSQL installation).
4. Apply the versioned schema/data migration: `npm run db:migrate`.
5. Create the required singleton accounts: `npm run db:seed:system`.
6. Start the whole app with `npm run dev` and open `http://localhost:3000/`.

To run the web app and PostgreSQL together in Docker, use `docker compose up --build`; the browser still uses `http://localhost:3000/`. Then seed the admin account with `docker compose exec app npm run db:seed:system`.

The backend connects to local PostgreSQL using `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, and `PGPASSWORD`; Docker Compose provides a local database service. Authentication is handled by the Express API with bcrypt and JWT. The migration moves existing student/teacher-role accounts into shared `users` authentication and the matching profile table, retaining student IDs used by orders, expenses, and deadlines. Passwords are stored as bcrypt hashes. PostgreSQL constraints enforce one admin account and profile, and allow zero or one owner. Run the seed command after setting the admin seed variables before logging in; it creates the admin account and is safe to rerun. An owner is seeded only when both owner seed email and password are provided.

## Tables

- `users`: shared login identity, bcrypt hash, role, account status, timestamps.
- `students`: student profile, department, academic year, legacy grade/class placement, enrollment date, status, timestamps.
- `teachers`: subjects, hire date, status, timestamps.
- `admins`, `owners`: name, phone, timestamps.
- `teacher_students`: teacher/student assignments; `teacher_attendance` is constrained to those assignments.
- `orders`, `expenses`, `deadlines`, `print_requests`, `fee_payment_requests`: student-owned records.
- `schema_migrations`: applied migration versions.

## Roles and routes

| Role | Permitted panel | Scope |
|---|---|---|
| Student | `/api/panels/student` | Own profile and records only |
| Teacher | `/api/panels/teacher` | Own profile and assigned students only |
| Owner | `/api/panels/owner` | Own profile/settings only |
| Admin | `/api/panels/admin` and `/api/admin/*` | All panels and school records; CRUD students, teachers, and owner data |

`/api/auth/login` issues a short-lived JWT. Protected routes reload the user's active role from PostgreSQL; route guards return 403 for another role's panel, and student queries are scoped to the student or teacher assignment. Admin owner replacement is atomic so the owner singleton is never absent at commit. The seeded admin identity is also protected from deletion/demotion.

## Functional panels

- Students can update their own name and contact details, and use the campus order, print-request, fee-request, expense, and deadline workflows.
- Teachers can edit their own profile, view and update assigned students' grade/class, record attendance, and create/edit/delete assignments for assigned students. Assignments are stored as `deadlines` with type `assignment`.
- Admins create and remove teacher-student assignments in the Teachers panel. Teachers only see students currently assigned to them.
- The database does not currently store class meeting times or rooms; the teacher timetable reports that schedule data is not configured rather than showing demo entries.
