# Student Management System — Demo Guide

## Project overview

This is a local college ERP demonstration with four role portals: Dean, HOD, Admin & Staff, and Student. The Express API enforces role and record scope for protected requests. The frontend is a React single-page application and the API keeps records and sessions in process memory. There is no database, payment processor, or production authentication.

### Technologies used

- **React** builds the interface from reusable components and manages form, loading, and session state.
- **Vite** runs the frontend development server, provides the `/api` proxy, and creates the production frontend build.
- **Tailwind CSS** is configured through the Vite plugin; the application also uses a shared CSS design system for its compact ERP tables, forms, navigation, colors, and states.
- **React Router** maps URLs to the welcome, login, admin, student, and not-found screens.
- **Node.js and Express** run the API and validate requests.
- **In-memory JavaScript arrays** provide seeded sample records. Changes disappear when the API process restarts.
- **pnpm workspaces** install and run the client and server from the project root.

## Install and start on Windows PowerShell

```powershell
Set-Location D:\SMSS
pnpm install
pnpm dev
```

Default local addresses:

- Welcome page: `http://localhost:5173/`
- Login page: `http://localhost:5173/login`
- Dean dashboard: `http://localhost:5173/dean/dashboard`
- HOD dashboard: `http://localhost:5173/hod/dashboard`
- Admin dashboard: `http://localhost:5173/admin/dashboard`
- Student dashboard: `http://localhost:5173/student/dashboard`
- API health: `http://localhost:3001/api/health`

If a default port is occupied, set both ports before starting the root script. The frontend proxy uses the same API port as Express.

```powershell
Set-Location D:\SMSS
$env:SMSS_API_PORT = '3002'
$env:SMSS_CLIENT_PORT = '5174'
pnpm dev
```

With that example, use `http://localhost:5174/` and `http://localhost:3002/api/health`. Stop both development processes with **Ctrl+C**.

The demo credentials are also visible on the login page:

| Portal | User ID or email | Password |
| --- | --- | --- |
| Dean | `DEAN001` | `Dean@123` |
| HOD (CSE by default) | `HOD001` | `Hod@123` |
| Admin | `admin` | `Admin@123` |
| Student (Aarav Sharma) | `student101` | `Student@123` |

The backend validates credentials, issues an expiring signed bearer token, and checks roles and record scope on protected APIs. The browser keeps the token in `sessionStorage`; passwords are not stored there. The fixed credentials, in-memory sessions, and development-oriented setup remain demo-only and are not production authentication.

## Demonstration sequence

Use a fresh server process for a predictable sample state. The seeded records include eight students; Aarav Sharma (`STU2026001`) has two attendance rows, one grade, one paid fee record, and a Pending leave request (`LEV2026001`).

1. **Welcome page:** open `/` and choose a portal. The role is preselected at login.
2. **Role login:** demonstrate the four accounts. Dean has college-wide read-only views; HOD is restricted to the assigned department; Admin manages records; Student sees personal records and can submit leave. Sign in as `admin` / `Admin@123` to continue the management walkthrough.
3. **Student CRUD:** open **Students**, add a record with a unique email (for example, `demo.student@example.edu`), search for the new name or ID, open Edit, change a field, and save. Student IDs are assigned by the server.
4. **Attendance:** open **Attendance** and inspect an existing row. Filter for Aarav Sharma or `Data Structures`; his seeded register has Present on 20 Oct 2026 and Late on 21 Oct 2026. The student dashboard's percentage is Present records divided by all his returned attendance records (1 of 2 = 50%).
5. **Grades:** open **Grades** and inspect Aarav's seeded Data Structures mid-semester result (82 / 100). If you add a grade, choose an existing student and marks no greater than the maximum.
6. **Fees:** open **Fees** and inspect the status filter. Priya Nair has a Partial record; Rohan Mehta has a Pending record. Fee rows are demonstration amounts only: no payment is made or processed. Aarav's seeded fee is Paid, so his student portal outstanding balance is zero.
7. **Leave review:** open **Leave Requests**, filter to Pending if helpful, and review Aarav's request (`LEV2026001`). Open Details, select Approve or Reject, optionally enter a comment, and confirm. The updated status and comment are returned by the API. A request can be reviewed only once.
8. **Log out:** use the sidebar's Log out action.
9. **Student view:** sign in as `student101` / `Student@123`. Show Aarav's profile, scoped attendance, grade and fee sections, then open Leave Requests to show the decision and review comment returned by the same API record. You may submit a new leave request using only dates and reason; it is assigned Pending by the server.

After the demonstration, restart the server to restore the source fixtures. Rehearsal changes are not automatically undone until restart.

## Expected behavior and recovery

- A successful create returns HTTP 201; successful reads, updates, and deletes normally return HTTP 200.
- Forms show validation errors for missing or invalid data. A duplicate attendance record returns HTTP 409. Deleting a student with linked attendance, grades, fees, or leave requests also returns HTTP 409.
- Leave request creation always starts at Pending. A staff review records `reviewedAt`, preserves `submittedAt`, and stores the optional comment. A second review returns HTTP 409.
- API failures appear as error or retry states. A failed save is not reported as a successful save. If the frontend says it cannot connect, first check that the server process is running and request `/api/health` in a browser. Restart with `pnpm dev` if needed.
- If port 3001 or 5173 is occupied, stop the conflicting process or use the alternate-port commands above. Set the environment variables in the same PowerShell window before running `pnpm dev`.
- Changes are in memory only. Restarting the Express server resets students, attendance, grades, fees, and leave requests to `server/data/mockData.js`.

## Suggested 5–7 minute presentation

| Time | Demonstration |
| --- | --- |
| 0:00–0:40 | State the problem and show portal selection. |
| 0:40–1:10 | Sign in to Admin & Staff and point out the dashboard's API-derived totals. Recent Activity is explicitly illustrative sample content, not an event log. |
| 1:10–2:10 | Add, search, and edit a student. |
| 2:10–3:20 | Review attendance and grades; explain the attendance denominator. |
| 3:20–4:00 | Show Partial/Pending fee rows and clarify that the system does not process payments. |
| 4:00–5:00 | Review Aarav's Pending request and add a short comment. |
| 5:00–6:20 | Log out; sign in as Aarav and show his records and updated leave decision. |
| 6:20–7:00 | Explain in-memory reset and demo-auth limitations; close with future scope. |

## Screenshots to capture manually

Browser access was not available during this preparation, so no screenshots are included. Capture these yourself after starting both servers:

- Welcome page with both portal options.
- Admin dashboard with its Demo Mode label and data states.
- Student list with a searched result and the add/edit form.
- Attendance table and grade table with student names.
- Fee table with Paid, Partial, and Pending examples.
- Leave review confirmation and the student's updated status/comment.
- Student dashboard with the scoped profile and academic records.

Avoid showing passwords beyond the public demo credential area, and do not use real student information.
