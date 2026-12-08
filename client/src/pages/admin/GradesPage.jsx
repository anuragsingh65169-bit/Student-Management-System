import { useCallback, useMemo, useState } from 'react'
import DeleteConfirmation from '../../components/admin/DeleteConfirmation.jsx'
import ManagementNotice from '../../components/admin/ManagementNotice.jsx'
import ManagementPageHeader from '../../components/admin/ManagementPageHeader.jsx'
import RecordForm from '../../components/admin/RecordForm.jsx'
import RecordLoadState from '../../components/admin/RecordLoadState.jsx'
import RecordTable from '../../components/admin/RecordTable.jsx'
import BarChart from '../../components/visualizations/BarChart.jsx'
import ProgressBar from '../../components/visualizations/ProgressBar.jsx'
import useAdminRecords from '../../hooks/useAdminRecords.js'
import { getStudents } from '../../services/studentService.js'
import { createGrade, deleteGrade, getGrades, updateGrade } from '../../services/gradeService.js'
import { formatDate, isValidDate } from '../../utils/formatters.js'
import { getGradeScore } from '../../utils/recordMetrics.js'
import { DEPARTMENTS } from '../../../../shared/departmentCatalog.mjs'
import { useAuth } from '../../auth/AuthContext.jsx'

function validate(values) {
  const errors = {}
  for (const key of ['studentId', 'subject', 'assessment', 'marksObtained', 'maxMarks', 'assessmentDate']) {
    if (String(values[key] ?? '').trim() === '') errors[key] = 'This field is required.'
  }
  const marks = Number(values.marksObtained)
  const maximum = Number(values.maxMarks)
  if (values.maxMarks !== '' && (!Number.isFinite(maximum) || maximum <= 0)) errors.maxMarks = 'Maximum marks must be greater than zero.'
  if (values.marksObtained !== '' && !Number.isFinite(marks)) errors.marksObtained = 'Enter a valid number.'
  else if (Number.isFinite(marks) && Number.isFinite(maximum) && (marks < 0 || marks > maximum)) errors.marksObtained = 'Marks must be between zero and maximum marks.'
  if (values.assessmentDate && !isValidDate(values.assessmentDate)) errors.assessmentDate = 'Choose a valid date.'
  return errors
}

