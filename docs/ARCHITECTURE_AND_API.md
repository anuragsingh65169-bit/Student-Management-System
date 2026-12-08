# Architecture and API Reference

## Project structure

```text
D:\SMSS
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── auth/AuthContext.jsx
│       ├── components/             # Admin, student, and shared layouts/forms/tables
│       ├── hooks/useAdminRecords.js
│       ├── pages/                  # Welcome, login, role dashboards, admin pages
│       │   └── admin/
│       ├── services/               # Auth and resource API clients
│       ├── styles.css
│       └── utils/formatters.js
├── server/
│   ├── data/mockData.js            # In-memory seed arrays
│   ├── src/
│   │   ├── index.js                # Express listener
│   │   ├── app.js                  # Middleware, route mounts, health
│   │   ├── auth/                   # Demo accounts and signed in-memory sessions
│   │   ├── middleware/             # Authentication, role, and record-scope checks
│   │   ├── routes/                 # students, attendance, grades, fees, leaveRequests
│   │   └── utils/api.js            # Shared API validation/response helpers
│   ├── test/                       # Node built-in route and authorization tests
│   ├── package.json
│   └── README.md
├── docs/                           # Demo, report, architecture, viva, slide outline
├── shared/departmentCatalog.mjs    # Shared department codes and labels
├── package.json                    # Root workspace scripts
├── pnpm-lock.yaml
└── pnpm-workspace.yaml
```

## Startup and configuration

At the workspace root, `pnpm dev` runs `pnpm dev:server` and `pnpm dev:client` concurrently. The server entry point is `server/src/index.js`; it loads `express.json({ limit: '100kb' })`, mounts API routers, installs API 404/error handling, and listens on `SMSS_API_PORT`, then `PORT`, or default `3001`. The frontend Vite server defaults to `5173` and has `strictPort: true`; it proxies `/api` to `http://localhost:<API port>`. The client port can be set with `SMSS_CLIENT_PORT`.

PowerShell default startup:

```powershell
Set-Location D:\SMSS
pnpm install
pnpm dev
```

Alternate ports:

```powershell
$env:SMSS_API_PORT = '3002'
$env:SMSS_CLIENT_PORT = '5174'
pnpm dev
```

API health is `GET /api/health` and returns HTTP 200 with `{ "status": "ok" }`. The Vite proxy is for development. The API and data are local demonstration components; there is no database or external identity service.

## Frontend routes and access behavior

| Route | Behavior |
| --- | --- |
| `/` | Portal welcome page |
| `/login` | API-backed demo sign-in; `?role=dean`, `hod`, `admin`, or `student` preselects role |
| `/admin/dashboard` | Admin & Staff protected dashboard |
| `/admin/students` | Admin & Staff student CRUD |
| `/admin/attendance` | Admin & Staff attendance management |
| `/admin/grades` | Admin & Staff grade management |
| `/admin/fees` | Admin & Staff fee-record management |
| `/admin/leave-requests` | Admin & Staff leave list/details/review |
| `/dean/dashboard` | Protected college-wide read-only reports |
| `/hod/dashboard` | Protected read-only dashboard scoped to the assigned department |
| `/student/dashboard` | Student protected dashboard with profile and section anchors |
| any unknown route | Not Found page |

`ProtectedRoute` checks the authenticated role in React context and redirects a user to their own portal. The frontend calls `POST /api/auth/login`, stores the returned bearer token in `sessionStorage`, restores the session through `GET /api/auth/session`, and revokes it with `POST /api/auth/logout`. Passwords are not stored in browser storage. The API derives role, student ID, and department from its server-side account configuration. Admin may read and write existing modules; Dean may read across departments; HOD may read department-scoped students, attendance, and grades; Student may read only their own records and submit leave requests for themselves.

## Frontend to backend data flow

Resource services call `apiRequest` with relative `/api/...` paths and include the bearer token. The API client parses `{ data }` and `{ error }`, returns the `data` member for success, and throws an error with HTTP status/field messages for failures. GET requests with the same URL and session are coalesced while in flight. Vite's development proxy sends those paths to Express. Resource pages show loading, empty, retry, and error states and refresh after confirmed mutations.

## Response conventions

Successful create operations return HTTP 201; successful reads, updates, and deletes return HTTP 200. Most successful records are wrapped as:

