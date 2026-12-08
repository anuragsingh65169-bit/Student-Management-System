# SMSS User Guide

This guide covers the screens and behavior implemented in the local Student Management System demonstration. The application has four role portals and uses synthetic sample data stored in backend memory.

## Start the application

Open PowerShell and run:

```powershell
Set-Location D:\SMSS
pnpm install
pnpm dev
```

Open the Vite frontend at `http://localhost:5173`. The Express API listens on `http://localhost:3001`; its public health check is `http://localhost:3001/api/health`. Stop both development processes with Ctrl+C in the terminal.

## Demo accounts

| Role | User ID | Password | Access |
| --- | --- | --- | --- |
| Dean | `DEAN001` | `Dean@123` | Read-only college overview and reports |
| HOD | `HOD001` | `Hod@123` | Read-only dashboard and reports for CSE by default |
| Admin & Staff | `admin` | `Admin@123` | Student and academic record management |
| Student | `student101` | `Student@123` | Personal profile, academic records, and leave requests |

These credentials are published for local demonstration only. Do not use them for real accounts. The system does not implement production authentication.

## Sign in and sign out

1. Select a portal on the welcome page or open `/login`.
2. Enter the account user ID and password. The login page can preselect the role through a portal link.
3. Submit the form. Invalid credentials show an error; the API chooses the role from its own account configuration.
4. Use the sidebar's **Log out** action to revoke the session and return to the sign-in page.

The API session expires after eight hours. The browser stores a session token in `sessionStorage`, not the password. If an API returns an expired or invalid session response, the client clears the stale signed-in state. Sessions are held in server memory and are invalidated if the server restarts.

## Dean portal

Open **Dean Portal** or sign in with `DEAN001`.

- Review total students and configured initial departments.
- Review overall attendance and weighted academic performance from API-returned records.
- Compare department attendance and academic summaries.
- Search the college-wide student overview.
- Review the configured HOD account and department assignment.
- Open **Reports** to filter and export college-wide reports.

Dean screens are read-only. The API rejects management mutations for Dean accounts.

## HOD portal

Open **HOD Portal** or sign in with `HOD001`. The default assignment is CSE; the report and dashboard show records from the assigned department only.

- Search the department student register.
- Expand a student row to review the available attendance and academic summary.
- Review department and subject attendance, low attendance alerts, and grade summaries where records exist.
- Open **Reports** for department-scoped student, attendance, and academic reports.

HOD has no student edit controls. Backend checks reject requests for another department. Fee and leave API access is denied to HOD accounts.

## Admin & Staff portal

Sign in with `admin` and use the left navigation.

### Dashboard

Review API-derived student, attendance, grade, fee, and leave summaries. Values may show unavailable or no-data states if records are empty or a service is unavailable. The **Recent Activity** list is sample presentation content, not an audit log.

### Students

Use search and the department, semester, and status filters. Add a student, open details, or edit a record. Student IDs are assigned by the API. The API validates required profile fields, department code, unique email, semester, and status. A student with related attendance, grades, fees, or leave data cannot be deleted because deletion would orphan records.

### Attendance

Use the record form to add or update the student, date, subject, and status. Duplicate entries for the same student, subject, and date are rejected. Attendance analytics use recorded entries; Present and Late count as attended.

### Grades

Record the student, subject, assessment, marks, maximum marks, and date. Marks must be within the maximum and maximum marks must be positive.

### Fees

Review or edit demo fee records. Balance is computed from total amount minus paid amount, and status is derived as Paid, Partial, or Pending. These are informational records only; there is no payment function.

### Leave requests

Open a request to review its dates and reason. Only Pending requests can be approved or rejected, and each request can have one review transition. Review comments and timestamps appear with the updated record.

### Reports

Choose a report type and apply relevant filters. The API validates filters and applies role/data scope before returning report data. **CSV** exports the current table rows. **Print / Save PDF** opens the browser's print dialog with a print-friendly report; select **Save as PDF** there. This uses the browser's PDF destination, not a payment or external service.

## Student portal

Sign in as `student101` to see the Aarav Sharma (`STU2026001`) sample account. The portal presents the profile, attendance records and analytics, available assessment results, fee balances/status, and leave requests associated with that account. Profile fields are read-only.

To request leave:

1. Open the leave request section.
2. Enter a start date, end date, and reason.
3. Submit the form. The API creates the request as Pending and associates it with the authenticated student.
4. Reopen the request list to see a later review status and comment, if present.

The API does not accept a client-selected student ID as authority; students cannot view or submit requests for another student.

## Departments

The shared initial department list is:

| Code | Department |
| --- | --- |
| CSE | Computer Science & Engineering |
| IT | Information Technology |
| ECE | Electronics & Communication Engineering |
| ME | Mechanical Engineering |
| CE | Civil Engineering |

The catalogue also retains `EE` (Electrical Engineering) as a legacy department for an existing student record. It is not silently remapped to the five initial departments.

## Data reset and limitations

All data changes are in memory. To restore the seeded values, stop and restart the server with `pnpm dev`. Current sample data contains eight students; their IDs and department assignments are in `server/data/mockData.js`.

The demo has no database, backups, payment processing, real identity provider, or production-grade secret/session infrastructure. Do not enter real personal or student data. Do not expose the demo server to an untrusted network.

## Troubleshooting

- **Cannot connect:** confirm both Vite and Express processes are running; request `http://localhost:3001/api/health` locally.
- **Port occupied:** use the alternate port instructions in the root README.
- **Unexpected empty report:** clear filters and check whether the selected record type has seeded data. Empty values do not imply a zero measurement where no valid records exist.
- **Session rejected:** sign in again. An API process restart invalidates its in-memory sessions.
- **Build/test checks:** run `pnpm build` and `pnpm test` from `D:\SMSS`.
