# SMSS Testing and Validation Report

**Verification date:** 7 December 2026  
**Project:** `D:\SMSS`  
**Scope:** Documentation phase verification of the current application implementation. This report records checks that actually ran; it does not claim browser or live HTTP coverage.

## Results

| Check | Command / method | Result |
| --- | --- | --- |
| Server route, data, auth, scope, report, and calculation tests | `pnpm test` | Passed: 25 tests, 8 suites, 0 failed |
| Server test script directly | `pnpm test:server` | Available command; the root `pnpm test` delegates to this suite |
| Frontend production build | `pnpm build` | Passed: Vite 7.3.7 transformed 95 modules and completed the production build |
| Frontend unit/component tests | Inventory of workspace scripts and test files | No separate frontend test suite is configured |
| Live HTTP request run | Previous Phase 8 QA attempt | Not completed: the environment denied local socket access to the running API |
| Browser UI, routes, responsive layout, console errors | Previous Phase 8 QA attempt | Not completed: the in-app browser timed out on `localhost:5173` with `ERR_CONNECTION_TIMED_OUT` even though Vite reported ready |
| PDF print preview from the application | Browser unavailable | Not visually checked; this app feature depends on the browser print dialog |

## Automated test coverage

The backend tests use Node's built-in test runner and exercise Express route handlers and middleware with test request/response objects. They run without a network listener. The 25 passing tests cover:

- Student create, list, edit, delete, uniqueness, department validation, linked-record deletion protection, and filters.
- Attendance validation, duplicate records, update, delete, and not-found behavior.
- Grade validation, marks bounds, update, and delete.
- Fee balance and derived payment status calculations.
- Leave request creation, review state transitions, validation, and timestamps.
- Eight seeded students, unique IDs, valid department mappings, and linked activity records.
- Admin dashboard metric calculations, weighted grade percentages, and empty states.
- All four demo role logins and response secrecy (no password/hash returned).
- Invalid, revoked, and expired session rejection; logout revocation.
- Admin, Dean, HOD, and Student data scopes; HOD department restrictions; Student self-only access.
- Report type filters, data calculations, role restrictions, CSV scoping, and formula safety.
- Direct protected-page role redirect logic.

## Build details

`pnpm build` invokes `pnpm --filter @smss/client build`. Vite 7.3.7 transformed 95 modules and wrote the production bundle under `client/dist`. Build completed successfully.

## What the checks do not prove

- The tests do not open a real HTTP socket; HTTP parsing, Vite proxying, and browser requests were not exercised end to end.
- The client was not visually inspected at desktop or mobile widths in this environment.
- The browser console and actual print-to-PDF interaction were not inspected.
- The server route tests validate handler logic but do not simulate a persistent database because none exists.

## Manual verification checklist

When running the project on a local machine with browser access, verify:

1. Sign in/out with Dean, HOD, Admin, and Student accounts; try one invalid password for each role.
2. Open a protected URL while logged out and open a different role's URL while signed in.
3. Confirm HOD sees only its assigned department and receives API 403 for another department and for fees/leave.
4. Confirm Student cannot read another student profile or activity endpoint by changing the URL.
5. Create/update/delete an unreferenced student; confirm linked-student deletion is blocked.
6. Mark attendance, update a grade, change a fee record, and review a pending leave request. Confirm dashboard/report values refresh from the same API state.
7. Apply report filters, export CSV, and inspect the browser print preview/Save as PDF output.
8. Inspect empty/loading/error states, table overflow, keyboard focus, and console errors on a narrow viewport and a laptop viewport.

This checklist is pending manual execution; it is not represented as a passed test.
