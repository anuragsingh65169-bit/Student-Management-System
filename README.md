# Student Management System (SMSS)

A local college ERP demonstration built with React, Vite, Tailwind CSS, Node.js, and Express. It supports Dean, HOD, Admin & Staff, and Student portals. Records use in-memory JavaScript arrays; there is no database, persistent storage, payment processing, or production identity provider.

## Start locally (Windows PowerShell)

```powershell
Set-Location D:\SMSS
pnpm install
pnpm dev
```

Open the frontend at [http://localhost:5173](http://localhost:5173). Express listens at [http://localhost:3001](http://localhost:3001); its health endpoint is [http://localhost:3001/api/health](http://localhost:3001/api/health).

The Vite development server proxies `/api` requests to Express. To use alternate ports, set both values in the same PowerShell window before startup:

```powershell
$env:SMSS_API_PORT = '3002'
$env:SMSS_CLIENT_PORT = '5174'
pnpm dev
```

## Demo access

| Role | User ID | Password |
| --- | --- | --- |
| Dean | `DEAN001` | `Dean@123` |
| HOD (CSE by default) | `HOD001` | `Hod@123` |
| Admin & Staff | `admin` | `Admin@123` |
| Student (Aarav Sharma) | `student101` | `Student@123` |

These fixed credentials are for a local demonstration only. Password hashes use salted scrypt in server source. The API issues an eight-hour HMAC-signed bearer session; the browser stores its token in `sessionStorage` and does not store the password. Role and record-scope checks run in the API. This is not production authentication. Do not use real student data or expose the demo server to untrusted networks.

Set `SMSS_HOD_DEPARTMENT` to a valid shared department code before starting the server to change the HOD assignment. The default is `CSE`.

## Implemented scope

- **Dean:** college-wide read and management access to HOD, Admin and Student accounts and student/academic/attendance/fee/leave records. Dean may assign lower-role permissions, manage HOD department assignments and process Dean approval requests. Dean account changes, self-demotion and self-deactivation are blocked.
- **HOD:** view and manage students, attendance, grades and department accounts only for the authenticated department. HOD can create and manage department-bound Admin accounts, update their status and permissions within the Admin permission limits, and manage Student accounts linked to department records. HOD cannot access fees or leave-management APIs.
- **Admin & Staff:** manage student, attendance, grade, fee and leave records; submit department policy exception requests for Dean review. A department-less Admin account is college-wide (the preserved `admin` demo account is global). An Admin assigned a department by Dean is restricted to that department for students, attendance, grades, fees, leave and reports. HOD-created Admin accounts are always assigned to the HOD's department.
- **Student:** view their own profile, attendance, grades, fee records, personal reports and leave history; submit leave requests; update only their own email and phone number.
- **Reports:** student, attendance, academic, fee, and leave reports with server-validated filters; Student receives only a personal report. CSV exports tabular rows. PDF export uses the browser's print dialog and Save as PDF.
- **Departments:** shared catalogue for CSE, IT, ECE, ME, and CE; legacy `EE` remains for the existing Electrical Engineering student record.

The Dean approval queue is empty on a fresh server start. Admin may submit a department policy exception with a department, subject, and details; the submission does not directly mutate student or academic records. Dean alone can approve or reject once, add an optional remark, and retain the submission/decision history. Existing student leave requests continue through the Admin review workflow. Approval requests are in-memory and reset on backend restart.

Data changes made during a run live in process memory and reset after the API restarts. Seed data is in `server/data/mockData.js`.

### Permission and audit details

Backend APIs enforce the `VIEW`, `CREATE`, `EDIT`, `DELETE`, `APPROVE`, `MANAGE_USERS` and `MANAGE_PERMISSIONS` capabilities as well as role and record scope. Dean can adjust permissions for lower roles; HOD can adjust permissions only for Admin accounts in the assigned department. Dean can reassign lower accounts among HOD, Admin and Student; HOD can reassign scoped Student and Admin accounts between those two roles. Self-role changes and all promotions beyond the actor's level are blocked. Role changes reset the account to that role's default permissions and revoke its current sessions. Role ceilings prevent grants beyond the target role's maximum capabilities. Student profile changes use the authenticated student ID from the session, never a caller-supplied student ID.

Account removal is a soft deactivation. Dean and HOD can reactivate accounts in their scope. Deactivation and password resets revoke the account's existing sessions. Student academic records remain in the existing record-management APIs; linked student deletion is blocked by the existing integrity check. Department codes and names stay in the shared fixed catalogue; Dean manages staff department assignments, not catalogue definitions.

Management API actions are recorded in the in-memory audit log with actor, operation, target, timestamp, outcome, and safe before/after values where available. Passwords, password hashes, salts and session tokens are excluded. Dean can view college-wide audit history; HOD and department-assigned Admin can see entries within their department; global Admin can view all audit entries. Audit history resets when the server restarts.

The account registry and sessions are also in memory. Demo passwords use salted scrypt hashes and signed eight-hour bearer sessions, but there is no persistent account store, password recovery, rate limiting, lockout, or production identity provider. Use only for local demonstrations, not real student records or deployment on an untrusted network.

## Checks

```powershell
pnpm test
pnpm test:server
pnpm build
```

`pnpm test` currently runs the server's Node built-in tests. These route-handler tests do not perform a browser or live HTTP end-to-end test.

## Documentation

- [Final project report](docs/PROJECT_REPORT.md)
- [User guide](docs/USER_GUIDE.md)
- [Testing report](docs/TESTING_REPORT.md)
- [Project structure](docs/PROJECT_STRUCTURE.md)
- [Architecture and API reference](docs/ARCHITECTURE_AND_API.md)
- [Server API notes](server/README.md)

Generate the A4 PDF project report from its Markdown source with:

```powershell
node docs/generate_project_report.mjs
```

The generated PDF is `docs/SMSS_FINAL_PROJECT_REPORT.pdf`. Personal details on the cover and certificate are intentionally blank for completion by the student.
