import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { DEPARTMENTS } from '../../../shared/departmentCatalog.mjs'
import { createManagedUser, deactivateManagedUser, getManagedUsers, updateManagedUser, updateManagedUserPermissions } from '../services/userService.js'

const initial = { userId: '', displayName: '', email: '', password: '', role: 'student', department: '', studentId: '' }
const roleLabels = { hod: 'HOD', admin: 'Admin & Staff', student: 'Student' }
const grantable = ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'APPROVE', 'MANAGE_USERS', 'MANAGE_PERMISSIONS']
const rolePermissions = { hod: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'MANAGE_USERS', 'MANAGE_PERMISSIONS'], admin: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'APPROVE'], student: ['VIEW', 'CREATE', 'EDIT'] }

export default function UserManagementPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [values, setValues] = useState(initial)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [permissionEditor, setPermissionEditor] = useState(null)
  const [editing, setEditing] = useState(null)

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try { setUsers(await getManagedUsers()) } catch (err) { setError(err.message || 'Managed accounts could not be loaded.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { reload() }, [reload])
  const visible = useMemo(() => users.filter((account) => `${account.userId} ${account.displayName} ${account.role} ${account.department || ''}`.toLowerCase().includes(search.trim().toLowerCase())), [users, search])
  const roles = user.role === 'dean' ? ['hod', 'admin', 'student'] : ['admin', 'student']

  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    try {
      await createManagedUser({ ...values, department: values.department || undefined, studentId: values.studentId || undefined, email: values.email || undefined })
      setValues({ ...initial, role: roles.includes(values.role) ? values.role : roles[0], department: user.role === 'hod' ? user.department : '' })
      setNotice('Account created. The initial password is stored as a salted hash.')
      await reload()
    } catch (err) { setError(err.message || 'The account could not be created.') }
    finally { setSaving(false) }
  }
  async function deactivate(account) {
    if (!window.confirm(`Deactivate ${account.displayName} (${account.userId})?`)) return
    setError(''); setNotice('')
    try { await deactivateManagedUser(account.userId); setNotice('Account deactivated; its active sessions are no longer accepted.'); await reload() }
    catch (err) { setError(err.message || 'The account could not be deactivated.') }
  }
  async function reactivate(account) {
    setError(''); setNotice('')
    try { await updateManagedUser(account.userId, { active: true }); setNotice('Account reactivated. The account holder must sign in again.'); await reload() }
    catch (err) { setError(err.message || 'The account could not be reactivated.') }
  }
  async function savePermissions() {
    try { await updateManagedUserPermissions(permissionEditor.userId, permissionEditor.permissions); setPermissionEditor(null); setNotice('Permission changes saved.'); await reload() }
    catch (err) { setError(err.message || 'Permissions could not be saved.') }
  }
  async function saveAccount(event) {
    event.preventDefault(); setError('')
    try { await updateManagedUser(editing.userId, { displayName: editing.displayName, email: editing.email, role: editing.role, ...(editing.role === 'student' ? { studentId: editing.studentId } : {}), ...(editing.password ? { password: editing.password } : {}), ...(user.role === 'dean' && ['admin', 'hod'].includes(editing.role) ? { department: editing.department } : {}) }); setEditing(null); setNotice('Account details updated. The account holder must sign in again after a role change or password reset.'); await reload() }
    catch (err) { setError(err.message || 'Account details could not be saved.') }
  }

  return <main className="role-portal-content">
    <div className="role-dashboard-heading"><div><p className="eyebrow">ACCESS ADMINISTRATION</p><h1>Account Management</h1><p className="intro">Manage lower-role accounts within your authorized scope. Passwords are never displayed.</p></div><span className="demo-badge">{user.role === 'dean' ? 'COLLEGE-WIDE' : `${user.department} DEPARTMENT`}</span></div>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="student-notice notice-success" role="status">{notice}</p>}
    <section className="role-report-section"><div className="section-heading"><div><h2>Create account</h2><p>Student accounts must link to an existing student profile. HOD-created Admin accounts are restricted to the assigned department.</p></div></div>
      <form className="management-form-grid" onSubmit={submit}>
        <label><span>User ID</span><input required minLength="3" maxLength="40" value={values.userId} onChange={(e) => setValues({ ...values, userId: e.target.value })} /></label>
        <label><span>Display name</span><input required value={values.displayName} onChange={(e) => setValues({ ...values, displayName: e.target.value })} /></label>
        <label><span>Email (optional)</span><input type="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} /></label>
        <label><span>Temporary password</span><input required type="password" minLength="8" autoComplete="new-password" value={values.password} onChange={(e) => setValues({ ...values, password: e.target.value })} /></label>
        <label><span>Role</span><select value={values.role} onChange={(e) => setValues({ ...values, role: e.target.value })}>{roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}</select></label>
        {['admin', 'hod'].includes(values.role) && user.role === 'dean' && <label><span>Department assignment</span><select value={values.department} onChange={(e) => setValues({ ...values, department: e.target.value })}><option value="">{values.role === 'admin' ? 'College-wide' : 'Select a department'}</option>{DEPARTMENTS.map((dep) => <option key={dep.code} value={dep.code}>{dep.name}</option>)}</select></label>}
        {values.role === 'student' && <label><span>Existing Student ID</span><input required value={values.studentId} onChange={(e) => setValues({ ...values, studentId: e.target.value })} placeholder="STU2026…" /></label>}
        <button className="button button-primary management-submit" disabled={saving}>{saving ? 'Creating…' : 'Create account'}</button>
      </form>
    </section>
    <section className="role-report-section"><div className="section-heading"><div><h2>Managed accounts</h2><p>Deactivation preserves account history and blocks new sessions.</p></div><label className="inline-search"><span>Search accounts</span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label></div>
        {loading ? <p className="role-table-state" role="status">Loading accounts…</p> : visible.length === 0 ? <p className="role-table-state">No managed accounts are available in this scope.</p> : <div className="role-table-scroll"><table className="role-report-table"><thead><tr><th>User ID</th><th>Name</th><th>Role</th><th>Department</th><th>Status</th><th>Permissions</th><th>Actions</th></tr></thead><tbody>{visible.map((account) => <tr key={account.userId}><td>{account.userId}</td><td>{account.displayName}<small>{account.email || ''}</small></td><td>{roleLabels[account.role] || account.role}</td><td>{account.department || (account.role === 'admin' ? 'College-wide' : '—')}</td><td><span className={`status-badge ${account.active ? 'status-positive' : 'status-negative'}`}>{account.active ? 'Active' : 'Deactivated'}</span></td><td>{account.permissions.join(', ')}</td><td className="table-actions">{account.userId !== user.userId && <button className="button button-outline" type="button" onClick={() => setEditing({ userId: account.userId, role: account.role, displayName: account.displayName, email: account.email || '', password: '', department: account.department || '', studentId: account.studentId || '' })}>Edit</button>}{account.userId !== user.userId && (user.role === 'dean' || (user.role === 'hod' && account.role === 'admin')) && <button className="button button-outline" type="button" onClick={() => setPermissionEditor({ userId: account.userId, role: account.role, permissions: [...account.permissions] })}>Permissions</button>}{account.active && account.userId !== user.userId ? <button className="button button-danger" type="button" onClick={() => deactivate(account)}>Deactivate</button> : !account.active && <button className="button button-outline" type="button" onClick={() => reactivate(account)}>Reactivate</button>}</td></tr>)}</tbody></table></div>}
    </section>
    {editing && <div className="permission-dialog-backdrop"><form className="permission-dialog" onSubmit={saveAccount}><h2>Edit {editing.userId}</h2><label className="record-field"><span>Role</span><select value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value, department: e.target.value === 'student' ? '' : editing.department, studentId: e.target.value === 'student' ? editing.studentId : '' })}>{roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}</select></label><label className="record-field"><span>Display name</span><input required value={editing.displayName} onChange={(e) => setEditing({ ...editing, displayName: e.target.value })} /></label><label className="record-field"><span>Email</span><input type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></label><label className="record-field"><span>New password (optional)</span><input type="password" minLength="8" maxLength="128" autoComplete="new-password" value={editing.password} onChange={(e) => setEditing({ ...editing, password: e.target.value })} /></label>{editing.role === 'student' && <label className="record-field"><span>Existing Student ID</span><input required value={editing.studentId} onChange={(e) => setEditing({ ...editing, studentId: e.target.value })} /></label>}{user.role === 'dean' && ['admin', 'hod'].includes(editing.role) && <label className="record-field"><span>Department assignment</span><select required={editing.role === 'hod'} value={editing.department} onChange={(e) => setEditing({ ...editing, department: e.target.value })}>{editing.role === 'admin' && <option value="">College-wide</option>}{DEPARTMENTS.map((dep) => <option key={dep.code} value={dep.code}>{dep.name}</option>)}</select></label>}<div className="permission-dialog-actions"><button className="button button-outline" type="button" onClick={() => setEditing(null)}>Cancel</button><button className="button button-primary">Save account</button></div></form></div>}
    {permissionEditor && <div className="permission-dialog-backdrop"><section className="permission-dialog" role="dialog" aria-modal="true" aria-labelledby="permission-title"><h2 id="permission-title">Permissions for {permissionEditor.userId}</h2><p>Available for {roleLabels[permissionEditor.role]}; no role can receive permissions beyond its role limit.</p><div className="permission-checklist">{grantable.filter((permission) => rolePermissions[permissionEditor.role]?.includes(permission)).map((permission) => <label key={permission}><input type="checkbox" checked={permissionEditor.permissions.includes(permission)} onChange={(event) => setPermissionEditor((current) => ({ ...current, permissions: event.target.checked ? [...current.permissions, permission] : current.permissions.filter((item) => item !== permission) }))} /><span>{permission}</span></label>)}</div><div className="permission-dialog-actions"><button className="button button-outline" type="button" onClick={() => setPermissionEditor(null)}>Cancel</button><button className="button button-primary" type="button" onClick={savePermissions}>Save permissions</button></div></section></div>}
  </main>
}
