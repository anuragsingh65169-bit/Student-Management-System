import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { getDepartmentName } from '../../../shared/departmentCatalog.mjs'
import StatusBadge from '../components/admin/StatusBadge.jsx'
import AttendanceAnalytics from '../components/visualizations/AttendanceAnalytics.jsx'
import BarChart from '../components/visualizations/BarChart.jsx'
import ProgressBar from '../components/visualizations/ProgressBar.jsx'
import { getStudentAttendance } from '../services/attendanceService.js'
import { getStudentFees } from '../services/feeService.js'
import { getStudentGrades } from '../services/gradeService.js'
import { createStudentLeaveRequest, getStudentLeaveRequests } from '../services/leaveRequestService.js'
import { getStudent, updateMyContactDetails } from '../services/studentService.js'
import { formatCurrency, formatDate, formatDateTime, isValidDate } from '../utils/formatters.js'
import { isAttendedAttendance } from '../utils/attendanceAnalytics.js'
import { getGradeScore } from '../utils/recordMetrics.js'

const emptyResources = () => Object.fromEntries(['attendance', 'grades', 'fees', 'leaveRequests'].map((key) => [key, { status: 'loading', records: [], error: '' }]))

function ResourceState({ resource, onRetry, emptyTitle, emptyMessage, children }) {
  if (resource.status === 'loading') return <p className="student-data-state" role="status">Loading records…</p>
  if (resource.status === 'error') {
    return <div className="student-data-error" role="alert"><p>{resource.error}</p><button className="button button-outline" type="button" onClick={onRetry}>Retry</button></div>
  }
  if (!resource.records.length) return <div className="student-data-empty"><h3>{emptyTitle}</h3><p>{emptyMessage}</p></div>
  return children
}

