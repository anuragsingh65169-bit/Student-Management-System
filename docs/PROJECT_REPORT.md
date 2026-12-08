# Student Management System

## Final Project Report

### Cover page

**Project title:** Student Management System (SMSS)  
**Student name:** ______________________________  
**Roll number:** ______________________________  
**College name:** ______________________________  
**Department:** ______________________________  
**Project guide:** ______________________________  
**Academic session:** ______________________________  
**Submission date:** ______________________________

---

### Certificate

This is to certify that the project report titled **Student Management System** has been prepared by the student identified below as part of the academic project requirements. The implementation and report are submitted for review by the institution.

| Field | Entry |
| --- | --- |
| Student name | ______________________________ |
| Roll number | ______________________________ |
| Department | ______________________________ |
| Academic session | ______________________________ |

| Signature | Name and date |
| --- | --- |
| Student | ______________________________ |
| Project guide | ______________________________ |
| Head of department | ______________________________ |
| Institution seal | ______________________________ |

---

### Declaration

I declare that this project report describes the Student Management System implementation in this project workspace. I have marked the system's demo data, in-memory storage, and authentication limitations honestly. Personal information on the cover and certificate pages is intentionally left blank for the student to complete.

**Student signature:** ____________________  **Date:** ____________________

### Acknowledgement

I thank the project guide, department, and institution for their guidance and review. I also acknowledge the maintainers of React, Vite, Tailwind CSS, Node.js, Express, React Router, and pnpm, which provide the software tools used in this implementation.

### Abstract

The Student Management System (SMSS) is a local college ERP demonstration for maintaining student and academic records. Its React single-page frontend is built with Vite, JavaScript, Tailwind CSS, and React Router. A Node.js and Express API validates requests, authenticates four fixed demo roles, and applies role and record-scope checks. The Admin role manages student records, attendance, grades, fee records, and leave workflows. Dean has college-wide read access, HOD has read access to the assigned department, and Student can read personal records and submit personal leave requests. Centralized reports cover student strength, attendance, academics, fees, leave, and personal student records. Data is stored in JavaScript arrays in server process memory and resets when the API process restarts; the project has no database. Credentials and sessions are demo-only and are not production authentication. Automated Node route tests and a Vite production build provide implementation checks.

### Table of contents

1. Introduction
2. Problem statement and objectives
3. Existing and proposed systems
4. Requirements and technology stack
5. System architecture and workflow
6. Modules and role portals
7. Departments and record model
8. API structure
9. Testing and validation
10. Security and access control
11. Limitations and future scope
12. Conclusion
13. References
14. Screenshot checklist

---

## Chapter 1. Introduction

Colleges maintain student profiles alongside attendance, assessment, fee, and leave information. When these records are handled in separate files or tools, staff must repeat data entry and students may have limited visibility of their own records. SMSS demonstrates how these related records can be presented in a single web application with different portals for institutional leadership, department leadership, administrative staff, and students.

This implementation is a project demonstration, not a deployed institutional records service. The fixtures are synthetic sample records and the data layer is intentionally in-memory.

## Chapter 2. Problem statement and objectives

### Problem statement

A small college office needs one interface to maintain student records and connect those records to attendance, grades, fee status, and leave requests. Access should match the user's role, and students should not be able to read another student's information by changing a URL or request parameter.

### Objectives

- Provide distinct, role-aware portals for Dean, HOD, Admin, and Student.
- Keep student records linked to attendance, grade, fee, and leave records by student ID.
- Validate API input and preserve consistent success and error response shapes.
- Enforce record access in Express middleware and route logic.
- Summarize existing records in dashboards and filtered reports without substituting invented live statistics.
- Keep the interface usable with loading, empty, and error states.
- Document that the project has no persistent database or production identity provider.

## Chapter 3. Existing and proposed systems

### Existing approach

The project models the common limitations of fragmented record keeping: records are separated by function, a shared view can make access boundaries unclear, and students may need staff assistance to see personal academic information.

