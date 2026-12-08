export default function DeleteConfirmation({ title = 'Delete record?', message, onConfirm, onCancel, pending = false }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="student-modal delete-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-record-title">
        <header className="student-modal-header">
          <div><p className="eyebrow">CONFIRM ACTION</p><h2 id="delete-record-title">{title}</h2></div>
          <button className="modal-close" type="button" onClick={onCancel} disabled={pending} aria-label="Close confirmation">×</button>
        </header>
        <p className="delete-confirm-copy">{message}</p>
        <footer className="student-form-actions">
          <button className="button button-outline" type="button" onClick={onCancel} disabled={pending}>Cancel</button>
          <button className="button button-danger" type="button" onClick={onConfirm} disabled={pending}>{pending ? 'Deleting…' : 'Delete record'}</button>
        </footer>
      </section>
    </div>
  )
}
