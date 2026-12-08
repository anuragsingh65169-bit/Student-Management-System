import { getDepartmentName } from '../../../../shared/departmentCatalog.mjs'

export default function StudentTable({ students, onView, onEdit, onDelete, deletingId }) {
  if (!students.length) {
    return (
      <div className="student-empty-state">
        <h2>No students match your filters</h2>
        <p>Try a different search term or adjust the department and status filters.</p>
      </div>
    )
  }

  return (
    <div className="student-table-wrap">
      <table className="student-table">
        <thead>
          <tr>
            <th scope="col">Student ID</th>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Department</th>
            <th scope="col">Semester</th>
            <th scope="col">Status</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.studentId}>
              <td className="student-id-cell">{student.studentId}</td>
              <td className="student-name-cell">{student.fullName}</td>
              <td>{student.email}</td>
              <td>{getDepartmentName(student.department)}</td>
              <td>{student.semester}</td>
              <td><span className={`status-badge ${student.status === 'Active' ? 'status-active' : 'status-inactive'}`}>{student.status}</span></td>
              <td>
                <div className="student-row-actions">
                  <button type="button" className="text-action" onClick={() => onView(student)} disabled={Boolean(deletingId)}>View</button>
                  {onEdit && <button type="button" className="text-action" onClick={() => onEdit(student)} disabled={Boolean(deletingId)}>Edit</button>}
                  {onDelete && <button type="button" className="text-action text-action-danger" onClick={() => onDelete(student)} disabled={Boolean(deletingId)}>
                    {deletingId === student.studentId ? 'Deleting…' : 'Delete'}
                  </button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
