import { Link } from 'react-router-dom'
import SmssLogo from '../components/SmssLogo.jsx'

const portals = [
  { role: 'dean', title: 'Dean Portal', description: 'College-wide read-only academic overview and reports.', audience: 'COLLEGE LEADERSHIP' },
  { role: 'hod', title: 'HOD Portal', description: 'Department-specific student, attendance and academic records.', audience: 'DEPARTMENT LEADERSHIP' },
  { role: 'admin', title: 'Admin & Staff Portal', description: 'For college administrators and staff managing student records and academic services.', audience: 'COLLEGE STAFF' },
  { role: 'student', title: 'Student Portal', description: 'For students checking academic and fee records and submitting leave requests.', audience: 'ENROLLED STUDENTS' },
]

export default function WelcomePage() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="institution" to="/" aria-label="Student Management System home">
          <SmssLogo className="brand-header-logo" />
          <span className="institution-name">Student Management System</span>
        </Link>
        <span className="topbar-label">COLLEGE ERP</span>
      </header>
      <main className="main-content">
        <div className="welcome-copy">
          <p className="eyebrow">PORTAL ACCESS</p>
          <h1>Welcome</h1>
          <p className="intro">Choose a portal to continue to the services available to you.</p>
        </div>
        <section className="portal-list" aria-label="Available portals">
          {portals.map((portal) => (
            <article className="portal-option" key={portal.role}>
              <div className="portal-details">
                <p className="portal-audience">{portal.audience}</p>
                <h2>{portal.title}</h2>
                <p className="portal-description">{portal.description}</p>
              </div>
              <Link className="button button-primary" to={`/login?role=${portal.role}`}>
                Continue <span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </section>
        <footer className="page-footer">
          <span>Use the portal assigned to your college role.</span><span>Academic services</span>
        </footer>
      </main>
    </div>
  )
}