### Proposed system

SMSS combines the demonstration modules behind a shared Express API. The API authenticates bearer sessions, derives role and scope from fixed server-side accounts, validates record changes, and returns filtered records to the client. The client provides dashboards and management views suited to each role. In this implementation, records remain in process memory, so it demonstrates workflow and access boundaries rather than durable institutional storage.

## Chapter 4. Requirements and technology stack

### Software

| Area | Implementation |
| --- | --- |
| Runtime | Node.js (workspace verified previously with Node 24.22.1) |
| Package manager | pnpm workspaces |
| Frontend | React, JavaScript, Vite, React Router, Tailwind CSS v4 Vite plugin |
| Backend | Node.js and Express 5 |
| Data | JavaScript arrays in `server/data/mockData.js` |
| Shared configuration | `shared/departmentCatalog.mjs` |
| Automated tests | Node.js built-in test runner |
| PDF report | Generated from this Markdown source using the included report generator; no application dependency is added |

### Hardware

The codebase does not define a minimum hardware profile. For a local demonstration, use a computer able to run a supported Node.js installation, pnpm, a modern browser, and two local development processes. An internet connection is not required after dependencies have been installed.

## Chapter 5. System architecture and workflow

The browser loads the React application from Vite. During development, Vite forwards `/api` requests to Express. Express authenticates protected requests, applies role and record scopes, validates data, and reads or updates in-memory arrays. The shared department catalogue is imported by both the client and server.

```mermaid
flowchart LR
  Browser[React browser client\nVite, Router, Tailwind]
  Proxy[Vite /api proxy]
  API[Express API\nJSON validation and error handling]
  Auth[Authentication and role middleware]
  Routes[Students, attendance, grades, fees, leave, reports]
  Data[(In-memory JavaScript arrays)]
  Catalog[Shared department catalogue]
  Browser --> Proxy --> API --> Auth --> Routes --> Data
  Catalog --> Browser
  Catalog --> API
```

### Role access flow

```mermaid
flowchart TD
  Login[POST /api/auth/login]
  Verify[Verify fixed demo account and scrypt hash]
  Session[Create 8-hour signed session held in memory]
  Request[Bearer token on protected request]
  Middleware[Authenticate session, then apply route role/scope]
  Result[Return allowed records or 401/403]
  Login --> Verify --> Session --> Request --> Middleware --> Result
```

### Application workflow

```mermaid
flowchart LR
  Welcome[Welcome page] --> Role[Choose portal]
  Role --> SignIn[Role-aware login]
  SignIn --> Portal[Protected role portal]
  Portal --> Read[Read scoped records]
  Portal --> Change{Management permission?}
  Change -->|Admin only for management modules| Validate[Validate request]
  Validate --> Store[Update in-memory record]
  Store --> Refresh[Refresh dashboard or report data]
  Change -->|Read-only or Student| Read
```

### Module relationship

```mermaid
flowchart LR
  Students[Students\nstudentId primary key]
  Attendance[Attendance\nstudentId reference]
  Grades[Grades\nstudentId reference]
  Fees[Fees\nstudentId reference]
  Leave[Leave requests\nstudentId reference]
  Reports[Reports aggregate scoped records]
  Students --> Attendance
  Students --> Grades
  Students --> Fees
  Students --> Leave
  Attendance --> Reports
  Grades --> Reports
  Fees --> Reports
  Leave --> Reports
```

## Chapter 6. Modules and role portals

### Four-role authentication and authorization

The login endpoint validates the user ID and password against four source-configured demo accounts. Password values are represented in the server by salted scrypt hashes. Successful login creates an HMAC-signed bearer token with an eight-hour expiry and a corresponding server-side session entry. The client stores only the token in `sessionStorage`; it does not store the password. Logout revokes the server-side session. On an API `401`, the client now clears the stale session state.

