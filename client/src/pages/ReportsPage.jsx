import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { DEPARTMENTS } from '../../../shared/departmentCatalog.mjs'
import BarChart from '../components/visualizations/BarChart.jsx'
import { getReport } from '../services/reportService.js'
import { formatCurrency, formatDateTime } from '../utils/formatters.js'
import { buildReportCsv, reportCsvFilename } from '../utils/reportExports.js'

const reportOptions = {
  admin: [['students', 'Student reports'], ['attendance', 'Attendance reports'], ['academic', 'Academic reports'], ['fees', 'Fee reports'], ['leave', 'Leave reports']],
  dean: [['students', 'Student reports'], ['attendance', 'Attendance reports'], ['academic', 'Academic reports'], ['fees', 'Fee reports'], ['leave', 'Leave reports']],
  hod: [['students', 'Student reports'], ['attendance', 'Attendance reports'], ['academic', 'Academic reports']],
  student: [['personal', 'Personal report']],
}

const statusOptions = {
  students: ['Active', 'Inactive'],
  attendance: ['Present', 'Absent', 'Late'],
  fees: ['Paid', 'Partial', 'Pending'],
  leave: ['Pending', 'Approved', 'Rejected'],
}

function exportCsv(report, title) {
  const blob = new Blob([buildReportCsv(report)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = reportCsvFilename(title)
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function reportTitle(type) {
  return {
    students: 'Student reports', attendance: 'Attendance reports', academic: 'Academic reports',
    fees: 'Fee reports', leave: 'Leave reports', personal: 'Personal student report',
  }[type] || 'Reports'
}

function displayValue(value, key, type) {
  if (value === null || value === undefined || value === '') return '—'
  if (['totalAmount', 'paidAmount', 'balance'].includes(key)) return formatCurrency(value)
  if (key === 'resultPercentage') return `${Number(value).toFixed(1)}%`
  if (key === 'submittedAt') return formatDateTime(value)
  return String(value)
}

function summaryValue(metric, type) {
  return type === 'fees' && typeof metric.value === 'number' ? formatCurrency(metric.value)
    : type === 'personal' && metric.label === 'Pending fees' && typeof metric.value === 'number' ? formatCurrency(metric.value)
      : String(metric.value)
}

export default function ReportsPage() {
  const { user } = useAuth()
  const options = reportOptions[user.role] || []
  const [type, setType] = useState(options[0]?.[0] || 'students')
  const [filters, setFilters] = useState({ department: '', semester: '', subject: '', fromDate: '', toDate: '', status: '', search: '', threshold: '75' })
  const [appliedFilters, setAppliedFilters] = useState({})
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const visibleFilters = useMemo(() => {
    const fields = []
    if (['students', 'attendance', 'academic', 'fees', 'leave'].includes(type) && user.role !== 'hod') fields.push('department')
    if (['students', 'attendance', 'academic', 'fees', 'leave'].includes(type)) fields.push('semester')
    if (['attendance', 'academic'].includes(type)) fields.push('subject')
    if (['students', 'attendance', 'academic', 'fees', 'leave', 'personal'].includes(type)) fields.push('dates')
    if (statusOptions[type]) fields.push('status')
    if (type === 'students') fields.push('search')
    if (type === 'attendance') fields.push('threshold')
    return fields
  }, [type, user.role])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setReport(null)
    getReport(type, appliedFilters).then((result) => {
      if (active) setReport(result)
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'The report could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [type, appliedFilters])

  function applyFilters(event) {
    event.preventDefault()
    const selected = {}
    for (const field of visibleFilters) {
      if (field === 'dates') {
        if (filters.fromDate) selected.fromDate = filters.fromDate
        if (filters.toDate) selected.toDate = filters.toDate
      } else if (filters[field]) selected[field] = filters[field]
    }
    setAppliedFilters(selected)
  }

  function changeType(nextType) {
    setType(nextType)
    setFilters({ department: '', semester: '', subject: '', fromDate: '', toDate: '', status: '', search: '', threshold: '75' })
    setAppliedFilters({})
  }

  const title = reportTitle(type)
  const appliedFilterText = report?.filters ? [
    report.filters.department ? `Department: ${DEPARTMENTS.find((department) => department.code === report.filters.department)?.name || report.filters.department}` : '',
    report.filters.semester ? `Semester ${report.filters.semester}` : '',
    report.filters.subject ? `Subject: ${report.filters.subject}` : '',
    report.filters.status ? `Status: ${report.filters.status}` : '',
    report.filters.fromDate ? `From ${report.filters.fromDate}` : '',
    report.filters.toDate ? `Through ${report.filters.toDate}` : '',
    type === 'attendance' && report.threshold !== undefined ? `Low threshold: ${report.threshold}%` : '',
  ].filter(Boolean).join(' · ') : ''
  const scopeLabel = user.role === 'hod' ? `${user.department} department only`
    : user.role === 'student' ? 'Your own records only'
      : user.role === 'dean' ? 'College-wide read access' : 'Administrative report access'

  return <div className={`reports-page${['dean', 'hod'].includes(user.role) ? ' role-portal-content' : ''}`}>
    <div className="reports-heading">
      <div><p className="eyebrow">REPORTS &amp; ANALYTICS</p><h1>Reports</h1><p className="intro">Filter, review and export reports built from current backend records.</p></div>
      <span className="demo-badge">{scopeLabel}</span>
    </div>

    <section className="reports-filter-panel" aria-label="Report selection and filters">
      <form onSubmit={applyFilters}>
        <div className="reports-filter-grid">
          {options.length > 1 && <label><span>Report type</span><select value={type} onChange={(event) => changeType(event.target.value)}>{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
          {visibleFilters.includes('department') && <label><span>Department</span><select value={filters.department} onChange={(event) => setFilters({ ...filters, department: event.target.value })}><option value="">All departments</option>{DEPARTMENTS.map((department) => <option key={department.code} value={department.code}>{department.name}{department.legacy ? ' (legacy)' : ''}</option>)}</select></label>}
          {visibleFilters.includes('semester') && <label><span>Semester</span><select value={filters.semester} onChange={(event) => setFilters({ ...filters, semester: event.target.value })}><option value="">All semesters</option>{Array.from({ length: 12 }, (_, index) => index + 1).map((semester) => <option key={semester} value={semester}>{semester}</option>)}</select></label>}
          {visibleFilters.includes('subject') && <label><span>Academic subject</span><input value={filters.subject} onChange={(event) => setFilters({ ...filters, subject: event.target.value })} placeholder="All subjects" /></label>}
          {visibleFilters.includes('dates') && <>
            <label><span>{type === 'students' ? 'Enrolled from' : type === 'fees' ? 'Due from' : type === 'leave' ? 'Leave starts on or after' : type === 'academic' ? 'Assessment date from' : 'From date'}</span><input type="date" value={filters.fromDate} onChange={(event) => setFilters({ ...filters, fromDate: event.target.value })} /></label>
            <label><span>{type === 'students' ? 'Enrolled through' : type === 'fees' ? 'Due through' : type === 'leave' ? 'Leave starts on or before' : type === 'academic' ? 'Assessment date through' : 'To date'}</span><input type="date" value={filters.toDate} onChange={(event) => setFilters({ ...filters, toDate: event.target.value })} /></label>
          </>}
          {visibleFilters.includes('status') && <label><span>{type === 'students' ? 'Student status' : type === 'attendance' ? 'Attendance status' : type === 'fees' ? 'Payment status' : 'Review status'}</span><select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option>{statusOptions[type].map((status) => <option key={status}>{status}</option>)}</select></label>}
          {visibleFilters.includes('search') && <label><span>Search students</span><input type="search" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Name, student ID or email" /></label>}
          {visibleFilters.includes('threshold') && <label><span>Low attendance threshold</span><select value={filters.threshold} onChange={(event) => setFilters({ ...filters, threshold: event.target.value })}>{[60, 65, 70, 75, 80, 85, 90].map((value) => <option key={value} value={value}>{value}%</option>)}</select></label>}
        </div>
        <div className="reports-filter-actions"><button className="button button-primary" type="submit">Apply filters</button><button className="button button-outline" type="button" onClick={() => { const cleared = { department: '', semester: '', subject: '', fromDate: '', toDate: '', status: '', search: '', threshold: '75' }; setFilters(cleared); setAppliedFilters({}) }}>Clear filters</button></div>
      </form>
    </section>

    <section className="reports-print-area" aria-labelledby="report-result-title">
      <div className="reports-result-heading"><div><p className="eyebrow">{user.role.toUpperCase()} REPORT</p><h2 id="report-result-title">{title}</h2><p>{scopeLabel}{report?.generatedAt ? ` · Generated ${formatDateTime(report.generatedAt)}` : ''}</p>{appliedFilterText && <p className="reports-applied-filters">Filters: {appliedFilterText}</p>}</div>
        <div className="reports-actions"><button className="button button-outline" type="button" disabled={!report} onClick={() => report && exportCsv(report, title)}>Export CSV</button><button className="button button-outline" type="button" disabled={!report} onClick={() => window.print()}>Print / Save PDF</button></div>
      </div>
      {error ? <p className="reports-state reports-error" role="alert">{error}</p> : loading ? <p className="reports-state" role="status">Loading report…</p> : report ? <>
        {report.student && <p className="reports-personal-student">{report.student.fullName} · {report.student.studentId} · {report.student.department} · Semester {report.student.semester}</p>}
        {report.notices?.map((notice) => <p className="reports-notice" key={notice}>{notice}</p>)}
        <div className="reports-summary-grid">{report.summary.map((metric) => <article key={metric.label}><span>{metric.label}</span><strong>{summaryValue(metric, type)}</strong>{metric.detail && <small>{metric.detail}</small>}</article>)}</div>
        {type === 'attendance' && report.lowAttendance && <section className="reports-subsection" aria-label="Low attendance list"><div className="reports-subsection-heading"><h3>Low attendance list</h3><span>Under {report.threshold}%</span></div>{report.lowAttendance.length ? <ul className="reports-alert-list">{report.lowAttendance.map((student) => <li key={student.studentId}><strong>{student.fullName}</strong><span>{student.studentId} · {student.department} · Semester {student.semester} · {student.attended}/{student.total} entries</span><strong className="reports-low-value">{student.percentage.toFixed(1)}%</strong></li>)}</ul> : <p className="reports-state">No students with recorded attendance are below this threshold.</p>}</section>}
        {type === 'academic' && report.studentPerformance && <section className="reports-table-section" aria-label="Student performance summaries"><div className="reports-subsection-heading"><h3>Student performance summaries</h3><span>{report.studentPerformance.length} students</span></div>{report.studentPerformance.length ? <div className="reports-table-scroll"><table className="reports-table"><thead><tr><th scope="col">Student ID</th><th scope="col">Name</th><th scope="col">Department</th><th scope="col">Semester</th><th scope="col">Valid assessments</th><th scope="col">Weighted result</th></tr></thead><tbody>{report.studentPerformance.map((student) => <tr key={student.studentId}><td>{student.studentId}</td><td>{student.fullName}</td><td>{student.department}</td><td>{student.semester}</td><td>{student.assessments}</td><td>{student.percentage.toFixed(1)}%</td></tr>)}</tbody></table></div> : <p className="reports-state">No student result summaries are available.</p>}</section>}
        {report.charts.length > 0 && <div className="reports-chart-grid">{report.charts.map((chart) => <BarChart key={chart.title} title={chart.title} items={chart.items} emptyMessage="No records are available for this report and filter combination." formatValue={(value) => chart.format === 'percent' ? `${value.toFixed(1)}%` : chart.format === 'amount' ? formatCurrency(value) : `${value} records`} />)}</div>}
        {type === 'fees' && report.departmentSummaries && <section className="reports-table-section" aria-label="Department fee summaries"><div className="reports-subsection-heading"><h3>Department fee summaries</h3><span>{report.departmentSummaries.length} departments</span></div>{report.departmentSummaries.length ? <div className="reports-table-scroll"><table className="reports-table"><thead><tr><th scope="col">Department</th><th scope="col">Fee records</th><th scope="col">Total amount</th><th scope="col">Paid amount</th><th scope="col">Pending amount</th></tr></thead><tbody>{report.departmentSummaries.map((item) => <tr key={item.department}><td>{item.department}</td><td>{item.records}</td><td>{formatCurrency(item.total)}</td><td>{formatCurrency(item.paid)}</td><td>{formatCurrency(item.pending)}</td></tr>)}</tbody></table></div> : <p className="reports-state">No fee records match this report.</p>}</section>}
        {type === 'leave' && report.departmentSummaries && <section className="reports-table-section" aria-label="Department leave summaries"><div className="reports-subsection-heading"><h3>Department leave summaries</h3><span>{report.departmentSummaries.length} departments</span></div>{report.departmentSummaries.length ? <div className="reports-table-scroll"><table className="reports-table"><thead><tr><th scope="col">Department</th><th scope="col">Total</th><th scope="col">Pending</th><th scope="col">Approved</th><th scope="col">Rejected</th></tr></thead><tbody>{report.departmentSummaries.map((item) => <tr key={item.department}><td>{item.department}</td><td>{item.total}</td><td>{item.pending}</td><td>{item.approved}</td><td>{item.rejected}</td></tr>)}</tbody></table></div> : <p className="reports-state">No leave requests match this report.</p>}</section>}
        <div className="reports-table-section"><div className="reports-subsection-heading"><h3>Report records</h3><span>{report.rows.length} records</span></div>{report.rows.length ? <div className="reports-table-scroll"><table className="reports-table"><thead><tr>{report.columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead><tbody>{report.rows.map((row, index) => <tr key={`${row.studentId || row.type || 'row'}-${row.id || row.date || index}`}>{report.columns.map((column) => <td key={column.key}>{displayValue(row[column.key], column.key, type)}</td>)}</tr>)}</tbody></table></div> : <p className="reports-state">No records match the selected report and filters.</p>}</div>
      </> : null}
    </section>
  </div>
}
