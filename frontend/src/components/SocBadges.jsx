import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const SEVERITY_STYLES = {
  critical: {
    badge: 'border-red-500/40 bg-red-500/15 text-red-300',
    dot: 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.9)]',
  },
  high: {
    badge: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
    dot: 'bg-orange-400',
  },
  medium: {
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    dot: 'bg-amber-400',
  },
  warning: {
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    dot: 'bg-amber-400',
  },
  low: {
    badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    dot: 'bg-sky-400',
  },
  info: {
    badge: 'border-cyan-500/35 bg-cyan-500/12 text-cyan-300',
    dot: 'bg-cyan-400',
  },
}

const STATUS_STYLES = {
  open: {
    style: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
    icon: AlertTriangle,
    label: 'Open',
  },
  new: {
    style: 'border-sky-500/35 bg-sky-500/12 text-sky-300',
    icon: Clock,
    label: 'New',
  },
  acknowledged: {
    style: 'border-slate-400/30 bg-slate-500/15 text-slate-300',
    icon: Eye,
    label: 'Acknowledged',
  },
  investigating: {
    style: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
    icon: ShieldAlert,
    label: 'Investigating',
  },
  contained: {
    style: 'border-teal-500/40 bg-teal-500/15 text-teal-300',
    icon: ShieldCheck,
    label: 'Contained',
  },
  resolved: {
    style: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    icon: CheckCircle2,
    label: 'Resolved',
  },
}

export const SeverityBadge = React.memo(function SeverityBadge({ severity, className }) {
  const key = (severity || 'info').toLowerCase()
  const cfg = SEVERITY_STYLES[key] || SEVERITY_STYLES.info
  return (
    <Badge
      variant="outline"
      className={cn(
        'gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider',
        cfg.badge,
        className
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          cfg.dot,
          key === 'critical' && 'animate-pulse'
        )}
      />
      {key}
    </Badge>
  )
})

export const StatusBadge = React.memo(function StatusBadge({ status, className }) {
  const key = (status || 'open').toLowerCase()
  const cfg = STATUS_STYLES[key] || STATUS_STYLES.open
  const Icon = cfg.icon
  return (
    <Badge
      variant="outline"
      className={cn(
        'gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize',
        cfg.style,
        className
      )}
    >
      <Icon className="size-3" />
      {cfg.label}
    </Badge>
  )
})

export const RoleBadge = React.memo(function RoleBadge({ role, className }) {
  const key = (role || 'viewer').toLowerCase()
  const styles =
    key === 'admin'
      ? 'border-teal-500/40 bg-teal-500/15 text-teal-300'
      : key === 'analyst'
        ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
        : 'border-border bg-muted/60 text-muted-foreground'
  return (
    <Badge
      variant="outline"
      className={cn('rounded-md px-1.5 py-0 text-[10px] uppercase tracking-wider', styles, className)}
    >
      {key}
    </Badge>
  )
})

export const TableSkeleton = React.memo(function TableSkeleton({ rows = 6, cols = 6 }) {
  return (
    <div className="space-y-2.5 p-4">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-3">
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton
              key={c}
              className={cn('h-7 rounded-md bg-muted/60', c === 0 ? 'w-20' : 'flex-1')}
            />
          ))}
        </div>
      ))}
    </div>
  )
})