| Role | Actual permissions |
| --- | --- |
| Dean | Read student, attendance, grade, dashboard, student/attendance/academic/fee/leave reports, and HOD account/assignment summary across departments. Management writes and Student personal-report access are not permitted. |
| HOD | Read student, attendance, and grade records only for the assigned department; dashboard and reports are scoped server-side. Fee and leave APIs are denied to HOD. No management writes. |
| Admin | Read and manage students, attendance, grades, fees, and leave records; review pending leave requests. |
| Student | Read own profile, attendance, grades, fees, leave requests, and personal report; create a leave request only for their own account. No access to other students. |

### Dean dashboard

The Dean dashboard requests student, attendance, grade, and HOD overview data from the API. It displays total students, the five initial departments, overall recorded attendance, weighted academic performance, department comparisons, a searchable student overview, department summaries, and available HOD account/department assignments. It is read-only. The shared catalogue also retains a legacy EE entry for an existing Electrical Engineering student; that record is not silently moved into one of the five initial departments.

### HOD dashboard

The HOD dashboard displays students returned for the configured department, a department attendance summary, weighted academic performance, low-attendance count, subject attendance, student search, and a selectable student summary. The CSE assignment is the default and can be changed with `SMSS_HOD_DEPARTMENT` to a valid catalogue code. Server-side scope checks apply to APIs; client routing alone is not the boundary.

### Admin dashboard and management

The Admin dashboard loads students, attendance, grades, fees, and leave requests through the API. Its figures use returned records and show unavailable/empty states when appropriate. Recent activity is illustrative sample content and is not an event log. The Admin navigation includes:

- **Students:** search, department/semester/status filtering, details, create, edit, and delete. Deleting a student with linked records is rejected to prevent orphaned records.
- **Attendance:** create, edit, delete, filter, and review attendance percentages. Present and Late count as attended in analytics; a student's denominator is their valid recorded entries.
- **Grades:** create, edit, delete, and view assessment scores. Marks are checked against maximum marks.
- **Fees:** create, edit, delete, and review demo fee records. Balance and status are derived; no payment is taken.
- **Leave requests:** view requests, details, and counts; approve or reject pending items once, with optional review comments.
- **Reports:** filtered student, attendance, academic, fee, and leave reports, with CSV and browser print-to-PDF options.

### Student portal

The Student portal maps `student101` to `STU2026001` (Aarav Sharma). It shows a profile summary, attendance analytics, academic results, fee records, leave request status, and a personal report. Profile fields are read-only. A student can submit and track leave requests, but cannot choose another student ID in place of the authenticated account.

### Department management

`shared/departmentCatalog.mjs` is the shared catalogue used by the client and server. The initial list is CSE, IT, ECE, ME, and CE. EE (Electrical Engineering) is retained as a legacy department because one of the eight original students belongs to it. It is not included in `INITIAL_DEPARTMENTS`, but remains a valid code in `DEPARTMENT_CODES` for record integrity and display.

### Attendance management

Attendance records contain an ID, student ID, date, subject, and status (`Present`, `Absent`, or `Late`). The API rejects duplicate student/subject/date entries, invalid status values, invalid dates, and unknown student references. Attendance summaries count Present and Late as attended over valid recorded entries. There is no timetable or count of scheduled classes, so the percentage is a percentage of recorded entries only.

### Grades and results management

Grade records contain an ID, student ID, subject, assessment label, marks obtained, maximum marks, and assessment date. The API requires a valid student and date and enforces `0 <= marksObtained <= maxMarks` with a positive maximum. Academic aggregate percentages use total marks divided by total maximum marks (weighted by assessment size). Letter grades and grade points are not stored. Grade records have no semester field; where a report groups by semester, the available student profile semester is used and should be interpreted as current profile semester, not historical assessment semester.

### Fee management

Fee records contain student ID, academic year, total amount, paid amount, due date, and derived balance/status. Paid, partial, and pending values are informational. There is no payment gateway or transaction processing. The API prevents paid amounts outside the total amount.

