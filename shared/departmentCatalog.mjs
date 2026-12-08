/**
 * Shared department catalogue for the Vite client and Express API.
 * EE is retained only to represent the existing Electrical Engineering
 * student accurately; it is not part of the initial five-department set.
 */
export const DEPARTMENTS = Object.freeze([
  Object.freeze({ code: 'CSE', name: 'Computer Science & Engineering' }),
  Object.freeze({ code: 'IT', name: 'Information Technology' }),
  Object.freeze({ code: 'ECE', name: 'Electronics & Communication Engineering' }),
  Object.freeze({ code: 'ME', name: 'Mechanical Engineering' }),
  Object.freeze({ code: 'CE', name: 'Civil Engineering' }),
  Object.freeze({ code: 'EE', name: 'Electrical Engineering', legacy: true }),
])

export const INITIAL_DEPARTMENTS = Object.freeze(DEPARTMENTS.filter((department) => !department.legacy))
export const DEPARTMENT_CODES = Object.freeze(DEPARTMENTS.map((department) => department.code))

const departmentsByCode = new Map(DEPARTMENTS.map((department) => [department.code, department]))

export function getDepartmentName(code) {
  return departmentsByCode.get(code)?.name || code || 'Department not specified'
}
