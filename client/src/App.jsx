import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext.jsx'
import AdminLayout from './components/AdminLayout.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import ReportsPage from './pages/ReportsPage.jsx'
import ReadOnlyPortalLayout from './components/ReadOnlyPortalLayout.jsx'
import AttendancePage from './pages/admin/AttendancePage.jsx'
import FeesPage from './pages/admin/FeesPage.jsx'
import GradesPage from './pages/admin/GradesPage.jsx'
import LeaveRequestsPage from './pages/admin/LeaveRequestsPage.jsx'
import StudentsPage from './pages/admin/StudentsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFound from './pages/NotFound.jsx'
import StudentDashboard from './pages/StudentDashboard.jsx'
import StudentLayout from './components/StudentLayout.jsx'
import WelcomePage from './pages/WelcomePage.jsx'
import RoleSectionPage from './pages/RoleSectionPage.jsx'
import AdminApprovalRequestPage from './pages/admin/AdminApprovalRequestPage.jsx'
import UserManagementPage from './pages/UserManagementPage.jsx'
import AuditLogPage from './pages/AuditLogPage.jsx'
import { ROLE_HOME, protectedRouteRedirect } from './utils/roles.js'

const DEAN_SECTIONS = ['dashboard', 'departments', 'hods', 'students', 'attendance', 'academics', 'approvals', 'notifications']
const HOD_SECTIONS = ['dashboard', 'students', 'profiles', 'attendance', 'academics', 'results', 'activity']

function ProtectedRoute({ role, children }) {
  const { user, ready, logout } = useAuth()
  const location = useLocation()

  if (!ready) return <main className="auth-check-state" role="status">Checking your demo session…</main>
  const redirectTo = protectedRouteRedirect(user, role)
  if (redirectTo) return <Navigate to={redirectTo} replace state={{ from: location.pathname }} />
  if (!user.permissions?.includes('VIEW')) return <main className="auth-check-state"><h1>Portal access is restricted</h1><p>Your account does not currently have permission to view this portal. Contact the Dean or HOD responsible for your account.</p><button className="button button-outline" type="button" onClick={logout}>Log out</button></main>

  return children
}

function LoginRoute() {
  const { user, ready } = useAuth()
  if (!ready) return <main className="auth-check-state" role="status">Checking your demo session…</main>
  if (user) return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />
  return <LoginPage />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/login" element={<LoginRoute />} />
      <Route path="/admin" element={<ProtectedRoute role="admin"><AdminLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="grades" element={<GradesPage />} />
        <Route path="fees" element={<FeesPage />} />
        <Route path="leave-requests" element={<LeaveRequestsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="dean-approval-requests" element={<AdminApprovalRequestPage />} />
        <Route path="audit" element={<AuditLogPage />} />
      </Route>
      <Route path="/student" element={<ProtectedRoute role="student"><StudentLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/student/dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboard />} />
        <Route path="reports" element={<ReportsPage />} />
      </Route>
      <Route path="/dean" element={<ProtectedRoute role="dean"><ReadOnlyPortalLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dean/dashboard" replace />} />
        {DEAN_SECTIONS.map((section) => <Route key={section} path={section} element={<RoleSectionPage section={section} />} />)}
        <Route path="reports" element={<ReportsPage />} />
        <Route path="manage/users" element={<UserManagementPage />} />
        <Route path="manage/students" element={<StudentsPage />} />
        <Route path="manage/attendance" element={<AttendancePage />} />
        <Route path="manage/grades" element={<GradesPage />} />
        <Route path="manage/fees" element={<FeesPage />} />
        <Route path="manage/leave-requests" element={<LeaveRequestsPage />} />
        <Route path="audit" element={<AuditLogPage />} />
      </Route>
      <Route path="/hod" element={<ProtectedRoute role="hod"><ReadOnlyPortalLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/hod/dashboard" replace />} />
        {HOD_SECTIONS.map((section) => <Route key={section} path={section} element={<RoleSectionPage section={section} />} />)}
        <Route path="reports" element={<ReportsPage />} />
        <Route path="manage/users" element={<UserManagementPage />} />
        <Route path="manage/students" element={<StudentsPage />} />
        <Route path="manage/attendance" element={<AttendancePage />} />
        <Route path="manage/grades" element={<GradesPage />} />
        <Route path="audit" element={<AuditLogPage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider><AppRoutes /></AuthProvider>
    </BrowserRouter>
  )
}
