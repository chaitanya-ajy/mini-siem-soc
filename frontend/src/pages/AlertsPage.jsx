import React, { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FilterX,
  RefreshCw,
  Siren,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '../services/api'
import { useAuth } from '../context/AuthContext.jsx'
import { sanitizeIpFilter } from '../utils/sanitize.js'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SeverityBadge, StatusBadge, TableSkeleton } from '@/components/SocBadges.jsx'

export default function AlertsPage() {
  const { user } = useAuth()
  const canManageAlerts = user?.role === 'admin' || user?.role === 'analyst'

  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ alerts: [], total: 0, page: 1, per_page: 50 })
  const [summary, setSummary] = useState({ total: 0, open: 0, acknowledged: 0, resolved: 0 })
  const [filters, setFilters] = useState({ severity: '', status: '', source_ip: '' })
  const [error, setError] = useState(null)

  const fetchAlerts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ page: data.page, per_page: data.per_page })
      Object.entries(filters).forEach(([k, v]) => {
        const clean = k === 'source_ip' ? sanitizeIpFilter(v) : v
        if (clean) params.append(k, clean)
      })
      const [alertsRes, summaryRes] = await Promise.all([
        api.get(`/alerts/?${params.toString()}`),
        api.get('/alerts/summary'),
      ])
      setData(alertsRes.data)
      setSummary(summaryRes.data)
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load alerts'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [data.page, data.per_page, filters])

  useEffect(() => {
    fetchAlerts()
  }, [fetchAlerts])

  const updateFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }))
    setData((d) => ({ ...d, page: 1 }))
  }

  const handleStatusChange = async (alertId, newStatus) => {
    try {
      await api.patch(`/alerts/${alertId}/status`, { status: newStatus })
      toast.success(`Alert marked as ${newStatus}`)
      fetchAlerts()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update alert')
    }
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / data.per_page))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-foreground md:text-2xl">
            <Siren className="size-5 text-primary" />
            Security Alerts
          </h1>
          <p className="text-xs text-muted-foreground">
            Rule-triggered detections requiring analyst triage and verification
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchAlerts}
          className="gap-1.5 border-border bg-card/80"
        >
          <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Alert Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="soc-card py-3">
          <CardContent className="px-4">
            <p className="text-[11px] text-muted-foreground">Total Alerts</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              <NumberTicker value={summary.total || 0} />
            </p>
          </CardContent>
        </Card>
        <Card className="soc-card py-3">
          <CardContent className="px-4">
            <p className="text-[11px] text-amber-300/90">Open Triage</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              <NumberTicker value={summary.open || 0} />
            </p>
          </CardContent>
        </Card>
        <Card className="soc-card py-3">
          <CardContent className="px-4">
            <p className="text-[11px] text-sky-300/90">Acknowledged</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              <NumberTicker value={summary.acknowledged || 0} />
            </p>
          </CardContent>
        </Card>
        <Card className="soc-card py-3">
          <CardContent className="px-4">
            <p className="text-[11px] text-emerald-300/90">Resolved</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              <NumberTicker value={summary.resolved || 0} />
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="soc-card py-3">
        <CardContent className="grid grid-cols-1 gap-2.5 px-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            value={filters.severity || 'all'}
            onValueChange={(v) => updateFilter('severity', v === 'all' ? '' : v)}
          >
            <SelectTrigger className="h-9 w-full bg-background/70">
              <SelectValue placeholder="All Severities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.status || 'all'}
            onValueChange={(v) => updateFilter('status', v === 'all' ? '' : v)}
          >
            <SelectTrigger className="h-9 w-full bg-background/70">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="acknowledged">Acknowledged</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>

          <Input
            placeholder="Filter by Source IP"
            value={filters.source_ip}
            onChange={(e) => updateFilter('source_ip', e.target.value)}
            maxLength={45}
            className="h-9 bg-background/70 font-mono text-xs"
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilters({ severity: '', status: '', source_ip: '' })
              setData((d) => ({ ...d, page: 1 }))
            }}
            className="h-9 gap-1.5 border border-border/70 text-muted-foreground hover:text-foreground"
          >
            <FilterX className="size-3.5" />
            Clear Filters
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Alerts Table */}
      <Card className="soc-card overflow-hidden py-0">
        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border/60 bg-background/40 hover:bg-transparent">
                <TableHead className="pl-4">Alert</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Source Log</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="pr-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.alerts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                    No alerts matching these filters.
                  </TableCell>
                </TableRow>
              ) : (
                data.alerts.map((alert) => (
                  <TableRow key={alert.id} className="border-border/50 hover:bg-accent/35">
                    <TableCell className="max-w-xs pl-4 whitespace-normal">
                      <div className="font-medium text-foreground">{alert.title}</div>
                      {alert.description && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {alert.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <SeverityBadge severity={alert.severity} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={alert.status} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {alert.source_log_id ? `#${alert.source_log_id}` : '-'}
                    </TableCell>
                    <TableCell className="text-xs text-foreground/85">
                      {alert.username || '-'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {new Date(alert.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      {canManageAlerts ? (
                        <div className="flex justify-end gap-1.5">
                          {alert.status === 'open' && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleStatusChange(alert.id, 'acknowledged')}
                              className="gap-1 border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                            >
                              <Eye className="size-3" /> Acknowledge
                            </Button>
                          )}
                          {alert.status !== 'resolved' && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleStatusChange(alert.id, 'resolved')}
                              className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                            >
                              <CheckCircle2 className="size-3" /> Resolve
                            </Button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Read-only</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Page {data.page} of {totalPages} ({data.total} total)
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={data.page <= 1 || loading}
            onClick={() => setData((d) => ({ ...d, page: d.page - 1 }))}
            className="gap-1 border-border bg-card/80"
          >
            <ChevronLeft className="size-3.5" /> Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={data.page >= totalPages || loading}
            onClick={() => setData((d) => ({ ...d, page: d.page + 1 }))}
            className="gap-1 border-border bg-card/80"
          >
            Next <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )
}