```json
{ "data": { "id": "..." } }
```

Validation errors include field messages:

```json
{
  "error": {
    "message": "Please correct the highlighted fields.",
    "fields": { "date": "Enter a valid date in YYYY-MM-DD format." }
  }
}
```

Common status codes: 400 invalid fields/body, 404 missing resource/student, 409 duplicate or conflict (including referenced student deletion and repeat leave review), 413 JSON body larger than 100 KB, and 500 unexpected server error. The error middleware returns a generic 500 message rather than exposing a stack trace in the response.

## API endpoints and validation

Every endpoint below includes the `/api` prefix. Student IDs are generated by the API for student creation. Query filters are optional unless stated.

### Health

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health` | `{ "status": "ok" }` |

### Authentication

| Method | Path | Behavior |
| --- | --- | --- |
| POST | `/api/auth/login` | Validate `userId` and `password`; return a signed bearer token and safe user profile |
| GET | `/api/auth/session` | Return the current safe user profile; requires a bearer token |
| POST | `/api/auth/logout` | Revoke the current session; requires a bearer token |
| GET | `/api/reports/hods` | Return configured HOD profiles and department assignments; Dean only |

Protected API requests use `Authorization: Bearer <token>`. `GET /api/health` remains public. Passwords are checked against salted scrypt hashes. Login ignores client-supplied role/department fields and resolves those values from the server account record.

### Students

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/students` | Return all students; optional exact `department` filter using a department code |
| GET | `/api/students/:id` | Return one student by `studentId` |
| POST | `/api/students` | Create student and generate `studentId` |
| PUT | `/api/students/:id` | Replace editable student fields |
| DELETE | `/api/students/:id` | Delete only if no academic rows reference the student |

POST/PUT body fields: `fullName`, `email`, `phoneNumber`, `department`, `program`, `semester`, `enrollmentDate`, `status`. All are required. `department` must use a code from the shared catalogue: `CSE`, `IT`, `ECE`, `ME`, or `CE`. `EE` is retained only for the existing Electrical Engineering student pending a decision about the official catalogue. Email must match basic email syntax and be unique case-insensitively (409 on duplicate); phone must be a supported number string with 7–15 digits; semester must be an integer 1–12; enrollment date must be a real `YYYY-MM-DD`; status is `Active` or `Inactive`. DELETE returns 409 when linked data exists.

Example create body:

```json
{
  "fullName": "Demo Student",
  "email": "demo.student@example.edu",
  "phoneNumber": "+91 90000 01001",
  "department": "IT",
  "program": "B.Tech Information Technology",
  "semester": 1,
  "enrollmentDate": "2026-10-28",
  "status": "Active"
}
```

### Attendance

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/attendance` | List; optional query: `studentId`, `subject` (substring), `date`, `status` |
| GET | `/api/attendance/:id` | Return one row |
| GET | `/api/students/:studentId/attendance` | Return rows for that student |
| POST | `/api/attendance` | Create row |
| PUT | `/api/attendance/:id` | Replace row fields |
| DELETE | `/api/attendance/:id` | Delete row |

Body fields: `studentId`, `date`, `subject`, `status`; all required. Student must exist; date must be real `YYYY-MM-DD`; status is `Present`, `Absent`, or `Late`. A duplicate student/subject/date tuple (subject comparison is case-insensitive) returns 409.

```json
{
  "studentId": "STU2026001",
  "date": "2026-10-28",
  "subject": "Data Structures",
  "status": "Present"
}
```

### Grades

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/grades` | List; optional query: `studentId`, `subject`, `assessment` |
| GET | `/api/grades/:id` | Return one grade |
| GET | `/api/students/:studentId/grades` | Return a student's grades |
| POST | `/api/grades` | Create grade |
| PUT | `/api/grades/:id` | Replace grade fields |
| DELETE | `/api/grades/:id` | Delete grade |

Body fields: `studentId`, `subject`, `assessment`, `marksObtained`, `maxMarks`, `assessmentDate`; all required. Student must exist; date is real `YYYY-MM-DD`; maximum must be positive; marks must be finite and from zero through maximum.

```json
{
  "studentId": "STU2026001",
  "subject": "Data Structures",
  "assessment": "Quiz 2",
  "marksObtained": 18,
  "maxMarks": 20,
  "assessmentDate": "2026-10-28"
}
```

