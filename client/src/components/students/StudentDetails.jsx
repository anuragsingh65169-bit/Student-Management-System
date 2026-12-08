import { formatDate } from '../../utils/formatters.js'
import { getDepartmentName } from '../../../../shared/departmentCatalog.mjs'

const fields = [
  ['Student ID', 'studentId'],
  ['Full Name', 'fullName'],
  ['Email', 'email'],
  ['Phone Number', 'phoneNumber'],
  ['Department', 'department'],
  ['Program', 'program'],
  ['Semester', 'semester'],
  ['Enrollment Date', 'enrollmentDate'],
  ['Status', 'status'],
]

export default function StudentDetails({ student, onClose }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="student-modal student-details-modal" role="dialog" aria-modal="true" aria-labelledby="student-details-title">
        <header className="student-modal-header">
          <div><p className="eyebrow">STUDENT RECORD</p><h2 id="student-details-title">Student details</h2></div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Close details">×</button>
        </header>
        <dl className="student-details-list">
          {fields.map(([label, key]) => (
            <div key={key}><dt>{label}</dt><dd>{key === 'status' ? <span className={`status-badge ${student.status === 'Active' ? 'status-active' : 'status-inactive'}`}>{student.status || 'Unknown'}</span> : key === 'enrollmentDate' ? formatDate(student[key]) : key === 'department' ? getDepartmentName(student.department) : student[key] || '—'}</dd></div>
          ))}
        </dl>
        <footer className="student-form-actions"><button className="button button-primary" type="button" onClick={onClose}>Close</button></footer>
      </section>
    </div>
  )
}

