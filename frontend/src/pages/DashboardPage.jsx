import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  FileText,
  Flame,
  Globe,
  RefreshCw,
  Siren,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '../services/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SeverityBadge, StatusBadge } from '@/components/SocBadges.jsx'

const DashboardCharts = lazy(() => import('@/components/DashboardCharts.jsx'))

const SEVERITY_COLORS = {
  critical: '#ef4444',
  high: '#fb923c',
  medium: '#f59e0b',
  warning: '#eab308',
  low: '#38bdf8',
  info: '#14b8a6',
}

function ChartsFallback() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Skeleton className="h-80 rounded-xl lg:col-span-8" />
      <Skeleton className="h-80 rounded-xl lg:col-span-4" />
    </div>
  )
}

export default function DashboardPage() {
  const [days, setDays] = useState(7)
  const [liveMode, setLiveMode] = useState(true)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)

  const [summary, setSummary] = useState(null)
  const [logsTrend, setLogsTrend] = useState([])
  const [alertsTrend, setAlertsTrend] = useState([])
  const [topIps, setTopIps] = useState([])
  const [recentAlerts, setRecentAlerts] = useState([])
  const [recentIncidents, setRecentIncidents] = useState([])
  const [rules, setRules] = useState([])
  const [error, setError] = useState(null)

  const fetchDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true)
      else setRefreshing(true)
      setError(null)
      try {
        const [
          summaryRes,
          logsTrendRes,
          alertsTrendRes,
          topIpsRes,
          alertsRes,
          incidentsRes,
          rulesRes,
        ] = await Promise.all([
          api.get('/dashboard/summary'),
          api.get(`/dashboard/logs/trend?days=${days}`),
          api.get(`/dashboard/alerts/trend?days=${days}`),
          api.get(`/dashboard/top-ips?limit=5&days=${days}`),
          api.get('/alerts/?page=1&per_page=5'),
          api.get('/incidents/?page=1&per_page=5'),
          api.get('/threat-detection/rules'),
        ])
        setSummary(summaryRes.data)
        setLogsTrend(logsTrendRes.data || [])
        setAlertsTrend(alertsTrendRes.data || [])
        setTopIps(topIpsRes.data || [])
        setRecentAlerts(alertsRes.data?.alerts || [])
        setRecentIncidents(incidentsRes.data?.incidents || [])
        setRules(rulesRes.data || [])
        setLastUpdated(new Date())
      } catch (err) {
        const msg = err.response?.data?.detail || 'Failed to load SOC telemetry'
        setError(msg)
        if (!silent) toast.error(msg)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [days]
  )

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  useEffect(() => {
    if (!liveMode) return
    const timer = setInterval(() => {
      fetchDashboard({ silent: true })
    }, 15000)
    return () => clearInterval(timer)
  }, [liveMode, fetchDashboard])

  const mergedTrend = useMemo(() => {
    const byDate = new Map()
    logsTrend.forEach((item) => {
      byDate.set(item.date, { date: item.date, logs: item.count, alerts: 0 })
    })
    alertsTrend.forEach((item) => {
      const existing = byDate.get(item.date) || { date: item.date, logs: 0, alerts: 0 }
      existing.alerts = item.count
      byDate.set(item.date, existing)
    })
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
  }, [logsTrend, alertsTrend])

  const alertSeverityData = useMemo(() => {
    const map = summary?.alerts_by_severity || {}
    return Object.entries(map).map(([name, value]) => ({
      name,
      value,
      fill: SEVERITY_COLORS[name.toLowerCase()] || '#14b8a6',
    }))
  }, [summary])

  const logSeverityData = useMemo(() => {
    const map = summary?.logs_by_severity || {}
    return Object.entries(map).map(([name, value]) => ({
      name,
      value,
      fill: SEVERITY_COLORS[name.toLowerCase()] || '#38bdf8',
    }))
  }, [summary])

  const enabledRulesCount = useMemo(
    () => rules.filter((r) => r.enabled).length,
    [rules]
  )

  const maxIpCount = useMemo(
    () => Math.max(...topIps.map((ip) => ip.count), 1),
    [topIps]
  )

  const handleManualRefresh = useCallback(async () => {
    await fetchDashboard({ silent: true })
    toast.success('SOC telemetry refreshed')
  }, [fetchDashboard])

  if (loading && !summary) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-8 w-72" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <ChartsFallback />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-72 rounded-xl lg:col-span-8" />
          <Skeleton className="h-72 rounded-xl lg:col-span-4" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Top Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">
            Real-Time Threat Intelligence
          </h1>
          <p className="text-xs text-muted-foreground">
            {lastUpdated
              ? `Last synchronized at ${lastUpdated.toLocaleTimeString()}`
              : 'Synchronizing SOC telemetry...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card/80 px-3 py-1.5">
                <span
                  className={`size-2 rounded-full ${
                    liveMode
                      ? 'animate-pulse bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                      : 'bg-muted-foreground/40'
                  }`}
                />
                <span className="text-xs font-medium text-foreground/90">Live 15s</span>
                <Switch
                  checked={liveMode}
                  onCheckedChange={setLiveMode}
                  aria-label="Toggle live auto-refresh"
                />
              </div>
            </TooltipTrigger>
            <TooltipContent>Automatically polls backend telemetry every 15 seconds</TooltipContent>
          </Tooltip>

          <div className="flex items-center rounded-lg border border-border bg-card/80 p-0.5">
            {[7, 14, 30].map((d) => (
              <Button
                key={d}
                variant={days === d ? 'default' : 'ghost'}
                size="xs"
                onClick={() => setDays(d)}
                className={
                  days === d
                    ? 'bg-primary/20 text-primary hover:bg-primary/25'
                    : 'text-muted-foreground hover:text-foreground'
                }
              >
                {d}D
              </Button>
            ))}
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={handleManualRefresh}
                disabled={refreshing}
                className="gap-1.5 border-border bg-card/80 hover:border-primary/40 hover:bg-accent"
              >
                <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fetch latest logs, alerts, and incidents</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Row 1: Bento KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="soc-card py-4">
          <CardContent className="flex items-start justify-between gap-3 px-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Critical Alerts</p>
              <div className="text-3xl font-semibold tracking-tight text-foreground">
                <NumberTicker value={summary?.critical_alerts || 0} />
              </div>
              <p className="text-[11px] text-red-300/90">
                {summary?.open_alerts || 0} open alerts awaiting triage
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-red-500/35 bg-red-500/12 text-red-400">
                  <Flame className="size-5" />
                </div>
              </TooltipTrigger>
              <TooltipContent>High-priority alerts marked critical severity</TooltipContent>
            </Tooltip>
          </CardContent>
        </Card>

        <Card className="soc-card border-primary/35 bg-gradient-to-b from-card via-card to-primary/10 py-4 shadow-[0_0_32px_-12px_rgba(20,184,166,0.45)]">
          <CardContent className="flex items-start justify-between gap-3 px-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-primary/90">Threats Detected</p>
              <div className="text-3xl font-semibold tracking-tight text-foreground">
                <NumberTicker value={summary?.threats_detected || 0} />
              </div>
              <p className="text-[11px] text-primary/85">
                {summary?.total_alerts || 0} total rule &amp; engine alerts
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/20 text-primary shadow-[0_0_16px_-4px_rgba(20,184,166,0.65)]">
                  <Siren className="size-5" />
                </div>
              </TooltipTrigger>
              <TooltipContent>Total threat alerts flagged by correlation engine</TooltipContent>
            </Tooltip>
          </CardContent>
        </Card>

        <Card className="soc-card py-4">
          <CardContent className="flex items-start justify-between gap-3 px-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Active Incidents</p>
              <div className="text-3xl font-semibold tracking-tight text-foreground">
                <NumberTicker value={summary?.active_incidents || 0} />
              </div>
              <p className="text-[11px] text-amber-300/90">
                {summary?.total_incidents || 0} total tracked cases
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-amber-500/35 bg-amber-500/12 text-amber-400">
                  <AlertTriangle className="size-5" />
                </div>
              </TooltipTrigger>
              <TooltipContent>Incidents in New, Investigating, or Contained state</TooltipContent>
            </Tooltip>
          </CardContent>
        </Card>

        <Card className="soc-card py-4">
          <CardContent className="flex items-start justify-between gap-3 px-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Ingested Events</p>
              <div className="text-3xl font-semibold tracking-tight text-foreground">
                <NumberTicker value={summary?.total_logs || 0} />
              </div>
              <p className="text-[11px] text-sky-300/90">
                {enabledRulesCount}/{rules.length} detection rules active
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-sky-500/35 bg-sky-500/12 text-sky-400">
                  <FileText className="size-5" />
                </div>
              </TooltipTrigger>
              <TooltipContent>Total stored logs analyzed by SIEM pipeline</TooltipContent>
            </Tooltip>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Lazy-Loaded Interactive Analytics Bento */}
      <Suspense fallback={<ChartsFallback />}>
        <DashboardCharts
          days={days}
          mergedTrend={mergedTrend}
          alertSeverityData={alertSeverityData}
          logSeverityData={logSeverityData}
          totalAlerts={summary?.total_alerts || 0}
          totalLogs={summary?.total_logs || 0}
        />
      </Suspense>

      {/* Row 3: Live Operations Table + Top Source IPs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="soc-card lg:col-span-8">
          <Tabs defaultValue="alerts" className="w-full">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-4">
              <div>
                <CardTitle className="text-base">Recent Security Operations</CardTitle>
                <CardDescription className="text-xs">
                  Latest alerts and active incident cases
                </CardDescription>
              </div>
              <TabsList className="bg-background/70">
                <TabsTrigger value="alerts">Recent Alerts</TabsTrigger>
                <TabsTrigger value="incidents">Active Incidents</TabsTrigger>
              </TabsList>
            </CardHeader>

            <CardContent className="p-0">
              <TabsContent value="alerts" className="m-0">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/60 hover:bg-transparent">
                      <TableHead className="pl-5">Severity</TableHead>
                      <TableHead>Alert</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden sm:table-cell">Detected</TableHead>
                      <TableHead className="pr-5 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentAlerts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                          No security alerts recorded.
                        </TableCell>
                      </TableRow>
                    ) : (
                      recentAlerts.map((alert) => (
                        <TableRow key={alert.id} className="border-border/50 hover:bg-accent/35">
                          <TableCell className="pl-5">
                            <SeverityBadge severity={alert.severity} />
                          </TableCell>
                          <TableCell className="max-w-[260px]">
                            <div className="truncate font-medium text-foreground">{alert.title}</div>
                            {alert.description && (
                              <div className="truncate text-[11px] text-muted-foreground">
                                {alert.description}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={alert.status} />
                          </TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                            {new Date(alert.created_at).toLocaleString()}
                          </TableCell>
                          <TableCell className="pr-5 text-right">
                            <Button asChild variant="ghost" size="xs" className="text-primary hover:bg-primary/15">
                              <Link to="/alerts">
                                Triage <ArrowUpRight className="ml-1 size-3" />
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TabsContent>

              <TabsContent value="incidents" className="m-0">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/60 hover:bg-transparent">
                      <TableHead className="pl-5">Severity</TableHead>
                      <TableHead>Incident</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden sm:table-cell">Assignee</TableHead>
                      <TableHead className="pr-5 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentIncidents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                          No incidents recorded.
                        </TableCell>
                      </TableRow>
                    ) : (
                      recentIncidents.map((inc) => (
                        <TableRow key={inc.id} className="border-border/50 hover:bg-accent/35">
                          <TableCell className="pl-5">
                            <SeverityBadge severity={inc.severity} />
                          </TableCell>
                          <TableCell className="max-w-[260px]">
                            <div className="truncate font-medium text-foreground">{inc.title}</div>
                            {inc.description && (
                              <div className="truncate text-[11px] text-muted-foreground">
                                {inc.description}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={inc.status} />
                          </TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                            {inc.username || 'Unassigned'}
                          </TableCell>
                          <TableCell className="pr-5 text-right">
                            <Button asChild variant="ghost" size="xs" className="text-primary hover:bg-primary/15">
                              <Link to="/incidents">
                                Manage <ArrowUpRight className="ml-1 size-3" />
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>

        <Card className="soc-card lg:col-span-4">
          <CardHeader className="border-b border-border/60 pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="size-4 text-primary" />
              Top Source IPs
            </CardTitle>
            <CardDescription className="text-xs">
              Highest-volume network origins ({days}d)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {topIps.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No source IP telemetry in range.
              </p>
            ) : (
              topIps.map((item, idx) => {
                const pct = Math.round((item.count / maxIpCount) * 100)
                return (
                  <Link
                    key={item.source_ip}
                    to={`/logs?source_ip=${encodeURIComponent(item.source_ip)}`}
                    className="block space-y-1.5 rounded-lg border border-transparent p-2 transition-colors hover:border-primary/25 hover:bg-accent/35"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="flex size-5 items-center justify-center rounded-md bg-muted font-mono text-[11px] text-muted-foreground">
                          {idx + 1}
                        </span>
                        <span className="font-mono font-medium text-foreground">
                          {item.source_ip}
                        </span>
                      </div>
                      <span className="font-mono text-primary">{item.count} events</span>
                    </div>
                    <Progress value={pct} className="h-1.5 bg-muted/80 [&>div]:bg-primary" />
                  </Link>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
