import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  FileText,
  LayoutDashboard,
  LogOut,
  Shield,
  ShieldAlert,
  Siren,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import {
  Sidebar as ShadcnSidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from '@/components/ui/sidebar'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { RoleBadge } from './SocBadges.jsx'
import { cn } from '@/lib/utils'

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'SOC Dashboard' },
    ],
  },
  {
    label: 'Telemetry',
    items: [
      { to: '/logs', icon: FileText, label: 'Event Logs' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/alerts', icon: Siren, label: 'Security Alerts' },
      { to: '/incidents', icon: AlertTriangle, label: 'Incidents' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/threats', icon: ShieldAlert, label: 'Threat Detection' },
    ],
  },
]

const Sidebar = React.memo(function Sidebar() {
  const { user, logout } = useAuth()
  const location = useLocation()

  return (
    <ShadcnSidebar collapsible="icon" variant="sidebar" className="border-r border-sidebar-border">
      <SidebarHeader className="px-3 py-3.5">
        <Link
          to="/dashboard"
          className="flex items-center gap-2.5 rounded-lg px-1 py-0.5 transition-colors hover:bg-sidebar-accent/50"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-primary/15 text-primary shadow-[0_0_16px_-4px_rgba(20,184,166,0.55)]">
            <Shield className="size-4" />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              SentinelOps
            </span>
            <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-widest text-primary/80">
              <Activity className="size-2.5" /> SOC Platform
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent className="px-1.5 py-2">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label} className="py-1.5">
            <SidebarGroupLabel className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/75">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {group.items.map((item) => {
                  const active = location.pathname === item.to
                  const Icon = item.icon
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                        className={cn(
                          'h-9 rounded-lg px-2.5 text-sm transition-all duration-150',
                          active
                            ? 'border border-primary/30 bg-primary/12 font-medium text-primary shadow-[0_0_18px_-6px_rgba(20,184,166,0.5)]'
                            : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-foreground'
                        )}
                      >
                        <Link to={item.to}>
                          <Icon className={cn('size-4 shrink-0', active && 'text-primary')} />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter className="p-2.5">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-card/70 p-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
          <div className="flex min-w-0 items-center gap-2.5 group-data-[collapsible=icon]:hidden">
            <Avatar className="size-8 border border-primary/30 bg-primary/15">
              <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                {user?.username?.slice(0, 2)?.toUpperCase() || 'OP'}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-xs font-semibold text-foreground">
                {user?.username || 'Operator'}
              </span>
              <RoleBadge role={user?.role} className="mt-0.5 w-fit" />
            </div>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={logout}
                aria-label="Sign out"
                className="shrink-0 text-muted-foreground hover:bg-destructive/15 hover:text-red-300"
              >
                <LogOut className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Sign out</TooltipContent>
          </Tooltip>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </ShadcnSidebar>
  )
})

export default Sidebar
