# EduCore Student Management System

A professional full-stack student management application built with Next.js, PostgreSQL and Prisma.

## Features

- JWT access and refresh authentication with HTTP-only cookies
- Password hashing and server-side role authorization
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

```bash
docker compose up --build
```

The application will be available at `http://localhost:3000`. The container applies migrations and runs seed data on startup.

To stop and remove containers:
```bash
docker compose down
```

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign JWT access and refresh tokens |

Never commit `.env` or real secrets. Use `.env.example` as the template.

## API

See [API.md](./API.md) for endpoint details.

## Database

Prisma schema: `prisma/schema.prisma`  
SQL migration: `prisma/migrations/20261208000000_init/migration.sql`  
Seed script: `prisma/seed.mjs`
