import { Router } from 'express'
import { createAccount, findAccount, listAccounts, publicAccount, updateAccount } from '../auth/accounts.js'
import { ROLE_PERMISSIONS, PERMISSIONS, requirePermission } from '../auth/permissions.js'
import { DEPARTMENT_CODES } from '../../../shared/departmentCatalog.mjs'
import { students } from '../../data/mockData.js'
import { revokeUserSessions } from '../auth/sessions.js'

const router = Router()
const hierarchy = { dean: 4, hod: 3, admin: 2, student: 1 }
const allowedTargets = { dean: ['hod', 'admin', 'student'], hod: ['admin', 'student'] }
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function fail(res, status, message, fields) {
  return res.status(status).json({ error: { message, ...(fields ? { fields } : {}) } })
}
function targetInScope(actor, target) {
  if (!target || target.role === 'dean' || target.userId === actor.userId) return false
  if (actor.role === 'dean') return hierarchy[target.role] < hierarchy.dean
  if (actor.role !== 'hod' || !['admin', 'student'].includes(target.role)) return false
  if (target.role === 'admin') return target.department === actor.department
  const student = students.find((item) => item.studentId === target.studentId)
  return Boolean(student && student.department === actor.department)
}
function scopeList(actor) {
  return listAccounts().filter((account) => targetInScope(actor, account) || (actor.role === 'dean' && account.role !== 'dean'))
}
function publicChanged(account) {
  return publicAccount(account)
}

router.get('/users', requirePermission('MANAGE_USERS'), (req, res) => res.json({ data: scopeList(req.auth).map(publicAccount) }))

router.post('/users', requirePermission('MANAGE_USERS'), (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}
  const fields = {}
  if (!allowedTargets[req.auth.role]?.includes(body.role)) fields.role = 'You cannot create an account at this role level.'
  if (typeof body.userId !== 'string' || !/^[A-Za-z0-9._-]{3,40}$/.test(body.userId.trim())) fields.userId = 'Use 3–40 letters, numbers, dots, dashes or underscores.'
  if (typeof body.displayName !== 'string' || !body.displayName.trim()) fields.displayName = 'Display name is required.'
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) fields.password = 'Use a password from 8 to 128 characters.'
  if (body.email && (typeof body.email !== 'string' || !emailPattern.test(body.email.trim()))) fields.email = 'Enter a valid email address.'
  if (body.department && !DEPARTMENT_CODES.includes(body.department)) fields.department = 'Choose a valid department code.'
  if (body.role === 'hod' && !body.department) fields.department = 'An HOD account must be assigned to a department.'
  if (body.role === 'student' && body.department !== undefined) fields.department = 'Student account department comes from its linked student record.'
  if (body.role === 'student') {
    const record = students.find((item) => item.studentId === body.studentId)
    if (!record) fields.studentId = 'Choose an existing student record.'
    else if (req.auth.role === 'hod' && record.department !== req.auth.department) fields.studentId = 'Student must belong to your assigned department.'
    else if (listAccounts().some((account) => account.studentId === body.studentId)) fields.studentId = 'A login account is already linked to this student. Reactivate it if needed.'
  }
  if (body.role === 'admin' && req.auth.role === 'hod' && body.department && body.department !== req.auth.department) fields.department = 'HOD-created Admin accounts are assigned to your department.'
  if (Object.keys(fields).length) return fail(res, 400, 'Please correct the account fields.', fields)
  const values = { ...body, department: req.auth.role === 'hod' ? req.auth.department : (body.department || undefined) }
  const account = createAccount(values)
  if (!account) return fail(res, 409, 'That user ID or email is already registered.')
  return res.status(201).json({ data: publicChanged(account) })
})

router.patch('/users/:userId/permissions', requirePermission('MANAGE_PERMISSIONS'), (req, res) => {
  const target = findAccount(req.params.userId)
  if (!target || !targetInScope(req.auth, target)) return fail(res, 404, 'Managed account not found.')
  if (req.auth.role === 'hod' && target.role !== 'admin') return fail(res, 403, 'HOD accounts may adjust permissions only for assigned-department Admin accounts.')
  if (target.role === 'dean' || target.userId === req.auth.userId) return fail(res, 403, 'Dean and your own authority settings are protected.')
  const permissions = req.body?.permissions
  if (!Array.isArray(permissions) || permissions.some((permission) => !PERMISSIONS.includes(permission))) return fail(res, 400, 'Choose valid permissions.')
  if (permissions.some((permission) => !ROLE_PERMISSIONS[target.role].includes(permission))) return fail(res, 400, 'A role cannot be granted permissions outside its role limits.')
  updateAccount(target, { permissions })
  return res.json({ data: publicChanged(target) })
})

