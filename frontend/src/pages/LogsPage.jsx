import React, { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  FilterX,
  Plus,
  RefreshCw,
  Terminal,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '../services/api'
import { useAuth } from '../context/AuthContext.jsx'
import { sanitizeIpFilter, sanitizeText } from '../utils/sanitize.js'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SeverityBadge, TableSkeleton } from '@/components/SocBadges.jsx'

const EMPTY_FILTERS = {
  severity: '',
  source_ip: '',
  dest_ip: '',
  protocol: '',
  start_date: '',
  end_date: '',
}

const EMPTY_LOG_FORM = {
  source_ip: '',
  dest_ip: '',
  dest_port: '',
  protocol: 'TCP',
  action: 'denied',
  severity: 'info',
  raw_log: '',
}

export default function LogsPage() {
  const { user } = useAuth()
  const canIngest = user?.role === 'admin' || user?.role === 'analyst'
  const [searchParams, setSearchParams] = useSearchParams()

  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ logs: [], total: 0, page: 1, per_page: 50 })
  const [filters, setFilters] = useState(() => ({
    ...EMPTY_FILTERS,
    source_ip: sanitizeIpFilter(searchParams.get('source_ip') || ''),
  }))
  const [error, setError] = useState(null)
  const [selectedLog, setSelectedLog] = useState(null)
  const [showIngest, setShowIngest] = useState(false)
  const [ingestForm, setIngestForm] = useState(EMPTY_LOG_FORM)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const queryIp = sanitizeIpFilter(searchParams.get('source_ip') || '')
    if (queryIp && queryIp !== filters.source_ip) {
      setFilters((f) => ({ ...f, source_ip: queryIp }))
      setData((d) => ({ ...d, page: 1 }))
    }
  }, [searchParams])

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ page: data.page, per_page: data.per_page })
      Object.entries(filters).forEach(([k, v]) => {
        const clean =
          k === 'source_ip' || k === 'dest_ip' ? sanitizeIpFilter(v) : sanitizeText(v, 50)
        if (clean) params.append(k, clean)
      })
      const res = await api.get(`/logs/?${params.toString()}`)
      setData(res.data)
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load logs'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [data.page, data.per_page, filters])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  const updateFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }))
    setData((d) => ({ ...d, page: 1 }))
  }

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS)
    setSearchParams({})
    setData((d) => ({ ...d, page: 1 }))
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / data.per_page))

  const handleIngest = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const payload = {
        source_ip: sanitizeIpFilter(ingestForm.source_ip) || null,
        dest_ip: sanitizeIpFilter(ingestForm.dest_ip) || null,
        dest_port: ingestForm.dest_port ? Number(ingestForm.dest_port) : null,
        protocol: sanitizeText(ingestForm.protocol, 20) || null,
        action: sanitizeText(ingestForm.action, 100) || null,
        severity: ingestForm.severity,
        raw_log: sanitizeText(ingestForm.raw_log, 10000),
      }
      await api.post('/logs/', payload)
      toast.success('Log event ingested')
      setShowIngest(false)
      setIngestForm(EMPTY_LOG_FORM)
      fetchLogs()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to ingest log')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-foreground md:text-2xl">
            <FileText className="size-5 text-primary" />
            Event Logs
          </h1>
          <p className="text-xs text-muted-foreground">
            {data.total} normalized telemetry events indexed
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchLogs}
            className="gap-1.5 border-border bg-card/80"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {canIngest && (
            <Button
              size="sm"
              onClick={() => setShowIngest(true)}
              className="gap-1.5 bg-primary font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-4" />
              Ingest Log
            </Button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <Card className="soc-card py-3">
        <CardContent className="grid grid-cols-1 gap-2.5 px-4 sm:grid-cols-2 lg:grid-cols-7">
          <Select
            value={filters.severity || 'all'}
            onValueChange={(v) => updateFilter('severity', v === 'all' ? '' : v)}
          >
            <SelectTrigger className="h-9 w-full bg-background/70">
              <SelectValue placeholder="All Severities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severities</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="warning">Warning</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
            </SelectContent>
          </Select>

          <Input
            placeholder="Source IP"
            value={filters.source_ip}
            onChange={(e) => updateFilter('source_ip', e.target.value)}
            maxLength={45}
            className="h-9 bg-background/70 font-mono text-xs"
          />
          <Input
            placeholder="Dest IP"
            value={filters.dest_ip}
            onChange={(e) => updateFilter('dest_ip', e.target.value)}
            maxLength={45}
            className="h-9 bg-background/70 font-mono text-xs"
          />
          <Input
            placeholder="Protocol (SSH, HTTP)"
            value={filters.protocol}
            onChange={(e) => updateFilter('protocol', e.target.value)}
            maxLength={20}
            className="h-9 bg-background/70 text-xs"
          />
          <Input
            type="date"
            value={filters.start_date}
            onChange={(e) => updateFilter('start_date', e.target.value)}
            aria-label="Start date"
            className="h-9 bg-background/70 text-xs"
          />
          <Input
            type="date"
            value={filters.end_date}
            onChange={(e) => updateFilter('end_date', e.target.value)}
            aria-label="End date"
            className="h-9 bg-background/70 text-xs"
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="h-9 gap-1.5 border border-border/70 text-muted-foreground hover:text-foreground"
          >
            <FilterX className="size-3.5" />
            Clear
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Logs Table */}
      <Card className="soc-card overflow-hidden py-0">
        {loading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border/60 bg-background/40 hover:bg-transparent">
                <TableHead className="pl-4">Timestamp</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Source IP</TableHead>
                <TableHead>Dest IP</TableHead>
                <TableHead>Port</TableHead>
                <TableHead>Protocol</TableHead>
                <TableHead>Action</TableHead>
                <TableHead className="pr-4">Raw Payload</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                    No matching event logs found.
                  </TableCell>
                </TableRow>
              ) : (
                data.logs.map((log) => (
                  <TableRow
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="cursor-pointer border-border/50 hover:bg-accent/35"
                  >
                    <TableCell className="pl-4 font-mono text-xs text-muted-foreground">
                      {new Date(log.timestamp).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <SeverityBadge severity={log.severity} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-foreground">
                      {log.source_ip || '-'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {log.dest_ip || '-'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {log.dest_port ?? '-'}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-sky-300">
                      {log.protocol || '-'}
                    </TableCell>
                    <TableCell className="text-xs text-foreground/90">{log.action || '-'}</TableCell>
                    <TableCell className="max-w-[260px] pr-4">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="block truncate font-mono text-xs text-muted-foreground">
                            {log.raw_log}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-sm break-all font-mono text-xs">
                          Click row to inspect full payload
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Page {data.page} of {totalPages} ({data.total} total events)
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

      {/* Log Payload Inspector Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="border-border bg-card sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Terminal className="size-4 text-primary" />
              Event Payload #{selectedLog?.id}
            </DialogTitle>
            <DialogDescription>
              {selectedLog && new Date(selectedLog.timestamp).toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={selectedLog.severity} />
                <span className="rounded-md border border-border bg-background/70 px-2 py-0.5 font-mono">
                  {selectedLog.source_ip || 'unknown'} → {selectedLog.dest_ip || 'unknown'}:
                  {selectedLog.dest_port ?? '*'}
                </span>
                <span className="rounded-md border border-border bg-background/70 px-2 py-0.5">
                  {selectedLog.protocol || 'N/A'} · {selectedLog.action || 'N/A'}
                </span>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-muted-foreground">Raw Log</p>
                <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-background/90 p-3 font-mono text-xs whitespace-pre-wrap text-foreground">
                  {selectedLog.raw_log}
                </pre>
              </div>
              {selectedLog.parsed_data && Object.keys(selectedLog.parsed_data).length > 0 && (
                <div className="space-y-1">
                  <p className="font-medium text-muted-foreground">Parsed Attributes</p>
                  <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-background/90 p-3 font-mono text-xs text-primary/90">
                    {JSON.stringify(selectedLog.parsed_data, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Ingest Log Dialog */}
      <Dialog open={showIngest} onOpenChange={setShowIngest}>
        <DialogContent className="border-border bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ingest Security Log Event</DialogTitle>
            <DialogDescription>
              Submit an event payload into the SIEM ingestion pipeline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleIngest} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Source IP</label>
                <Input
                  value={ingestForm.source_ip}
                  onChange={(e) => setIngestForm((f) => ({ ...f, source_ip: e.target.value }))}
                  placeholder="203.0.113.45"
                  maxLength={45}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Destination IP</label>
                <Input
                  value={ingestForm.dest_ip}
                  onChange={(e) => setIngestForm((f) => ({ ...f, dest_ip: e.target.value }))}
                  placeholder="10.0.0.5"
                  maxLength={45}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Destination Port</label>
                <Input
                  type="number"
                  min={0}
                  max={65535}
                  value={ingestForm.dest_port}
                  onChange={(e) => setIngestForm((f) => ({ ...f, dest_port: e.target.value }))}
                  placeholder="22"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Severity</label>
                <Select
                  value={ingestForm.severity}
                  onValueChange={(v) => setIngestForm((f) => ({ ...f, severity: v }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="info">Info</SelectItem>
                    <SelectItem value="warning">Warning</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Protocol</label>
                <Input
                  value={ingestForm.protocol}
                  onChange={(e) => setIngestForm((f) => ({ ...f, protocol: e.target.value }))}
                  maxLength={20}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Action</label>
                <Input
                  value={ingestForm.action}
                  onChange={(e) => setIngestForm((f) => ({ ...f, action: e.target.value }))}
                  maxLength={100}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raw Log Message</label>
              <textarea
                required
                rows={3}
                maxLength={10000}
                value={ingestForm.raw_log}
                onChange={(e) => setIngestForm((f) => ({ ...f, raw_log: e.target.value }))}
                placeholder="Failed password for invalid user admin from 203.0.113.45 port 22 ssh2"
                className="w-full rounded-lg border border-input bg-background/70 px-3 py-2 font-mono text-xs text-foreground outline-none focus-visible:border-ring"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowIngest(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Ingesting...' : 'Submit Event'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
