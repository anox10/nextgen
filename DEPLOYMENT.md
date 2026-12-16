# Deploying Nextgen

## Services

- GitHub repository: `nextgen` (public)
- Frontend: Netlify static site, built from the root `dist/` output
- API: Render web service from `render.yaml`
- Database: Supabase PostgreSQL; the API connects with `DATABASE_URL`

## Deploy steps

1. Create a Supabase project and copy the PostgreSQL connection string from Connect â†’ Session pooler. Session mode supports IPv4-only hosts and long-lived backend connections.
2. In Render, create a Blueprint from this repository. Set `DATABASE_URL`, `CORS_ORIGIN`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` as prompted. `PGSSLMODE=require` is configured in the blueprint. Use a unique admin password of at least 12 characters. Owner accounts are optional and can be created later from the admin panel.
3. The Render start command applies migrations and seeds the admin account on startup. Seeding is idempotent and does not reset an existing admin password.
4. In Netlify, import this repository and set `VITE_API_BASE_URL` to the Render service origin, for example `https://nextgen-api.onrender.com` (no trailing slash). Build settings come from `netlify.toml`.
5. Set the Render `CORS_ORIGIN` value to the exact Netlify site origin, for example `https://nextgen.netlify.app`, then redeploy the API.

The frontend login uses the admin email and password entered through the Render seed environment variables. Never place database URLs, JWT secrets, or seed passwords in frontend build variables or commit them to Git.

## Local development

Copy `.env.example` to `.env`, install packages with `npm ci`, start PostgreSQL, run `npm run db:migrate` and `npm run db:seed:system`, then run `npm run dev`. The app opens at `http://localhost:3000`.
