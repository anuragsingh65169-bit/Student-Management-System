# SMSS Project Structure

## Workspace overview

```text
D:\SMSS\
├── client/                     React + Vite frontend workspace
│   ├── index.html              Vite HTML entry
│   ├── vite.config.js          React/Tailwind Vite plugins and /api proxy
│   └── src/
│       ├── main.jsx            React root and global stylesheet entry
│       ├── App.jsx             BrowserRouter, role guards, page routes
│       ├── auth/
│       │   └── AuthContext.jsx Session bootstrap and shared user state
│       ├── components/
│       │   ├── admin/          Generic management forms, tables, status and dialogs
│       │   ├── students/       Student list, form, and details
│       │   └── visualizations/ Metrics, bars, progress and attendance views
│       ├── hooks/              Admin and role dashboard data loading
│       ├── pages/
│       │   ├── admin/          Attendance, fees, grades, leave, students, Dean request form
│       │   ├── AdminDashboard.jsx
│       │   ├── DeanDashboard.jsx
│       │   ├── HodDashboard.jsx
│       │   ├── StudentDashboard.jsx
│       │   ├── ReportsPage.jsx
│       │   ├── LoginPage.jsx, WelcomePage.jsx, NotFound.jsx
│       │   ├── RoleSectionPage.jsx Separate Dean/HOD section pages
│       │   └── RoleDashboard.jsx Legacy role dispatch component (not routed)
│       ├── services/           Auth and REST API client services, Dean approvals
│       ├── utils/              Metrics, roles, formatting, export helpers
│       └── styles.css          Shared design system and responsive styles
├── server/
│   ├── data/mockData.js        In-memory seeded records and empty Dean approval queue
│   ├── src/
│   │   ├── index.js            HTTP listener and port handling
│   │   ├── app.js              Express middleware, route mounts, API errors
│   │   ├── auth/                Fixed accounts and signed sessions
│   │   ├── middleware/          Authentication and record scope
│   │   ├── routes/              Auth, students, attendance, grades, fees,
│   │   │                         leave requests, reports, Dean approvals
│   │   └── utils/api.js         Shared validation and response helpers
│   ├── test/                    Node built-in route and authorization tests
│   └── README.md                API behavior and examples
├── shared/
│   └── departmentCatalog.mjs   Department definitions imported by client/server
├── docs/                        Project report, guide, test and API documentation
├── package.json                 pnpm workspace scripts
├── pnpm-workspace.yaml
└── pnpm-lock.yaml
```

## Entry points and routing

`client/src/main.jsx` mounts `App` and imports the application stylesheet. `client/src/App.jsx` defines browser routes and role guards. The current route groups are:

| URL | Page |
| --- | --- |
| `/` | Welcome and portal selection |
| `/login` | Role-aware demo sign-in |
| `/admin/dashboard` | Admin dashboard |
| `/admin/students` | Student CRUD |
| `/admin/attendance` | Attendance management |
| `/admin/grades` | Grade management |
| `/admin/fees` | Fee record management |
| `/admin/leave-requests` | Leave review |
| `/admin/dean-approval-requests` | Admin submits and tracks department policy exception requests |
| `/admin/reports` | Administrative reports |
| `/dean/dashboard` | Dean overview |
| `/dean/departments`, `/dean/hods`, `/dean/students`, `/dean/attendance`, `/dean/academics` | Separate college-wide read-only views |
| `/dean/reports` | College-wide reports |
| `/dean/approvals`, `/dean/notifications` | Dean approval queue/history and pending actions |
| `/hod/dashboard`, `/hod/students`, `/hod/profiles`, `/hod/attendance`, `/hod/academics`, `/hod/results`, `/hod/activity` | Separate views limited to the authenticated HOD department |
| `/hod/reports` | Department-only reports |
| `/student/dashboard`, `/student/reports` | Student personal portal and report |
| `*` | Not Found |

`server/src/index.js` loads the Express app and listens on `SMSS_API_PORT`, `PORT`, or port 3001. `server/src/app.js` configures JSON parsing, public health/login routes, authentication middleware, protected routers, API not-found handling, and error handling.

## Data flow and boundaries

The frontend uses service modules in `client/src/services/` to call relative `/api` paths. The development Vite server proxies those paths to Express. Authenticated requests include a bearer token. Express middleware validates the server-held session and route handlers filter records using the authenticated role, department, or student ID. The client is not trusted to choose its own role or department.

The backend data source is `server/data/mockData.js`. It exports arrays for students, attendance, grades, fees, leave requests, and the initially empty Dean approval queue. The code uses student ID references between academic arrays; there is no SQL or NoSQL database, ORM, migration system, or durable storage layer. List APIs return all records within the caller's authorized scope; Dean/HOD tables search, filter, and paginate those complete responses in the client.

## Important implementation files

| File | Responsibility |
| --- | --- |
| `client/src/auth/AuthContext.jsx` | Restore, share, and clear signed-in client state |
| `client/src/services/apiClient.js` | Add bearer token, coalesce GETs, parse data/errors, clear on API 401 event |
| `client/src/utils/roles.js` | Role home routes and direct-route redirects |
| `server/src/auth/accounts.js` | Four fixed accounts, scrypt hashes, public account fields, HOD config |
| `server/src/auth/sessions.js` | HMAC token signing, 8-hour expiry, in-memory sessions and revocation |
| `server/src/middleware/authentication.js` | Bearer session authentication and role guard |
| `server/src/middleware/recordAccess.js` | Student and department record access checks |
| `server/src/routes/reports.js` | Report filters, actual-record calculations, report permissions |
| `shared/departmentCatalog.mjs` | Canonical codes, names, initial departments and legacy EE entry |
| `server/test/*.test.js` | Route behavior, data integrity, role access and calculations |

## Workspace commands

```powershell
pnpm install
pnpm dev
pnpm build
pnpm test
pnpm test:server
```

`pnpm test` currently aliases the server's Node test suite. There is no separate client unit-test or browser end-to-end test command configured.
