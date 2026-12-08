import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { DEPARTMENT_CODES } from '../../../shared/departmentCatalog.mjs'
import { ROLE_PERMISSIONS } from './permissions.js'

const configuredHodDepartment = process.env.SMSS_HOD_DEPARTMENT || 'CSE'
if (!DEPARTMENT_CODES.includes(configuredHodDepartment)) {
  throw new Error(`SMSS_HOD_DEPARTMENT must be one of: ${DEPARTMENT_CODES.join(', ')}`)
}

// Fixed demo accounts. Passwords are stored as salted scrypt hashes, not clear text.
const accounts = [
  { userId: 'admin', emails: ['admin@example.edu'], displayName: 'Demo Administrator', role: 'admin', salt: '91805e7b99cf30644e8bcec0d955c2e1', passwordHash: '392d2ceb88da433c76d6824760ff8de1ff62318a2027309c9c71ee24496476d80571a1ceb82a007177936d28c3b190d65f1a38454ca8d8537e0de4c1887975ae' },
  { userId: 'student101', emails: ['aarav.sharma@example.edu'], displayName: 'Aarav Sharma', role: 'student', studentId: 'STU2026001', salt: '8b51d41f8853ccd53bdbea692ac1f945', passwordHash: '2433dcc75cb7140e1159facef0d57ba2ecbce03dce1a04673cfc045a1bc9feb9156255e1389d780a8fe255f5af2f2807352689f18f5e5fba77e937e37671ea01' },
  { userId: 'DEAN001', emails: [], displayName: 'Dr. Kavita Rao', role: 'dean', salt: '403476d49a98182bcd7df30681a8a01c', passwordHash: 'b563846079f0829b54e792f9ec22c8dae6202a898b62252896763745cfc7ce5a3459f4f676c9c0d574ca8a9a630f233e18e5277a754f6069c1b5c637d7b26f17' },
  { userId: 'HOD001', emails: [], displayName: `${configuredHodDepartment} Department HOD`, role: 'hod', department: configuredHodDepartment, salt: '0035a488c1cbdcd4adab4f6e7d04c171', passwordHash: '28a7346617829ea372ff4300ebf41d9d705f679edb0d60d85f723b7afe0fe89233dbc9d8ce9630c5ff0c4242fbe7d3544ce6de5ffeae3b1f96792a6aa874bd84' },
]

for (const account of accounts) {
  account.active = true
  account.permissions = [...ROLE_PERMISSIONS[account.role]]
}

export function findAccount(userId) {
  const identity = String(userId || '').trim().toLowerCase()
  return accounts.find((account) => account.userId.toLowerCase() === identity || account.emails?.some((email) => email.toLowerCase() === identity)) || null
}

export function findStudentAccount(studentId) {
  return accounts.find((account) => account.studentId === studentId) || null
}

export function listAccounts() { return accounts }

export function createAccount(values) {
  const userId = String(values.userId || '').trim()
  const email = String(values.email || '').trim()
  if (findAccount(userId) || (email && findAccount(email))) return null
  const salt = randomBytes(16)
  const passwordHash = scryptSync(values.password.slice(0, 128), salt, 64).toString('hex')
  const account = {
    userId, emails: email ? [email] : [], displayName: String(values.displayName || '').trim(), role: values.role,
    ...(values.department ? { department: values.department } : {}),
    ...(values.studentId ? { studentId: values.studentId } : {}),
    salt: salt.toString('hex'), passwordHash, active: true,
    permissions: [...ROLE_PERMISSIONS[values.role]],
  }
  accounts.push(account)
  return account
}

export function updateAccount(account, values) {
  if (values.role !== undefined && values.role !== account.role) {
    account.role = values.role
    account.permissions = [...ROLE_PERMISSIONS[values.role]]
  }
  if (values.studentId !== undefined) {
    if (values.role === 'student' || (values.role === undefined && account.role === 'student')) account.studentId = values.studentId
    else if (values.role !== undefined) delete account.studentId
  }
  if (values.role !== undefined && values.role !== 'student') delete account.studentId
  if (values.displayName !== undefined) account.displayName = String(values.displayName).trim()
  if (values.email !== undefined) account.emails = values.email ? [String(values.email).trim()] : []
  if (values.department !== undefined) {
    if (values.department) account.department = values.department
    else delete account.department
  }
  if (values.permissions !== undefined) account.permissions = [...values.permissions]
  if (values.active !== undefined) account.active = Boolean(values.active)
  if (values.password) {
    const salt = randomBytes(16)
    account.salt = salt.toString('hex')
    account.passwordHash = scryptSync(values.password.slice(0, 128), salt, 64).toString('hex')
  }
  return account
}

export function verifyPassword(account, password) {
  if (!account || typeof password !== 'string' || password.length > 128) return false
  const expected = Buffer.from(account.passwordHash, 'hex')
  const actual = scryptSync(password, Buffer.from(account.salt, 'hex'), expected.length)
  return timingSafeEqual(expected, actual)
}

export function publicAccount(account) {
  if (!account) return null
  return {
    userId: account.userId,
    displayName: account.displayName,
    role: account.role,
    ...(account.studentId ? { studentId: account.studentId } : {}),
    ...(account.department ? { department: account.department } : {}),
    ...(account.emails?.[0] ? { email: account.emails[0] } : {}),
    active: account.active !== false,
    permissions: [...(account.permissions || ROLE_PERMISSIONS[account.role] || [])],
  }
}

export function listHodAccounts() {
  return accounts.filter((account) => account.role === 'hod').map(publicAccount)
}
