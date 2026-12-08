import { useCallback, useMemo, useState } from 'react'
import DeleteConfirmation from '../../components/admin/DeleteConfirmation.jsx'
import ManagementNotice from '../../components/admin/ManagementNotice.jsx'
import ManagementPageHeader from '../../components/admin/ManagementPageHeader.jsx'
import RecordForm from '../../components/admin/RecordForm.jsx'
import RecordLoadState from '../../components/admin/RecordLoadState.jsx'
import RecordTable from '../../components/admin/RecordTable.jsx'
import StatusBadge from '../../components/admin/StatusBadge.jsx'
import ProgressBar from '../../components/visualizations/ProgressBar.jsx'
import AttendanceAnalytics from '../../components/visualizations/AttendanceAnalytics.jsx'
import useAdminRecords from '../../hooks/useAdminRecords.js'
import { formatDate, isValidDate } from '../../utils/formatters.js'
import { isAttendedAttendance } from '../../utils/attendanceAnalytics.js'
import { getStudents } from '../../services/studentService.js'
import { createAttendance, deleteAttendance, getAttendance, updateAttendance } from '../../services/attendanceService.js'
import { DEPARTMENTS } from '../../../../shared/departmentCatalog.mjs'
import { useAuth } from '../../auth/AuthContext.jsx'

const statuses = ['Present', 'Absent', 'Late']

function validate(values) {
  const errors = {}
  for (const key of ['studentId', 'subject', 'date', 'status']) if (!String(values[key] || '').trim()) errors[key] = 'This field is required.'
  if (values.date && !isValidDate(values.date)) errors.date = 'Choose a valid date.'
  if (values.status && !statuses.includes(values.status)) errors.status = 'Choose Present, Absent, or Late.'
  return errors
}

