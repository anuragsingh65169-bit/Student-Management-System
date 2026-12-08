import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import BarChart from '../components/visualizations/BarChart.jsx'
import useRoleDashboardData from '../hooks/useRoleDashboardData.js'
import { ATTENDANCE_THRESHOLD_PERCENT, isAttendedAttendance } from '../utils/attendanceAnalytics.js'
import { calculateAttendanceSubjects, calculateDashboardOverview, calculateGradeSubjects } from '../utils/roleDashboardAnalytics.js'
import { getGradeScore } from '../utils/recordMetrics.js'
import { getDepartmentName, INITIAL_DEPARTMENTS, DEPARTMENTS } from '../../../shared/departmentCatalog.mjs'
import { useParams } from 'react-router-dom'
import { reviewDeanApproval } from '../services/deanApprovalService.js'

const deanTitles = {
  dashboard: ['College Overview', 'Dean Dashboard'], departments: ['Department Directory', 'All Departments'],
  hods: ['Department Leadership', 'HOD Management / Overview'], students: ['Student Records', 'College-wide Student Records'],
  attendance: ['Attendance', 'College-wide Attendance Overview'], academics: ['Academics', 'College-wide Academic Performance'],
  notifications: ['Pending Actions', 'Notifications / Pending Actions'],
}
const hodTitles = {
  dashboard: ['Department Overview', 'HOD Dashboard'], students: ['Department Records', 'Department Students'],
  profiles: ['Student Records', 'Student Profiles'], attendance: ['Attendance', 'Department Attendance'],
  academics: ['Academic Summary', 'Academic Performance'], results: ['Assessment Records', 'Results & Grades'],
  activity: ['Recent Records', 'Department Activity'],
}
const pageSize = 8
const percent = (value) => value === null || value === undefined || !Number.isFinite(value) ? 'No data' : `${value.toFixed(1)}%`
const sortRecent = (records, key) => [...records].sort((a, b) => String(b[key] || '').localeCompare(String(a[key] || '')))

function Heading({ eyebrow, title, description, refresh, department, error }) {
  return <>
    <div className="role-dashboard-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="intro">{description}</p></div><div className="role-dashboard-actions">{department && <span className="demo-badge">{department}</span>}<span className="demo-badge">{department ? 'DEPARTMENT SCOPE' : 'COLLEGE SCOPE'}</span><button className="button button-outline" type="button" onClick={refresh}>Refresh</button></div></div>
    {error && <p className="role-scope-notice" role="alert">Some records could not be loaded. Retry to refresh the page data.</p>}
  </>
}

