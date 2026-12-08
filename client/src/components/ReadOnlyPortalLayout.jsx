import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import SmssLogo from './SmssLogo.jsx'
import { ROLE_LABEL } from '../utils/roles.js'

const navigation = {
  dean: [
    ['dashboard', 'Overview'], ['departments', 'All Departments'], ['hods', 'HOD Management / Overview'],
    ['students', 'Student Records'], ['attendance', 'Attendance Overview'], ['academics', 'Academic Performance'],
    ['reports', 'Reports & Analytics'], ['manage/users', 'User Management'], ['manage/students', 'Manage Students'], ['manage/attendance', 'Manage Attendance'], ['manage/grades', 'Manage Grades'], ['manage/fees', 'Manage Fees'], ['manage/leave-requests', 'Manage Leave'], ['audit', 'Audit History'], ['approvals', 'Approvals'], ['notifications', 'Notifications / Pending Actions'],
  ],
  hod: [
    ['dashboard', 'Overview'], ['students', 'Department Students'], ['profiles', 'Student Profiles'],
    ['attendance', 'Attendance'], ['academics', 'Academic Performance'], ['results', 'Results & Grades'],
    ['reports', 'Reports & Analytics'], ['manage/users', 'User Management'], ['manage/students', 'Manage Students'], ['manage/attendance', 'Manage Attendance'], ['manage/grades', 'Manage Grades'], ['audit', 'Audit History'], ['activity', 'Department Activity'],
  ],
}

export default function ReadOnlyPortalLayout() {
  const { user, logout } = useAuth()
  const items = (navigation[user.role] || []).filter(([slug]) => user.permissions?.includes('VIEW') && (slug !== 'manage/users' || user.permissions?.includes('MANAGE_USERS')))
  const roleLabel = ROLE_LABEL[user.role] || 'Portal'
  return <div className="role-portal-shell">
    <header className="student-topbar">
      <Link className="institution" to={`/${user.role}/dashboard`} aria-label={`${roleLabel} dashboard home`}>
        <SmssLogo className="brand-header-logo" /><span className="institution-name">Student Management System</span>
      </Link>
      <div className="student-topbar-right">
        <div className="student-portal-heading"><span className="topbar-label">{roleLabel.toUpperCase()} PORTAL</span><span className="student-portal-name">{user.displayName}</span></div>
        {user.department && <span className="demo-badge">{user.department}</span>}
        <span className="demo-badge">DEMO MODE</span>
        <button className="button button-outline" type="button" onClick={logout}>Log out</button>
      </div>
    </header>
    <div className="role-portal-body">
      <aside className="role-portal-sidebar" aria-label={`${roleLabel} navigation`}>
        <Link className="role-sidebar-brand" to={`/${user.role}/dashboard`} aria-label={`${roleLabel} dashboard home`}><SmssLogo className="brand-sidebar-logo" /><span>{roleLabel} Portal</span></Link>
        <p className="role-sidebar-heading">{roleLabel.toUpperCase()} PORTAL</p>
        <nav>{items.map(([slug, label]) => <NavLink key={slug} to={`/${user.role}/${slug}`} end className={({ isActive }) => `role-nav-link${isActive ? ' is-active' : ''}`}>{label}</NavLink>)}</nav>
        <p className="role-sidebar-scope">{user.role === 'dean' ? 'College-wide authority' : `${user.department} department · scoped access`}</p>
      </aside>
      <Outlet />
    </div>
  </div>
}
