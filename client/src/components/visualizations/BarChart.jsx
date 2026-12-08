export default function BarChart({ title, description, items, emptyMessage = 'No records are available for this chart.', formatValue = (value) => String(value), loading = false, error = false }) {
  const validItems = items.filter((item) => Number.isFinite(item.value) && item.value >= 0)
  const maximum = Math.max(0, ...validItems.map((item) => item.value))

  return (
    <section className="visual-panel" aria-label={title}>
      <header className="visual-panel-heading">
        <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      </header>
      {loading ? <p className="visual-empty" role="status">Loading chart data…</p> : error ? <p className="visual-empty" role="alert">{emptyMessage}</p> : validItems.length === 0 ? <p className="visual-empty">{emptyMessage}</p> : (
        <ul className="bar-chart-list">
          {validItems.map((item) => {
            const percentage = maximum ? (item.value / maximum) * 100 : 0
            return <li className="bar-chart-row" key={item.key || item.label} title={`${item.label}: ${formatValue(item.value)}`}>
              <div className="bar-chart-label"><span>{item.label}</span><strong>{formatValue(item.value)}</strong></div>
              <div className="bar-chart-track" role="img" aria-label={`${item.label}: ${formatValue(item.value)}`}>
                <span className={`bar-chart-fill${item.tone ? ` ${item.tone}` : ''}`} style={{ width: `${percentage}%` }} />
              </div>
            </li>
          })}
        </ul>
      )}
    </section>
  )
}
