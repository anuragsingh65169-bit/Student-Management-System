import { useCallback, useMemo, useState } from 'react'
import DeleteConfirmation from '../../components/admin/DeleteConfirmation.jsx'
import ManagementNotice from '../../components/admin/ManagementNotice.jsx'
import ManagementPageHeader from '../../components/admin/ManagementPageHeader.jsx'
import RecordForm from '../../components/admin/RecordForm.jsx'
import RecordLoadState from '../../components/admin/RecordLoadState.jsx'
import RecordTable from '../../components/admin/RecordTable.jsx'
import StatusBadge from '../../components/admin/StatusBadge.jsx'
import ProgressBar from '../../components/visualizations/ProgressBar.jsx'
import useAdminRecords from '../../hooks/useAdminRecords.js'
import { getStudents } from '../../services/studentService.js'
import { createFee, deleteFee, getFees, updateFee } from '../../services/feeService.js'
import { formatCurrency, formatDate, isValidDate } from '../../utils/formatters.js'
import { useAuth } from '../../auth/AuthContext.jsx'

function validate(values) {
  const errors = {}
  for (const key of ['studentId', 'academicYear', 'totalAmount', 'paidAmount', 'dueDate']) if (String(values[key] ?? '').trim() === '') errors[key] = 'This field is required.'
  const total = Number(values.totalAmount)
  const paid = Number(values.paidAmount)
  if (values.totalAmount !== '' && (!Number.isFinite(total) || total < 0)) errors.totalAmount = 'Enter a non-negative amount.'
  if (values.paidAmount !== '' && (!Number.isFinite(paid) || paid < 0)) errors.paidAmount = 'Enter a non-negative amount.'
  if (Number.isFinite(total) && Number.isFinite(paid) && paid > total) errors.paidAmount = 'Paid amount cannot exceed total fees.'
  if (values.dueDate && !isValidDate(values.dueDate)) errors.dueDate = 'Choose a valid due date.'
  return errors
}

