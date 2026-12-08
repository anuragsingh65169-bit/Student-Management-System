import { Link } from 'react-router-dom'

const iconPaths = {
  students: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  attendance: <><path d="m9 12 2 2 4-4"/><circle cx="12" cy="12" r="9"/><path d="M12 3v2M21 12h-2"/></>,
  fees: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></>,
  leave: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h6"/></>,
  grades: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/></>,
}

export default function MetricCard({ label, value, description, icon, to, tone = 'navy' }) {
  const content = <>
    <span className={`metric-icon metric-icon-${tone}`} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{iconPaths[icon]}</svg></span>
    <span className="metric-copy"><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong><span className="metric-description">{description}</span></span>
    {to && <span className="metric-arrow" aria-hidden="true">→</span>}
  </>

  return to
    ? <Link to={to} className={`metric-card metric-card-${tone}`} aria-label={`${label}: ${value}. ${description}`}>
        {content}
      </Link>
    : <article className={`metric-card metric-card-${tone}`}>
        {content}
      </article>
}
