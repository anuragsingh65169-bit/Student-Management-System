import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import SmssLogo from '../components/SmssLogo.jsx'

export default function LoginPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { login, logout } = useAuth()
  const requestedRole = searchParams.get('role')
  const roleValues = ['dean', 'hod', 'admin', 'student']
  const initialRole = roleValues.includes(requestedRole) ? requestedRole : 'admin'
  const [role, setRole] = useState(initialRole)
  const [userId, setUserId] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setRole(roleValues.includes(requestedRole) ? requestedRole : 'admin')
    setError('')
  }, [requestedRole])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!userId.trim() || !password) {
      setError('Enter both your user ID and password to continue.')
      return
    }
    setSubmitting(true)
    try {
      const authenticatedUser = await login(userId, password)
      if (authenticatedUser.role !== role) {
        await logout()
        setError('That account belongs to a different portal. Select the matching role and try again.')
        return
      }
      const homes = { dean: '/dean/dashboard', hod: '/hod/dashboard', admin: '/admin/dashboard', student: '/student/dashboard' }
      navigate(homes[authenticatedUser.role], { replace: true })
    } catch (loginError) {
      setError(loginError.message || 'The demo sign-in could not be completed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <header className="topbar">
        <Link className="institution" to="/" aria-label="Return to portal selection">
          <SmssLogo className="brand-header-logo" />
          <span className="institution-name">Student Management System</span>
        </Link>
        <span className="topbar-label">COLLEGE ERP</span>
      </header>
      <main className="login-main">
        <section className="login-brand-panel" aria-label="Student Management System">
          <SmssLogo className="login-brand-emblem" />
          <p className="eyebrow">STUDENT MANAGEMENT SYSTEM</p>
          <h2>Academic services in one place.</h2>
          <p>Role-based access for college leadership, department heads, staff, and students.</p>
          <span className="login-brand-rule" aria-hidden="true" />
          <small>Learn · Track · Achieve</small>
        </section>
        <section className="login-panel" aria-labelledby="login-title">
          <div className="login-heading">
            <SmssLogo className="login-brand-card-logo" />
            <p className="eyebrow">PORTAL SIGN IN</p>
            <h1 id="login-title">Sign in</h1>
            <p className="intro">Use your assigned demo account to continue.</p>
          </div>
          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <label className="form-field">
              <span>Portal</span>
              <select value={role} onChange={(event) => { setRole(event.target.value); setError('') }}>
                <option value="dean">Dean</option>
                <option value="hod">HOD</option>
                <option value="admin">Admin &amp; Staff</option>
                <option value="student">Student</option>
              </select>
            </label>
            <label className="form-field">
              <span>Email or user ID</span>
              <input type="text" autoComplete="username" value={userId} onChange={(event) => { setUserId(event.target.value); setError('') }} placeholder="Enter your user ID" required />
            </label>
            <label className="form-field">
              <span>Password</span>
              <span className="password-control">
                <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => { setPassword(event.target.value); setError('') }} placeholder="Enter your password" required />
                <button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Login'}</button>
          </form>
          <section className="demo-access" aria-labelledby="demo-access-title">
            <h2 id="demo-access-title">Demo Access</h2>
            <dl>
              <div><dt>Admin user ID</dt><dd><code>admin</code></dd></div>
              <div><dt>Admin email</dt><dd><code>admin@example.edu</code></dd></div>
              <div><dt>Admin password</dt><dd><code>Admin@123</code></dd></div>
              <div><dt>Dean user ID</dt><dd><code>DEAN001</code></dd></div>
              <div><dt>Dean password</dt><dd><code>Dean@123</code></dd></div>
              <div><dt>HOD user ID</dt><dd><code>HOD001</code></dd></div>
              <div><dt>HOD password</dt><dd><code>Hod@123</code></dd></div>
              <div><dt>Student user ID</dt><dd><code>student101</code></dd></div>
              <div><dt>Student email</dt><dd><code>aarav.sharma@example.edu</code></dd></div>
              <div><dt>Student password</dt><dd><code>Student@123</code></dd></div>
            </dl>
          </section>
          <p className="auth-disclaimer">Demo only: the API verifies salted password hashes and issues temporary signed sessions. Accounts, sessions and data are in memory; this setup is not production authentication.</p>
        </section>
      </main>
    </div>
  )
}
