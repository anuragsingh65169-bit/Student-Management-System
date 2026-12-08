import { formatDate, formatDateTime } from '../../utils/formatters.js'
import StatusBadge from './StatusBadge.jsx'

export default function LeaveRequestDetails({ request, studentName, onClose }) {
  const values = [
    ['Student', `${studentName} (${request.studentId})`],
    ['Start date', formatDate(request.startDate)],
    ['End date', formatDate(request.endDate)],
    ['Reason', request.reason],
    ['Submitted', formatDateTime(request.submittedAt)],
    ['Status', <StatusBadge status={request.status} />],
    ['Reviewed', formatDateTime(request.reviewedAt)],
    ['Review comment', request.reviewComment || 'No comment'],
  ]
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="student-modal student-details-modal" role="dialog" aria-modal="true" aria-labelledby="leave-details-title">
        <header className="student-modal-header">
          <div><p className="eyebrow">LEAVE REQUEST</p><h2 id="leave-details-title">Request details</h2><p className="assigned-student-id">Request ID: <strong>{request.id}</strong></p></div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Close request details">×</button>
        </header>
        <dl className="student-details-list">{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <footer className="student-form-actions"><button className="button button-primary" type="button" onClick={onClose}>Close</button></footer>
      </section>
    </div>
  )
}
