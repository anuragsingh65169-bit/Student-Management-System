export default function ProgressBar({ label, value, detail, tone = '' }) {
  const validValue = Number.isFinite(value) && value >= 0 && value <= 100
  if (!validValue) return <div className="progress-summary"><span>{label}</span><span className="progress-unavailable">Unavailable</span></div>

  const percentage = Math.round(value * 10) / 10
  return (
    <div className="progress-summary">
      <div className="progress-summary-label"><span>{label}</span><strong>{percentage.toFixed(1)}%</strong></div>
      <div className="progress-track" role="progressbar" aria-label={label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percentage}>
        <span className={`progress-fill${tone ? ` ${tone}` : ''}`} style={{ width: `${percentage}%` }} />
      </div>
      {detail && <small>{detail}</small>}
    </div>
  )
}
