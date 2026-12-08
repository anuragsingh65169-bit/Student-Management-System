import { Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import AdminSidebar from './AdminSidebar.jsx'
import { Link } from 'react-router-dom'
import SmssLogo from './SmssLogo.jsx'

export default function AdminLayout() {
  const { user } = useAuth()
  return (
    <div className="admin-shell">
      <AdminSidebar />
      <div className="admin-main-column">
        <header className="admin-topbar">
          <Link className="portal-topbar-brand" to="/admin/dashboard" aria-label="Go to Admin dashboard"><SmssLogo className="brand-header-logo" /><span>Admin &amp; Staff Portal</span></Link>
          <div className="admin-user"><span className="demo-badge">DEMO MODE</span><span>{user.displayName}</span></div>
        </header>
        <main className="admin-content"><Outlet /></main>
      </div>
    </div>
  )
}
