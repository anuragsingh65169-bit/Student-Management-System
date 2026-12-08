export default function ManagementPageHeader({ title, description, actionLabel, onAction, note, actionDisabled = false }) {
  return (
    <div className="management-page-heading">
      <div>
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>{title}</h1>
        <p className="intro">{description}</p>
        {note && <p className="management-heading-note">{note}</p>}
      </div>
      {actionLabel && <button className="button button-primary" type="button" onClick={onAction} disabled={actionDisabled}>{actionLabel}</button>}
    </div>
  )
}
