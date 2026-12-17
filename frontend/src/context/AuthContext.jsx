import React, { createContext, useContext, useState, useEffect } from 'react'
import api, { setSession, clearSession } from '../services/api'

const AuthContext = createContext()
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  useEffect(() => {
    const expire = () => setUser(null)
    window.addEventListener('session-expired', expire)
    return () => window.removeEventListener('session-expired', expire)
  }, [])
  const login = async (username, password) => {
    clearSession()
    setUser(null)
    const res = await api.post('/auth/login', { username, password })
    setSession(res.data.access_token, res.data.expires_in)
    try {
      const userRes = await api.get('/auth/me')
      setUser(userRes.data)
    } catch (err) {
      clearSession()
      throw err
    }
  }
  const logout = async () => {
    try { await api.post('/auth/logout') }
    finally {
      clearSession()
      setUser(null)
    }
  }
  return <AuthContext.Provider value={{ user, loading: false, login, logout }}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
