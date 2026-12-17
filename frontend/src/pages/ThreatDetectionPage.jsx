import React, { useCallback, useEffect, useState } from 'react'
import { Play, Plus, RefreshCw, ShieldAlert, Trash2, Zap } from 'lucide-react'
import { toast } from 'sonner'
import api from '../services/api'
import { useAuth } from '../context/AuthContext.jsx'
import { sanitizeText } from '../utils/sanitize.js'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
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

const EMPTY_RULE = {
  name: '',
  condition_field: 'action',
  operator: 'contains',
  value: '',
  severity: 'medium',
  enabled: true,
}

export default function ThreatDetectionPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  const [loading, setLoading] = useState(true)
  const [rules, setRules] = useState([])
  const [sampleResults, setSampleResults] = useState([])
  const [runningSample, setRunningSample] = useState(false)
  const [error, setError] = useState(null)
  const [showCreate, setShowCreate] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState(EMPTY_RULE)

  const fetchRules = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/threat-detection/rules')
      setRules(res.data || [])
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load detection rules'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRules()
  }, [fetchRules])

  const runSample = async () => {
    setRunningSample(true)
    try {
      const res = await api.get('/threat-detection/sample')
      const threats = res.data?.sample_threats || []
      setSampleResults(threats)
      toast.success(`Detection engine matched ${threats.length} sample threat signatures`)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to run sample detection')
    } finally {
      setRunningSample(false)
    }
  }

  const handleCreateRule = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/threat-detection/rules', {
        ...formData,
        name: sanitizeText(formData.name, 255),
        value: sanitizeText(formData.value, 200),
      })
      toast.success('Detection rule created')
      setShowCreate(false)
      setFormData(EMPTY_RULE)
      fetchRules()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create rule')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteRule = async (rule) => {
    try {
      await api.delete(`/threat-detection/rules?rule_id=${rule.id}`)
      toast.success(`Deleted rule "${rule.name}"`)
      fetchRules()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to delete rule')
    }
  }

  const toggleRule = async (rule) => {
    try {
      await api.post(`/threat-detection/rules/${rule.id}/toggle`, { enabled: !rule.enabled })
      toast.success(`Rule "${rule.name}" ${!rule.enabled ? 'enabled' : 'disabled'}`)
      fetchRules()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to toggle rule')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-foreground md:text-2xl">
            <ShieldAlert className="size-5 text-primary" />
            Threat Detection Engine
          </h1>
          <p className="text-xs text-muted-foreground">
            Manage real-time correlation rules and verify built-in attack signatures
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchRules}
            className="gap-1.5 border-border bg-card/80"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {isAdmin && (
            <Button
              size="sm"
              onClick={() => setShowCreate(true)}
              className="gap-1.5 bg-primary font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-4" /> New Rule
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Engine Diagnostics */}
      <Card className="soc-card">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="size-4 text-primary" />
              Engine Diagnostics &amp; Signature Simulation
            </CardTitle>
            <CardDescription className="text-xs">
              Execute built-in detectors (Brute Force, SQL Injection, Port Scan, Suspicious External IP) against sample payloads.
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={runSample}
            disabled={runningSample}
            className="gap-1.5 border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
          >
            <Play className="size-3.5" />
            {runningSample ? 'Scanning...' : 'Run Sample Detection'}
          </Button>
        </CardHeader>

        {sampleResults.length > 0 && (
          <CardContent className="grid grid-cols-1 gap-3 pt-4 md:grid-cols-2 lg:grid-cols-3">
            {sampleResults.map((res, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-border/70 bg-background/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">{res.alert_title}</span>
                  <SeverityBadge severity={res.alert_severity} />
                </div>
                <p className="text-xs text-muted-foreground">{res.alert_description}</p>
                <p className="font-mono text-[11px] text-primary/80">Rule: {res.rule_name}</p>
              </div>
            ))}
          </CardContent>
        )}
      </Card>

      {/* Rules Table */}
      <Card className="soc-card overflow-hidden py-0">
        {loading ? (
          <TableSkeleton rows={4} cols={6} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border/60 bg-background/40 hover:bg-transparent">
                <TableHead className="pl-4">Rule Name</TableHead>
                <TableHead>Field</TableHead>
                <TableHead>Operator</TableHead>
                <TableHead>Pattern / Value</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Enabled</TableHead>
                <TableHead className="pr-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                    No custom detection rules configured.
                  </TableCell>
                </TableRow>
              ) : (
                rules.map((rule) => (
                  <TableRow key={rule.id} className="border-border/50 hover:bg-accent/35">
                    <TableCell className="pl-4 font-medium text-foreground">{rule.name}</TableCell>
                    <TableCell className="font-mono text-xs text-sky-300">
                      {rule.condition_field}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{rule.operator}</TableCell>
                    <TableCell className="max-w-[220px]">
                      <code className="block truncate rounded bg-background/80 px-2 py-0.5 font-mono text-xs text-primary/90">
                        {rule.value}
                      </code>
                    </TableCell>
                    <TableCell>
                      <SeverityBadge severity={rule.severity} />
                    </TableCell>
                    <TableCell>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="inline-flex items-center">
                            <Switch
                              checked={rule.enabled}
                              disabled={!isAdmin}
                              onCheckedChange={() => toggleRule(rule)}
                              aria-label={`Toggle ${rule.name}`}
                            />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          {isAdmin
                            ? `Click to ${rule.enabled ? 'disable' : 'enable'} rule`
                            : 'Admin role required to modify rules'}
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      {isAdmin ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => handleDeleteRule(rule)}
                              aria-label={`Delete ${rule.name}`}
                              className="text-muted-foreground hover:bg-destructive/15 hover:text-red-300"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Delete detection rule</TooltipContent>
                        </Tooltip>
                      ) : (
                        <span className="text-xs text-muted-foreground">Admin only</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Create Rule Modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Detection Rule</DialogTitle>
            <DialogDescription>
              Define a correlation signature evaluated against incoming SIEM logs.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRule} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Rule Name</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
                required
                maxLength={255}
                placeholder="SSH Root Login Attempt"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Condition Field</label>
                <Select
                  value={formData.condition_field}
                  onValueChange={(v) => setFormData((f) => ({ ...f, condition_field: v }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="source_ip">source_ip</SelectItem>
                    <SelectItem value="dest_ip">dest_ip</SelectItem>
                    <SelectItem value="dest_port">dest_port</SelectItem>
                    <SelectItem value="protocol">protocol</SelectItem>
                    <SelectItem value="action">action</SelectItem>
                    <SelectItem value="severity">severity</SelectItem>
                    <SelectItem value="raw_log">raw_log</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Operator</label>
                <Select
                  value={formData.operator}
                  onValueChange={(v) => setFormData((f) => ({ ...f, operator: v }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="equals">equals</SelectItem>
                    <SelectItem value="contains">contains</SelectItem>
                    <SelectItem value="regex">regex</SelectItem>
                    <SelectItem value="greater_than">greater_than</SelectItem>
                    <SelectItem value="less_than">less_than</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Match Value / Pattern</label>
              <Input
                value={formData.value}
                onChange={(e) => setFormData((f) => ({ ...f, value: e.target.value }))}
                required
                maxLength={200}
                placeholder="failed password"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Alert Severity</label>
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

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Rule'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
