import { useCallback, useEffect, useState } from 'react'
import { DEPARTMENTS } from '../../../../shared/departmentCatalog.mjs'
import { createDeanApprovalRequest, getDeanApprovals } from '../../services/deanApprovalService.js'

const blank = { department: '', subject: '', details: '' }

export default function AdminApprovalRequestPage() {
  const [form, setForm] = useState(blank)
  const [requests, setRequests] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const load = useCallback(async () => {
    setStatus('loading'); setError('')
    try { setRequests(await getDeanApprovals()); setStatus('ready') }
    catch (cause) { setError(cause.message || 'Approval requests could not be loaded.'); setStatus('error') }
  }, [])
  useEffect(() => { load() }, [load])

  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('')
    try {
      await createDeanApprovalRequest({ type: 'Department policy exception', ...form })
      setForm(blank); setMessage('Request sent to the Dean for review.'); await load()
    } catch (cause) { setError(cause.message || 'Request could not be submitted.') }
    finally { setSaving(false) }
  }

  return <div className="admin-approval-page">
    <div className="management-page-header"><div><p className="eyebrow">ADMINISTRATION</p><h1>Dean Approval Requests</h1><p className="intro">Submit a department policy exception for the Dean’s decision. This request does not directly change student or academic records.</p></div></div>
    <div className="admin-approval-grid">
      <section className="admin-panel"><h2>New request</h2><form className="record-form" onSubmit={submit}>
        <label><span>Request type</span><input value="Department policy exception" readOnly /></label>
        <label><span>Department</span><select required value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })}><option value="">Select department</option>{DEPARTMENTS.map((item) => <option key={item.code} value={item.code}>{item.name}{item.legacy ? ' (legacy)' : ''}</option>)}</select></label>
        <label><span>Subject</span><input required maxLength="120" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></label>
        <label><span>Reason and requested decision</span><textarea required maxLength="2000" rows="5" value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} /></label>
        {message && <p className="form-success" role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" disabled={saving} type="submit">{saving ? 'Submitting…' : 'Submit for Dean review'}</button>
      </form></section>
      <section className="admin-panel"><div className="section-heading"><div><h2>Submitted by your account</h2><p>Requests are stored in memory and reset when the server restarts.</p></div><button className="button button-outline" type="button" onClick={load}>Refresh</button></div>
        {status === 'loading' ? <p className="role-table-state">Loading requests…</p> : status === 'error' ? <p className="form-error" role="alert">{error}</p> : requests.length === 0 ? <p className="role-table-state">No requests have been submitted.</p> : <div className="role-table-scroll"><table className="role-report-table"><thead><tr><th>Department</th><th>Subject</th><th>Status</th><th>Submitted</th><th>Decision</th></tr></thead><tbody>{requests.map((item) => <tr key={item.id}><td>{item.departmentName}</td><td>{item.subject}</td><td><span className={`status-badge ${item.status === 'Approved' ? 'status-positive' : item.status === 'Rejected' ? 'status-negative' : 'status-caution'}`}>{item.status}</span></td><td>{item.submittedAt.slice(0, 10)}</td><td>{item.reviewRemark || (item.reviewedAt ? 'No remark' : 'Awaiting Dean review')}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  </div>
}
