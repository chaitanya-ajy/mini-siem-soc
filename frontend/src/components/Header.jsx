import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Search, ShieldCheck, WifiOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { RoleBadge } from './SocBadges.jsx'
import { sanitizeIpFilter } from '@/utils/sanitize.js'
import api from '@/services/api'

const ROUTE_TITLES = {
  '/dashboard': { title: 'SOC Overview', subtitle: 'Real-Time Threat Intelligence & Telemetry' },
  '/logs': { title: 'Event Logs', subtitle: 'Normalized Network & Host Telemetry Stream' },
  '/alerts': { title: 'Security Alerts', subtitle: 'Rule Detections & Analyst Triage Queue' },
  '/incidents': { title: 'Incident Response', subtitle: 'Active Investigations & Containment' },
  '/threats': { title: 'Threat Detection', subtitle: 'Correlation Rules & Engine Diagnostics' },
}

const Header = React.memo(function Header() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [quickIp, setQuickIp] = useState('')
  const [apiHealthy, setApiHealthy] = useState(true)

  const routeInfo = ROUTE_TITLES[location.pathname] || ROUTE_TITLES['/dashboard']

  useEffect(() => {
    let mounted = true
    const checkHealth = async () => {
      try {
        await api.get('/health')
        if (mounted) setApiHealthy(true)
      } catch {
        if (mounted) setApiHealthy(false)
      }
    }
    checkHealth()
    const id = setInterval(checkHealth, 30000)
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [])

  const handleQuickSearch = (e) => {
    e.preventDefault()
    const clean = sanitizeIpFilter(quickIp)
    if (!clean) return
    navigate(`/logs?source_ip=${encodeURIComponent(clean)}`)
    setQuickIp('')
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-background/85 px-4 backdrop-blur-md md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <SidebarTrigger className="text-muted-foreground hover:bg-accent hover:text-foreground" />
          </TooltipTrigger>
          <TooltipContent side="bottom">Toggle sidebar (Ctrl/Cmd + B)</TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-5" />

        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="hidden sm:inline">SentinelOps</span>
            <span className="hidden sm:inline">/</span>
            <span className="truncate font-medium text-foreground">{routeInfo.title}</span>
          </div>
          <p className="hidden truncate text-[11px] text-muted-foreground/80 lg:block">
            {routeInfo.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <form onSubmit={handleQuickSearch} className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={quickIp}
            onChange={(e) => setQuickIp(e.target.value)}
            maxLength={45}
            placeholder="Search source IP in logs..."
            aria-label="Quick IP lookup"
            className="h-8 w-56 rounded-lg border-border/80 bg-card/80 pl-8 text-xs placeholder:text-muted-foreground/70 focus-visible:border-primary/60 lg:w-64"
          />
        </form>

        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                apiHealthy
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/40 bg-red-500/15 text-red-300'
              }`}
            >
              {apiHealthy ? (
                <>
                  <span className="size-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                  <ShieldCheck className="size-3.5" />
                  <span className="hidden sm:inline">Telemetry Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="size-3.5" />
                  <span className="hidden sm:inline">API Unreachable</span>
                </>
              )}
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {apiHealthy ? 'SIEM backend engine healthy' : 'Cannot reach SIEM API'}
          </TooltipContent>
        </Tooltip>

        <div className="hidden items-center gap-2 rounded-lg border border-border/70 bg-card/60 px-2.5 py-1 sm:flex">
          <span className="text-xs font-medium text-foreground/90">{user?.username}</span>
          <RoleBadge role={user?.role} />
        </div>
      </div>
    </header>
  )
})

export default Header