export default function GradesPage() {
  const { user } = useAuth()
  const canCreate = user.permissions?.includes('CREATE')
  const canEdit = user.permissions?.includes('EDIT')
  const canDelete = user.permissions?.includes('DELETE')
  const departmentOptions = DEPARTMENTS.filter((item) => !user.department || item.code === user.department)
  const loader = useCallback(async () => {
    const [records, students] = await Promise.all([getGrades(), getStudents()])
    return { records, students }
  }, [])
  const { records, data, loading, error, refresh, retry } = useAdminRecords(loader)
  const students = data?.students || []
  const studentNames = useMemo(() => new Map(students.map((student) => [student.studentId, student.fullName])), [students])
  const studentById = useMemo(() => new Map(students.map((student) => [student.studentId, student])), [students])
  const [filters, setFilters] = useState({ studentId: '', department: '', semester: '', subject: '', assessment: '' })
  const [formRecord, setFormRecord] = useState(undefined)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState(null)

  const visibleRecords = useMemo(() => records.filter((record) =>
    (!filters.studentId || record.studentId === filters.studentId)
    && (!filters.department || studentById.get(record.studentId)?.department === filters.department)
    && (!filters.semester || String(studentById.get(record.studentId)?.semester) === filters.semester)
    && (!filters.subject || String(record.subject ?? '').toLowerCase().includes(filters.subject.trim().toLowerCase()))
    && (!filters.assessment || String(record.assessment ?? '').toLowerCase().includes(filters.assessment.trim().toLowerCase())),
  ), [records, filters, studentById])
  const semesters = [...new Set(students.map((student) => String(student.semester ?? '')).filter(Boolean))].sort((a, b) => Number(a) - Number(b))
  const summary = useMemo(() => {
    const bySubject = new Map()
    let totalMarks = 0
    let totalMaximum = 0
    let validCount = 0
    for (const record of visibleRecords) {
      const score = getGradeScore(record)
      if (!score) continue
      validCount += 1
      totalMarks += score.marks
      totalMaximum += score.maximum
      const subject = String(record.subject || '').trim() || 'Subject not specified'
      const current = bySubject.get(subject) || { marks: 0, maximum: 0 }
      current.marks += score.marks
      current.maximum += score.maximum
      bySubject.set(subject, current)
    }
    const bySemester = new Map()
    for (const record of visibleRecords) {
      const score = getGradeScore(record)
      const semester = studentById.get(record.studentId)?.semester
      if (!score || semester === undefined || semester === null) continue
      const current = bySemester.get(String(semester)) || { marks: 0, maximum: 0 }
      current.marks += score.marks
      current.maximum += score.maximum
      bySemester.set(String(semester), current)
    }
    return {
      validCount,
      average: totalMaximum ? (totalMarks / totalMaximum) * 100 : null,
      subjects: [...bySubject].map(([label, result]) => ({ label, value: (result.marks / result.maximum) * 100, tone: 'bar-indigo' })),
      semesters: [...bySemester].map(([label, result]) => ({ label: `Semester ${label}`, value: (result.marks / result.maximum) * 100, tone: 'bar-teal' })).sort((a, b) => Number(a.label.slice(9)) - Number(b.label.slice(9))),
    }
  }, [visibleRecords, studentById])

  const fields = [
    { name: 'studentId', label: 'Student', type: 'select', placeholder: 'Select a student', options: students.map((student) => ({ value: student.studentId, label: `${student.fullName} · ${student.studentId}` })) },
    { name: 'subject', label: 'Subject', type: 'text' },
    { name: 'assessment', label: 'Assessment', type: 'text' },
    { name: 'marksObtained', label: 'Marks obtained', type: 'number', min: 0, step: 'any' },
    { name: 'maxMarks', label: 'Maximum marks', type: 'number', min: 0.01, step: 'any' },
    { name: 'assessmentDate', label: 'Assessment date', type: 'date' },
  ]

  async function save(values) {
    const payload = { ...values, marksObtained: Number(values.marksObtained), maxMarks: Number(values.maxMarks) }
    if (formRecord) return updateGrade(formRecord.id, payload)
    return createGrade(payload)
  }

  async function saved() {
    const wasEditing = Boolean(formRecord)
    setFormRecord(undefined)
    const refreshed = await refresh()
    setNotice({ type: 'success', message: refreshed ? (wasEditing ? 'Grade updated.' : 'Grade recorded.') : 'Grade saved, but the list could not refresh. Retry to view the latest records.' })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setPending(true)
    try {
      await deleteGrade(deleteTarget.id)
      setDeleteTarget(null)
      const refreshed = await refresh()
      setNotice({ type: 'success', message: refreshed ? 'Grade deleted.' : 'Grade deleted, but the list could not refresh. Retry to view the latest records.' })
    } catch (deleteError) {
      setDeleteTarget(null)
      setNotice({ type: 'error', message: deleteError.message || 'Grade could not be deleted.' })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <ManagementPageHeader title="Grades" description="Maintain assessment results recorded for students." actionLabel={canCreate ? 'Add grade' : undefined} actionDisabled={loading || Boolean(error) || students.length === 0} onAction={() => { setNotice(null); setFormRecord(null) }} />
      <ManagementNotice notice={notice} />
      {!loading && !error && <section className="grade-summary-grid" aria-label="Grade summary">
        <article className="grade-summary-metric"><span>Valid assessments in view</span><strong>{summary.validCount}</strong><small>Missing or invalid marks are excluded from summaries.</small></article>
        <article className="grade-summary-metric"><span>Weighted result</span><strong>{summary.average === null ? '—' : `${summary.average.toFixed(1)}%`}</strong><small>Total marks obtained divided by total maximum marks in the filtered results.</small></article>
        <BarChart title="Subject-wise performance" description="Weighted marks across the current filtered assessment records." items={summary.subjects} emptyMessage="No valid marks are available for these filters." formatValue={(value) => `${value.toFixed(1)}%`} />
        <BarChart title="Semester-wise performance" description="Weighted result grouped by each student's current semester." items={summary.semesters} emptyMessage="No semester-linked results are available for these filters." formatValue={(value) => `${value.toFixed(1)}%`} />
      </section>}
      <section className="management-panel" aria-label="Grade records">
        <div className="management-filters">
          <label><span>Department</span><select value={filters.department} onChange={(event) => setFilters({ ...filters, department: event.target.value })}><option value="">All departments in scope</option>{departmentOptions.map((item) => <option key={item.code} value={item.code}>{item.name}{item.legacy ? ' (legacy)' : ''}</option>)}</select></label>
          <label><span>Semester</span><select value={filters.semester} onChange={(event) => setFilters({ ...filters, semester: event.target.value })}><option value="">All semesters</option>{semesters.map((value) => <option key={value} value={value}>Semester {value}</option>)}</select></label>
          <label><span>Student</span><select value={filters.studentId} onChange={(event) => setFilters({ ...filters, studentId: event.target.value })}><option value="">All students</option>{students.map((student) => <option value={student.studentId} key={student.studentId}>{student.fullName}</option>)}</select></label>
          <label><span>Subject</span><input value={filters.subject} onChange={(event) => setFilters({ ...filters, subject: event.target.value })} placeholder="Filter subject" /></label>
          <label><span>Assessment</span><input value={filters.assessment} onChange={(event) => setFilters({ ...filters, assessment: event.target.value })} placeholder="Filter assessment" /></label>
        </div>
        <RecordLoadState loading={loading} error={error} onRetry={retry}>
          <p className="management-result-count" aria-live="polite">Showing {visibleRecords.length} of {records.length} records</p>
          <RecordTable records={visibleRecords} emptyTitle={records.length ? 'No matching records' : 'No grades recorded yet'} emptyMessage={records.length ? 'Change the filters to see grade entries.' : 'Add a grade to begin the assessment register.'} columns={[
            { key: 'student', label: 'Student', render: (record) => <><strong>{studentNames.get(record.studentId) || 'Student unavailable'}</strong><small>{record.studentId}</small></> },
            { key: 'subject', label: 'Subject' },
            { key: 'assessment', label: 'Assessment' },
            { key: 'marks', label: 'Marks', numeric: true, render: (record) => { const score = getGradeScore(record); return score ? `${score.marks} / ${score.maximum}` : '—' } },
            { key: 'percentage', label: 'Result', render: (record) => { const score = getGradeScore(record); return score ? <ProgressBar label={`${record.subject} assessment result`} value={score.percentage} /> : <span className="missing-grade">Marks unavailable</span> } },
            { key: 'assessmentDate', label: 'Date', render: (record) => formatDate(record.assessmentDate) },
          ]} getActions={(record) => [
            ...(canEdit ? [{ label: 'Edit', onClick: () => { setNotice(null); setFormRecord(record) } }] : []),
            ...(canDelete ? [{ label: 'Delete', danger: true, onClick: () => setDeleteTarget(record) }] : []),
          ]} />
        </RecordLoadState>
      </section>
      {formRecord !== undefined && (formRecord ? canEdit : canCreate) && <RecordForm title={formRecord ? 'Edit grade' : 'Add grade'} fields={fields} initialValues={formRecord || {}} validate={validate} onSubmit={save} onSaved={saved} onClose={() => setFormRecord(undefined)} />}
      {deleteTarget && <DeleteConfirmation title="Delete grade record?" message={`Delete ${deleteTarget.assessment} for ${studentNames.get(deleteTarget.studentId) || deleteTarget.studentId}?`} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)} pending={pending} />}
    </>
  )
}
