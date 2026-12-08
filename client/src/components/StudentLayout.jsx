import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import SmssLogo from './SmssLogo.jsx'

const sections = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['profile', 'Profile', 'profile'],
  ['attendance', 'Attendance', 'attendance'],
  ['grades', 'Grades', 'grades'],
  ['fees', 'Fees', 'fees'],
  ['leave-requests', 'Leave Requests', 'leave'],
]

function SectionIcon({ type }) {
  const shapes = {
    dashboard: <><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>,
    profile: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    attendance: <><path d="m9 12 2 2 4-4"/><circle cx="12" cy="12" r="9"/></>,
    grades: <><path d="M4 19V9m5 10V5m5 14v-7m5 7V3M2 21h20"/></>,
    fees: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></>,
    leave: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h6"/></>,
    reports: <><path d="M4 19V5m0 14h16M8 15v-4m4 4V7m4 8v-6m4 6V4"/></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{shapes[type]}</svg>
}

export default function StudentLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [activeSection, setActiveSection] = useState(() => typeof window === 'undefined' ? 'dashboard' : window.location.hash.slice(1) || 'dashboard')

  useEffect(() => {
    const syncActiveSection = () => setActiveSection(window.location.hash.slice(1) || 'dashboard')
    window.addEventListener('hashchange', syncActiveSection)
    return () => window.removeEventListener('hashchange', syncActiveSection)
  }, [])

  return (
    <div className="student-page">
      <header className="student-topbar">
        <Link className="institution" to="/student/dashboard" aria-label="Student dashboard home">
          <SmssLogo className="brand-header-logo" />
          <span className="institution-name">Student Management System</span>
        </Link>
        <div className="student-topbar-right">
          <div className="student-portal-heading"><span className="topbar-label">STUDENT PORTAL</span><span className="student-portal-name">{user.displayName}</span></div>
          <span className="demo-badge">DEMO MODE</span>
          <button className="button button-outline" type="button" onClick={logout}>Log out</button>
        </div>
      </header>
      <div className="student-workspace">
        <aside className="student-sidebar">
          <Link className="student-sidebar-brand" to="/student/dashboard" aria-label="Student dashboard home"><SmssLogo className="brand-sidebar-logo" /><span>Student Portal</span></Link>
          <p className="student-sidebar-label">MY PORTAL</p>
          <nav className="student-nav" aria-label="Student dashboard sections">
            {sections.map(([id, label, icon]) => <a key={id} href={`#${id}`} className={!location.pathname.endsWith('/reports') && activeSection === id ? 'is-active' : ''} aria-current={!location.pathname.endsWith('/reports') && activeSection === id ? 'location' : undefined} onClick={() => setActiveSection(id)}><SectionIcon type={icon} /><span>{label}</span></a>)}
            <Link to="/student/reports" className={location.pathname.endsWith('/reports') ? 'is-active' : ''} aria-current={location.pathname.endsWith('/reports') ? 'page' : undefined}><SectionIcon type="reports" /><span>Reports</span></Link>
          </nav>
        </aside>
        <div className="student-workspace-content"><Outlet /></div>
      </div>
    </div>
  )
}
