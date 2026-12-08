import { useState } from 'react'

export default function RecordForm({ title, description, fields, initialValues = {}, validate, onSubmit, onSaved, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((field) => [field.name, initialValues[field.name] ?? field.defaultValue ?? ''])))
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: undefined }))
    setFormError('')
  }

  async function submit(event) {
    event.preventDefault()
    const errors = validate(values)
    setFieldErrors(errors)
    setFormError(Object.keys(errors).length ? 'Please correct the highlighted fields.' : '')
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      await onSubmit(values)
      await onSaved()
    } catch (error) {
      setFormError(error.message || 'The record could not be saved.')
      setFieldErrors(error.fields || {})
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose() }}>
      <section className="student-modal record-modal" role="dialog" aria-modal="true" aria-labelledby="record-form-title">
        <header className="student-modal-header">
          <div><p className="eyebrow">ADMINISTRATION</p><h2 id="record-form-title">{title}</h2>{description && <p className="record-form-description">{description}</p>}</div>
          <button className="modal-close" type="button" onClick={onClose} disabled={submitting} aria-label="Close form">×</button>
        </header>
        <form className="record-form" onSubmit={submit} noValidate>
          {formError && <p className="form-error record-form-error" role="alert">{formError}</p>}
          {fields.map((field) => {
            const errorId = `${field.name}-error`
            const common = {
              id: field.name,
              name: field.name,
              value: values[field.name],
              disabled: submitting || field.disabled,
              required: field.required !== false,
              'aria-invalid': Boolean(fieldErrors[field.name]),
              'aria-describedby': fieldErrors[field.name] ? errorId : undefined,
              onChange: (event) => change(field.name, event.target.value),
            }
            return (
              <label className={`record-field${fieldErrors[field.name] ? ' has-error' : ''}`} key={field.name} htmlFor={field.name}>
                <span>{field.label}{field.required !== false && <span className="required-mark" aria-hidden="true"> *</span>}</span>
                {field.type === 'select' ? (
                  <select {...common}>
                    {field.placeholder && <option value="">{field.placeholder}</option>}
                    {field.options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                  </select>
                ) : field.type === 'textarea' ? (
                  <textarea {...common} rows={field.rows || 3} maxLength={field.maxLength} />
                ) : (
                  <input {...common} type={field.type || 'text'} min={field.min} max={field.max} step={field.step} maxLength={field.maxLength} />
                )}
                {fieldErrors[field.name] && <span className="field-error" id={errorId}>{fieldErrors[field.name]}</span>}
                {field.hint && <span className="record-field-hint">{field.hint}</span>}
              </label>
            )
          })}
          <footer className="student-form-actions record-form-actions">
            <button className="button button-outline" type="button" onClick={onClose} disabled={submitting}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save record'}</button>
          </footer>
        </form>
      </section>
    </div>
  )
}