function StudentTable({ columns, records, rowKey }) {
  return (
    <div className="student-portal-table-scroll">
      <table className="student-portal-table">
        <thead><tr>{columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
        <tbody>{records.map((record) => <tr key={rowKey(record)}>{columns.map((column) => <td className={column.numeric ? 'numeric-cell' : undefined} key={column.key}>{column.render ? column.render(record) : record[column.key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function buildRecentActivities({ attendance, grades, leaveRequests }) {
  return [
    ...attendance.map((record) => ({
      key: `attendance-${record.id}`, date: record.date, type: 'Attendance',
      title: `${record.subject || 'Class'} attendance recorded`, detail: record.status,
    })),
    ...grades.map((record) => {
      const score = getGradeScore(record)
      return {
        key: `grade-${record.id}`, date: record.assessmentDate, type: 'Result',
        title: `${record.subject || 'Subject'} · ${record.assessment || 'Assessment'}`,
        detail: score ? `${score.marks} / ${score.maximum} (${score.percentage.toFixed(1)}%)` : 'Marks unavailable',
      }
    }),
    ...leaveRequests.map((record) => ({
      key: `leave-${record.id}`, date: record.submittedAt, type: 'Leave request',
      title: `${formatDate(record.startDate)} to ${formatDate(record.endDate)}`, detail: record.status,
    })),
  ].filter((activity) => activity.date).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6)
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const studentId = user.studentId
  const [profileState, setProfileState] = useState({ status: 'loading', student: null, error: null })
  const [resources, setResources] = useState(emptyResources)
  const [reloadKey, setReloadKey] = useState(0)
  const [attendanceFilters, setAttendanceFilters] = useState({ subject: '', date: '' })
  const [leaveValues, setLeaveValues] = useState({ startDate: '', endDate: '', reason: '' })
  const [leaveErrors, setLeaveErrors] = useState({})
  const [leaveError, setLeaveError] = useState('')
  const [leaveNotice, setLeaveNotice] = useState(null)
  const [submittingLeave, setSubmittingLeave] = useState(false)
  const [profileDraft, setProfileDraft] = useState({ email: '', phoneNumber: '' })
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileNotice, setProfileNotice] = useState('')
  const [profileError, setProfileError] = useState('')

  useEffect(() => {
    let active = true
    setProfileState({ status: 'loading', student: null, error: null })
    setResources(emptyResources())

    async function loadPortal() {
      if (!studentId) {
        setProfileState({ status: 'error', student: null, error: new Error('This demo session is not linked to a student record.') })
        return
      }

      try {
        const student = await getStudent(studentId)
        if (!student) throw new Error('The student service returned an unexpected profile response.')
        if (!active) return
        setProfileState({ status: 'ready', student, error: null })
        setProfileDraft({ email: student.email || '', phoneNumber: student.phoneNumber || '' })
      } catch (error) {
        if (active) setProfileState({ status: 'error', student: null, error })
        return
      }

      const requests = [
        ['attendance', getStudentAttendance],
        ['grades', getStudentGrades],
        ['fees', getStudentFees],
        ['leaveRequests', getStudentLeaveRequests],
      ]
      const results = await Promise.allSettled(requests.map(([, load]) => load(studentId)))
      if (!active) return
      const next = {}
      results.forEach((result, index) => {
        const key = requests[index][0]
        next[key] = result.status === 'fulfilled' && Array.isArray(result.value)
          ? { status: 'ready', records: result.value, error: '' }
          : { status: 'error', records: [], error: result.status === 'rejected' ? (result.reason.message || 'Records could not be loaded.') : 'The service returned an unexpected response.' }
      })
      setResources(next)
    }

    loadPortal()
    return () => { active = false }
  }, [studentId, reloadKey])

  const retryResource = useCallback(async (key, load) => {
    setResources((current) => ({ ...current, [key]: { status: 'loading', records: [], error: '' } }))
    try {
      const records = await load(studentId)
      if (!Array.isArray(records)) throw new Error('The service returned an unexpected response.')
      setResources((current) => ({ ...current, [key]: { status: 'ready', records, error: '' } }))
      return true
    } catch (error) {
      setResources((current) => ({ ...current, [key]: { status: 'error', records: [], error: error.message || 'Records could not be loaded.' } }))
      return false
    }
  }, [studentId])

  const attendance = resources.attendance.records
  const filteredAttendance = useMemo(() => attendance.filter((record) =>
    (!attendanceFilters.subject || String(record.subject ?? '').toLowerCase().includes(attendanceFilters.subject.trim().toLowerCase()))
    && (!attendanceFilters.date || record.date === attendanceFilters.date),
  ), [attendance, attendanceFilters])
  const recentGrades = useMemo(() => [...resources.grades.records].sort((a, b) => String(b.assessmentDate ?? '').localeCompare(String(a.assessmentDate ?? ''))), [resources.grades.records])
  const recentActivities = useMemo(() => buildRecentActivities({
    attendance: resources.attendance.records,
    grades: resources.grades.records,
    leaveRequests: resources.leaveRequests.records,
  }), [resources.attendance.records, resources.grades.records, resources.leaveRequests.records])
  const feeRecords = resources.fees.records
  const validFeeAmounts = feeRecords.every((fee) => typeof fee.totalAmount === 'number' && Number.isFinite(fee.totalAmount) && fee.totalAmount >= 0
    && typeof fee.paidAmount === 'number' && Number.isFinite(fee.paidAmount) && fee.paidAmount >= 0 && fee.paidAmount <= fee.totalAmount
    && typeof fee.balance === 'number' && Number.isFinite(fee.balance) && fee.balance >= 0)
  const feeTotals = feeRecords.length && validFeeAmounts ? feeRecords.reduce((totals, fee) => ({
    total: totals.total + fee.totalAmount,
    paid: totals.paid + fee.paidAmount,
    pending: totals.pending + fee.balance,
  }), { total: 0, paid: 0, pending: 0 }) : null
  const leaveRecords = useMemo(() => [...resources.leaveRequests.records].sort((a, b) => String(b.submittedAt ?? '').localeCompare(String(a.submittedAt ?? ''))), [resources.leaveRequests.records])
  const pendingLeaveCount = leaveRecords.filter((request) => request.status === 'Pending').length
  const resolvedLeaveCount = leaveRecords.filter((request) => request.status === 'Approved' || request.status === 'Rejected').length
  const gradeScores = recentGrades.map(getGradeScore).filter(Boolean)
  const gradeTotals = gradeScores.reduce((totals, score) => ({ marks: totals.marks + score.marks, maximum: totals.maximum + score.maximum }), { marks: 0, maximum: 0 })
  const academicAverage = gradeTotals.maximum ? (gradeTotals.marks / gradeTotals.maximum) * 100 : null
  const subjectResults = [...recentGrades.reduce((subjects, record) => {
    const score = getGradeScore(record)
    if (!score) return subjects
    const name = String(record.subject || '').trim() || 'Subject not specified'
    const result = subjects.get(name) || { marks: 0, maximum: 0 }
    result.marks += score.marks
    result.maximum += score.maximum
    subjects.set(name, result)
    return subjects
  }, new Map())].map(([label, result]) => ({ label, value: (result.marks / result.maximum) * 100, tone: 'bar-indigo' }))
  const semesterResults = academicAverage === null ? [] : [{ label: `Semester ${profileState.student.semester}`, value: academicAverage, tone: 'bar-teal' }]

  function changeLeaveField(field, value) {
    setLeaveValues((current) => ({ ...current, [field]: value }))
    setLeaveErrors((current) => ({ ...current, [field]: undefined }))
    setLeaveError('')
    setLeaveNotice(null)
  }

  async function submitLeaveRequest(event) {
    event.preventDefault()
    const errors = {}
    for (const field of ['startDate', 'endDate', 'reason']) {
      if (!leaveValues[field].trim()) errors[field] = 'This field is required.'
    }
    if (leaveValues.startDate && !isValidDate(leaveValues.startDate)) errors.startDate = 'Choose a valid start date.'
    if (leaveValues.endDate && !isValidDate(leaveValues.endDate)) errors.endDate = 'Choose a valid end date.'
    if (isValidDate(leaveValues.startDate) && isValidDate(leaveValues.endDate) && leaveValues.endDate < leaveValues.startDate) errors.endDate = 'End date must be on or after the start date.'
    if (leaveValues.reason.trim().length > 1000) errors.reason = 'Reason must be 1,000 characters or fewer.'
    setLeaveErrors(errors)
    setLeaveError(Object.keys(errors).length ? 'Please correct the highlighted fields.' : '')
    setLeaveNotice(null)
    if (Object.keys(errors).length) return
    if (!studentId) {
      setLeaveError('This demo session is not linked to a student record.')
      return
    }

    setSubmittingLeave(true)
    try {
      await createStudentLeaveRequest(studentId, leaveValues)
      setLeaveValues({ startDate: '', endDate: '', reason: '' })
      const refreshed = await retryResource('leaveRequests', getStudentLeaveRequests)
      setLeaveNotice({ type: 'success', message: refreshed ? 'Leave request submitted with Pending status.' : 'Leave request was submitted, but your request list could not refresh. Retry the list above.' })
    } catch (error) {
      setLeaveError(error.message || 'The leave request could not be submitted.')
      setLeaveErrors(error.fields || {})
    } finally {
      setSubmittingLeave(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault(); setProfileError(''); setProfileNotice('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileDraft.email.trim())) { setProfileError('Enter a valid email address.'); return }
    const digits = (profileDraft.phoneNumber.match(/\d/g) || []).length
    if (!/^[\d+().\s-]{7,20}$/.test(profileDraft.phoneNumber.trim()) || digits < 7 || digits > 15) { setProfileError('Enter a valid phone number.'); return }
    setProfileSaving(true)
    try {
      const updated = await updateMyContactDetails({ email: profileDraft.email.trim(), phoneNumber: profileDraft.phoneNumber.trim() })
      setProfileState((current) => ({ ...current, student: updated }))
      setProfileNotice('Contact details updated.')
    } catch (error) { setProfileError(error.message || 'Contact details could not be saved.') }
    finally { setProfileSaving(false) }
  }

  if (profileState.status === 'loading') {
    return <main className="student-content"><p className="student-data-state" role="status">Loading your student profile…</p></main>
  }

  if (profileState.status === 'error') {
    const profileMissing = profileState.error?.status === 404
    return (
      <main className="student-content">
        <section className="student-profile-error" role="alert">
          <p className="eyebrow">PROFILE UNAVAILABLE</p>
          <h1>{profileMissing ? 'Student record not found' : 'Your profile could not be loaded'}</h1>
          <p>{profileMissing ? `The demo student account is linked to ${studentId}, but that record is not present in the backend.` : profileState.error?.message || 'The student service could not load your profile.'}</p>
          <div className="student-error-actions"><button className="button button-primary" type="button" onClick={() => setReloadKey((key) => key + 1)}>Retry</button><Link className="button button-outline" to="/">Return to portal selection</Link></div>
        </section>
      </main>
    )
  }

  const student = profileState.student
  const attendanceCount = attendance.length
  const attendedCount = attendance.filter(isAttendedAttendance).length
  const attendancePercentage = resources.attendance.status === 'loading'
    ? 'Loading…'
    : resources.attendance.status === 'error' ? 'Unavailable'
      : attendanceCount ? `${((attendedCount / attendanceCount) * 100).toFixed(1)}%` : 'No entries'
  const feeSummary = resources.fees.status === 'error'
    ? 'Unavailable'
    : resources.fees.status === 'loading'
      ? 'Loading…'
    : !feeRecords.length
      ? 'No fee records'
      : feeTotals
        ? formatCurrency(feeTotals.pending)
        : 'Unavailable'

  return (
    <main className="student-content">
      <section className="student-dashboard-intro" id="dashboard">
        <p className="eyebrow">ACADEMIC OVERVIEW</p>
        <h1>Welcome, {student.fullName || user.displayName}</h1>
        <p className="intro">{student.studentId} · {getDepartmentName(student.department)} · Semester {student.semester}</p>
      </section>

      <section className="student-overview-grid" aria-label="Your academic summary">
        <article className="student-overview-panel"><h2>Attendance</h2><p>{attendancePercentage}</p><span>{attendanceCount ? `${attendedCount} attended (Present or Late) of ${attendanceCount} recorded entries.` : 'Present and Late entries divided by all recorded entries.'}</span>{resources.attendance.status === 'ready' && attendanceCount > 0 && <ProgressBar label="Attendance attended rate" value={(attendedCount / attendanceCount) * 100} tone="teal" />}</article>
        <article className="student-overview-panel"><h2>Academic performance</h2><p>{resources.grades.status === 'error' ? 'Unavailable' : resources.grades.status === 'loading' ? 'Loading…' : academicAverage === null ? 'No results' : `${academicAverage.toFixed(1)}%`}</p><span>{resources.grades.status === 'ready' ? `${gradeScores.length} valid assessments · weighted marks average.` : 'Weighted marks from published assessment records.'}</span></article>
        <article className="student-overview-panel"><h2>Outstanding Fees</h2><p>{feeSummary}</p><span>Sum of outstanding balances returned by the fee service.</span></article>
        <article className="student-overview-panel"><h2>Leave Requests</h2><p>{resources.leaveRequests.status === 'error' ? 'Unavailable' : resources.leaveRequests.status === 'loading' ? 'Loading…' : leaveRecords.length ? `${pendingLeaveCount} pending` : 'No requests'}</p><span>{leaveRecords.length ? `${resolvedLeaveCount} reviewed.` : 'Submitted requests will appear here.'}</span></article>
      </section>

      <section className="student-section student-recent-section" aria-labelledby="student-recent-title">
        <div className="student-section-heading"><div><p className="eyebrow">RECENT RECORDS</p><h2 id="student-recent-title">Recent activity</h2><p className="student-section-description">Recent attendance, assessment and leave entries returned for your account.</p></div></div>
        {['attendance', 'grades', 'leaveRequests'].some((key) => resources[key].status === 'loading') ? <p className="student-data-state" role="status">Loading recent activity…</p>
          : ['attendance', 'grades', 'leaveRequests'].every((key) => resources[key].status === 'error') ? <div className="student-data-error" role="alert"><p>Recent activity could not be loaded.</p></div>
            : recentActivities.length === 0 ? <div className="student-data-empty"><h3>No recent activity</h3><p>New attendance, assessment and leave records will appear here when available.{['attendance', 'grades', 'leaveRequests'].some((key) => resources[key].status === 'error') ? ' Some activity sources could not be loaded.' : ''}</p></div>
              : <ul className="student-activity-list">{recentActivities.map((activity) => <li key={activity.key}><div><span className="student-activity-type">{activity.type}</span><strong>{activity.title}</strong><small>{activity.detail}</small></div><time dateTime={activity.date}>{formatDate(activity.date)}</time></li>)}</ul>}
      </section>

      <section className="student-section" id="profile" aria-labelledby="student-profile-title">
        <div className="student-section-heading"><div><p className="eyebrow">PERSONAL INFORMATION</p><h2 id="student-profile-title">Student Profile</h2></div></div>
        <dl className="student-profile-grid">
          <div><dt>Student ID</dt><dd>{student.studentId}</dd></div><div><dt>Full name</dt><dd>{student.fullName}</dd></div>
          <div><dt>Department</dt><dd>{getDepartmentName(student.department)}</dd></div><div><dt>Program</dt><dd>{student.program}</dd></div>
          <div><dt>Semester</dt><dd>{student.semester}</dd></div><div><dt>Enrollment date</dt><dd>{formatDate(student.enrollmentDate)}</dd></div>
          <div><dt>Status</dt><dd><StatusBadge status={student.status} /></dd></div>
        </dl>
        <form className="student-contact-form" onSubmit={saveProfile}><label className="record-field"><span>Email address</span><input type="email" required value={profileDraft.email} onChange={(event) => setProfileDraft((current) => ({ ...current, email: event.target.value }))} disabled={profileSaving} /></label><label className="record-field"><span>Phone number</span><input type="tel" required value={profileDraft.phoneNumber} onChange={(event) => setProfileDraft((current) => ({ ...current, phoneNumber: event.target.value }))} disabled={profileSaving} /></label><button className="button button-primary" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Update contact details'}</button>{profileNotice && <span role="status" className="profile-inline-success">{profileNotice}</span>}{profileError && <span role="alert" className="field-error">{profileError}</span>}</form>
      </section>

      <section className="student-section" id="attendance" aria-labelledby="student-attendance-title">
        <div className="student-section-heading"><div><p className="eyebrow">MY RECORDS</p><h2 id="student-attendance-title">Attendance</h2><p className="student-section-description">Attendance percentage is Present and Late entries divided by all attendance entries returned for your student record.</p></div></div>
        <div className="student-attendance-analytics"><AttendanceAnalytics records={attendance} semesterLabel={Number.isInteger(student.semester) && student.semester > 0 ? `Semester ${student.semester}` : 'Semester unavailable'} scope="student" loading={resources.attendance.status === 'loading'} error={resources.attendance.status === 'error'} /></div>
        <div className="student-table-filters">
          <label><span>Subject</span><input value={attendanceFilters.subject} onChange={(event) => setAttendanceFilters((current) => ({ ...current, subject: event.target.value }))} placeholder="Filter subject" /></label>
          <label><span>Date</span><input type="date" value={attendanceFilters.date} onChange={(event) => setAttendanceFilters((current) => ({ ...current, date: event.target.value }))} /></label>
        </div>
        <ResourceState resource={resources.attendance} onRetry={() => retryResource('attendance', getStudentAttendance)} emptyTitle="No attendance records" emptyMessage="Attendance entries for your classes will appear here when they are recorded.">
          {filteredAttendance.length ? <StudentTable records={filteredAttendance} rowKey={(record) => record.id} columns={[
            { key: 'subject', label: 'Subject' },
            { key: 'date', label: 'Date', render: (record) => formatDate(record.date) },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge status={record.status} /> },
          ]} /> : <div className="student-data-empty"><h3>No attendance matches these filters</h3><p>Clear the subject or date filters to see your other entries.</p></div>}
        </ResourceState>
      </section>

      <section className="student-section" id="grades" aria-labelledby="student-grades-title">
        <div className="student-section-heading"><div><p className="eyebrow">MY RECORDS</p><h2 id="student-grades-title">Results</h2><p className="student-section-description">Numeric assessment results from your student record. The current grade data does not include letter-grade bands.</p></div></div>
        <ResourceState resource={resources.grades} onRetry={() => retryResource('grades', getStudentGrades)} emptyTitle="No grades recorded" emptyMessage="Assessment results will appear here when they are published.">
          <div className="student-result-summary">
            <article className="student-result-average"><span>Weighted academic performance</span><strong>{academicAverage === null ? 'Unavailable' : `${academicAverage.toFixed(1)}%`}</strong><small>{gradeScores.length} valid assessment records · total marks divided by total maximum marks.</small></article>
            <BarChart title="Subject-wise results" description="Weighted marks from the available assessment records." items={subjectResults} emptyMessage="No valid marks are available for subject summaries." formatValue={(value) => `${value.toFixed(1)}%`} />
            <BarChart title="Semester-wise result" description={`Results grouped by the semester on your current student profile (Semester ${student.semester}). The grade API does not store a separate semester per assessment.`} items={semesterResults} emptyMessage="No semester-linked results are available." formatValue={(value) => `${value.toFixed(1)}%`} />
          </div>
          <StudentTable records={recentGrades} rowKey={(record) => record.id} columns={[
            { key: 'subject', label: 'Subject' },
            { key: 'assessment', label: 'Assessment' },
            { key: 'marks', label: 'Marks', numeric: true, render: (record) => { const score = getGradeScore(record); return score ? `${score.marks} / ${score.maximum}` : '—' } },
            { key: 'percentage', label: 'Result', render: (record) => { const score = getGradeScore(record); return score ? <ProgressBar label={`${record.subject} result`} value={score.percentage} /> : <span className="missing-grade">Marks unavailable</span> } },
            { key: 'assessmentDate', label: 'Assessment date', render: (record) => formatDate(record.assessmentDate) },
          ]} />
        </ResourceState>
      </section>

      <section className="student-section" id="fees" aria-labelledby="student-fees-title">
        <div className="student-section-heading"><div><p className="eyebrow">MY RECORDS</p><h2 id="student-fees-title">Fees</h2><p className="student-section-description">Demo fee information only. No online payments are accepted or processed.</p></div></div>
        {resources.fees.status === 'ready' && feeRecords.length > 0 && <div className="student-fee-summary" aria-label="Fee totals">
          {[["Total fees", feeTotals?.total], ["Amount paid", feeTotals?.paid], ["Pending amount", feeTotals?.pending]].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value === undefined ? 'Unavailable' : formatCurrency(value)}</strong></article>)}
        </div>}
        <ResourceState resource={resources.fees} onRetry={() => retryResource('fees', getStudentFees)} emptyTitle="No fee records" emptyMessage="Fee records for your student account will appear here when they are available.">
          <StudentTable records={feeRecords} rowKey={(record) => record.id} columns={[
            { key: 'academicYear', label: 'Academic year' },
            { key: 'totalAmount', label: 'Total fees', numeric: true, render: (record) => formatCurrency(record.totalAmount) },
            { key: 'paidAmount', label: 'Amount paid', numeric: true, render: (record) => formatCurrency(record.paidAmount) },
            { key: 'balance', label: 'Outstanding balance', numeric: true, render: (record) => formatCurrency(record.balance) },
            { key: 'progress', label: 'Payment progress', render: (record) => typeof record.totalAmount === 'number' && Number.isFinite(record.totalAmount) && record.totalAmount > 0 && typeof record.paidAmount === 'number' && Number.isFinite(record.paidAmount) && record.paidAmount >= 0 && record.paidAmount <= record.totalAmount
              ? <ProgressBar label={`${record.academicYear} payment progress`} value={(record.paidAmount / record.totalAmount) * 100} detail={`${formatCurrency(record.paidAmount)} of ${formatCurrency(record.totalAmount)}`} tone="teal" />
              : <span className="missing-grade">Unavailable</span> },
            { key: 'dueDate', label: 'Due date', render: (record) => formatDate(record.dueDate) },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge status={record.status} /> },
          ]} />
        </ResourceState>
      </section>

      <section className="student-section" id="leave-requests" aria-labelledby="student-leave-title">
        <div className="student-section-heading"><div><p className="eyebrow">MY REQUESTS</p><h2 id="student-leave-title">Leave Requests</h2><p className="student-section-description">Track your request status and any staff review comments.</p></div></div>
        <ResourceState resource={resources.leaveRequests} onRetry={() => retryResource('leaveRequests', getStudentLeaveRequests)} emptyTitle="No leave requests yet" emptyMessage="Requests you submit will appear here with their current status.">
          <StudentTable records={leaveRecords} rowKey={(record) => record.id} columns={[
            { key: 'dates', label: 'Dates', render: (record) => <>{formatDate(record.startDate)}<small>to {formatDate(record.endDate)}</small></> },
            { key: 'reason', label: 'Reason' },
            { key: 'submittedAt', label: 'Submitted', render: (record) => formatDateTime(record.submittedAt) },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge status={record.status} /> },
            { key: 'reviewComment', label: 'Review comment', render: (record) => record.reviewComment || '—' },
          ]} />
        </ResourceState>

        <div className="leave-submission-panel">
          <h3>Submit a leave request</h3>
          <p>New requests are sent to staff with Pending status.</p>
          {leaveNotice && <p className="student-notice notice-success" role="status">{leaveNotice.message}</p>}
          {leaveError && <p className="form-error" role="alert">{leaveError}</p>}
          <form className="student-leave-form" onSubmit={submitLeaveRequest} noValidate>
            <label className={`record-field${leaveErrors.startDate ? ' has-error' : ''}`}>
              <span>Start date <span className="required-mark" aria-hidden="true">*</span></span>
              <input type="date" value={leaveValues.startDate} onChange={(event) => changeLeaveField('startDate', event.target.value)} disabled={submittingLeave} aria-invalid={Boolean(leaveErrors.startDate)} />
              {leaveErrors.startDate && <span className="field-error">{leaveErrors.startDate}</span>}
            </label>
            <label className={`record-field${leaveErrors.endDate ? ' has-error' : ''}`}>
              <span>End date <span className="required-mark" aria-hidden="true">*</span></span>
              <input type="date" value={leaveValues.endDate} onChange={(event) => changeLeaveField('endDate', event.target.value)} disabled={submittingLeave} aria-invalid={Boolean(leaveErrors.endDate)} />
              {leaveErrors.endDate && <span className="field-error">{leaveErrors.endDate}</span>}
            </label>
            <label className={`record-field leave-reason-field${leaveErrors.reason ? ' has-error' : ''}`}>
              <span>Reason <span className="required-mark" aria-hidden="true">*</span></span>
              <textarea value={leaveValues.reason} rows={3} maxLength={1000} onChange={(event) => changeLeaveField('reason', event.target.value)} disabled={submittingLeave} aria-invalid={Boolean(leaveErrors.reason)} />
              {leaveErrors.reason && <span className="field-error">{leaveErrors.reason}</span>}
            </label>
            <button className="button button-primary" type="submit" disabled={submittingLeave || profileState.status !== 'ready'}>{submittingLeave ? 'Submitting…' : 'Submit request'}</button>
          </form>
        </div>
      </section>
    </main>
  )
}
