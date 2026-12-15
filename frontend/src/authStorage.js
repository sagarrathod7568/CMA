const AUTH_STORAGE_KEY = 'cma-auth'

export function getStoredAuth() {
  const tabAuth = sessionStorage.getItem(AUTH_STORAGE_KEY)
  if (tabAuth) {
    try {
      return JSON.parse(tabAuth)
    } catch {
      sessionStorage.removeItem(AUTH_STORAGE_KEY)
    }
  }

  const sharedAuth = localStorage.getItem(AUTH_STORAGE_KEY)
  if (!sharedAuth) return null

  try {
    const auth = JSON.parse(sharedAuth)
    sessionStorage.setItem(AUTH_STORAGE_KEY, sharedAuth)
    localStorage.removeItem(AUTH_STORAGE_KEY)
    return auth
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    return null
  }
}

export function saveStoredAuth(auth) {
  if (!auth) {
    clearStoredAuth()
    return
  }
  sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth))
  localStorage.removeItem(AUTH_STORAGE_KEY)
}

export function clearStoredAuth() {
  sessionStorage.removeItem(AUTH_STORAGE_KEY)
  localStorage.removeItem(AUTH_STORAGE_KEY)
}
