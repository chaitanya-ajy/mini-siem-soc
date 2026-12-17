import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '../services/api'
import { useAuth } from '../context/AuthContext.jsx'
import { sanitizeText } from '../utils/sanitize.js'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { SeverityBadge, StatusBadge, TableSkeleton } from '@/components/SocBadges.jsx'

export default function IncidentsPage() {
  const { user } = useAuth()
  const canManageIncidents = user?.role === 'admin' || user?.role === 'analyst'

  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ incidents: [], total: 0, page: 1, per_page: 50 })
  const [filters, setFilters] = useState({ severity: '', status: '' })
  const [error, setError] = useState(null)

  const [showModal, setShowModal] = useState(false)
  const [editIncident, setEditIncident] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    severity: 'medium',
    status: 'new',
  })

  const fetchIncidents = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ page: data.page, per_page: data.per_page })
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.append(k, v)
      })
      const res = await api.get(`/incidents/?${params.toString()}`)
      setData(res.data)
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load incidents'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [data.page, data.per_page, filters])

  useEffect(() => {
    fetchIncidents()
  }, [fetchIncidents])

  const updateFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }))
    setData((d) => ({ ...d, page: 1 }))
  }

  const openCreateModal = () => {
    setEditIncident(null)
    setFormData({ title: '', description: '', severity: 'medium', status: 'new' })
    setShowModal(true)
  }

  const openEditModal = (inc) => {
    setEditIncident(inc)
    setFormData({
      title: inc.title,
      description: inc.description || '',
      severity: inc.severity,
      status: inc.status,
    })
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (editIncident) {
        await api.patch(`/incidents/${editIncident.id}/status`, { status: formData.status })
        toast.success(`Incident #${editIncident.id} updated to ${formData.status}`)
      } else {
        await api.post('/incidents/', {
          title: sanitizeText(formData.title, 255),
          description: sanitizeText(formData.description, 4000),
          severity: formData.severity,
        })
        toast.success('Incident created')
      }
      setShowModal(false)
      fetchIncidents()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save incident')
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatusChange = async (incidentId, newStatus) => {
    try {
      await api.patch(`/incidents/${incidentId}/status`, { status: newStatus })
      toast.success(`Incident transitioned to ${newStatus}`)
      fetchIncidents()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update incident')
    }
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / data.per_page))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-foreground md:text-2xl">
            <AlertTriangle className="size-5 text-primary" />
            Incident Response
          </h1>
          <p className="text-xs text-muted-foreground">
            Track escalations from triage through containment and resolution
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchIncidents}
            className="gap-1.5 border-border bg-card/80"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {canManageIncidents && (
            <Button
              size="sm"
              onClick={openCreateModal}
              className="gap-1.5 bg-primary font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-4" /> Create Incident
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="soc-card py-3">
        <CardContent className="grid grid-cols-1 gap-2.5 px-4 sm:grid-cols-3">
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
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="investigating">Investigating</SelectItem>
              <SelectItem value="contained">Contained</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilters({ severity: '', status: '' })
              setData((d) => ({ ...d, page: 1 }))
            }}
            className="h-9 gap-1.5 border border-border/70 text-muted-foreground hover:text-foreground"
          >
            <FilterX className="size-3.5" /> Clear Filters
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Incidents Table */}
      <Card className="soc-card overflow-hidden py-0">
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border/60 bg-background/40 hover:bg-transparent">
                <TableHead className="pl-4">Case</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Opened</TableHead>
                <TableHead className="pr-4 text-right">Workflow</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.incidents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                    No incidents found.
                  </TableCell>
                </TableRow>
              ) : (
                data.incidents.map((inc) => (
                  <TableRow key={inc.id} className="border-border/50 hover:bg-accent/35">
                    <TableCell className="max-w-sm pl-4 whitespace-normal">
                      <div className="font-medium text-foreground">{inc.title}</div>
                      {inc.description && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {inc.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <SeverityBadge severity={inc.severity} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={inc.status} />
                    </TableCell>
                    <TableCell className="text-xs text-foreground/85">
                      {inc.username || 'Unassigned'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {new Date(inc.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      {canManageIncidents ? (
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {inc.status === 'new' && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleStatusChange(inc.id, 'investigating')}
                              className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                            >
                              <ShieldAlert className="size-3" /> Investigate
                            </Button>
                          )}
                          {inc.status === 'investigating' && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleStatusChange(inc.id, 'contained')}
                              className="gap-1 border-teal-500/40 bg-teal-500/10 text-teal-300 hover:bg-teal-500/20"
                            >
                              <ShieldCheck className="size-3" /> Contain
                            </Button>
                          )}
                          {inc.status === 'contained' && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleStatusChange(inc.id, 'resolved')}
                              className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                            >
                              <CheckCircle2 className="size-3" /> Resolve
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => openEditModal(inc)}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            Update
                          </Button>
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

      {/* Create / Update Incident Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editIncident ? 'Update Incident Status' : 'Create Security Incident'}</DialogTitle>
            <DialogDescription>
              {editIncident
                ? `Transition case #${editIncident.id} workflow state.`
                : 'Open a new security incident for SOC investigation.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Title</label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData((f) => ({ ...f, title: e.target.value }))}
                disabled={!!editIncident}
                required
                maxLength={255}
              />
            </div>

            {!editIncident && (
              <>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Description</label>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={formData.description}
                    onChange={(e) => setFormData((f) => ({ ...f, description: e.target.value }))}
                    className="w-full rounded-lg border border-input bg-background/70 px-3 py-2 text-xs text-foreground outline-none focus-visible:border-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Severity</label>
                  <Select
                    value={formData.severity}
                    onValueChange={(v) => setFormData((f) => ({ ...f, severity: v }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {editIncident && (
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Workflow Status</label>
                <Select
                  value={formData.status}
                  onValueChange={(v) => setFormData((f) => ({ ...f, status: v }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">New</SelectItem>
                    <SelectItem value="investigating">Investigating</SelectItem>
                    <SelectItem value="contained">Contained</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : editIncident ? 'Save Status' : 'Create Incident'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
