export default function LoginPage({
  loginMode,
  loginForm,
  loginError,
  onModeChange,
  onFormChange,
  onLogin,
}) {
  return (
    <main className="login-page">
      <form className="login-card" onSubmit={onLogin}>
        <div className="login-brand">
          <div className="brand-mark">C<span>MA</span></div>
          <p>Academy Management</p>
        </div>
        <h1>Welcome back</h1>
        <p className="login-subtitle">Sign in to your CMA account</p>
        <div className="login-tabs">
          <button
            type="button"
            className={loginMode === 'student' ? 'active' : ''}
            onClick={() => onModeChange('student')}
          >
            Student / Parent
          </button>
          <button
            type="button"
            className={loginMode === 'admin' ? 'active' : ''}
            onClick={() => onModeChange('admin')}
          >
            Admin
          </button>
        </div>
        <label>
          Mobile number
          <input
            inputMode="numeric"
            maxLength={10}
            value={loginForm.mobile}
            onChange={(event) => onFormChange({
              ...loginForm,
              mobile: event.target.value.replace(/\D/g, ''),
            })}
            placeholder="Enter 10-digit mobile number"
            required
          />
        </label>
        {loginMode === 'admin' && (
          <label>
            Password
            <input
              type="password"
              value={loginForm.password}
              onChange={(event) => onFormChange({
                ...loginForm,
                password: event.target.value,
              })}
              placeholder="Enter password"
              required
            />
          </label>
        )}
        {loginError && <p className="login-error">{loginError}</p>}
        <button className="login-button" type="submit">Login</button>
      </form>
    </main>
  )
}