export default function AttendancePage() {
  const { user } = useAuth()
  const canCreate = user.permissions?.includes('CREATE')
  const canEdit = user.permissions?.includes('EDIT')
  const canDelete = user.permissions?.includes('DELETE')
  const departmentOptions = DEPARTMENTS.filter((item) => !user.department || item.code === user.department)
  const loader = useCallback(async () => {
    const [records, students] = await Promise.all([getAttendance(), getStudents()])
    return { records, students }
  }, [])
  const { records, data, loading, error, refresh, retry } = useAdminRecords(loader)
  const students = data?.students || []
  const studentNames = useMemo(() => new Map(students.map((student) => [student.studentId, student.fullName])), [students])
  const studentById = useMemo(() => new Map(students.map((student) => [student.studentId, student])), [students])
  const [filters, setFilters] = useState({ studentId: '', department: '', semester: '', subject: '', date: '', status: '' })
  const [threshold, setThreshold] = useState('75')
  const [formRecord, setFormRecord] = useState(undefined)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState(null)

  const visibleRecords = useMemo(() => records.filter((record) =>
    (!filters.studentId || record.studentId === filters.studentId)
    && (!filters.department || studentById.get(record.studentId)?.department === filters.department)
    && (!filters.semester || String(studentById.get(record.studentId)?.semester) === filters.semester)
    && (!filters.subject || String(record.subject ?? '').toLowerCase().includes(filters.subject.trim().toLowerCase()))
    && (!filters.date || record.date === filters.date)
    && (!filters.status || record.status === filters.status),
  ), [records, filters, studentById])
  const analyticsRecords = useMemo(() => records.filter((record) =>
    (!filters.studentId || record.studentId === filters.studentId)
    && (!filters.department || studentById.get(record.studentId)?.department === filters.department)
    && (!filters.semester || String(studentById.get(record.studentId)?.semester) === filters.semester)
    && (!filters.subject || String(record.subject ?? '').toLowerCase().includes(filters.subject.trim().toLowerCase()))
    && (!filters.date || record.date === filters.date),
  ), [records, filters, studentById])
  const statusTotals = useMemo(() => visibleRecords.reduce((counts, record) => {
    if (Object.hasOwn(counts, record.status)) counts[record.status] += 1
    return counts
  }, { Present: 0, Absent: 0, Late: 0 }), [visibleRecords])
  const studentAttendance = useMemo(() => analyticsRecords.reduce((summary, record) => {
    const current = summary.get(record.studentId) || { total: 0, attended: 0 }
    current.total += 1
    if (isAttendedAttendance(record)) current.attended += 1
    summary.set(record.studentId, current)
    return summary
  }, new Map()), [analyticsRecords])
  const semesters = [...new Set(students.map((student) => String(student.semester ?? '')).filter(Boolean))].sort((a, b) => Number(a) - Number(b))
  const lowAttendance = [...studentAttendance].map(([studentId, summary]) => ({ studentId, ...summary, percentage: summary.total ? (summary.attended / summary.total) * 100 : null }))
    .filter((student) => student.percentage !== null && student.percentage < Number(threshold))
    .sort((a, b) => a.percentage - b.percentage)

  const fields = [
    { name: 'studentId', label: 'Student', type: 'select', placeholder: 'Select a student', options: students.map((student) => ({ value: student.studentId, label: `${student.fullName} · ${student.studentId}` })) },
    { name: 'subject', label: 'Subject', type: 'text' },
    { name: 'date', label: 'Date', type: 'date' },
    { name: 'status', label: 'Status', type: 'select', options: statuses.map((status) => ({ value: status, label: status })), defaultValue: 'Present' },
  ]

  async function save(values) {
    const payload = { ...values }
    if (formRecord) return updateAttendance(formRecord.id, payload)
    return createAttendance(payload)
  }

  async function saved() {
    const wasEditing = Boolean(formRecord)
    setFormRecord(undefined)
    const refreshed = await refresh()
    setNotice({ type: 'success', message: refreshed ? (wasEditing ? 'Attendance record updated.' : 'Attendance recorded.') : 'Attendance saved, but the list could not refresh. Retry to view the latest records.' })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setPending(true)
    try {
      await deleteAttendance(deleteTarget.id)
      setDeleteTarget(null)
      const refreshed = await refresh()
      setNotice({ type: 'success', message: refreshed ? 'Attendance record deleted.' : 'Record deleted, but the list could not refresh. Retry to view the latest records.' })
    } catch (deleteError) {
      setDeleteTarget(null)
      setNotice({ type: 'error', message: deleteError.message || 'Attendance record could not be deleted.' })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <ManagementPageHeader title="Attendance" description="Review and maintain class attendance records." actionLabel={canCreate ? 'Record attendance' : undefined} actionDisabled={loading || Boolean(error) || students.length === 0} onAction={() => { setNotice(null); setFormRecord(null) }} />
      <ManagementNotice notice={notice} />
      <AttendanceAnalytics records={analyticsRecords} semesterLabel={filters.semester ? `Semester ${filters.semester}` : 'All semesters'} scope="admin" studentNames={studentNames} loading={loading} error={Boolean(error)} thresholdPercent={Number(threshold)} />
      {!loading && !error && <section className="low-attendance-panel" aria-label="Low attendance review">
        <div className="section-heading"><div><h2>Low attendance review</h2><p>Uses the current department, semester, student, subject and date filters; status filter is excluded from the percentage.</p></div>
          <label><span>Alert below</span><select value={threshold} onChange={(event) => setThreshold(event.target.value)}>{[60, 65, 70, 75, 80, 85, 90].map((value) => <option key={value} value={value}>{value}%</option>)}</select></label>
        </div>
        {lowAttendance.length === 0 ? <p className="attendance-view-state">No students with recorded entries are below {threshold}%.</p> : <ul className="low-attendance-list">{lowAttendance.map((student) => <li key={student.studentId}><span><strong>{studentNames.get(student.studentId) || student.studentId}</strong><small>{student.studentId} · {student.attended} attended of {student.total} entries</small></span><strong className="low-attendance-value">{student.percentage.toFixed(1)}%</strong></li>)}</ul>}
      </section>}
      {!loading && !error && <section className="attendance-summary" aria-label="Attendance totals">
        {['Present', 'Absent', 'Late'].map((status) => <article className={`attendance-total attendance-${status.toLowerCase()}`} key={status}><span>{status}</span><strong>{statusTotals[status]}</strong><small>of {visibleRecords.length} matching entries</small></article>)}
        <p>Per-student percentages count Present and Late as attended, divided by that student's total recorded attendance entries.</p>
      </section>}
      <section className="management-panel" aria-label="Attendance records">
        <div className="management-filters">
          <label><span>Department</span><select value={filters.department} onChange={(event) => setFilters({ ...filters, department: event.target.value })}><option value="">All departments in scope</option>{departmentOptions.map((item) => <option key={item.code} value={item.code}>{item.name}{item.legacy ? ' (legacy)' : ''}</option>)}</select></label>
          <label><span>Semester</span><select value={filters.semester} onChange={(event) => setFilters({ ...filters, semester: event.target.value })}><option value="">All semesters</option>{semesters.map((value) => <option key={value} value={value}>Semester {value}</option>)}</select></label>
          <label><span>Student</span><select value={filters.studentId} onChange={(event) => setFilters({ ...filters, studentId: event.target.value })}><option value="">All students</option>{students.map((student) => <option value={student.studentId} key={student.studentId}>{student.fullName}</option>)}</select></label>
          <label><span>Subject</span><input value={filters.subject} onChange={(event) => setFilters({ ...filters, subject: event.target.value })} placeholder="Filter subject" /></label>
          <label><span>Date</span><input type="date" value={filters.date} onChange={(event) => setFilters({ ...filters, date: event.target.value })} /></label>
          <label><span>Status</span><select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        </div>
        <RecordLoadState loading={loading} error={error} onRetry={retry}>
          <p className="management-result-count" aria-live="polite">Showing {visibleRecords.length} of {records.length} records</p>
          <RecordTable records={visibleRecords} emptyTitle={records.length ? 'No matching records' : 'No attendance recorded yet'} emptyMessage={records.length ? 'Change the filters to see attendance entries.' : 'Record attendance to begin the register.'} columns={[
            { key: 'studentId', label: 'Student', render: (record) => <><strong>{studentNames.get(record.studentId) || 'Student unavailable'}</strong><small>{record.studentId}</small></> },
            { key: 'subject', label: 'Subject' },
            { key: 'date', label: 'Date', render: (record) => formatDate(record.date) },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge status={record.status} /> },
            { key: 'percentage', label: 'Student attendance', render: (record) => {
              const summary = studentAttendance.get(record.studentId)
              const name = studentNames.get(record.studentId) || record.studentId
              return summary?.total ? <ProgressBar label={`${name} attendance`} value={(summary.attended / summary.total) * 100} detail={`${summary.attended} attended (Present or Late) / ${summary.total} recorded`} tone="teal" /> : '—'
            } },
          ]} getActions={(record) => [
            ...(canEdit ? [{ label: 'Edit', onClick: () => { setNotice(null); setFormRecord(record) } }] : []),
            ...(canDelete ? [{ label: 'Delete', danger: true, onClick: () => setDeleteTarget(record) }] : []),
          ]} />
        </RecordLoadState>
      </section>

      {formRecord !== undefined && (formRecord ? canEdit : canCreate) && <RecordForm title={formRecord ? 'Edit attendance' : 'Record attendance'} description="Select a student and enter the attendance for one subject and date." fields={fields} initialValues={formRecord || { status: 'Present' }} validate={validate} onSubmit={save} onSaved={saved} onClose={() => setFormRecord(undefined)} />}
      {deleteTarget && <DeleteConfirmation title="Delete attendance record?" message={`Delete ${studentNames.get(deleteTarget.studentId) || deleteTarget.studentId}'s ${deleteTarget.subject} attendance for ${formatDate(deleteTarget.date)}?`} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)} pending={pending} />}
    </>
  )
}
