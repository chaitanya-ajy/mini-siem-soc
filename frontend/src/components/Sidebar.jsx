import React from 'react'
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, ListFilter, BellRing, FolderKanban, Radar, ShieldCheck, LogOut, X, ChevronRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import './Sidebar.css'

const items = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Overview', group: 'Monitor' },
  { to: '/logs', icon: ListFilter, label: 'Event logs', group: 'Monitor' },
  { to: '/alerts', icon: BellRing, label: 'Alerts', group: 'Respond' },
  { to: '/incidents', icon: FolderKanban, label: 'Incidents', group: 'Respond' },
  { to: '/threats', icon: Radar, label: 'Detection rules', group: 'Respond' },
]

export function Brand() {
  return <div className="brand"><span className="brand-mark"><ShieldCheck size={25} strokeWidth={1.8}/></span><span className="brand-name">Mini<span>SIEM</span><small>Security operations</small></span></div>
}

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth()
  const allowed = items.filter(item => user.role !== 'viewer' || item.to === '/dashboard')
  return (
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="sidebar-header"><Brand/><button type="button" className="icon-button sidebar-close" onClick={onClose} aria-label="Close navigation"><X size={20}/></button></div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {['Monitor', 'Respond'].map(group => allowed.some(i => i.group === group) && <div className="nav-group" key={group}>
          <div className="nav-group-label">{group}</div>
          {allowed.filter(item => item.group === group).map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} onClick={onClose} className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={19} strokeWidth={1.7}/><span>{label}</span><ChevronRight className="nav-arrow" size={14}/>
            </NavLink>
          ))}
        </div>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="session-note"><ShieldCheck size={18}/><div><strong>Authenticated session</strong><small>Role-based access</small></div></div>
        <div className="sidebar-user"><span className="user-avatar">{user.username.slice(0,2).toUpperCase()}</span><div className="user-details"><strong>{user.username}</strong><span>{user.role}</span></div><button type="button" className="icon-button logout-btn" title="Sign out" aria-label="Sign out" onClick={() => logout().catch(() => {})}><LogOut size={19}/></button></div>
      </div>
    </aside>
  )
}
