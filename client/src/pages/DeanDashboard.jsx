import { useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import BarChart from '../components/visualizations/BarChart.jsx'
import useRoleDashboardData from '../hooks/useRoleDashboardData.js'
import { calculateDashboardOverview, calculateDepartmentAnalytics } from '../utils/roleDashboardAnalytics.js'
import { getDepartmentName, INITIAL_DEPARTMENTS } from '../../../shared/departmentCatalog.mjs'

function formatPercent(value) {
  return value === null || !Number.isFinite(value) ? 'No data' : `${value.toFixed(1)}%`
}

function summaryValue(resource, value, emptyLabel = 'No data') {
  if (resource.status === 'loading') return 'Loading…'
  if (resource.status === 'error') return 'Unavailable'
  return value === null || value === undefined ? emptyLabel : value
}

function OverviewCard({ label, value, note, tone }) {
  return <article className={`role-overview-card role-overview-${tone}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

export default function DeanDashboard() {
  const { user } = useAuth()
  const { resources, refresh } = useRoleDashboardData('dean')
  const [search, setSearch] = useState('')
  const students = resources.students.records
  const attendance = resources.attendance.records
  const grades = resources.grades.records
  const overview = calculateDashboardOverview(students, attendance, grades)
  const departments = calculateDepartmentAnalytics(students, attendance, grades)
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students.filter((student) => !query || [student.studentId, student.fullName, student.email].some((value) => String(value || '').toLowerCase().includes(query)))
  }, [students, search])

  const distributionItems = departments.map((department) => ({ key: department.code, label: department.label, value: department.students }))
  const attendanceItems = departments.map((department) => ({ key: department.code, label: department.label, value: department.attendancePercentage ?? -1, tone: 'bar-teal' }))
  const academicItems = departments.map((department) => ({ key: department.code, label: department.label, value: department.grades.percentage ?? -1, tone: 'bar-indigo' }))
  const departmentError = resources.students.status === 'error' || resources.attendance.status === 'error' || resources.grades.status === 'error'

  return <main className="role-portal-content dean-dashboard" id="overview">
    <div className="role-dashboard-heading">
      <div><p className="eyebrow">COLLEGE OVERVIEW</p><h1>Dean Dashboard</h1><p className="intro">Welcome, {user.displayName}. College-wide, read-only student and academic reports.</p></div>
      <div className="role-dashboard-actions"><span className="demo-badge">READ ONLY</span><span className="demo-badge">DEMO MODE</span><button className="button button-outline" type="button" onClick={refresh}>Refresh reports</button></div>
    </div>

    <section className="role-overview-grid" aria-label="College overview">
      <OverviewCard label="Total Students" value={summaryValue(resources.students, resources.students.records.length, '0')} note="Student records returned by the API." tone="navy" />
      <OverviewCard label="Total Departments" value={INITIAL_DEPARTMENTS.length} note="Configured departments in the shared catalogue." tone="indigo" />
      <OverviewCard label="Overall Attendance" value={summaryValue(resources.attendance, formatPercent(overview.attendancePercentage))} note={resources.attendance.status === 'ready' ? `${overview.attendanceCount} recorded entries; Present and Late count as attended.` : 'Calculated from recorded attendance.'} tone="teal" />
      <OverviewCard label="Academic Performance" value={summaryValue(resources.grades, formatPercent(overview.academic.percentage))} note={resources.grades.status === 'ready' ? `Weighted marks across ${overview.academic.count} valid assessments.` : 'Calculated from recorded grades.'} tone="amber" />
    </section>

    <section className="role-section-block" id="departments" aria-labelledby="dean-department-title">
      <div className="role-section-heading"><div><h2 id="dean-department-title">Department Analytics</h2><p>Comparisons use student and academic records returned by the API. Attendance counts Present and Late as attended; grades use total marks over total maximum marks.</p></div></div>
      <div className="role-chart-grid">
        <BarChart title="Student distribution" description="Students by configured department." items={distributionItems} loading={resources.students.status === 'loading'} error={resources.students.status === 'error'} emptyMessage="Student distribution is unavailable." formatValue={(value) => `${value} students`} />
        <BarChart title="Attendance comparison" description="Attended entries as a share of recorded department entries." items={attendanceItems} loading={resources.attendance.status === 'loading'} error={resources.attendance.status === 'error'} emptyMessage="No attendance data is available for comparison." formatValue={formatPercent} />
        <BarChart title="Academic performance comparison" description="Weighted assessment marks by department." items={academicItems} loading={resources.grades.status === 'loading'} error={resources.grades.status === 'error'} emptyMessage="No grade data is available for comparison." formatValue={formatPercent} />
      </div>
      <div className="role-report-section">
        <div className="section-heading"><h2>Department summaries</h2><span>Read only</span></div>
        {departmentError ? <p className="role-table-state" role="alert">One or more department data sources are unavailable. Refresh to retry.</p> : resources.students.status === 'loading' || resources.attendance.status === 'loading' || resources.grades.status === 'loading' ? <p className="role-table-state" role="status">Loading department summaries…</p> : (
          <div className="role-table-scroll"><table className="role-report-table"><thead><tr><th scope="col">Department</th><th scope="col">Students</th><th scope="col">Attendance</th><th scope="col">Recorded entries</th><th scope="col">Academic performance</th><th scope="col">Assessments</th></tr></thead><tbody>{departments.map((department) => <tr key={department.code}><td><strong>{department.label}</strong><small>{department.code}</small></td><td>{department.students}</td><td>{formatPercent(department.attendancePercentage)}</td><td>{department.attendanceCount}</td><td>{formatPercent(department.grades.percentage)}</td><td>{department.grades.count}</td></tr>)}</tbody></table></div>
        )}
        <p className="role-table-footnote">Electrical Engineering remains visible as a legacy department when records exist. It is not included in the {INITIAL_DEPARTMENTS.length}-department configured total.</p>
      </div>
    </section>

    <section className="role-report-section" id="student-register" aria-labelledby="dean-student-register-title">
      <div className="section-heading"><div><h2 id="dean-student-register-title">College-wide student overview</h2><p>Read-only enrollment records across all departments.</p></div><span>{resources.students.status === 'ready' ? `${filteredStudents.length} of ${students.length}` : '—'}</span></div>
      <div className="role-filter-row"><label><span>Search students</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, student ID or email" /></label></div>
      {resources.students.status === 'loading' ? <p className="role-table-state" role="status">Loading student records…</p> : resources.students.status === 'error' ? <p className="role-table-state" role="alert">{resources.students.error} <button className="inline-retry" type="button" onClick={refresh}>Retry</button></p> : filteredStudents.length === 0 ? <div className="attendance-empty-state"><strong>{students.length ? 'No students match this search.' : 'No student records are available.'}</strong></div> : (
        <div className="role-table-scroll"><table className="role-report-table role-student-report-table"><thead><tr><th scope="col">Student ID</th><th scope="col">Name</th><th scope="col">Department</th><th scope="col">Program</th><th scope="col">Semester</th><th scope="col">Status</th></tr></thead><tbody>{filteredStudents.map((student) => <tr key={student.studentId}><td className="student-id-cell">{student.studentId}</td><td><strong>{student.fullName}</strong><small>{student.email}</small></td><td>{getDepartmentName(student.department)}</td><td>{student.program}</td><td>{student.semester}</td><td>{student.status}</td></tr>)}</tbody></table></div>
      )}
    </section>

    <section className="role-report-section" id="hod-assignments" aria-labelledby="dean-hod-title">
      <div className="section-heading"><div><h2 id="dean-hod-title">HOD assignments</h2><p>Accounts and department assignments from the server account configuration.</p></div><span>{resources.hods.status === 'ready' ? `${resources.hods.records.length} accounts` : '—'}</span></div>
      {resources.hods.status === 'loading' ? <p className="role-table-state" role="status">Loading HOD assignments…</p> : resources.hods.status === 'error' ? <p className="role-table-state" role="alert">{resources.hods.error}</p> : resources.hods.records.length === 0 ? <p className="role-table-state">No HOD accounts are configured.</p> : (
        <div className="role-table-scroll"><table className="role-report-table"><thead><tr><th scope="col">User ID</th><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Assigned department</th></tr></thead><tbody>{resources.hods.records.map((hod) => <tr key={hod.userId}><td className="student-id-cell">{hod.userId}</td><td>{hod.displayName}</td><td>HOD</td><td>{getDepartmentName(hod.department)} ({hod.department})</td></tr>)}</tbody></table></div>
      )}
      <p className="role-table-footnote">This list contains configured HOD accounts only; it does not infer performance or staffing metrics.</p>
    </section>
    <p className="role-readonly-note">Dean reports provide college-wide read access. Student changes are available only to authorized Admin accounts.</p>
  </main>
}