export default function FeesPage() {
  const { user } = useAuth()
  const canCreate = user.permissions?.includes('CREATE')
  const canEdit = user.permissions?.includes('EDIT')
  const canDelete = user.permissions?.includes('DELETE')
  const loader = useCallback(async () => {
    const [records, students] = await Promise.all([getFees(), getStudents()])
    return { records, students }
  }, [])
  const { records, data, loading, error, refresh, retry } = useAdminRecords(loader)
  const students = data?.students || []
  const studentNames = useMemo(() => new Map(students.map((student) => [student.studentId, student.fullName])), [students])
  const [filters, setFilters] = useState({ studentId: '', academicYear: '', status: '' })
  const [formRecord, setFormRecord] = useState(undefined)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState(null)

  const visibleRecords = useMemo(() => records.filter((record) =>
    (!filters.studentId || record.studentId === filters.studentId)
    && (!filters.academicYear || String(record.academicYear ?? '').toLowerCase().includes(filters.academicYear.trim().toLowerCase()))
    && (!filters.status || record.status === filters.status),
  ), [records, filters])
  const academicYears = [...new Set(records.map((record) => record.academicYear).filter((year) => typeof year === 'string' && year))].sort()
  const feeSummary = useMemo(() => {
    const valid = visibleRecords.every((record) =>
      typeof record.totalAmount === 'number' && Number.isFinite(record.totalAmount) && record.totalAmount >= 0
      && typeof record.paidAmount === 'number' && Number.isFinite(record.paidAmount) && record.paidAmount >= 0 && record.paidAmount <= record.totalAmount
      && typeof record.balance === 'number' && Number.isFinite(record.balance) && record.balance >= 0,
    )
    if (!valid) return null
    return visibleRecords.reduce((totals, record) => ({
      total: totals.total + record.totalAmount,
      paid: totals.paid + record.paidAmount,
      balance: totals.balance + record.balance,
    }), { total: 0, paid: 0, balance: 0 })
  }, [visibleRecords])

  const fields = [
    { name: 'studentId', label: 'Student', type: 'select', placeholder: 'Select a student', options: students.map((student) => ({ value: student.studentId, label: `${student.fullName} · ${student.studentId}` })) },
    { name: 'academicYear', label: 'Academic year', type: 'text', hint: 'For example, 2026-2027.' },
    { name: 'totalAmount', label: 'Total fees (INR)', type: 'number', min: 0, step: '0.01' },
    { name: 'paidAmount', label: 'Amount paid (INR)', type: 'number', min: 0, step: '0.01', hint: 'Recording a paid amount does not process an online payment.' },
    { name: 'dueDate', label: 'Due date', type: 'date' },
  ]

  async function save(values) {
    const payload = { ...values, totalAmount: Number(values.totalAmount), paidAmount: Number(values.paidAmount) }
    if (formRecord) return updateFee(formRecord.id, payload)
    return createFee(payload)
  }

  async function saved() {
    const wasEditing = Boolean(formRecord)
    setFormRecord(undefined)
    const refreshed = await refresh()
    setNotice({ type: 'success', message: refreshed ? (wasEditing ? 'Fee record updated.' : 'Fee record added.') : 'Fee record saved, but the list could not refresh. Retry to view the latest records.' })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setPending(true)
    try {
      await deleteFee(deleteTarget.id)
      setDeleteTarget(null)
      const refreshed = await refresh()
      setNotice({ type: 'success', message: refreshed ? 'Fee record deleted.' : 'Fee record deleted, but the list could not refresh. Retry to view the latest records.' })
    } catch (deleteError) {
      setDeleteTarget(null)
      setNotice({ type: 'error', message: deleteError.message || 'Fee record could not be deleted.' })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <ManagementPageHeader title="Fees" description="Review fee records and outstanding balances." note="Demo only: recording a paid amount does not charge an account or process an online payment." actionLabel={canCreate ? 'Add fee record' : undefined} actionDisabled={loading || Boolean(error) || students.length === 0} onAction={() => { setNotice(null); setFormRecord(null) }} />
      <ManagementNotice notice={notice} />
      {!loading && !error && <section className="fee-summary-grid" aria-label="Fee totals for current filters">
        {[['Total fees', feeSummary?.total, 'navy'], ['Amount paid', feeSummary?.paid, 'teal'], ['Outstanding balance', feeSummary?.balance, 'amber']].map(([label, amount, tone]) => <article className={`fee-summary-card fee-summary-${tone}`} key={label}>
          <span>{label}</span><strong>{visibleRecords.length ? feeSummary ? formatCurrency(amount) : 'Unavailable' : 'No records'}</strong><small>{visibleRecords.length ? feeSummary ? `${visibleRecords.length} matching fee records` : 'Fee totals are incomplete or invalid.' : 'No fee records match the current filters.'}</small>
        </article>)}
      </section>}
      <section className="management-panel" aria-label="Fee records">
        <div className="management-filters">
          <label><span>Student</span><select value={filters.studentId} onChange={(event) => setFilters({ ...filters, studentId: event.target.value })}><option value="">All students</option>{students.map((student) => <option value={student.studentId} key={student.studentId}>{student.fullName}</option>)}</select></label>
          <label><span>Academic year</span><select value={filters.academicYear} onChange={(event) => setFilters({ ...filters, academicYear: event.target.value })}><option value="">All years</option>{academicYears.map((year) => <option key={year}>{year}</option>)}</select></label>
          <label><span>Payment status</span><select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option><option>Paid</option><option>Partial</option><option>Pending</option></select></label>
        </div>
        <RecordLoadState loading={loading} error={error} onRetry={retry}>
          <p className="management-result-count" aria-live="polite">Showing {visibleRecords.length} of {records.length} records</p>
          <RecordTable records={visibleRecords} emptyTitle={records.length ? 'No matching records' : 'No fee records yet'} emptyMessage={records.length ? 'Change the filters to see fee entries.' : 'Add a fee record to begin the register.'} columns={[
            { key: 'studentId', label: 'Student', render: (record) => <><strong>{studentNames.get(record.studentId) || 'Student unavailable'}</strong><small>{record.studentId}</small></> },
            { key: 'academicYear', label: 'Academic year' },
            { key: 'totalAmount', label: 'Total fees', numeric: true, render: (record) => formatCurrency(record.totalAmount) },
            { key: 'paidAmount', label: 'Paid', numeric: true, render: (record) => formatCurrency(record.paidAmount) },
            { key: 'balance', label: 'Outstanding', numeric: true, render: (record) => formatCurrency(record.balance) },
            { key: 'dueDate', label: 'Due date', render: (record) => formatDate(record.dueDate) },
            { key: 'paymentProgress', label: 'Payment progress', render: (record) => {
              const total = record.totalAmount
              const paid = record.paidAmount
              return typeof total === 'number' && Number.isFinite(total) && total > 0 && typeof paid === 'number' && Number.isFinite(paid) && paid >= 0 && paid <= total
                ? <ProgressBar label={`${studentNames.get(record.studentId) || record.studentId} payment progress`} value={(paid / total) * 100} detail={`${formatCurrency(paid)} of ${formatCurrency(total)}`} tone="teal" />
                : <span className="missing-grade">Unavailable</span>
            } },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge status={record.status} /> },
          ]} getActions={(record) => [
            ...(canEdit ? [{ label: 'Edit', onClick: () => { setNotice(null); setFormRecord(record) } }] : []),
            ...(canDelete ? [{ label: 'Delete', danger: true, onClick: () => setDeleteTarget(record) }] : []),
          ]} />
        </RecordLoadState>
      </section>
      {formRecord !== undefined && (formRecord ? canEdit : canCreate) && <RecordForm title={formRecord ? 'Edit fee record' : 'Add fee record'} description="Record amounts only. This does not initiate a payment." fields={fields} initialValues={formRecord || { paidAmount: 0 }} validate={validate} onSubmit={save} onSaved={saved} onClose={() => setFormRecord(undefined)} />}
      {canDelete && deleteTarget && <DeleteConfirmation title="Delete fee record?" message={`Delete the ${deleteTarget.academicYear} fee record for ${studentNames.get(deleteTarget.studentId) || deleteTarget.studentId}?`} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)} pending={pending} />}
    </>
  )
}
