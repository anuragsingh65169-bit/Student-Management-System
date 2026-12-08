import { useCallback, useEffect, useMemo, useState } from 'react'
import StudentDetails from '../../components/students/StudentDetails.jsx'
import StudentForm from '../../components/students/StudentForm.jsx'
import StudentTable from '../../components/students/StudentTable.jsx'
import { DEPARTMENTS } from '../../../../shared/departmentCatalog.mjs'
import { createStudent, deleteStudent, getStudents, updateStudent } from '../../services/studentService.js'
import { useAuth } from '../../auth/AuthContext.jsx'

export default function StudentsPage() {
  const { user } = useAuth()
  const departmentOptions = DEPARTMENTS.filter((item) => !user.department || item.code === user.department)
  const canCreate = user.permissions?.includes('CREATE')
  const canEdit = user.permissions?.includes('EDIT')
  const canDelete = user.permissions?.includes('DELETE')
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [semester, setSemester] = useState('')
  const [status, setStatus] = useState('')
  const [sortBy, setSortBy] = useState('name')
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deletingId, setDeletingId] = useState('')

  const loadStudents = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const records = await getStudents()
      if (!Array.isArray(records)) throw new Error('The student service returned an unexpected response.')
      setStudents(records)
      return true
    } catch (error) {
      setLoadError(error.message || 'Student records could not be loaded.')
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadStudents() }, [loadStudents, retryKey])

  const visibleStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students
      .filter((student) => !query || [student.studentId, student.fullName, student.email].some((value) => String(value ?? '').toLowerCase().includes(query)))
      .filter((student) => !department || student.department === department)
      .filter((student) => !semester || String(student.semester) === semester)
      .filter((student) => !status || student.status === status)
      .sort((first, second) => sortBy === 'id'
        ? String(first.studentId ?? '').localeCompare(String(second.studentId ?? ''))
        : String(first.fullName ?? '').localeCompare(String(second.fullName ?? '')))
  }, [students, search, department, semester, status, sortBy])
  const semesters = [...new Set(students.map((student) => String(student.semester ?? '')).filter(Boolean))].sort((a, b) => Number(a) - Number(b))

  function openAdd() {
    setNotice(null)
    setDialog({ type: 'add' })
  }

  function openEdit(student) {
    setNotice(null)
    setDialog({ type: 'edit', student })
  }

  async function saveStudent(values) {
    if (dialog.type === 'edit') return updateStudent(dialog.student.studentId, values)
    return createStudent(values)
  }

  async function completeSave(message) {
    setDialog(null)
    const refreshed = await loadStudents()
    setNotice({
      type: 'success',
      message: refreshed ? message : `${message} The save succeeded, but the student list could not refresh. Retry to view the latest records.`,
    })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const student = deleteTarget
    setDeletingId(student.studentId)
    setNotice(null)
    try {
      await deleteStudent(student.studentId)
      setDeleteTarget(null)
      const refreshed = await loadStudents()
      setNotice({ type: 'success', message: refreshed ? `${student.fullName} was deleted.` : `${student.fullName} was deleted, but the student list could not refresh. Retry to view the latest records.` })
    } catch (error) {
      setNotice({ type: 'error', message: error.message || 'The student could not be deleted.' })
    } finally {
      setDeletingId('')
    }
  }

  return (
    <>
      <div className="students-page-heading">
        <div>
          <p className="eyebrow">RECORDS</p>
          <h1>Students</h1>
          <p className="intro">View and maintain student enrollment records.</p>
        </div>
        {canCreate && <button className="button button-primary" type="button" onClick={openAdd}>Add student</button>}
      </div>

      {notice && <p className={`student-notice ${notice.type === 'error' ? 'notice-error' : 'notice-success'}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.message}</p>}

      <section className="student-records-panel" aria-label="Student records">
        <div className="student-toolbar">
          <label className="student-search-field">
            <span>Search students</span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ID, name or email" />
          </label>
          <label className="student-filter-field">
            <span>Department</span>
            <select value={department} onChange={(event) => setDepartment(event.target.value)}>
              <option value="">All departments</option>
              {departmentOptions.map((departmentOption) => <option key={departmentOption.code} value={departmentOption.code}>{departmentOption.name}{departmentOption.legacy ? ' (legacy)' : ''}</option>)}
            </select>
          </label>
          <label className="student-filter-field">
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option><option>Active</option><option>Inactive</option>
            </select>
          </label>
          <label className="student-filter-field">
            <span>Semester</span>
            <select value={semester} onChange={(event) => setSemester(event.target.value)}>
              <option value="">All semesters</option>
              {semesters.map((value) => <option key={value} value={value}>Semester {value}</option>)}
            </select>
          </label>
          <label className="student-filter-field student-sort-field">
            <span>Sort by</span>
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="name">Name</option><option value="id">Student ID</option>
            </select>
          </label>
        </div>

        {loading ? (
          <p className="student-loading" role="status">Loading student records…</p>
        ) : loadError ? (
          <div className="student-load-error" role="alert">
            <p>{loadError}</p>
            <button className="button button-outline" type="button" onClick={() => setRetryKey((key) => key + 1)}>Retry</button>
          </div>
        ) : students.length === 0 ? (
          <div className="student-empty-state"><h2>No student records yet</h2><p>Add a student to begin the register.</p></div>
        ) : (
          <>
            <p className="student-result-count" aria-live="polite">Showing {visibleStudents.length} of {students.length} students</p>
            <StudentTable
              students={visibleStudents}
              onView={(student) => setDialog({ type: 'details', student })}
              onEdit={canEdit ? openEdit : undefined}
              onDelete={canDelete ? setDeleteTarget : undefined}
              deletingId={deletingId}
            />
          </>
        )}
      </section>

      {dialog?.type === 'add' && <StudentForm assignedDepartment={['hod', 'admin'].includes(user.role) ? user.department : undefined} onSubmit={saveStudent} onClose={() => setDialog(null)} onSaved={completeSave} />}
      {dialog?.type === 'edit' && <StudentForm key={dialog.student.studentId} student={dialog.student} assignedDepartment={['hod', 'admin'].includes(user.role) ? user.department : undefined} onSubmit={saveStudent} onClose={() => setDialog(null)} onSaved={completeSave} />}
      {dialog?.type === 'details' && <StudentDetails student={dialog.student} onClose={() => setDialog(null)} />}

      {deleteTarget && (
        <div className="modal-backdrop" role="presentation">
          <section className="student-modal delete-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <header className="student-modal-header">
              <div><p className="eyebrow">CONFIRM ACTION</p><h2 id="delete-title">Delete student record?</h2></div>
              <button className="modal-close" type="button" onClick={() => setDeleteTarget(null)} disabled={Boolean(deletingId)} aria-label="Close confirmation">×</button>
            </header>
            <p className="delete-confirm-copy">Delete <strong>{deleteTarget.fullName}</strong> ({deleteTarget.studentId})? This action cannot be undone.</p>
            <footer className="student-form-actions">
              <button className="button button-outline" type="button" onClick={() => setDeleteTarget(null)} disabled={Boolean(deletingId)}>Cancel</button>
              <button className="button button-danger" type="button" onClick={confirmDelete} disabled={Boolean(deletingId)}>{deletingId ? 'Deleting…' : 'Delete student'}</button>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}
