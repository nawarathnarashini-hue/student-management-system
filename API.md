# API Documentation

All authenticated endpoints require the `access_token` HTTP-only cookie issued by login.

## Authentication

### POST /api/auth/login
Authenticate a user.

Request:
```json
{ "email": "your-configured-admin@example.edu", "password": "YOUR_ADMIN_PASSWORD" }
```

Response `200`: `{ "user": { "id", "name", "email", "role" } }`

### POST /api/auth/refresh
Rotate access and refresh cookies. The refresh token is single-use, stored only as a SHA-256 hash in the database, and revoked after rotation.

### POST /api/auth/logout
Revoke the current refresh token and clear authentication cookies.

### GET /api/auth/me
Return the current authenticated user.

### POST /api/auth/password
Admin-only password change. Requires the current password and a new password of at least 12 characters containing uppercase, lowercase, number and symbol. Revokes all refresh sessions and clears the current cookies.

Request:
```json
{
  "currentPassword": "CurrentPassword1!",
  "newPassword": "A-different-strong-password1!"
}
```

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
  "password": "Student@2026Secure!",
  "studentId": "STU-2026-002",
  "phone": "+94 77 000 0000",
  "address": "Colombo",
  "status": "ACTIVE"
}
```

Student creation requires an initial password of at least 12 characters with uppercase, lowercase, a number and a symbol. The password is hashed before storage; there is no shared default password.

## Courses

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/courses?search=&status=&courseType=&page=&pageSize=` | Admin | Search, filter and paginate courses |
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
  "courseType": "CORE",
  "credits": 3,
  "capacity": 30,
  "status": "ACTIVE",
  "startDate": "2026-09-01",
  "endDate": "2026-12-15"
}
```

`startDate` and `endDate` are optional ISO dates (`YYYY-MM-DD`). If supplied, the end date cannot be earlier than the start date. Send `null` to clear either date when updating a course.

## Enrollments

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/enrollments?search=&studentId=&courseId=&page=&pageSize=` | Admin | Search, filter and paginate enrollments |
| POST | `/api/enrollments` | Admin | Enroll an active student in an active course |
| DELETE | `/api/enrollments/:id` | Admin | Remove an enrollment |

Enrollment creation rejects duplicate registrations, inactive students or courses, and courses at capacity. The list response includes each enrollment's student and course details.

## Academic Calendar

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/calendar-events?from=&to=` | Admin, Student | List events overlapping an ISO datetime range |
| POST | `/api/calendar-events` | Admin | Create an academic event |
| PATCH | `/api/calendar-events/:id` | Admin | Update an academic event |
| DELETE | `/api/calendar-events/:id` | Admin | Delete an academic event |

Events support `CLASS`, `EXAM`, `ASSIGNMENT`, `MEETING`, `HOLIDAY`, and `OTHER` categories. Start/end values must be ISO datetimes with a timezone offset, and end must be after start. The calendar UI displays times in `Asia/Colombo`. Student responses include events for their enrolled courses and general holiday/other academic events; administrator-only events are not exposed to students.

## Dashboard

### GET /api/stats
Admin-only dashboard totals for students, active students, courses and enrollments.

## Errors

Errors use a JSON body:
```json
{ "error": "Description of the problem" }
```

Status codes include `400` validation, `401` unauthenticated, `403` forbidden, `404` not found and `409` conflict.
