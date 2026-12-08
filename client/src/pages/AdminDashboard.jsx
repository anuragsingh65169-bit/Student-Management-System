import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { getDepartmentName } from '../../../shared/departmentCatalog.mjs'
import AttendanceAnalytics from '../components/visualizations/AttendanceAnalytics.jsx'
import BarChart from '../components/visualizations/BarChart.jsx'
import MetricCard from '../components/visualizations/MetricCard.jsx'
import { getAttendance } from '../services/attendanceService.js'
import { getFees } from '../services/feeService.js'
import { getGrades } from '../services/gradeService.js'
import { getLeaveRequests } from '../services/leaveRequestService.js'
import { getStudents } from '../services/studentService.js'
import { getAdminDashboardMetrics } from '../utils/adminDashboardMetrics.js'
import { getGradeScore } from '../utils/recordMetrics.js'

const resourceKeys = ['students', 'attendance', 'grades', 'fees', 'leave']
const loadingData = () => Object.fromEntries(resourceKeys.map((key) => [key, { status: 'loading', records: [] }]))
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function countBy(records, property, values) {
  const counts = Object.fromEntries(values.map((value) => [value, 0]))
  for (const record of records) if (Object.hasOwn(counts, record[property])) counts[record[property]] += 1
  const other = records.length - Object.values(counts).reduce((sum, count) => sum + count, 0)
  return [...values.map((label) => ({ label, value: counts[label], tone: `bar-${label.toLowerCase()}` })), ...(other ? [{ label: 'Other statuses', value: other }] : [])]
}

