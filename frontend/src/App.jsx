import React, { useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import LoginPage from './pages/LoginPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LogsPage from './pages/LogsPage.jsx'
import AlertsPage from './pages/AlertsPage.jsx'
import IncidentsPage from './pages/IncidentsPage.jsx'
import ThreatDetectionPage from './pages/ThreatDetectionPage.jsx'
import Sidebar from './components/Sidebar.jsx'
import Header from './components/Header.jsx'
import './App.css'
import './styles.css'

function Layout() {
  const { user, loading } = useAuth()
  const [navOpen, setNavOpen] = useState(false)
  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#0a0f1a', color: '#94a3b8' }}>Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  return (
    <div className="app-layout">
      {navOpen && <button type="button" aria-label="Close navigation" className="sidebar-overlay" onClick={() => setNavOpen(false)}/>}
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)}/>
      <div className="main-area">
        <Header onMenu={() => setNavOpen(true)}/>
        <main className="content">
          <Routes>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/logs" element={user.role === "viewer" ? <Navigate to="/dashboard" replace /> : <LogsPage />} />
            <Route path="/alerts" element={user.role === "viewer" ? <Navigate to="/dashboard" replace /> : <AlertsPage />} />
            <Route path="/incidents" element={user.role === "viewer" ? <Navigate to="/dashboard" replace /> : <IncidentsPage />} />
            <Route path="/threats" element={user.role === "viewer" ? <Navigate to="/dashboard" replace /> : <ThreatDetectionPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/*" element={<Layout />} />
      </Routes>
    </AuthProvider>
  )
}