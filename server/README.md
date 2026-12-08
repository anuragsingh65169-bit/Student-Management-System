# Student Management System API

## Start locally

From the workspace root, install dependencies with `pnpm install`, then start both applications with `pnpm dev`. The API listens on `http://localhost:3001` by default; the frontend development server proxies `/api` requests to it. Set `SMSS_API_PORT` before starting both apps to select a different API port; the Express listener and Vite proxy use the same value.

## Data and demo security

All student and academic records live in arrays in `data/mockData.js`. API changes are in memory only and reset when the Express server restarts. Sample academic records reference the seeded student IDs.

The API validates the four fixed demo accounts against salted scrypt hashes and issues eight-hour HMAC-signed bearer sessions. API middleware enforces role and record scope. Session state is held in memory and is invalidated on restart. The demo accounts are for local use only; do not expose this service to untrusted networks or treat it as production authentication.

HOD001 is assigned to `CSE` by default. Set `SMSS_HOD_DEPARTMENT` to a code in `shared/departmentCatalog.mjs` before server startup to change that account's department. `SMSS_SESSION_SECRET` can supply a stable signing secret; otherwise the server generates a random secret at startup.

Student deletion is rejected with HTTP 409 while any attendance, grade, fee, or leave request references that student. Remove linked records first.

## Response conventions

Successful reads, updates, and deletes return HTTP 200 with `{ "data": ... }`; creates return HTTP 201 with the same envelope. Errors return `{ "error": { "message": "...", "fields": {} } }`, with `fields` included for input validation errors. Missing records return 404, invalid input returns 400, and conflicts return 409. The health endpoint retains its Phase 1 response: `{ "status": "ok" }`.

## Endpoints

Protected endpoints require `Authorization: Bearer <token>`. `GET /api/health` is public.

### Authentication

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Authenticate a demo user; returns a signed token and safe profile |
| GET | `/api/auth/session` | Read the active session profile |
| POST | `/api/auth/logout` | Revoke the active session |
| GET | `/api/reports/hods` | List HOD user IDs, display names, and assigned departments (Dean only) |

The API derives role, student ID, and department from its account configuration and ignores role/department values supplied at login.

### Health and students

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service status |
| GET | `/api/students` | List students |
| GET | `/api/students/:id` | Get one student by student ID |
| POST | `/api/students` | Create a student; server generates the student ID |
| PUT | `/api/students/:id` | Replace editable student fields |
| DELETE | `/api/students/:id` | Delete an unreferenced student |

### Attendance

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/attendance` | List; filters: `studentId`, `subject`, `date`, `status` |
| GET | `/api/attendance/:id` | Get one record |
| GET | `/api/students/:studentId/attendance` | List a student's records |
| POST | `/api/attendance` | Create a record |
| PUT | `/api/attendance/:id` | Update a record |
| DELETE | `/api/attendance/:id` | Delete a record |

Attendance requires an existing student, a real `YYYY-MM-DD` date, a subject, and status `Present`, `Absent`, or `Late`. A duplicate student, subject, and date combination returns 409.

### Grades

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/grades` | List; filters: `studentId`, `subject`, `assessment` |
| GET | `/api/grades/:id` | Get one record |
| GET | `/api/students/:studentId/grades` | List a student's records |
| POST | `/api/grades` | Create a record |
| PUT | `/api/grades/:id` | Update a record |
| DELETE | `/api/grades/:id` | Delete a record |

Grades require an existing student, subject, assessment, and valid assessment date. `maxMarks` must be greater than zero; `marksObtained` must be from zero through `maxMarks`.

### Fees

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/fees` | List; filters: `studentId`, `academicYear`, `status` |
| GET | `/api/fees/:id` | Get one record |
| GET | `/api/students/:studentId/fees` | List a student's records |
| POST | `/api/fees` | Create a fee record |
| PUT | `/api/fees/:id` | Update a fee record |
| DELETE | `/api/fees/:id` | Delete a fee record |

Fee amounts must be non-negative, use at most two decimal places, and `paidAmount` cannot exceed `totalAmount`. The API calculates `balance` and derives `status`: `Paid`, `Partial`, or `Pending`. No payment is processed.

### Leave requests

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/leave-requests` | List; filters: `studentId`, `status` |
| GET | `/api/leave-requests/:id` | Get one request |
| GET | `/api/students/:studentId/leave-requests` | List a student's requests |
| POST | `/api/leave-requests` | Submit a request; new status is always `Pending` |
| PUT | `/api/leave-requests/:id` | Update dates and reason without changing review history |
| PATCH | `/api/leave-requests/:id/review` | Review as `Approved` or `Rejected` |
| DELETE | `/api/leave-requests/:id` | Delete a request |

Leave dates must be valid and the end date cannot precede the start date; `reason` is required. The API assigns new requests `Pending`, `submittedAt`, and the request ID. Clients cannot submit a status, review comment, or server-managed metadata on create. Ordinary updates accept only the student ID (unchanged) and request dates/reason; they cannot alter status, review comments, timestamps, or IDs. The review endpoint accepts only `Approved` or `Rejected`, and only while the request is `Pending`; subsequent review attempts return HTTP 409. A successful review records `reviewedAt`, preserves the original `submittedAt`, and stores the optional review comment. Invalid fields return HTTP 400, unknown requests return HTTP 404, and the review operation requires an authenticated Admin session.