function Metric({ label, value, note, tone = 'navy' }) {
  return <article className={`role-overview-card role-overview-${tone}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function DataTable({ columns, rows, empty, loading, error, footer }) {
  if (loading) return <p className="role-table-state" role="status">Loading records…</p>
  if (error) return <p className="role-table-state" role="alert">{error}</p>
  if (!rows.length) return <p className="role-table-state">{empty}</p>
  return <><div className="role-table-scroll"><table className="role-report-table role-detail-table"><thead><tr>{columns.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id || row.studentId || `${row.type}-${index}`}>{columns.map(([key]) => <td key={key}>{row[key] ?? '—'}</td>)}</tr>)}</tbody></table></div>{footer}</>
}

function useTableControls(rows, fields) {
  const [query, setQuery] = useState('')
  const [semester, setSemester] = useState('')
  const [subject, setSubject] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const semesters = [...new Set(rows.map((row) => String(row.semester || '')).filter(Boolean))].sort((a, b) => Number(a) - Number(b))
  const subjects = [...new Set(rows.map((row) => row.subject).filter(Boolean))].sort()
  const statuses = [...new Set(rows.map((row) => row.status).filter(Boolean))].sort()
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return rows.filter((row) => (!term || fields.some((field) => String(row[field] || '').toLowerCase().includes(term)))
      && (!semester || String(row.semester) === semester) && (!subject || row.subject === subject) && (!status || row.status === status))
  }, [rows, query, semester, subject, status, fields])
  useEffect(() => setPage(1), [query, semester, subject, status])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)
  const controls = <div className="role-filter-row role-filter-expanded">
    <label><span>Search</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search visible records" /></label>
    {semesters.length > 0 && <label><span>Semester</span><select value={semester} onChange={(event) => setSemester(event.target.value)}><option value="">All semesters</option>{semesters.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>}
    {subjects.length > 0 && <label><span>Subject</span><select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="">All subjects</option>{subjects.map((value) => <option key={value}>{value}</option>)}</select></label>}
    {statuses.length > 0 && <label><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label>}
  </div>
  const pagination = filtered.length > 0 ? <div className="role-pagination"><span>Showing {Math.min((page - 1) * pageSize + 1, filtered.length)}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} filtered records ({rows.length} total in scope)</span><div><button className="button button-outline" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pageCount}</span><button className="button button-outline" type="button" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</button></div></div> : null
  return { controls, pagination, rows: visible, total: filtered.length }
}

function Overview({ role, user, resources }) {
  const students = resources.students.records
  const attendance = resources.attendance.records
  const grades = resources.grades.records
  const summary = calculateDashboardOverview(students, attendance, grades)
  if (role === 'dean') {
    const pending = resources.approvals.records.filter((item) => item.status === 'Pending').length
    return <>
      <div className="role-overview-grid">
        <Metric label="Total Students" value={resources.students.status === 'loading' ? 'Loading…' : resources.students.status === 'error' ? 'Unavailable' : students.length} note="All student records returned by the API." />
        <Metric label="Departments" value={INITIAL_DEPARTMENTS.length} note="Initial catalogue departments; legacy EE is reported separately." tone="indigo" />
        <Metric label="Overall Attendance" value={resources.attendance.status === 'loading' ? 'Loading…' : resources.attendance.status === 'error' ? 'Unavailable' : percent(summary.attendancePercentage)} note={`${summary.attendanceCount} valid recorded entries; Present and Late count as attended.`} tone="teal" />
        <Metric label="Academic Performance" value={resources.grades.status === 'loading' ? 'Loading…' : resources.grades.status === 'error' ? 'Unavailable' : percent(summary.academic.percentage)} note={`Weighted marks across ${summary.academic.count} valid assessments.`} tone="amber" />
      </div>
      <section className="role-report-section role-alert-section"><div className="section-heading"><div><h2>Pending actions</h2><p>Current requests requiring Dean review. No requests are pre-seeded.</p></div><strong>{resources.approvals.status === 'loading' ? 'Loading…' : resources.approvals.status === 'error' ? 'Unavailable' : pending}</strong></div>{resources.approvals.status === 'error' ? <p className="role-table-state" role="alert">{resources.approvals.error}</p> : <p className="role-inline-empty">{pending ? `${pending} department policy exception request${pending === 1 ? '' : 's'} awaiting your decision.` : 'No Dean approval requests are pending.'}</p>}</section>
    </>
  }
  const low = students.map((student) => {
    const records = attendance.filter((row) => row.studentId === student.studentId && ['Present', 'Late', 'Absent'].includes(row.status))
    return { ...student, count: records.length, rate: records.length ? records.filter(isAttendedAttendance).length / records.length * 100 : null }
  }).filter((student) => student.rate !== null && student.rate < ATTENDANCE_THRESHOLD_PERCENT)
  return <>
    <div className="role-overview-grid">
      <Metric label="Department Students" value={resources.students.status === 'loading' ? 'Loading…' : resources.students.status === 'error' ? 'Unavailable' : students.length} note="All students in the authenticated department scope." />
      <Metric label="Department Attendance" value={resources.attendance.status === 'loading' ? 'Loading…' : resources.attendance.status === 'error' ? 'Unavailable' : percent(summary.attendancePercentage)} note={`${summary.attendanceCount} valid recorded entries.`} tone="teal" />
      <Metric label="Academic Performance" value={resources.grades.status === 'loading' ? 'Loading…' : resources.grades.status === 'error' ? 'Unavailable' : percent(summary.academic.percentage)} note={`Weighted marks across ${summary.academic.count} valid assessments.`} tone="indigo" />
      <Metric label="Low Attendance" value={resources.attendance.status === 'loading' ? 'Loading…' : resources.students.status === 'error' || resources.attendance.status === 'error' ? 'Unavailable' : low.length} note={`Below ${ATTENDANCE_THRESHOLD_PERCENT}% of recorded attendance.`} tone="amber" />
    </div>
    <section className="role-report-section role-alert-section"><div className="section-heading"><div><h2>Important alerts</h2><p>Based on current department attendance records.</p></div><span>{low.length} low attendance</span></div>{resources.attendance.status === 'loading' ? <p className="role-table-state">Loading attendance…</p> : resources.attendance.status === 'error' ? <p className="role-table-state" role="alert">{resources.attendance.error}</p> : low.length ? <ul className="role-record-list">{low.map((student) => <li key={student.studentId}><span><strong>{student.fullName}</strong><small>{student.studentId} · {student.count} recorded entries</small></span><span className="analytics-status analytics-below-threshold">{percent(student.rate)}</span></li>)}</ul> : <p className="role-inline-empty">No students with recorded attendance are below the configured threshold. Students without attendance rows are excluded.</p>}</section>
  </>
}

function DepartmentTable({ departments, refresh, loading, error }) {
  const fields = ['label', 'code']
  const table = useTableControls(departments, fields)
  return <section className="role-report-section"><div className="section-heading"><div><h2>Department distribution and comparison</h2><p>Only configured departments and departments represented by actual records are included.</p></div><span>{departments.length} departments</span></div>{table.controls}<DataTable columns={[
    ['label', 'Department'], ['students', 'Students'], ['attendancePercentage', 'Attendance'], ['attendanceCount', 'Recorded attendance'], ['gradePercentage', 'Academic performance'], ['gradeCount', 'Assessments'],
  ]} rows={table.rows.map((item) => ({ ...item, label: `${item.label} (${item.code})`, attendancePercentage: percent(item.attendancePercentage), gradePercentage: percent(item.grades.percentage), gradeCount: item.grades.count }))} empty="No department data is available." loading={loading} error={error} footer={table.pagination} /></section>
}

function DeanHods({ resources }) {
  const accounts = resources.hods.records
  return <section className="role-report-section"><div className="section-heading"><div><h2>Configured HOD accounts</h2><p>Account assignments returned by the backend. No HOD performance data is inferred.</p></div><span>{accounts.length} accounts</span></div><DataTable columns={[
    ['userId', 'User ID'], ['displayName', 'Name'], ['departmentName', 'Department'], ['role', 'Role'],
  ]} rows={accounts.map((item) => ({ ...item, departmentName: `${getDepartmentName(item.department)} (${item.department})`, role: 'HOD' }))} loading={resources.hods.status === 'loading'} error={resources.hods.error} empty="No HOD accounts are configured." /></section>
}

function StudentList({ students, resources }) {
  const controls = useTableControls(students, ['studentId', 'fullName', 'email', 'phoneNumber', 'department', 'program', 'status'])
  return <section className="role-report-section"><div className="section-heading"><div><h2>Student records</h2><p>Read-only profiles across the allowed role scope.</p></div><span>{controls.total} matching · {students.length} in scope</span></div>{controls.controls}<DataTable columns={[
    ['studentId', 'Student ID'], ['fullName', 'Name'], ['departmentName', 'Department'], ['program', 'Program'], ['semester', 'Semester'], ['status', 'Status'],
  ]} rows={controls.rows.map((student) => ({ ...student, departmentName: `${getDepartmentName(student.department)} (${student.department})` }))} loading={resources.students.status === 'loading'} error={resources.students.error} empty="No students match the current search or filters." footer={controls.pagination} /></section>
}

function StudentProfiles({ students, attendance, grades, resources }) {
  const [selectedId, setSelectedId] = useState('')
  const [query, setQuery] = useState('')
  const matches = students.filter((student) => !query || `${student.studentId} ${student.fullName}`.toLowerCase().includes(query.toLowerCase()))
  const selected = students.find((student) => student.studentId === selectedId) || matches[0] || null
  useEffect(() => { if (!selectedId && matches[0]) setSelectedId(matches[0].studentId) }, [matches, selectedId])
  const ownAttendance = selected ? attendance.filter((row) => row.studentId === selected.studentId) : []
  const ownGrades = selected ? grades.filter((row) => row.studentId === selected.studentId) : []
  return <section className="role-report-section"><div className="section-heading"><div><h2>Student profile lookup</h2><p>Profile details and linked academic records from the scoped APIs. Fee and leave information is not available to HOD.</p></div><span>{students.length} profiles</span></div><div className="role-filter-row"><label><span>Search students</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or student ID" /></label><label><span>Student profile</span><select value={selected?.studentId || ''} onChange={(event) => setSelectedId(event.target.value)}><option value="">Select a student</option>{matches.map((student) => <option key={student.studentId} value={student.studentId}>{student.fullName} · {student.studentId}</option>)}</select></label></div>{resources.students.status === 'loading' ? <p className="role-table-state">Loading profiles…</p> : resources.students.status === 'error' ? <p className="role-table-state" role="alert">{resources.students.error}</p> : !selected ? <p className="role-table-state">No students match this search.</p> : <>
    <dl className="role-profile-grid">{[['Name', selected.fullName], ['Student ID', selected.studentId], ['Email', selected.email], ['Phone', selected.phoneNumber], ['Department', `${getDepartmentName(selected.department)} (${selected.department})`], ['Program', selected.program], ['Semester', selected.semester], ['Enrollment date', selected.enrollmentDate], ['Status', selected.status]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
    <div className="role-record-grids role-profile-history"><div><h3>Attendance history</h3><DataTable columns={[
      ['date', 'Date'], ['subject', 'Subject'], ['status', 'Status'],
    ]} rows={sortRecent(ownAttendance, 'date')} loading={resources.attendance.status === 'loading'} error={resources.attendance.error} empty="No attendance records for this student." /></div><div><h3>Results and grades</h3><DataTable columns={[
      ['assessmentDate', 'Date'], ['subject', 'Subject'], ['assessment', 'Assessment'], ['score', 'Result'],
    ]} rows={sortRecent(ownGrades.map((row) => ({ ...row, score: `${row.marksObtained}/${row.maxMarks} (${percent(getGradeScore(row)?.percentage ?? null)})` })), 'assessmentDate')} loading={resources.grades.status === 'loading'} error={resources.grades.error} empty="No grade records for this student." /></div></div>
  </>}</section>
}

function AttendancePage({ students, attendance, resources }) {
  const byId = new Map(students.map((student) => [student.studentId, student]))
  const rows = attendance.map((record) => ({ ...record, fullName: byId.get(record.studentId)?.fullName || 'Student record unavailable', semester: byId.get(record.studentId)?.semester || '', studentDepartment: byId.get(record.studentId)?.department || '' }))
  const controls = useTableControls(rows, ['studentId', 'fullName', 'subject', 'date', 'status'])
  const subjects = calculateAttendanceSubjects(attendance)
  const items = subjects.map((item) => ({ key: item.subject, label: item.subject, value: item.percentage ?? -1, tone: 'bar-teal' }))
  return <>
    <div className="role-overview-grid role-overview-grid-compact"><Metric label="Recorded entries" value={resources.attendance.status === 'error' ? 'Unavailable' : attendance.length} note="Complete API response in role scope." /><Metric label="Attended entries" value={resources.attendance.status === 'error' ? 'Unavailable' : attendance.filter((row) => isAttendedAttendance(row)).length} note="Present and Late." tone="teal" /><Metric label="Subjects" value={resources.attendance.status === 'error' ? 'Unavailable' : subjects.length} note="Subjects with attendance records." tone="indigo" /><Metric label="Low attendance threshold" value={`${ATTENDANCE_THRESHOLD_PERCENT}%`} note="Configured application rule." tone="amber" /></div>
    <div className="role-chart-grid role-chart-grid-compact"><BarChart title="Subject-wise attendance" description="Present and Late divided by valid recorded rows." items={items} loading={resources.attendance.status === 'loading'} error={Boolean(resources.attendance.error)} emptyMessage="No department attendance is available." formatValue={percent} /></div>
    <section className="role-report-section"><div className="section-heading"><div><h2>Attendance register</h2><p>Read-only records; no attendance editing controls are available.</p></div><span>{controls.total} matching · {attendance.length} in scope</span></div>{controls.controls}<DataTable columns={[
      ['date', 'Date'], ['studentId', 'Student ID'], ['fullName', 'Student'], ['semester', 'Semester'], ['subject', 'Subject'], ['status', 'Status'],
    ]} rows={controls.rows} loading={resources.attendance.status === 'loading'} error={resources.attendance.error} empty="No attendance records match these filters." footer={controls.pagination} /></section>
  </>
}

function AcademicSummary({ students, grades, resources }) {
  const [semester, setSemester] = useState('')
  const [subject, setSubject] = useState('')
  const [search, setSearch] = useState('')
  const semesters = [...new Set(students.map((student) => String(student.semester)))].sort((a, b) => Number(a) - Number(b))
  const subjectsInScope = [...new Set(grades.map((record) => record.subject).filter(Boolean))].sort()
  const matches = students.filter((student) => (!semester || String(student.semester) === semester)
    && (!search || `${student.studentId} ${student.fullName}`.toLowerCase().includes(search.toLowerCase())))
  const matchedIds = new Set(matches.map((student) => student.studentId))
  const filteredGrades = grades.filter((record) => matchedIds.has(record.studentId) && (!subject || record.subject === subject))
  const subjects = calculateGradeSubjects(filteredGrades)
  const items = subjects.map((item) => ({ key: item.subject, label: item.subject, value: item.percentage, tone: 'bar-indigo' }))
  const byStudent = new Map(matches.map((student) => [student.studentId, student]))
  const semesterGroups = new Map()
  for (const row of filteredGrades) {
    const semester = byStudent.get(row.studentId)?.semester
    const score = getGradeScore(row)
    if (!semester || !score) continue
    const group = semesterGroups.get(semester) || { semester, marks: 0, max: 0, assessments: 0 }
    group.marks += score.marks; group.max += score.maximum; group.assessments += 1
    semesterGroups.set(semester, group)
  }
  return <>
    <div className="role-overview-grid role-overview-grid-compact"><Metric label="Assessments" value={resources.grades.status === 'error' ? 'Unavailable' : filteredGrades.length} note={`${grades.length} records returned by the scoped API.`} /><Metric label="Subjects" value={resources.grades.status === 'error' ? 'Unavailable' : subjects.length} note="Subjects with valid grade records." tone="indigo" /><Metric label="Weighted average" value={resources.grades.status === 'error' ? 'Unavailable' : percent(calculateDashboardOverview(matches, [], filteredGrades).academic.percentage)} note="Total marks over total maximum marks." tone="teal" /><Metric label="Student records" value={resources.students.status === 'error' ? 'Unavailable' : matches.length} note={`${students.length} students in role scope.`} tone="amber" /></div>
    <div className="role-filter-row role-filter-expanded"><label><span>Search student</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or student ID" /></label><label><span>Semester</span><select value={semester} onChange={(event) => setSemester(event.target.value)}><option value="">All semesters</option>{semesters.map((item) => <option key={item}>{item}</option>)}</select></label><label><span>Subject</span><select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="">All subjects</option>{subjectsInScope.map((item) => <option key={item}>{item}</option>)}</select></label></div>
    <section className="role-report-section"><div className="section-heading"><div><h2>Subject performance</h2><p>Weighted percentages use valid marks and maximum marks from actual records.</p></div></div><BarChart title="Assessment performance by subject" items={items} loading={resources.grades.status === 'loading'} error={Boolean(resources.grades.error)} emptyMessage="No valid grade records are available." formatValue={percent} /></section>
    <section className="role-report-section"><div className="section-heading"><div><h2>Semester-wise summary</h2><p>Grade records are grouped by the student’s current semester. Assessment history does not store historical semester snapshots.</p></div></div><DataTable columns={[
      ['semester', 'Current semester'], ['assessments', 'Assessments'], ['marks', 'Marks obtained'], ['max', 'Maximum marks'], ['performance', 'Weighted result'],
    ]} rows={[...semesterGroups.values()].sort((a, b) => a.semester - b.semester).map((item) => ({ ...item, performance: percent(item.max ? item.marks / item.max * 100 : null) }))} loading={resources.grades.status === 'loading' || resources.students.status === 'loading'} error={resources.grades.error || resources.students.error} empty="No semester-linked assessments are available." /></section>
  </>
}

function ResultsPage({ students, grades, resources }) {
  const byId = new Map(students.map((student) => [student.studentId, student]))
  const rows = grades.map((record) => ({ ...record, fullName: byId.get(record.studentId)?.fullName || 'Student record unavailable', semester: byId.get(record.studentId)?.semester || '', score: `${record.marksObtained}/${record.maxMarks}`, percentage: percent(getGradeScore(record)?.percentage ?? null) }))
  const controls = useTableControls(rows, ['studentId', 'fullName', 'subject', 'assessment', 'assessmentDate'])
  return <section className="role-report-section"><div className="section-heading"><div><h2>Results and grade records</h2><p>Assessment records returned by the department-scoped API. Read-only for HOD.</p></div><span>{controls.total} matching · {grades.length} in scope</span></div>{controls.controls}<DataTable columns={[
    ['studentId', 'Student ID'], ['fullName', 'Student'], ['semester', 'Semester'], ['subject', 'Subject'], ['assessment', 'Assessment'], ['assessmentDate', 'Date'], ['score', 'Marks'], ['percentage', 'Result'],
  ]} rows={controls.rows} loading={resources.grades.status === 'loading'} error={resources.grades.error} empty="No grade records match these filters." footer={controls.pagination} /></section>
}

function ActivityPage({ students, attendance, grades, resources }) {
  const names = new Map(students.map((student) => [student.studentId, student.fullName]))
  const events = [
    ...attendance.map((record) => ({ id: record.id, date: record.date, type: 'Attendance record', studentId: record.studentId, student: names.get(record.studentId) || 'Student record unavailable', subject: record.subject, detail: record.status })),
    ...grades.map((record) => ({ id: record.id, date: record.assessmentDate, type: 'Assessment record', studentId: record.studentId, student: names.get(record.studentId) || 'Student record unavailable', subject: record.subject, detail: `${record.marksObtained}/${record.maxMarks} · ${record.assessment}` })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  const controls = useTableControls(events, ['date', 'type', 'studentId', 'student', 'subject', 'detail'])
  return <section className="role-report-section"><div className="section-heading"><div><h2>Recent department records</h2><p>Derived from current attendance and assessment rows; this is not an audit log of edits.</p></div><span>{events.length} records</span></div>{controls.controls}<DataTable columns={[
    ['date', 'Record date'], ['type', 'Record type'], ['studentId', 'Student ID'], ['student', 'Student'], ['subject', 'Subject'], ['detail', 'Details'],
  ]} rows={controls.rows} loading={resources.attendance.status === 'loading' || resources.grades.status === 'loading'} error={resources.attendance.error || resources.grades.error} empty="No attendance or assessment records are available." footer={controls.pagination} /></section>
}

function ApprovalList({ resources, refresh }) {
  const requests = resources.approvals.records
  const [decision, setDecision] = useState({})
  const [actionError, setActionError] = useState('')
  const rows = requests.map((item) => ({ ...item, submittedByName: `${item.submittedBy.displayName} (${item.submittedBy.userId})`, reviewedByName: item.reviewedBy?.displayName || '—' }))
  const controls = useTableControls(rows, ['id', 'departmentName', 'subject', 'submittedByName', 'status'])
  async function review(record, status) {
    const remark = decision[record.id] || ''
    setActionError('')
    try {
      await reviewDeanApproval(record.id, status, remark)
      refresh()
    } catch (error) { setActionError(error.message || 'Could not save the Dean decision.') }
  }
  return <section className="role-report-section"><div className="section-heading"><div><h2>Department policy exception requests</h2><p>Only requests explicitly submitted by Admin are shown. There are no seeded requests.</p></div><span>{requests.filter((item) => item.status === 'Pending').length} pending</span></div>{controls.controls}{actionError && <p className="form-error" role="alert">{actionError}</p>}<div className="role-approval-list">{resources.approvals.status === 'loading' ? <p className="role-table-state">Loading approval requests…</p> : resources.approvals.status === 'error' ? <p className="role-table-state" role="alert">{resources.approvals.error}</p> : controls.rows.length === 0 ? <p className="role-table-state">No approval requests match the current search.</p> : controls.rows.map((item) => <article className="role-approval-card" key={item.id}>
    <div className="role-approval-card-head"><div><p className="eyebrow">{item.type} · {item.departmentName}</p><h3>{item.subject}</h3></div><span className={`status-badge ${item.status === 'Approved' ? 'status-positive' : item.status === 'Rejected' ? 'status-negative' : 'status-caution'}`}>{item.status}</span></div>
    <p>{item.details}</p><p className="role-approval-meta">Submitted by {item.submittedByName} on {item.submittedAt.slice(0, 10)}</p>
    {item.status === 'Pending' ? <div className="role-approval-actions"><label><span>Review remark (optional)</span><input maxLength="1000" value={decision[item.id] || ''} onChange={(event) => setDecision((state) => ({ ...state, [item.id]: event.target.value }))} /></label><button className="button button-primary" type="button" onClick={() => review(item, 'Approved')}>Approve</button><button className="button button-danger" type="button" onClick={() => review(item, 'Rejected')}>Reject</button></div> : <p className="role-approval-meta">{item.status} by {item.reviewedByName} on {item.reviewedAt?.slice(0, 10) || '—'}{item.reviewRemark ? ` · ${item.reviewRemark}` : ''}</p>}
    <details><summary>Approval history ({item.history.length})</summary><ol>{item.history.map((entry, index) => <li key={`${entry.action}-${entry.at}-${index}`}>{entry.at.slice(0, 19).replace('T', ' ')} · {entry.action} by {entry.actor}{entry.remark ? ` · ${entry.remark}` : ''}</li>)}</ol></details>
  </article>)}</div>{controls.pagination}</section>
}

function Notifications({ resources }) {
  const pending = resources.approvals.records.filter((item) => item.status === 'Pending')
  return <section className="role-report-section"><div className="section-heading"><div><h2>Pending actions</h2><p>This page reports pending Dean approval requests. The application does not send push or email notifications.</p></div><span>{pending.length} pending</span></div>{resources.approvals.status === 'loading' ? <p className="role-table-state">Loading requests…</p> : resources.approvals.status === 'error' ? <p className="role-table-state" role="alert">{resources.approvals.error}</p> : pending.length ? <ul className="role-record-list">{pending.map((item) => <li key={item.id}><span><strong>{item.subject}</strong><small>{item.departmentName} · submitted by {item.submittedBy.displayName} · {item.submittedAt.slice(0, 10)}</small></span><span className="status-badge status-caution">Pending</span></li>)}</ul> : <p className="role-table-state">There are no requests requiring Dean action.</p>}</section>
}

export default function RoleSectionPage({ section: requestedSection }) {
  const params = useParams()
  const section = requestedSection || params.section
  const { user } = useAuth()
  const role = user.role
  const { resources, refresh } = useRoleDashboardData(role)
  const sectionMeta = (role === 'dean' ? deanTitles : hodTitles)[section]
  const students = resources.students.records
  const attendance = resources.attendance.records
  const grades = resources.grades.records
  const isDean = role === 'dean'
  const loading = ['students', 'attendance', 'grades'].some((key) => resources[key].status === 'loading')
  const error = ['students', 'attendance', 'grades'].some((key) => resources[key].status === 'error')
  const departments = useMemo(() => {
    const represented = new Set(students.map((student) => student.department))
    const catalogue = DEPARTMENTS.filter((department) => !department.legacy || represented.has(department.code))
    return catalogue.map((department) => {
      const groupStudents = students.filter((student) => student.department === department.code)
      const ids = new Set(groupStudents.map((student) => student.studentId))
      const rows = attendance.filter((record) => ids.has(record.studentId))
      const valid = rows.filter((record) => ['Present', 'Late', 'Absent'].includes(record.status))
      const gradeRows = grades.filter((record) => ids.has(record.studentId)).map(getGradeScore).filter(Boolean)
      const max = gradeRows.reduce((sum, item) => sum + item.maximum, 0)
      return { ...department, label: `${getDepartmentName(department.code)}${department.legacy ? ' · legacy' : ''}`, students: groupStudents.length, attendanceCount: valid.length, attendancePercentage: valid.length ? valid.filter(isAttendedAttendance).length / valid.length * 100 : null, grades: { count: gradeRows.length, percentage: max ? gradeRows.reduce((sum, item) => sum + item.marks, 0) / max * 100 : null } }
    })
  }, [students, attendance, grades])
  const title = sectionMeta || (isDean ? ['Dean Portal', 'Dean Dashboard'] : ['Department Portal', 'HOD Dashboard'])
  const subtitle = isDean ? `Welcome, ${user.displayName}. College-wide oversight, account management and authorized record administration.` : `${getDepartmentName(user.department)} · department records and management actions are restricted by the authenticated assignment.`
  let content
  if (section === 'dashboard') content = <Overview role={role} user={user} resources={resources} />
  else if (section === 'departments' && isDean) content = <>
    <div className="role-chart-grid role-chart-grid-compact"><BarChart title="Students by department" items={departments.map((item) => ({ key: item.code, label: item.label, value: item.students }))} loading={resources.students.status === 'loading'} error={Boolean(resources.students.error)} emptyMessage="No student records are available." formatValue={(value) => `${value} students`} /><BarChart title="Attendance by department" items={departments.map((item) => ({ key: item.code, label: item.label, value: item.attendancePercentage ?? -1, tone: 'bar-teal' }))} loading={resources.attendance.status === 'loading'} error={Boolean(resources.attendance.error)} emptyMessage="No attendance records are available." formatValue={percent} /></div>
    <DepartmentTable departments={departments} loading={loading} error={error ? 'Department records could not be fully loaded.' : ''} />
  </>
  else if (section === 'hods' && isDean) content = <DeanHods resources={resources} />
  else if (section === 'students') content = <StudentList students={students} resources={resources} />
  else if (section === 'profiles' && !isDean) content = <StudentProfiles students={students} attendance={attendance} grades={grades} resources={resources} />
  else if (section === 'attendance') content = isDean ? <>
    <div className="role-chart-grid role-chart-grid-compact"><BarChart title="Department attendance comparison" items={departments.map((item) => ({ key: item.code, label: item.label, value: item.attendancePercentage ?? -1, tone: 'bar-teal' }))} loading={resources.attendance.status === 'loading'} error={Boolean(resources.attendance.error)} emptyMessage="No attendance records are available." formatValue={percent} /></div>
    <AttendancePage students={students} attendance={attendance} resources={resources} />
  </> : <AttendancePage students={students} attendance={attendance} resources={resources} />
  else if (section === 'academics') content = isDean ? <>
    <div className="role-chart-grid role-chart-grid-compact"><BarChart title="Academic performance by department" items={departments.map((item) => ({ key: item.code, label: item.label, value: item.grades.percentage ?? -1, tone: 'bar-indigo' }))} loading={resources.grades.status === 'loading'} error={Boolean(resources.grades.error)} emptyMessage="No grade records are available." formatValue={percent} /></div>
    <AcademicSummary students={students} grades={grades} resources={resources} />
  </> : <AcademicSummary students={students} grades={grades} resources={resources} />
  else if (section === 'results' && !isDean) content = <ResultsPage students={students} grades={grades} resources={resources} />
  else if (section === 'activity' && !isDean) content = <ActivityPage students={students} attendance={attendance} grades={grades} resources={resources} />
  else if (section === 'approvals' && isDean) content = <ApprovalList resources={resources} refresh={refresh} />
  else if (section === 'notifications' && isDean) content = <Notifications resources={resources} />
  else content = <section className="role-report-section"><p className="role-table-state">This page is not available for this role.</p></section>

  return <main className="role-portal-content">
    <Heading eyebrow={title[0].toUpperCase()} title={title[1]} description={subtitle} refresh={refresh} department={!isDean ? user.department : ''} error={error} />
    {content}
  </main>
}