function departmentCounts(students) {
  const counts = new Map()
  for (const student of students) {
    const department = getDepartmentName(String(student.department || '').trim())
    counts.set(department, (counts.get(department) || 0) + 1)
  }
  return [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}

export default function AdminDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(loadingData)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setData(loadingData())
    Promise.allSettled([getStudents(), getAttendance(), getGrades(), getFees(), getLeaveRequests()]).then((results) => {
      if (!active) return
      const next = {}
      resourceKeys.forEach((key, index) => {
        const result = results[index]
        next[key] = result.status === 'fulfilled' && Array.isArray(result.value)
          ? { status: 'ready', records: result.value }
          : { status: 'error', records: [], message: result.status === 'rejected' ? result.reason?.message : 'Unexpected response.' }
      })
      setData(next)
    })
    return () => { active = false }
  }, [reloadKey])

  const students = data.students.records
  const attendance = data.attendance.records
  const grades = data.grades.records
  const fees = data.fees.records
  const leave = data.leave.records
  const studentNames = useMemo(() => new Map(students.map((student) => [student.studentId, student.fullName])), [students])
  const metrics = getAdminDashboardMetrics({ attendance, grades, fees })
  const pendingLeaves = leave.filter((record) => record.status === 'Pending').length
  const gradeItems = grades.flatMap((record) => {
    const score = getGradeScore(record)
    return !score ? [] : [{ key: record.id, label: `${studentNames.get(record.studentId) || record.studentId} · ${record.subject} · ${record.assessment}`, value: score.percentage, tone: 'bar-indigo' }]
  })
  const departmentItems = departmentCounts(students)
  const countStatus = (key, compute, empty) => data[key].status === 'loading' ? 'Loading…' : data[key].status === 'error' ? 'Unavailable' : data[key].records.length ? compute() : empty

  return <>
    <div className="dashboard-heading">
      <div><p className="eyebrow">OVERVIEW</p><h1>Admin &amp; Staff Dashboard</h1><p className="intro">Welcome, {user.displayName}. Summary values come from current API records.</p></div>
      <div className="dashboard-heading-actions"><span className="demo-badge">DEMO MODE</span><button className="button button-outline" type="button" onClick={() => setReloadKey((key) => key + 1)}>Refresh data</button></div>
    </div>
    <section className="metric-grid admin-metric-grid" aria-label="College summary">
      <MetricCard label="Total Students" value={countStatus('students', () => String(students.length), 'No student records')} description={data.students.status === 'error' ? 'Student records could not be loaded.' : 'Records returned by the student API.'} icon="students" to="/admin/students" tone="navy" />
      <MetricCard label="Attendance" value={countStatus('attendance', () => metrics.attendanceRate === null ? 'No entries' : `${metrics.attendanceRate.toFixed(1)}%`, 'No attendance records')} description={data.attendance.status === 'error' ? 'Attendance records could not be loaded.' : `${metrics.attendedCount} attended (Present or Late) of ${attendance.length} recorded entries.`} icon="attendance" to="/admin/attendance" tone="teal" />
      <MetricCard label="Academic Performance" value={data.grades.status === 'loading' ? 'Loading…' : data.grades.status === 'error' ? 'Unavailable' : metrics.academicAverage === null ? 'No results' : `${metrics.academicAverage.toFixed(1)}%`} description={data.grades.status === 'error' ? 'Grade records could not be loaded.' : `${metrics.validGradeCount} valid assessments · weighted marks average.`} icon="grades" to="/admin/grades" tone="navy" />
      <MetricCard label="Fees Collected" value={data.fees.status === 'loading' ? 'Loading…' : data.fees.status === 'error' || metrics.totalCollected === null ? 'Unavailable' : fees.length ? currency.format(metrics.totalCollected) : 'No fee records'} description={data.fees.status === 'error' || metrics.totalCollected === null ? 'Valid paid amounts are not available.' : 'Recorded paid amounts; no payment processing is connected.'} icon="fees" to="/admin/fees" tone="teal" />
      <MetricCard label="Pending Fees" value={data.fees.status === 'loading' ? 'Loading…' : data.fees.status === 'error' || metrics.totalOutstanding === null ? 'Unavailable' : fees.length ? currency.format(metrics.totalOutstanding) : 'No fee records'} description={data.fees.status === 'error' || metrics.totalOutstanding === null ? 'Valid balances are not available.' : `${metrics.outstandingFeeCount} records have an outstanding balance.`} icon="fees" to="/admin/fees" tone="amber" />
      <MetricCard label="Pending Leave Requests" value={countStatus('leave', () => String(pendingLeaves), 'No leave requests')} description={data.leave.status === 'error' ? 'Leave requests could not be loaded.' : `${pendingLeaves} requests await a staff decision.`} icon="leave" to="/admin/leave-requests" tone="green" />
    </section>
    <section className="visual-grid" aria-label="Academic data visualizations">
      <AttendanceAnalytics records={attendance} semesterLabel="All semesters" scope="admin" studentNames={studentNames} loading={data.attendance.status === 'loading'} error={data.attendance.status === 'error'} />
      <BarChart title="Assessment results" description="Valid marks expressed as a percentage of each assessment maximum." items={gradeItems} loading={data.grades.status === 'loading'} error={data.grades.status === 'error'} emptyMessage={data.grades.status === 'error' ? 'Grade data is unavailable. Refresh dashboard data to retry.' : 'No valid assessment results are available.'} formatValue={(value) => `${value.toFixed(1)}%`} />
      <BarChart title="Fee record status" description="Record counts by payment status returned from the fee API." items={countBy(fees, 'status', ['Paid', 'Partial', 'Pending'])} loading={data.fees.status === 'loading'} error={data.fees.status === 'error'} emptyMessage={data.fees.status === 'error' ? 'Fee data is unavailable. Refresh dashboard data to retry.' : 'No fee records are available.'} formatValue={(value) => `${value} records`} />
      <BarChart title="Leave request status" description="Requests grouped by current review status." items={countBy(leave, 'status', ['Pending', 'Approved', 'Rejected'])} loading={data.leave.status === 'loading'} error={data.leave.status === 'error'} emptyMessage={data.leave.status === 'error' ? 'Leave data is unavailable. Refresh dashboard data to retry.' : 'No leave requests are available.'} formatValue={(value) => `${value} requests`} />
      <BarChart title="Students by department" description="Department values present in current student records." items={departmentItems} loading={data.students.status === 'loading'} error={data.students.status === 'error'} emptyMessage={data.students.status === 'error' ? 'Student data is unavailable. Refresh dashboard data to retry.' : 'No department information is available.'} formatValue={(value) => `${value} students`} />
    </section>
  </>
}
