# EduCore Student Management System

A professional full-stack student management application built with Next.js, PostgreSQL and Prisma.

## Features

- JWT access and refresh authentication with HTTP-only cookies
- Hashed, single-use refresh-token rotation and session revocation
- Password hashing and server-side role authorization
- Admin account settings with password change and session invalidation
- Admin dashboard with key statistics
- Searchable, filterable and paginated student and course management
- Course classification with Core, Elective, Practical and Online types
- Student/course enrollment management
- Student profile management and personal course view
- Role-aware academic calendar with course events stored in PostgreSQL
- Docker Compose setup, migrations and seed data

## Admin login

The seed creates the initial admin using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the environment. There are no shared default login credentials. Use a unique strong password and never commit real environment values.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment variables:
   ```bash
   copy .env.example .env
   ```
3. Start PostgreSQL locally or update `DATABASE_URL` in `.env`.
4. Apply migrations and seed the database:
   ```bash
   npm run prisma:generate
   npx prisma migrate deploy
   npm run seed
   ```
5. Start the application:
   ```bash
   npm run dev
   ```
6. Open `http://localhost:3000`.

## Docker

1. Copy `.env.example` to `.env`.
2. Replace the database password and JWT secret with private values before starting.
3. Keep `DATABASE_URL` host set to `db` when running the app in Docker Compose.

```bash
docker compose up --build
```

The application will be available at `http://localhost:3000`. The container applies migrations and runs seed data on startup.

To stop and remove containers:
```bash
docker compose down
```

The database port is bound to `127.0.0.1` for local development. No credentials are embedded in the image or Compose configuration.

## Vercel deployment

Set these variables in the Vercel project's environment settings before deploying. Add them to every environment you deploy to (Production, Preview, and Development as applicable):

- `DATABASE_URL`: connection string for the PostgreSQL database. This is required by the app and seed step.
- `DIRECT_DATABASE_URL`: direct (non-pooled) connection string for running migrations. If unset, migrations use `DATABASE_URL`.
- `JWT_SECRET`: unique random value of at least 32 bytes
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the initial administrator login; use a unique password meeting the 12-character, mixed-case, number and symbol policy
- `SEED_STUDENT_PASSWORD`: a separate strong password for the sample student account

The seed synchronizes the admin email and password to these environment values on every deployment. To change the admin login, update `ADMIN_EMAIL` and `ADMIN_PASSWORD` in Vercel and redeploy. Use those exact values on the login page.

Vercel uses the `vercel-build` script to apply Prisma migrations, generate the client, seed initial accounts/sample data and build the app. Keep the framework preset on Next.js and use the default build command, or explicitly set it to `npm run vercel-build`.

In Vercel, open **Project → Settings → Environment Variables**, add `DATABASE_URL` (and preferably `DIRECT_DATABASE_URL`) with the PostgreSQL URLs from your database provider, and select the environment matching the deployment. Then redeploy. Do not use a `NEXT_PUBLIC_` prefix for database credentials. A missing database URL now stops the build with an explicit configuration error rather than Prisma's generic datasource error.

If an admin already exists but its password needs resetting, pull the Production environment into an ignored local file, then run the one-time bootstrap command:

```powershell
vercel env pull .env.production.local --environment production
$env:DOTENV_CONFIG_PATH = ".env.production.local"
npm.cmd run admin:bootstrap
Remove-Item Env:DOTENV_CONFIG_PATH
```

The bootstrap command updates only the account matching `ADMIN_EMAIL`. Keep the pulled environment file private and delete it when finished.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `DIRECT_DATABASE_URL` | Optional direct PostgreSQL connection for migrations; defaults to `DATABASE_URL` |
| `JWT_SECRET` | At least 32 random bytes, used to sign JWT access and refresh tokens |
| `ADMIN_EMAIL` | Email for the initial administrator account |
| `ADMIN_PASSWORD` | Unique strong password for the initial administrator |
| `SEED_STUDENT_PASSWORD` | Unique strong password for the seeded sample student |
| `POSTGRES_DB` | Docker PostgreSQL database name |
| `POSTGRES_USER` | Docker PostgreSQL user |
| `POSTGRES_PASSWORD` | Unique Docker PostgreSQL password |

Copy `.env.example` to `.env`, replace every placeholder, and never commit `.env` or real secrets. Generate a JWT secret with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. For local app development outside Docker, change the host in `DATABASE_URL` from `db` to `localhost`.

## API

See [API.md](./API.md) for endpoint details.

## Database

Prisma schema: `prisma/schema.prisma`  
Migrations: `prisma/migrations/`
Seed script: `prisma/seed.mjs`

## Integration checks

Start the application and database, set `TEST_ADMIN_EMAIL` and `TEST_ADMIN_PASSWORD` to an existing admin account, then run:
```bash
npm run test:integration
```

The smoke suite checks authentication, refresh-token rotation/replay rejection, role authorization, student/course/enrollment/calendar CRUD, validation and student calendar visibility. It creates uniquely named temporary records and removes them afterward. Set `TEST_BASE_URL`, `TEST_ADMIN_EMAIL`, and `TEST_ADMIN_PASSWORD` when using a non-default server or admin account.
