import React, { useEffect, useRef } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, SlidersHorizontal, X, RefreshCw } from 'lucide-react'

export function PageTitle({ title, description, children }) {
  return <div className="page-header"><div><h1 className="page-heading">{title}</h1>{description && <p className="page-description">{description}</p>}</div>{children && <div className="page-controls">{children}</div>}</div>
}
export function Badge({ value, children }) {
  return <span className="badge" data-tone={value}>{children || value || 'Unknown'}</span>
}
export function errorMessage(err, fallback) {
  const detail = err?.response?.data?.detail
  return typeof detail === 'string' && detail.length <= 300 ? detail : err?.response?.status === 422 ? 'Check the submitted fields and try again.' : fallback
}
export function ErrorBanner({ message }) { return message ? <div className="error-banner" role="alert"><AlertCircle size={17}/>{message}</div> : null }
export function EmptyState({ title = 'No results', detail }) {
  return <div className="empty-state"><Inbox size={24}/><strong>{title}</strong>{detail && <span>{detail}</span>}</div>
}
export function RefreshButton({ onClick, loading }) {
  return <button type="button" className="secondary-btn" onClick={onClick} disabled={loading}><RefreshCw size={15} className={loading ? 'spinning' : ''}/>Refresh</button>
}
export function Filters({ onApply, onReset, children, loading }) {
  return <form className="filters-card" onSubmit={e => { e.preventDefault(); onApply() }}><div className="filters-row"><span className="filter-label"><SlidersHorizontal size={16}/>Filters</span>{children}<div className="filter-actions"><button type="button" className="secondary-btn" onClick={onReset}>Reset</button><button type="submit" className="primary-btn" disabled={loading}>Apply</button></div></div></form>
}
export function Pagination({ page, total, perPage, onChange, loading }) {
  const count = Math.max(1, Math.ceil(total / perPage))
  return <div className="pagination"><span>{total > 0 ? `Showing ${(page-1)*perPage+1}–${Math.min(page*perPage,total)} of ${total.toLocaleString()}` : '0 results'}</span><div className="pagination-buttons"><button className="secondary-btn" onClick={() => onChange(page-1)} disabled={page<=1 || loading}><ChevronLeft size={15}/>Previous</button><button className="secondary-btn" onClick={() => onChange(page+1)} disabled={page>=count || loading}>Next<ChevronRight size={15}/></button></div></div>
}
export function Modal({ title,onClose,children }) {
  const ref = useRef(null)
  useEffect(() => { const el=ref.current; el.showModal(); return () => { if(el.open) el.close() } }, [])
  return <dialog ref={ref} className="modal" aria-label={title} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current){ const r=ref.current.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose() }}}><div className="modal-header"><h3>{title}</h3><button type="button" aria-label="Close dialog" className="icon-button" onClick={onClose}><X size={20}/></button></div>{children}</dialog>
}
export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(date)
}
