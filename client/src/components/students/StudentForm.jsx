import { useState } from 'react'
import { DEPARTMENTS, INITIAL_DEPARTMENTS } from '../../../../shared/departmentCatalog.mjs'
import { isValidDate } from '../../utils/formatters.js'

const programs = [
  'B.Tech Computer Science and Engineering',
  'B.Tech Information Technology',
  'B.Tech Electronics and Communication Engineering',
  'B.Tech Mechanical Engineering',
  'B.Tech Civil Engineering',
  'B.Tech Electrical Engineering',
  'BCA',
  'BBA',
  'M.Tech Computer Science',
]

const blankStudent = {
  fullName: '', email: '', phoneNumber: '',
  department: INITIAL_DEPARTMENTS[0].code, program: programs[0], semester: '1',
  enrollmentDate: '', status: 'Active',
}

function validate(values) {
  const errors = {}
  for (const field of ['fullName', 'email', 'phoneNumber', 'department', 'program', 'semester', 'enrollmentDate', 'status']) {
    if (!String(values[field] ?? '').trim()) errors[field] = 'This field is required.'
  }
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.'
  if (values.phoneNumber) {
    const phoneNumber = values.phoneNumber.trim()
    const digitCount = (phoneNumber.match(/\d/g) || []).length
    if (!/^[\d+().\s-]{7,20}$/.test(phoneNumber) || digitCount < 7 || digitCount > 15) errors.phoneNumber = 'Enter a valid phone number.'
  }
  if (values.semester && (!Number.isInteger(Number(values.semester)) || Number(values.semester) < 1 || Number(values.semester) > 12)) errors.semester = 'Enter a semester from 1 to 12.'
  if (values.enrollmentDate && !isValidDate(values.enrollmentDate)) errors.enrollmentDate = 'Choose a valid enrollment date.'
  return errors
}

function FormField({ label, name, required = true, errors, children }) {
  const errorId = `${name}-error`
  return (
    <label className={`student-form-field${errors[name] ? ' has-error' : ''}`}>
      <span>{label}{required && <span className="required-mark" aria-hidden="true"> *</span>}</span>
      {children({ 'aria-invalid': Boolean(errors[name]), 'aria-describedby': errors[name] ? errorId : undefined, name })}
      {errors[name] && <span className="field-error" id={errorId}>{errors[name]}</span>}
    </label>
  )
}

export default function StudentForm({ student, onSubmit, onClose, onSaved, assignedDepartment }) {
  const departmentOptions = assignedDepartment
    ? DEPARTMENTS.filter(({ code }) => code === assignedDepartment || code === student?.department)
    : student?.department && !INITIAL_DEPARTMENTS.some(({ code }) => code === student.department)
    ? [...INITIAL_DEPARTMENTS, DEPARTMENTS.find(({ code }) => code === student.department)].filter(Boolean)
    : INITIAL_DEPARTMENTS
  const [values, setValues] = useState(() => student ? {
    ...student,
    semester: String(student.semester),
  } : { ...blankStudent, ...(assignedDepartment ? { department: assignedDepartment } : {}) })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const isEditing = Boolean(student)

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const fieldErrors = validate(values)
    setErrors(fieldErrors)
    setFormError('')
    if (Object.keys(fieldErrors).length) {
      setFormError('Please correct the highlighted fields.')
      return
    }

    setSaving(true)
    try {
      await onSubmit({ ...values, semester: Number(values.semester) })
      onSaved(isEditing ? 'Student record updated.' : 'Student added successfully.')
    } catch (error) {
      setFormError(error.message || 'The student record could not be saved.')
      setErrors(error.fields || {})
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}>
      <section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="student-form-title">
        <header className="student-modal-header">
          <div>
            <p className="eyebrow">STUDENT RECORD</p>
            <h2 id="student-form-title">{isEditing ? 'Edit student' : 'Add student'}</h2>
            {student && <p className="assigned-student-id">Student ID: <strong>{student.studentId}</strong></p>}
          </div>
          <button className="modal-close" type="button" onClick={onClose} disabled={saving} aria-label="Close form">×</button>
        </header>
        <form className="student-form" onSubmit={handleSubmit} noValidate>
          {formError && <p className="form-error student-form-error" role="alert">{formError}</p>}
          <FormField label="Full Name" name="fullName" errors={errors}>{(props) => <input {...props} type="text" autoComplete="name" value={values.fullName} onChange={(event) => updateField('fullName', event.target.value)} />}</FormField>
          <FormField label="Email" name="email" errors={errors}>{(props) => <input {...props} type="email" autoComplete="email" value={values.email} onChange={(event) => updateField('email', event.target.value)} />}</FormField>
          <FormField label="Phone Number" name="phoneNumber" errors={errors}>{(props) => <input {...props} type="tel" autoComplete="tel" value={values.phoneNumber} onChange={(event) => updateField('phoneNumber', event.target.value)} />}</FormField>
          <FormField label="Department" name="department" errors={errors}>{(props) => <select {...props} value={values.department} onChange={(event) => updateField('department', event.target.value)}>{departmentOptions.map((department) => <option key={department.code} value={department.code}>{department.name}{department.legacy ? ' (legacy record)' : ''}</option>)}</select>}</FormField>
          <FormField label="Program" name="program" errors={errors}>{(props) => <select {...props} value={values.program} onChange={(event) => updateField('program', event.target.value)}>{programs.map((program) => <option key={program}>{program}</option>)}</select>}</FormField>
          <FormField label="Semester" name="semester" errors={errors}>{(props) => <select {...props} value={values.semester} onChange={(event) => updateField('semester', event.target.value)}>{Array.from({ length: 8 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select>}</FormField>
          <FormField label="Enrollment Date" name="enrollmentDate" errors={errors}>{(props) => <input {...props} type="date" value={values.enrollmentDate} onChange={(event) => updateField('enrollmentDate', event.target.value)} />}</FormField>
          <FormField label="Status" name="status" errors={errors}>{(props) => <select {...props} value={values.status} onChange={(event) => updateField('status', event.target.value)}><option>Active</option><option>Inactive</option></select>}</FormField>
          <div className="student-form-actions">
            <button className="button button-outline" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : isEditing ? 'Save changes' : 'Add student'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
