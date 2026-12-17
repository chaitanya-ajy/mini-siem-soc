import React, { useEffect, useMemo, useState } from 'react'
import { Activity, BellRing, Siren, FolderKanban, ArrowUpRight, Globe2, ChartNoAxesCombined } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext.jsx'
import { PageTitle, Badge, ErrorBanner, EmptyState, RefreshButton, errorMessage, formatDate } from '../components/WorkspaceUI.jsx'
import './Dashboard.css'

const tones = { critical:'#ff8293', high:'#f5a96a', medium:'#e9c574', low:'#81b8fa' }
const nf=new Intl.NumberFormat()
const format=n=>nf.format(Number(n)||0)
function Metric({label,value,detail,Icon,tone}) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={19} strokeWidth={1.7}/></span></div><strong className="metric-value">{format(value)}</strong><span className="metric-detail">{detail}</span></article>
}
function dailySeries(rows,days) {
  const map=new Map(rows.map(row=>[row.date,Number(row.count)||0]))
  const today=new Date();today.setUTCHours(0,0,0,0)
  return Array.from({length:days},(_,index)=>{const d=new Date(today);d.setUTCDate(today.getUTCDate()-days+index+1);const date=d.toISOString().slice(0,10);return {date,count:map.get(date)||0}})
}
function ActivityChart({rows,days,metric,onChange}) {
  const series=useMemo(()=>dailySeries(rows,days),[rows,days])
  const max=Math.max(1,...series.map(d=>d.count))
  const step=Math.max(1,Math.ceil(max/4));const ymax=step*4
  const total=series.reduce((n,d)=>n+d.count,0)
  return <section className="panel activity-panel"><div className="panel-head"><div><h2 className="panel-title">Event activity</h2><p className="panel-subtitle">Daily volume · UTC</p></div><div className="chart-toggle" aria-label="Activity metric">{['logs','alerts'].map(m=><button className={m===metric?'selected':''} key={m} aria-pressed={m===metric} onClick={()=>onChange(m)}>{m==='logs'?'Logs':'Alerts'}</button>)}</div></div>
    <div className="chart-total"><strong>{format(total)}</strong><span>{metric==='logs'?'logs recorded':'alerts generated'} in the last {days} days</span></div>
    <div className="activity-chart" role="img" aria-label={`Daily ${metric} counts: ${series.map(x=>x.date+' '+x.count).join(', ')}`}>
      <div className="chart-axis">{[4,3,2,1,0].map(n=><span key={n}>{format(n*step)}</span>)}</div>
      <div className="chart-body"><div className="chart-grid">{[0,1,2,3,4].map(i=><span key={i}/>)}</div><div className={`chart-bars ${metric==='alerts'?'alert-bars':''}`}>{series.map((d,i)=><div className="chart-column" key={d.date}><div className="chart-stick"><div className="chart-bar" title={`${d.date} · ${format(d.count)} ${metric}`} style={{height:`${d.count/ymax*100}%`}}/></div><span className="chart-day">{days<=7||i%Math.ceil(days/7)===0||i===days-1?new Intl.DateTimeFormat('en',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(d.date)):''}</span></div>)}</div></div>
    </div>
  </section>
}
function SeverityChart({summary}) {
  const levels = Object.entries(tones).map(([level,color])=>({level,color,count:Number(summary.alerts_by_severity?.[level])||0}))
  const total = Number(summary.total_alerts)||0
  const known = levels.reduce((sum,l)=>sum+l.count,0)
  if (total>known) levels.push({level:'Other',color:'#9ba9ba',count:total-known})
  const chartTotal=levels.reduce((sum,l)=>sum+l.count,0)
  let cursor=0
  const stops=levels.filter(l=>l.count>0).map(l=>{const begin=cursor;cursor+=l.count/chartTotal*100;return `${l.color} ${begin}% ${cursor}%`})
  return <section className="panel severity-panel"><div className="panel-head"><div><h2 className="panel-title">Alert severity</h2><p className="panel-subtitle">All recorded alerts</p></div><ChartNoAxesCombined size={18} color="var(--dim)"/></div>
    <div className="donut-zone"><div className="donut" role="img" aria-label={levels.map(l=>`${l.level}: ${l.count}`).join(', ')} style={{background:chartTotal?`conic-gradient(${stops.join(',')})`:'#223040'}}><div className="donut-center"><strong>{format(total)}</strong><span>Total alerts</span></div></div></div>
    <div className="severity-list">{levels.map(l=><div className="severity-row" key={l.level}><i style={{background:l.color}}/><span>{l.level}</span><strong>{format(l.count)}</strong><small>{chartTotal?Math.round(l.count/chartTotal*100):0}%</small></div>)}</div>
  </section>
}
function RecentAlerts({alerts}) {
  return <section className="panel recent-panel"><div className="panel-head"><div><h2 className="panel-title">Recent alerts</h2><p className="panel-subtitle">Latest recorded alert activity</p></div><Link className="text-link" to="/alerts">View all<ArrowUpRight size={15}/></Link></div>
    {alerts.length ? <div className="recent-table-wrap"><table className="recent-table"><thead><tr><th>Alert</th><th>Severity</th><th>Status</th><th>Created</th></tr></thead><tbody>{alerts.map(a=><tr key={a.id}><td><div className="recent-alert-cell"><span className="recent-alert-icon"><BellRing size={15}/></span><div><strong>{a.title}</strong><small>ALT-{String(a.id).padStart(4,'0')}</small></div></div></td><td><Badge value={a.severity}/></td><td><Badge value={a.status}/></td><td>{formatDate(a.created_at)}</td></tr>)}</tbody></table></div>:<EmptyState title="No alerts recorded" detail="New alerts will appear here."/>}
  </section>
}
function TopSources({ips,days}) {
  const most=Math.max(1,...ips.map(x=>x.count))
  return <section className="panel sources-panel"><div className="panel-head"><div><h2 className="panel-title">Top source IPs</h2><p className="panel-subtitle">Highest event volume · {days} days</p></div><Globe2 size={18} color="var(--dim)"/></div>{ips.length?<div className="source-list">{ips.map((ip,i)=><div className="source-row" key={ip.source_ip}><div className="source-label"><span className="source-rank">{String(i+1).padStart(2,'0')}</span><span className="mono">{ip.source_ip}</span><strong>{format(ip.count)}</strong></div><div className="source-track"><div style={{width:`${Number(ip.count)/most*100}%`}}/></div></div>)}</div>:<EmptyState title="No source IPs recorded"/>}</section>
}
export default function DashboardPage() {
  const {user}=useAuth()
  const [days,setDays]=useState(7)
  const [metric,setMetric]=useState('logs')
  const [state,setState]=useState(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  const [updated,setUpdated]=useState(null)
  const staff=user.role!=='viewer'
  useEffect(()=>{const controller=new AbortController();setLoading(true);setError('')
    const opts={signal:controller.signal}
    Promise.all([api.get('/dashboard/summary',opts),api.get('/dashboard/logs/trend',{...opts,params:{days}}),api.get('/dashboard/alerts/trend',{...opts,params:{days}}),staff?api.get('/dashboard/top-ips',{...opts,params:{days,limit:5}}):Promise.resolve({data:[]}),staff?api.get('/alerts/',{...opts,params:{page:1,per_page:4}}):Promise.resolve({data:{alerts:[]}})])
      .then(([s,l,a,i,r])=>{if(!controller.signal.aborted){setState({summary:s.data,logs:l.data,alerts:a.data,ips:i.data,recent:r.data.alerts,days});setUpdated(new Date())}})
      .catch(err=>{if(!controller.signal.aborted)setError(errorMessage(err,'Unable to load the security overview.'))})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[days,revision,staff])
  return <div className="dashboard page-stack"><PageTitle title="Security overview" description="Monitor event activity, prioritize alerts, and track incidents."><select className="period-select" value={days} aria-label="Activity date range" onChange={e=>setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option></select><RefreshButton loading={loading} onClick={()=>setRevision(x=>x+1)}/></PageTitle>
    <ErrorBanner message={error}/>{!state && loading?<div className="panel dashboard-loading">Loading security overview…</div>:state&&<>
    <div className="metrics-grid"><Metric label="Total events" value={state.summary.total_logs} detail="All recorded logs" Icon={Activity} tone="teal"/><Metric label="Total alerts" value={state.summary.total_alerts} detail={`${format(state.summary.critical_alerts)} critical alerts`} Icon={BellRing} tone="blue"/><Metric label="Open alerts" value={state.summary.open_alerts} detail="Awaiting acknowledgement" Icon={Siren} tone="amber"/><Metric label="Active incidents" value={state.summary.active_incidents} detail={`${format(state.summary.total_incidents)} incidents in total`} Icon={FolderKanban} tone="violet"/></div>
    <div className="dashboard-grid"><ActivityChart rows={state[metric]} days={state.days} metric={metric} onChange={setMetric}/><SeverityChart summary={state.summary}/></div>
    {staff&&<div className="dashboard-grid bottom-grid"><RecentAlerts alerts={state.recent}/><TopSources ips={state.ips} days={state.days}/></div>}
    {updated&&<div className="dashboard-footer"><span className="data-indicator"/>{loading?'Refreshing…':`Last loaded ${updated.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}`}<span>· All-time totals; activity uses selected range.</span></div>}</>}
  </div>
}
