import React, { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { ShieldCheck, ArrowRight, Eye, EyeOff, UserRound, LockKeyhole, Activity, Radar, BellRing } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { Brand } from '../components/Sidebar.jsx'
import { ErrorBanner, errorMessage } from '../components/WorkspaceUI.jsx'
import './Login.css'

export default function LoginPage() {
  const navigate=useNavigate()
  const {login,user}=useAuth()
  const [username,setUsername]=useState('')
  const [password,setPassword]=useState('')
  const [revealed,setRevealed]=useState(false)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  if(user) return <Navigate to="/dashboard" replace/>
  async function handleSubmit(e) {
    e.preventDefault();setError('');setLoading(true)
    try { await login(username,password); setPassword('');navigate('/dashboard',{replace:true}) }
    catch(err) { setError(errorMessage(err,'Unable to sign in. Check your account credentials.')) }
    finally { setLoading(false) }
  }
  return <div className="login-page">
    <section className="login-visual"><div className="login-visual-top"><Brand/></div><div className="login-hero"><div className="radar-art" aria-hidden="true"><div className="radar-ring r1"/><div className="radar-ring r2"/><div className="radar-ring r3"/><div className="radar-ring r4"/><div className="radar-cross h"/><div className="radar-cross v"/><span className="radar-node node-a"><Activity size={22}/></span><span className="radar-node node-b"><BellRing size={20}/></span><span className="radar-node node-c"><Radar size={22}/></span><span className="radar-core"><ShieldCheck size={70} strokeWidth={1.25}/></span></div><div className="login-hero-copy"><h2>Security operations.<br/><span>In focus.</span></h2><p>Monitor events, investigate alerts, and manage incidents from one protected workspace.</p></div></div><div className="login-visual-footer"><ShieldCheck size={17}/> Role-based access for your SOC team</div></section>
    <section className="login-form-side"><div className="mobile-brand"><Brand/></div><div className="login-form"><div className="login-lock"><LockKeyhole size={23} strokeWidth={1.7}/></div><h1>Sign in</h1><p>Enter your credentials to access the SOC workspace.</p><ErrorBanner message={error}/><form onSubmit={handleSubmit}><label htmlFor="username">Username</label><div className="login-input-wrap"><UserRound size={18}/><input id="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Username" autoComplete="username" required maxLength={50}/></div><label htmlFor="password">Password</label><div className="login-input-wrap"><LockKeyhole size={18}/><input id="password" type={revealed?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" required maxLength={128}/><button type="button" className="icon-button" aria-label={revealed?'Hide password':'Show password'} onClick={()=>setRevealed(v=>!v)}>{revealed?<EyeOff size={18}/>:<Eye size={18}/>}</button></div><button className="primary-btn sign-in" type="submit" disabled={loading}>{loading?'Signing in…':'Sign in'}<ArrowRight size={17}/></button></form><div className="login-note"><ShieldCheck size={15}/> Authorized accounts only. Contact your administrator for access.</div></div><footer className="login-footer">MiniSIEM · Security Operations Center</footer></section>
  </div>
}
