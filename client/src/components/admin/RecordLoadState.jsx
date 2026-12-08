export default function RecordLoadState({ loading, error, onRetry, children }) {
  if (loading) return <p className="student-loading" role="status">Loading records…</p>
  if (error) {
    return (
      <div className="student-load-error" role="alert">
        <p>{error}</p>
        <button className="button button-outline" type="button" onClick={onRetry}>Retry</button>
      </div>
    )
  }
  return children
}