### Fees

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/fees` | List; optional query: `studentId`, `academicYear`, `status` |
| GET | `/api/fees/:id` | Return one fee with calculated fields |
| GET | `/api/students/:studentId/fees` | Return a student's fee rows |
| POST | `/api/fees` | Create fee row |
| PUT | `/api/fees/:id` | Replace fee row fields |
| DELETE | `/api/fees/:id` | Delete fee row |

Body fields: `studentId`, `academicYear`, `totalAmount`, `paidAmount`, `dueDate`; all required. Amounts must be finite, non-negative, and have at most two decimal places; paid cannot exceed total. API response fields are calculated as `balance = totalAmount - paidAmount`, with status `Paid` when paid is at least total, `Partial` when paid is greater than zero, otherwise `Pending`. No payment is processed.

```json
{
  "studentId": "STU2026001",
  "academicYear": "2026-2027",
  "totalAmount": 85000,
  "paidAmount": 25000,
  "dueDate": "2026-11-30"
}
```

Example response data includes the server-calculated fields:

```json
{
  "id": "FEE2026006",
  "studentId": "STU2026001",
  "academicYear": "2026-2027",
  "totalAmount": 85000,
  "paidAmount": 25000,
  "dueDate": "2026-11-30",
  "status": "Partial",
  "balance": 60000
}
```

### Leave requests

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/leave-requests` | List; optional exact query: `studentId`, `status` |
| GET | `/api/leave-requests/:id` | Return one request |
| GET | `/api/students/:studentId/leave-requests` | Return a student's requests |
| POST | `/api/leave-requests` | Create request; API assigns ID, Pending status, `submittedAt`, and empty review fields |
| PUT | `/api/leave-requests/:id` | Update dates/reason and same student ID only; cannot alter status/comment/timestamps |
| PATCH | `/api/leave-requests/:id/review` | Review Pending request as Approved or Rejected |
| DELETE | `/api/leave-requests/:id` | Delete request |

Create body fields: `studentId`, `startDate`, `endDate`, `reason`; all required. Dates must be real, end date must not precede start, and reason is limited to 1,000 characters. A client-supplied status or review comment is rejected. Review body accepts `status` (`Approved` or `Rejected`) and optional `reviewComment` (up to 500 characters). Review sets `reviewedAt`, retains `submittedAt`, and cannot be repeated; a previously reviewed request returns 409. Only Admin can review requests; Student create requests are bound to the authenticated student's ID.

```json
{
  "studentId": "STU2026001",
  "startDate": "2026-11-02",
  "endDate": "2026-11-03",
  "reason": "Medical appointment"
}
```

Review body:

```json
{
  "status": "Approved",
  "reviewComment": "Approved by the department office."
}
```

## Data relationships and deletion behavior

`students.studentId` is the reference used by attendance, grade, fee, and leave arrays. The API validates that this ID exists when creating those records. The Students DELETE route checks all four arrays and returns 409 if any linked row exists. Deleting child records does not delete the parent student. Records are not persisted across API restarts.

## Authentication and authorization limitations

The fixed demo accounts and salted password hashes are in `server/src/auth/accounts.js`. Sessions are HMAC-signed, expire after eight hours, and are tracked in an in-memory server map. By default, the signing secret is randomly generated on process start; sessions are invalidated when the process restarts. Set `SMSS_SESSION_SECRET` to a stable high-entropy secret if session continuity across restarts is needed for a local demo. Set `SMSS_HOD_DEPARTMENT` to a valid catalogue code to change HOD001's department (default `CSE`).

API authorization is enforced server-side: Admin can manage all existing modules; Dean has read-only access across departments; HOD reads students, attendance, and grades for the assigned department; Student reads only their own records and can submit leave requests only for themselves. HOD has no fee or leave-request access. Password hashing and signed sessions improve the demo design, but fixed source credentials, in-memory sessions, no login rate limiting, and browser `sessionStorage` are not production-grade controls. Use no real student data and do not expose this demo to untrusted networks.

## Reset and checks

Stop the root `pnpm dev` command with Ctrl+C and start it again to reload seed arrays. Build and route-handler checks:

```powershell
pnpm build
pnpm test:server
```

The tests use Node's built-in test runner and invoke Express route handlers and authorization middleware directly. They do not verify rendered browser behavior or a live HTTP health request.
