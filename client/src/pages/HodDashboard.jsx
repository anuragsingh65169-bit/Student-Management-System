import { useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import BarChart from '../components/visualizations/BarChart.jsx'
import useRoleDashboardData from '../hooks/useRoleDashboardData.js'
import { ATTENDANCE_THRESHOLD_PERCENT } from '../utils/attendanceAnalytics.js'
import {
  calculateAttendanceSubjects,
  calculateDashboardOverview,
  calculateGradeSubjects,
  calculateStudentAcademicSummaries,
} from '../utils/roleDashboardAnalytics.js'
import { getDepartmentName } from '../../../shared/departmentCatalog.mjs'

function percent(value) {
  return value === null || !Number.isFinite(value) ? 'No data' : `${value.toFixed(1)}%`
}

function SummaryCard({ title, value, detail, tone }) {
  return <article className={`role-overview-card role-overview-${tone}`}><span>{title}</span><strong>{value}</strong><small>{detail}</small></article>
}

function AttendanceLabel({ value, count, status }) {
  if (status === 'loading') return <span>Loading…</span>
  if (status === 'error') return <span className="metric-unavailable">Unavailable</span>
  if (value === null) return <span className="analytics-status">No data</span>
  const low = value < ATTENDANCE_THRESHOLD_PERCENT
  return <span className={`analytics-status ${low ? 'analytics-below-threshold' : 'analytics-good'}`}>{percent(value)}{low && count > 0 ? ' · Low' : ''}</span>
}

export default function HodDashboard() {
  const { user } = useAuth()
  const { resources, refresh } = useRoleDashboardData('hod')
  const [search, setSearch] = useState('')
  const [semester, setSemester] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const students = resources.students.records
  const attendance = resources.attendance.records
  const grades = resources.grades.records
  const overview = calculateDashboardOverview(students, attendance, grades)
  const studentSummaries = useMemo(() => calculateStudentAcademicSummaries(students, attendance, grades), [students, attendance, grades])
  const attendanceSubjects = useMemo(() => calculateAttendanceSubjects(attendance), [attendance])
  const gradeSubjects = useMemo(() => calculateGradeSubjects(grades), [grades])
  const semesters = [...new Set(students.map((student) => String(student.semester)))].sort((a, b) => Number(a) - Number(b))
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return studentSummaries.filter((student) => (!semester || String(student.semester) === semester)
      && (!query || [student.studentId, student.fullName, student.email].some((value) => String(value || '').toLowerCase().includes(query))))
  }, [studentSummaries, search, semester])
  const selectedStudent = studentSummaries.find((student) => student.studentId === selectedId) || null

  const attendanceError = resources.attendance.status === 'error'
  const gradesError = resources.grades.status === 'error'
  const studentsError = resources.students.status === 'error'
  const studentValue = resources.students.status === 'loading' ? 'Loading…' : studentsError ? 'Unavailable' : overview.totalStudents
  const attendanceValue = resources.attendance.status === 'loading' ? 'Loading…' : attendanceError ? 'Unavailable' : percent(overview.attendancePercentage)
  const academicValue = resources.grades.status === 'loading' ? 'Loading…' : gradesError ? 'Unavailable' : percent(overview.academic.percentage)
  const lowAttendanceValue = resources.students.status === 'loading' || resources.attendance.status === 'loading'
    ? 'Loading…'
    : studentsError || attendanceError ? 'Unavailable' : overview.lowAttendanceCount
  const subjectAttendanceItems = attendanceSubjects.map((subject) => ({ key: subject.subject, label: subject.subject, value: subject.percentage ?? -1, tone: 'bar-teal' }))
  const subjectGradeItems = gradeSubjects.map((subject) => ({ key: subject.subject, label: subject.subject, value: subject.percentage, tone: 'bar-indigo' }))
  const lowAttendanceStudents = studentSummaries.filter((student) => student.attendancePercentage !== null && student.attendancePercentage < ATTENDANCE_THRESHOLD_PERCENT)

  return <main className="role-portal-content hod-dashboard" id="overview">
    <div className="role-dashboard-heading">
      <div><p className="eyebrow">DEPARTMENT OVERVIEW</p><h1>HOD Dashboard</h1><p className="intro">{getDepartmentName(user.department)} · records scoped to your assigned department.</p></div>
      <div className="role-dashboard-actions"><span className="demo-badge">{user.department}</span><span className="demo-badge">READ ONLY</span><button className="button button-outline" type="button" onClick={refresh}>Refresh reports</button></div>
    </div>
    <p className="role-scope-notice">The API limits this dashboard to {getDepartmentName(user.department)}. No student, attendance, or grade data from other departments is requested or displayed.</p>

    <section className="role-overview-grid" aria-label="Department overview">
      <SummaryCard title="Department Students" value={studentValue} detail="Students returned by the department-scoped API." tone="navy" />
      <SummaryCard title="Department Attendance" value={attendanceValue} detail={resources.attendance.status === 'ready' ? `${overview.attendanceCount} recorded entries; Present and Late count as attended.` : 'Present and Late divided by valid recorded entries.'} tone="teal" />
      <SummaryCard title="Average Academic Performance" value={academicValue} detail={resources.grades.status === 'ready' ? `Weighted marks across ${overview.academic.count} valid assessments.` : 'Total marks divided by maximum marks.'} tone="indigo" />
      <SummaryCard title="Low Attendance Count" value={lowAttendanceValue} detail={`Students below ${ATTENDANCE_THRESHOLD_PERCENT}% of recorded attendance; no-record students are excluded.`} tone="amber" />
    </section>

    <section className="role-report-section" id="student-register" aria-labelledby="hod-students-title">
      <div className="section-heading"><div><h2 id="hod-students-title">Department student register</h2><p>Read-only student summaries. No editing controls are available in this portal.</p></div><span>{resources.students.status === 'ready' ? `${filteredStudents.length} of ${students.length}` : '—'}</span></div>
      <div className="role-filter-row">
        <label><span>Search students</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, student ID or email" /></label>
        <label><span>Semester</span><select value={semester} onChange={(event) => setSemester(event.target.value)}><option value="">All semesters</option>{semesters.map((value) => <option key={value} value={value}>Semester {value}</option>)}</select></label>
      </div>
      {resources.students.status === 'loading' ? <p className="role-table-state" role="status">Loading department students…</p> : studentsError ? <p className="role-table-state" role="alert">{resources.students.error} <button className="inline-retry" type="button" onClick={refresh}>Retry</button></p> : filteredStudents.length === 0 ? <div className="attendance-empty-state"><strong>{students.length ? 'No students match these filters.' : 'No students are assigned to this department.'}</strong><p>Clear the search or semester filter to view the department register.</p></div> : (
        <div className="role-table-scroll"><table className="role-report-table hod-student-table"><thead><tr><th scope="col">Student ID</th><th scope="col">Name</th><th scope="col">Semester</th><th scope="col">Attendance</th><th scope="col">Weighted grade</th><th scope="col">Academic records</th></tr></thead><tbody>{filteredStudents.map((student) => <tr key={student.studentId} className={selectedId === student.studentId ? 'is-selected' : undefined}><td className="student-id-cell">{student.studentId}</td><td><strong>{student.fullName}</strong><small>{student.email}</small></td><td>{student.semester}</td><td><AttendanceLabel value={student.attendancePercentage} count={student.attendanceCount} status={resources.attendance.status} /></td><td>{resources.grades.status === 'loading' ? 'Loading…' : gradesError ? <span className="metric-unavailable">Unavailable</span> : percent(student.gradeSummary.percentage)}</td><td><button className="text-action" type="button" aria-pressed={selectedId === student.studentId} onClick={() => setSelectedId((current) => current === student.studentId ? '' : student.studentId)}>{selectedId === student.studentId ? 'Hide summary' : 'View summary'}</button></td></tr>)}</tbody></table></div>
      )}
      {selectedStudent && <section className="hod-student-summary" aria-labelledby="hod-selected-student-title">
        <div className="section-heading"><div><h3 id="hod-selected-student-title">{selectedStudent.fullName}</h3><p>{selectedStudent.studentId} · Semester {selectedStudent.semester} · {getDepartmentName(selectedStudent.department)}</p></div><button className="button button-outline" type="button" onClick={() => setSelectedId('')}>Close summary</button></div>
        <div className="hod-selected-metrics"><span>Attendance: <strong>{resources.attendance.status === 'error' ? 'Unavailable' : resources.attendance.status === 'loading' ? 'Loading…' : percent(selectedStudent.attendancePercentage)}</strong></span><span>Valid assessments: <strong>{resources.grades.status === 'error' ? 'Unavailable' : resources.grades.status === 'loading' ? 'Loading…' : selectedStudent.gradeSummary.count}</strong></span><span>Weighted grade: <strong>{resources.grades.status === 'error' ? 'Unavailable' : resources.grades.status === 'loading' ? 'Loading…' : percent(selectedStudent.gradeSummary.percentage)}</strong></span></div>
        <div className="role-record-grids hod-selected-records">
          <div><h4>Attendance records</h4>{resources.attendance.status === 'error' ? <p className="role-inline-empty">Attendance data is unavailable.</p> : resources.attendance.status === 'loading' ? <p className="role-inline-empty">Loading attendance records…</p> : selectedStudent.attendanceRecords.length ? <ul className="role-record-list">{selectedStudent.attendanceRecords.map((record) => <li key={record.id}><span><strong>{record.subject}</strong><small>{record.date}</small></span><span className="status-badge">{record.status}</span></li>)}</ul> : <p className="role-inline-empty">No attendance records are available.</p>}</div>
          <div><h4>Academic records</h4>{resources.grades.status === 'error' ? <p className="role-inline-empty">Grade data is unavailable.</p> : resources.grades.status === 'loading' ? <p className="role-inline-empty">Loading academic records…</p> : selectedStudent.gradeRecords.length ? <ul className="role-record-list">{selectedStudent.gradeRecords.map((record) => <li key={record.id}><span><strong>{record.subject}</strong><small>{record.assessment} · {record.assessmentDate}</small></span><span className="status-badge">{record.marksObtained}/{record.maxMarks}</span></li>)}</ul> : <p className="role-inline-empty">No grade records are available.</p>}</div>
        </div>
      </section>}
    </section>

    <div className="role-report-grid">
      <section className="role-report-section" id="attendance-analytics" aria-labelledby="hod-attendance-title">
        <div className="section-heading"><div><h2 id="hod-attendance-title">Attendance analytics</h2><p>Subject percentages use Present and Late over all recorded entries.</p></div></div>
        <BarChart title="Subject-wise attendance" description="Department records only." items={subjectAttendanceItems} loading={resources.attendance.status === 'loading'} error={attendanceError} emptyMessage="No attendance entries are available for this department." formatValue={percent} />
        {resources.attendance.status === 'ready' && <div className="hod-alert-list"><h3>Low attendance alerts</h3>{lowAttendanceStudents.length ? <ul className="role-record-list">{lowAttendanceStudents.map((student) => <li key={student.studentId}><span><strong>{student.fullName}</strong><small>{student.studentId} · {student.attendanceCount} recorded entries</small></span><span className="analytics-status analytics-below-threshold">{percent(student.attendancePercentage)}</span></li>)}</ul> : <p className="role-inline-empty">{attendance.length ? `No students with recorded entries are below ${ATTENDANCE_THRESHOLD_PERCENT}%.` : 'No attendance records are available to assess.'}</p>}</div>}
      </section>

      <section className="role-report-section" id="academic-reports" aria-labelledby="hod-academic-title">
        <div className="section-heading"><div><h2 id="hod-academic-title">Academic reports</h2><p>Weighted results from valid department assessments.</p></div></div>
        <BarChart title="Subject performance" description="Total marks divided by total maximum marks." items={subjectGradeItems} loading={resources.grades.status === 'loading'} error={gradesError} emptyMessage="No valid grade assessments are available for this department." formatValue={percent} />
        {resources.grades.status === 'ready' && <div className="role-table-scroll hod-subject-table-wrap">{gradeSubjects.length ? <table className="role-report-table"><thead><tr><th scope="col">Subject</th><th scope="col">Assessments</th><th scope="col">Weighted result</th></tr></thead><tbody>{gradeSubjects.map((subject) => <tr key={subject.subject}><td>{subject.subject}</td><td>{subject.assessments}</td><td>{percent(subject.percentage)}</td></tr>)}</tbody></table> : <p className="role-inline-empty">No subject grade summaries are available.</p>}</div>}
      </section>
    </div>
    <p className="role-readonly-note">This dashboard is read-only. Attendance percentages include only recorded entries and count Present and Late as attended. Students without attendance records are excluded from the low-attendance count.</p>
  </main>
}
