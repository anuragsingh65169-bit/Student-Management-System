import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import SmssLogo from './SmssLogo.jsx'

export default function AdminSidebar() {
  const { logout, user } = useAuth()
  const canView = user.permissions?.includes('VIEW')

  return (
    <aside className="admin-sidebar" aria-label="Admin navigation">
      <Link className="sidebar-brand" to="/admin/dashboard" aria-label="Admin dashboard home">
        <SmssLogo className="brand-sidebar-logo" />
        <span>Student Management<br />System</span>
      </Link>
      <div className="sidebar-section-label">ADMINISTRATION</div>
      <nav className="sidebar-nav">
        {canView && <>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/dashboard" end>
          Dashboard
        </NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/students">
          Students
        </NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/attendance">Attendance</NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/grades">Grades</NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/fees">Fees</NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/leave-requests">Leave Requests</NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/dean-approval-requests">Dean Approval Requests</NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/reports">Reports</NavLink>
        <NavLink className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`} to="/admin/audit">Audit History</NavLink>
        </>}
      </nav>
      <div className="sidebar-bottom">
        <span className="sidebar-demo-label">DEMO MODE</span>
        <button className="sidebar-logout" type="button" onClick={logout}>Log out</button>
      </div>
    </aside>
  )
}
