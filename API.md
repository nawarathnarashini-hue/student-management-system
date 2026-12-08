# API Documentation

All authenticated endpoints require the `access_token` HTTP-only cookie issued by login.

## Authentication

### POST /api/auth/login
Authenticate a user.

Request:
```json
{ "email": "admin@educore.edu", "password": "Admin@123" }
```

Response `200`: `{ "user": { "id", "name", "email", "role" } }`

### POST /api/auth/refresh
Refresh access and refresh cookies. Requires a valid `refresh_token` cookie.

### POST /api/auth/logout
Clear authentication cookies.

### GET /api/auth/me
Return the current authenticated user.

## Students

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/students?search=&status=&page=&pageSize=` | Admin | Search and paginate students |
| POST | `/api/students` | Admin | Create a student |
| GET | `/api/students/:id` | Admin | Get a student |
| PATCH | `/api/students/:id` | Admin | Update a student |
| DELETE | `/api/students/:id` | Admin | Delete a student |
| GET | `/api/students/me` | Student | Get own profile and courses |
| PATCH | `/api/students/me` | Student | Update own profile |

Create student body:
```json
{
  "name": "Aarav Silva",
  "email": "aarav@example.edu",
  "password": "Student@123",
  "studentId": "STU-2026-002",
  "phone": "+94 77 000 0000",
  "address": "Colombo",
  "status": "ACTIVE"
}
```

## Courses

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/courses?search=&status=&page=&pageSize=` | Admin | Search and paginate courses |
| POST | `/api/courses` | Admin | Create a course |
| GET | `/api/courses/:id` | Admin | Get a course |
| PATCH | `/api/courses/:id` | Admin | Update a course |
| DELETE | `/api/courses/:id` | Admin | Delete a course |

Create course body:
```json
{
  "code": "CS101",
  "title": "Introduction to Computing",
  "description": "Programming foundations",
  "instructor": "Dr. N. Fernando",
  "credits": 3,
  "capacity": 30,
  "status": "ACTIVE"
}
```

## Enrollments

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/enrollments` | Admin | Enroll a student in a course |
| DELETE | `/api/enrollments/:id` | Admin | Remove an enrollment |

## Dashboard

### GET /api/stats
Admin-only dashboard totals for students, active students, courses and enrollments.

## Errors

Errors use a JSON body:
```json
{ "error": "Description of the problem" }
```

Status codes include `400` validation, `401` unauthenticated, `403` forbidden, `404` not found and `409` conflict.