### Leave management

Leave requests include student ID, start/end dates, reason, status, submission time, review time, and optional review comment. Student submissions are assigned `Pending` by the API. Admin can review only pending requests; a second review returns a conflict response. Students can read only their own requests. HOD access is denied, and Dean reporting is read-only.

### Reports and analytics

The API exposes `/api/reports/:type` for `students`, `attendance`, `academic`, `fees`, `leave`, and student-only `personal` reports. Supported filters are validated server-side and include department, semester, subject, date range, status, search, and attendance threshold where relevant. HOD scope is fixed to the assigned department; student scope is fixed to the authenticated student. CSV export uses the current report rows and escapes formula-leading values. PDF is produced through the browser print dialog (`Print` / `Save as PDF`) from the report's print layout; the application does not create a server-side PDF. Dean can also read `/api/reports/hods`.

## Chapter 7. Departments and record model

There is no relational database or schema migration. The in-memory arrays represent these logical entities:

| Collection | Main fields |
| --- | --- |
| Students | studentId, fullName, email, phoneNumber, department code, program, semester, enrollmentDate, status |
| Attendance | id, studentId, date, subject, status |
| Grades | id, studentId, subject, assessment, marksObtained, maxMarks, assessmentDate |
| Fees | id, studentId, academicYear, totalAmount, paidAmount, dueDate; balance/status computed |
| Leave requests | id, studentId, startDate, endDate, reason, status, submittedAt, reviewedAt, reviewComment |

`studentId` is the application-level link from the four activity collections to the student. The API validates references and avoids deleting students while related records exist. At startup, `server/data/mockData.js` initializes arrays with eight seeded students and linked sample records. All CRUD and review changes are process-local and are lost when the API restarts.

## Chapter 8. API structure

All API endpoints begin with `/api`. Successful payloads use `{ "data": ... }`; errors use `{ "error": { "message": ..., "fields": ... } }` where field errors apply. The `/api/health` endpoint is public. Login is public; session, logout, student, academic, financial, leave, dashboard, and report routes require bearer authentication according to route permissions.

| Area | Routes |
| --- | --- |
| Health | `GET /api/health` |
| Authentication | `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/logout` |
| Students | `GET /api/students`, `GET /api/students/:id`, `POST /api/students`, `PUT /api/students/:id`, `DELETE /api/students/:id` |
| Attendance | `GET /api/attendance`, `GET /api/attendance/:id`, `POST /api/attendance`, `PUT /api/attendance/:id`, `DELETE /api/attendance/:id`, `GET /api/students/:studentId/attendance` |
| Grades | `GET /api/grades`, `GET /api/grades/:id`, `POST /api/grades`, `PUT /api/grades/:id`, `DELETE /api/grades/:id`, `GET /api/students/:studentId/grades` |
| Fees | `GET /api/fees`, `GET /api/fees/:id`, `POST /api/fees`, `PUT /api/fees/:id`, `DELETE /api/fees/:id`, `GET /api/students/:studentId/fees` |
| Leave | `GET /api/leave-requests`, `GET /api/leave-requests/:id`, `POST /api/leave-requests`, `PUT /api/leave-requests/:id`, `PATCH /api/leave-requests/:id/review`, `DELETE /api/leave-requests/:id`, `GET /api/students/:studentId/leave-requests` |
| Reports | `GET /api/reports/:type`, `GET /api/reports/hods` (Dean only) |

## Chapter 9. Testing and validation

The backend test suite uses Node's built-in test runner and invokes Express route handlers/middleware with test request/response objects; it does not open a network socket. It covers student CRUD and validation, attendance duplicate and status validation, grade bounds, fee balance/status calculations, leave transitions, seed relationships, dashboard calculations, four-role login/hash response rules, session expiry/revocation, role scopes, report filters and exports, and student self-scope. The current run recorded in `docs/TESTING_REPORT.md` passed 25 tests. The Vite production build also completed successfully in the same verification cycle.

