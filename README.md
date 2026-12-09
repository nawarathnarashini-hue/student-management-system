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

## Test credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@educore.edu` | `Admin@123` |
| Student | `student@educore.edu` | `Student@123` |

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

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | At least 32 random bytes, used to sign JWT access and refresh tokens |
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

Start the application and database, then run:
```bash
npm run test:integration
```

The smoke suite checks authentication, refresh-token rotation/replay rejection, role authorization, student/course/enrollment/calendar CRUD, validation and student calendar visibility. It creates uniquely named temporary records and removes them afterward. Set `TEST_BASE_URL`, `TEST_ADMIN_EMAIL`, and `TEST_ADMIN_PASSWORD` when using a non-default server or admin account.