## Example requests and responses

Create attendance:

```sh
curl -X POST http://localhost:3001/api/attendance \
  -H "Content-Type: application/json" \
  -d '{"studentId":"STU2026001","date":"2026-10-22","subject":"Data Structures","status":"Present"}'
```

```json
{"data":{"id":"ATT2026010","studentId":"STU2026001","date":"2026-10-22","subject":"Data Structures","status":"Present"}}
```

Create a grade:

```json
{"studentId":"STU2026001","subject":"Data Structures","assessment":"Quiz 2","marksObtained":18,"maxMarks":20,"assessmentDate":"2026-10-22"}
```

Create a fee record:

```json
{"studentId":"STU2026001","academicYear":"2026-2027","totalAmount":85000,"paidAmount":25000,"dueDate":"2026-11-30"}
```

The fee response includes the calculated `balance` and derived `status`:

```json
{"data":{"id":"FEE2026006","studentId":"STU2026001","academicYear":"2026-2027","totalAmount":85000,"paidAmount":25000,"dueDate":"2026-11-30","status":"Partial","balance":60000}}
```

Submit and review a leave request:

```json
{"studentId":"STU2026001","startDate":"2026-11-02","endDate":"2026-11-03","reason":"Medical appointment"}
```

```sh
curl -X PATCH http://localhost:3001/api/leave-requests/LEV2026005/review \
  -H "Content-Type: application/json" \
  -d '{"status":"Approved","reviewComment":"Approved by the department office."}'
```

## Local smoke checks

With the server running, check the health and seeded records:

```sh
curl http://localhost:3001/api/health
curl http://localhost:3001/api/students
curl "http://localhost:3001/api/attendance?status=Late"
curl "http://localhost:3001/api/grades?studentId=STU2026001"
curl "http://localhost:3001/api/fees?status=Partial"
curl "http://localhost:3001/api/leave-requests?status=Pending"
```

The project has no database. Run the built-in Node.js route-handler checks from the workspace root with `pnpm test:server`. These tests exercise route behavior without opening a network socket; they do not replace a live HTTP or browser smoke test. Use the request examples above for additional local HTTP checks.

## Admin panel API integration

The protected Admin & Staff routes are `/admin/dashboard`, `/admin/students`, `/admin/attendance`, `/admin/grades`, `/admin/fees`, and `/admin/leave-requests`. The Vite development server proxies `/api` to Express. Frontend requests share `client/src/services/apiClient.js`, parse the Phase 4 `{ data }` and `{ error }` envelopes, and expose network or server failures to the page instead of substituting sample frontend data.

Dashboard definitions:

- **Total Students** is the number of records returned by `GET /api/students`.
- **Attendance Overview** is the count of records with `Present` divided by all attendance records returned by `GET /api/attendance`. The panel displays both counts and the percentage; if there are no records it says “No entries.”
- **Pending Fees** is the sum of API-returned outstanding `balance` values across fee records, including partial payments. It is formatted as INR.
- **Pending Leave Requests** counts only leave records whose status is `Pending`.

Each metric has its own loading and unavailable state. Recent activity on the dashboard remains clearly labeled illustrative sample data and is not presented as an event log. The Fees page records demo amounts only; it does not process payments or collect payment credentials. Admin route checks happen in the browser and do not authenticate or authorize backend API requests.

## Student portal integration (Phase 6)

The demo student account (`student101`) is mapped in the client to the seeded student `STU2026001` (Aarav Sharma). The student portal reads the profile and academic sections through the student-scoped endpoints (`GET /api/students/:studentId`, `/attendance`, `/grades`, `/fees`, and `/leave-requests`). It creates leave requests through `POST /api/leave-requests`; the client supplies the mapped student ID and the API assigns new requests `Pending`.

The API validates the bearer session against the student account and rejects attempts to request another student's records or submit leave under another ID. This is still a demonstration workflow: accounts are fixed in source, sessions are in-memory, and browser tokens use `sessionStorage`. Do not use real or sensitive student records or expose the service to untrusted networks.

## Dean approval workflow

The existing leave-request workflow remains an Admin review process; leave requests do not require Dean approval. A separate minimal workflow covers **Department policy exception** requests submitted by Admin. It is empty by default, and submitting or deciding a request does not directly change student or academic records.

| Method and path | Permission | Behavior |
| --- | --- | --- |
| `GET /api/dean-approvals` | Dean, Admin | Dean receives all requests; Admin receives only requests submitted by that account. |
| `POST /api/dean-approvals` | Admin | Creates a Pending request with a valid department, subject, and details. Submitter identity is taken from the authenticated session. |
| `PATCH /api/dean-approvals/:id/review` | Dean | Changes a Pending request once to Approved or Rejected, records the reviewer, date, optional remark, and history. |

HOD and Student accounts cannot read, submit, or decide Dean approval requests. The queue is stored in memory and clears when the server restarts; no approval entries are seeded.
