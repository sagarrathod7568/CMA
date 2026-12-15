import { useState } from 'react'
import LoginPage from './components/auth/LoginPage'
import AppAuthenticatedView from './components/AppAuthenticatedView'
import { clearStoredAuth, getStoredAuth, saveStoredAuth } from './authStorage'

async function readJson(response) {
  const text = await response.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('The server returned an invalid response. Make sure the backend is running.')
  }
}

export default function App() {
  const [auth, setAuth] = useState(() => {
    return getStoredAuth()
  })
  const [loginForm, setLoginForm] = useState({ mobile: '', password: '' })
  const [loginError, setLoginError] = useState('')
  const [loginMode, setLoginMode] = useState('student')

  const login = async (event) => {
    event.preventDefault()
    setLoginError('')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: loginForm.mobile,
          password: loginMode === 'admin' ? loginForm.password : '',
          role: loginMode,
        }),
      })
      const data = await readJson(response)
      if (!response.ok) throw new Error(data.message || 'Login failed')
      saveStoredAuth(data)
      setAuth(data)
    } catch (error) {
      setLoginError(error.message)
    }
  }

  if (!auth) {
    return (
      <LoginPage
        loginMode={loginMode}
        loginForm={loginForm}
        loginError={loginError}
        onModeChange={(mode) => { setLoginMode(mode); setLoginError('') }}
        onFormChange={setLoginForm}
        onLogin={login}
      />
    )
  }

  return <AppAuthenticatedView auth={auth} setAuth={setAuth} />
}