router.patch('/users/:userId', requirePermission('MANAGE_USERS'), (req, res) => {
  const target = findAccount(req.params.userId)
  if (!target || !targetInScope(req.auth, target)) return fail(res, 404, 'Managed account not found.')
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}
  const allowed = ['displayName', 'email', 'password', 'department', 'active', 'role', 'studentId']
  if (Object.keys(body).some((key) => !allowed.includes(key))) return fail(res, 400, 'Permissions and user ID cannot be changed through this endpoint.')
  if (target.role === 'dean' || target.userId === req.auth.userId) return fail(res, 403, 'You cannot change your own account through user management.')
  if (body.role !== undefined && !allowedTargets[req.auth.role]?.includes(body.role)) return fail(res, 403, 'You cannot assign an account at this role level.')
  if (body.displayName !== undefined && (typeof body.displayName !== 'string' || !body.displayName.trim())) return fail(res, 400, 'Display name is required.')
  if (body.email && (typeof body.email !== 'string' || !emailPattern.test(body.email.trim()))) return fail(res, 400, 'Enter a valid email address.')
  if (body.email && listAccounts().some((account) => account.userId !== target.userId && account.emails?.some((email) => email.toLowerCase() === body.email.trim().toLowerCase()))) return fail(res, 409, 'That email address is already in use.')
  if (body.password !== undefined && (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128)) return fail(res, 400, 'Use a password from 8 to 128 characters.')
  if (body.active !== undefined && typeof body.active !== 'boolean') return fail(res, 400, 'Account status must be a boolean value.')
  const nextRole = body.role || target.role
  if (body.department !== undefined && !['admin', 'hod'].includes(nextRole)) return fail(res, 400, 'Student accounts use the department on their linked student profile.')
  if (body.department !== undefined && req.auth.role !== 'dean' && nextRole === target.role) return fail(res, 403, 'Only Dean may change an existing HOD or Admin department assignment.')
  if (body.department && !DEPARTMENT_CODES.includes(body.department)) return fail(res, 400, 'Choose a valid department code.')

  let assignedDepartment = body.department !== undefined ? body.department : target.department
  if (req.auth.role === 'hod' && ['admin', 'hod'].includes(nextRole)) {
    if (body.department && body.department !== req.auth.department) return fail(res, 403, 'HOD-created or promoted Admin accounts stay in the assigned department.')
    assignedDepartment = req.auth.department
  }
  if (nextRole === 'hod' && !assignedDepartment) return fail(res, 400, 'An HOD account must be assigned to a department.')

  let linkedStudentId = target.studentId
  if (nextRole === 'student') {
    linkedStudentId = body.studentId ?? (target.role === 'student' ? target.studentId : '')
    const record = students.find((item) => item.studentId === linkedStudentId)
    if (!record) return fail(res, 400, 'Choose an existing student record.', { studentId: 'A Student account must be linked to a student record.' })
    if (req.auth.role === 'hod' && record.department !== req.auth.department) return fail(res, 403, 'The linked student must belong to your assigned department.')
    if (listAccounts().some((account) => account !== target && account.studentId === linkedStudentId)) return fail(res, 409, 'A login account is already linked to this student.')
  } else if (body.studentId !== undefined) {
    return fail(res, 400, 'Only Student accounts may be linked to a student record.')
  }

  const updates = { ...body }
  if (body.role !== undefined) {
    updates.role = nextRole
    updates.department = nextRole === 'student' ? '' : assignedDepartment || ''
  }
  if (nextRole === 'student') updates.studentId = linkedStudentId
  updateAccount(target, updates)
  if (body.password || body.role !== undefined) revokeUserSessions(target.userId)
  return res.json({ data: publicChanged(target) })
})

router.delete('/users/:userId', requirePermission('MANAGE_USERS'), (req, res) => {
  const target = findAccount(req.params.userId)
  if (!target || !targetInScope(req.auth, target)) return fail(res, 404, 'Managed account not found.')
  if (target.role === 'dean' || target.userId === req.auth.userId) return fail(res, 403, 'Dean and your own account cannot be deactivated here.')
  updateAccount(target, { active: false })
  revokeUserSessions(target.userId)
  return res.json({ data: publicChanged(target) })
})

export default router
