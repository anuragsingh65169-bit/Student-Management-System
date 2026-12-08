# Viva Questions and Answers

Answers are intentionally short and describe this implementation. If asked about a feature marked as a limitation, state that it is not implemented rather than implying it exists.

1. **What is the objective of this project?**  
   To demonstrate college student and academic record workflows through an Admin & Staff portal, a Student portal, and a JSON API.

2. **What problem does it model?**  
   It models the need to manage student details and related attendance, grades, fees, and leave requests in one consistent interface.

3. **Which roles use the system?**  
   Dean reads college-wide summaries, HOD reads assigned-department records, Admin manages records, and Student reads personal records and submits leave requests.

4. **What technologies are used?**  
   React, Vite, JavaScript, Tailwind CSS, React Router, Node.js, Express, and pnpm workspaces.

5. **Why React?**  
   It lets the UI be divided into reusable components. For example, record tables, forms, status badges, and portal layouts are separate components.

6. **What is a React component?**  
   A component is a reusable function that returns UI. `StudentForm` is an example that renders labeled fields and validates a student record.

7. **What are props?**  
   Props are values passed from a parent component to a child. A `RecordTable` receives its records and column definitions as props.

8. **What is state?**  
   State is data that can change and cause the UI to render again. The login page stores its selected role and input values in component state.

9. **What does `useState` do here?**  
   It holds values such as form input, loading flags, API results, filters, and the current demo user.

10. **What does `useEffect` do here?**  
    It loads API records when pages mount or when a retry key changes, as in the Student dashboard.

11. **Why use `useMemo` or `useCallback`?**  
    They keep derived lists or callbacks stable where useful. For example, pages memoize filtered records and admin loaders.

12. **What does React Router provide?**  
    It maps URLs to React pages and layouts. `/admin/students` renders the student management page inside the Admin layout.

13. **How are protected routes handled?**  
    `ProtectedRoute` redirects unauthenticated users and users attempting another role portal. The Express middleware independently authenticates API requests and enforces roles and record scope.

14. **How does demo login work?**  
    The login API validates the four fixed demo accounts using salted scrypt hashes and returns a signed, expiring bearer token. The client stores the token, not the password, in `sessionStorage`.

15. **Is the authentication production-ready?**  
    No. This is demo authentication: accounts are fixed, the session store is in memory, and the token signing secret may be generated at startup unless configured. Use a persistent identity provider, managed secrets, operational hardening, and database-backed sessions before real deployment.

16. **What is Vite used for?**  
    Vite serves the frontend during development, proxies `/api` to Express, and builds the frontend assets with `pnpm build`.

17. **How is Tailwind CSS configured?**  
    The client uses the Tailwind Vite plugin and imports Tailwind CSS in the shared stylesheet. The ERP appearance is also defined in shared CSS rules.

18. **What is Node.js doing?**  
    Node.js runs the server-side JavaScript process that starts Express and handles API requests.

19. **What does Express do?**  
    Express parses JSON, mounts resource routers, validates requests, changes arrays, and sends JSON responses.

20. **What is a REST-style API?**  
    It uses resource paths and HTTP methods. For example, `GET /api/students` lists students and `POST /api/students` creates one.

21. **What is CRUD?**  
    Create, Read, Update, Delete. Student routes demonstrate these operations with POST, GET, PUT, and DELETE.

22. **Why does the project use HTTP 201 for creates?**  
    It indicates that the request created a resource. The other successful reads, updates, and deletes normally return HTTP 200.

23. **What do HTTP 400, 404, and 409 mean in this API?**  
    400 means invalid input, 404 means a resource or student was not found, and 409 means a conflict such as duplicate attendance or linked student deletion.

24. **Where is the data stored?**  
    In arrays exported from `server/data/mockData.js`. No database is connected.

25. **What happens when the server restarts?**  
    The arrays are reloaded from the seed file, so all added, edited, reviewed, or deleted demo data resets.

26. **How are academic records linked to students?**  
    Attendance, grades, fees, and leave requests each store a `studentId`. Create routes validate that the student exists.

27. **Why can’t a linked student be deleted?**  
    The Students DELETE handler checks the four academic arrays and returns HTTP 409 if a record still uses that student ID.

28. **How is attendance percentage calculated?**  
    For the Student dashboard it is Present entries divided by all attendance entries returned for that student. Aarav has one Present out of two entries, or 50%.

29. **How are grades validated?**  
    The student must exist, the date must be valid, the maximum must be greater than zero, and marks must be between zero and the maximum.

30. **How are fee balances calculated?**  
    The API calculates `balance = totalAmount - paidAmount`. It derives Paid, Partial, or Pending from the amounts. It does not process payments.

31. **How does the leave workflow work?**  
    A new request is always Pending. Staff can review a Pending request once as Approved or Rejected, with an optional comment and a review timestamp.

32. **Can a student set a request to Approved?**  
    The UI has no status field, and the API rejects status or review-comment fields on create/update. The review endpoint is authenticated and restricted to Admin.

33. **How does the frontend talk to the API?**  
    Resource service files use `apiRequest` with `/api/...` URLs. Vite proxies those URLs to Express during development.

34. **What happens when an API request fails?**  
    The API client throws a readable error. Pages show error, retry, or field validation feedback rather than replacing the failure with fake data.

35. **What testing was performed?**  
    As recorded in the current testing report, `pnpm test` ran 25 tests across 8 suites successfully, and `pnpm build` completed successfully. The tests do not open HTTP sockets or a browser.

36. **Why were tests written without a large test framework?**  
    The project uses Node's built-in `node:test` and `assert`, so the backend validation can be exercised without another dependency.

37. **What was a challenge found during testing?**  
    A student enrollment date was checked using local midnight and compared as UTC, which could reject valid dates in some time zones. It now uses the shared UTC-safe date validator.

38. **What limitations remain?**  
    In-memory storage, fixed demo accounts, no audit log, no real payments, and no live HTTP/browser verification in the preparation environment. Authentication and authorization are implemented server-side, but are not production-grade.

39. **What could be improved in a future version?**  
    Add durable database storage, a production identity provider/session strategy, audit history, and automated HTTP/browser tests after designing appropriate privacy and access rules.

40. **How do you run the application?**  
    From `D:\SMSS`, run `pnpm install` and `pnpm dev`. If ports are occupied, set `SMSS_API_PORT` and `SMSS_CLIENT_PORT` in PowerShell first.
