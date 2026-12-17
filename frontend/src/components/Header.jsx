import React from 'react'
import { useLocation } from 'react-router-dom'
import { Menu, ChevronRight, CalendarDays, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import './Header.css'

const labels = { '/dashboard':'Overview', '/logs':'Event logs', '/alerts':'Alerts', '/incidents':'Incidents', '/threats':'Detection rules' }

export default function Header({ onMenu }) {
  const { user } = useAuth()
  const location = useLocation()
  return (
    <header className="header">
      <div className="header-left"><button type="button" className="icon-button menu-button" aria-label="Open navigation" onClick={onMenu}><Menu size={22}/></button><span className="crumb-root">Workspace</span><ChevronRight size={14} className="crumb-divider"/><strong>{labels[location.pathname] || 'Overview'}</strong></div>
      <div className="header-right"><span className="header-date"><CalendarDays size={15}/>{new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'}).format(new Date())}</span><span className="role-pill"><ShieldCheck size={15}/>{user.role}</span></div>
    </header>
  )
}
