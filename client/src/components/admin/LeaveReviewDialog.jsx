import { useState } from 'react'
import { formatDate } from '../../utils/formatters.js'

export default function LeaveReviewDialog({ request, decision, studentName, onConfirm, onCancel }) {
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const verb = decision === 'Approved' ? 'Approve' : 'Reject'

  async function submit(event) {
    event.preventDefault()
    if (comment.trim().length > 500) {
      setError('Review comment must be 500 characters or fewer.')
      return
    }
    setPending(true)
    setError('')
    try {
      await onConfirm(comment.trim())
    } catch (submitError) {
      setError(submitError.message || 'The review could not be saved.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="student-modal delete-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="leave-review-title">
        <header className="student-modal-header">
          <div><p className="eyebrow">LEAVE REQUEST REVIEW</p><h2 id="leave-review-title">{verb} request?</h2></div>
          <button className="modal-close" type="button" onClick={onCancel} disabled={pending} aria-label="Close review">×</button>
        </header>
        <p className="delete-confirm-copy">{verb} the request from <strong>{studentName}</strong> for {formatDate(request.startDate)} to {formatDate(request.endDate)}?</p>
        <form onSubmit={submit}>
          <label className="record-field review-comment-field">
            <span>Review comment <span className="optional-label">(optional)</span></span>
            <textarea value={comment} rows={3} maxLength={500} onChange={(event) => { setComment(event.target.value); setError('') }} disabled={pending} />
            <span className="record-field-hint">{comment.length}/500 characters</span>
          </label>
          {error && <p className="form-error review-error" role="alert">{error}</p>}
          <footer className="student-form-actions">
            <button className="button button-outline" type="button" onClick={onCancel} disabled={pending}>Cancel</button>
            <button className={decision === 'Approved' ? 'button button-primary' : 'button button-danger'} type="submit" disabled={pending}>{pending ? 'Saving…' : `Confirm ${decision === 'Approved' ? 'approval' : 'rejection'}`}</button>
          </footer>
        </form>
      </section>
    </div>
  )
}
