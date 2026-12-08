import { students } from '../../data/mockData.js'

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function hasStudent(studentId) {
  return students.some((student) => student.studentId === studentId)
}

export function findStudent(studentId) {
  return students.find((student) => student.studentId === studentId)
}

export function sendError(response, status, message, fields) {
  return response.status(status).json({
    error: {
      message,
      ...(fields && Object.keys(fields).length ? { fields } : {}),
    },
  })
}

export function validateStudentReference(studentId) {
  if (typeof studentId !== 'string' || !studentId.trim()) return 'Student ID is required.'
  if (!hasStudent(studentId)) return 'Student ID does not reference an existing student.'
  return null
}

export function normalizeText(value) {
  return String(value ?? '').trim()
}

export function filterByQuery(records, query, fields) {
  return records.filter((record) => fields.every(([queryKey, recordKey, exact = false]) => {
    if (query[queryKey] === undefined || query[queryKey] === '') return true
    const expected = String(query[queryKey]).trim().toLowerCase()
    const actual = String(record[recordKey] ?? '').toLowerCase()
    return exact ? actual === expected : actual.includes(expected)
  }))
}

export function generateId(prefix, records, counter) {
  let id
  do {
    id = `${prefix}${String(counter.value++).padStart(3, '0')}`
  } while (records.some((record) => record.id === id))
  return id
}