Automated route tests are not a substitute for a live HTTP integration or browser test. The latest QA session could not reach local ports from the browser/shell because of environment socket restrictions; see the testing report for details.

## Chapter 10. Security and access control

Implemented protections include salted scrypt password hashes in source configuration, timing-safe hash comparison, HMAC-signed bearer sessions, eight-hour expiry, in-memory session revocation, API authentication middleware, role checks, student/department record-scope checks, request validation, and API body-size limits. The client does not store passwords and redirects role-mismatched protected routes.

This remains demo authentication. The fixed user accounts and password hashes are included in source; there is no account lifecycle, database-backed identity, password reset, multi-factor authentication, rate limiting/lockout, audit log, CSRF protection for cookie sessions, TLS termination, deployment secret rotation, or durable session store. The signing secret is random at process startup unless `SMSS_SESSION_SECRET` is set; sessions are memory-bound and are invalidated when the process restarts. Do not expose the demo server to untrusted networks or use real student data.

## Chapter 11. Limitations and future scope

### Limitations

- Data resets when the Express process restarts; concurrent multi-process persistence is not provided.
- Fixed demo accounts and in-memory sessions are not production identity management.
- One HOD account is configured, assigned to CSE by default.
- The original Electrical Engineering student remains under legacy code EE rather than being reassigned without academic confirmation.
- Attendance percentages describe recorded entries, not scheduled classes.
- Grades contain no semester field or stored letter-grade/grade-point system.
- Fee records do not process payments.
- CSV is a downloadable tabular export; PDF relies on browser print-to-PDF.
- No end-to-end browser test runner or frontend unit test suite is configured.

### Future scope

Potential next steps include an approved persistent database with migrations and backups, secure account administration and password reset, deployment-grade secret/session management, audit history, multiple configured HOD accounts and departments, historical semester/course models, timetable-aware attendance denominators, configurable academic grading rules, accessible PDF generation on the server, and automated browser tests. These are proposals, not implemented features.

## Chapter 12. Conclusion

SMSS demonstrates a complete multi-role flow across a React client and Express API for student records, attendance, assessments, fees, leave requests, dashboards, and reports. The current code enforces role scopes in the backend and has automated route-level tests. It is appropriate as a local college project demonstration. Its in-memory data and fixed demo authentication mean it must not be presented as a production college information system.

## Chapter 13. References

1. React documentation, https://react.dev/ (accessed 7 December 2026).
2. Vite documentation, https://vite.dev/ (accessed 7 December 2026).
3. Tailwind CSS documentation, https://tailwindcss.com/docs (accessed 7 December 2026).
4. React Router documentation, https://reactrouter.com/ (accessed 7 December 2026).
5. Node.js documentation, https://nodejs.org/docs/ (accessed 7 December 2026).
6. Express documentation, https://expressjs.com/ (accessed 7 December 2026).
7. Node.js Crypto documentation (`scrypt`, HMAC, timing-safe comparison), https://nodejs.org/api/crypto.html (accessed 7 December 2026).
8. Project source: `server/src`, `client/src`, `server/data/mockData.js`, and `shared/departmentCatalog.mjs`.

## Screenshot checklist

No screenshots are embedded in this report because a live local browser session could not reach the development server in the documentation environment. Capture genuine screenshots after launching the project manually:

1. Welcome page with both portal choices.
2. Login page and visible demo access panel (avoid adding personal credentials to screenshots).
3. Dean dashboard and department summary.
4. HOD dashboard showing assigned department scope.
5. Admin dashboard and student register.
6. Attendance, grades, fees, and leave request pages.
7. Student dashboard and personal leave request status.
8. Filtered report and CSV export control; optionally the browser's print preview for PDF.

Use only the seeded synthetic records. Do not include real student data.
