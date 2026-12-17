import React from 'react'
import { Activity, ShieldAlert } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'

const TREND_CHART_CONFIG = {
  logs: { label: 'Ingested Logs', color: '#38bdf8' },
  alerts: { label: 'Security Alerts', color: '#14b8a6' },
}

const SeverityDonut = React.memo(function SeverityDonut({ data, total, label }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">
        No {label.toLowerCase()} data recorded.
      </div>
    )
  }

  const config = Object.fromEntries(
    data.map((d) => [d.name, { label: d.name.toUpperCase(), color: d.fill }])
  )

  return (
    <div className="space-y-3">
      <div className="relative">
        <ChartContainer config={config} className="mx-auto aspect-auto h-44 w-full">
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={48}
              outerRadius={72}
              paddingAngle={3}
              stroke="transparent"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold text-foreground">{total}</span>
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
            {label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-xs">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex items-center justify-between rounded-md border border-border/60 bg-background/60 px-2.5 py-1.5"
          >
            <span className="flex items-center gap-1.5 capitalize text-muted-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: item.fill }} />
              {item.name}
            </span>
            <span className="font-mono font-medium text-foreground">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
})

const DashboardCharts = React.memo(function DashboardCharts({
  days,
  mergedTrend,
  alertSeverityData,
  logSeverityData,
  totalAlerts,
  totalLogs,
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="soc-card lg:col-span-8">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border/60 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4 text-primary" />
              Threat &amp; Telemetry Trend
            </CardTitle>
            <CardDescription className="text-xs">
              Daily ingested events vs. triggered security alerts ({days}-day window)
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {mergedTrend.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              No trend events recorded in this timeframe.
            </div>
          ) : (
            <ChartContainer config={TREND_CHART_CONFIG} className="aspect-auto h-64 w-full">
              <AreaChart data={mergedTrend} margin={{ left: -12, right: 12, top: 8 }}>
                <defs>
                  <linearGradient id="fillLogs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="fillAlerts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,179,189,0.12)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(v) => String(v).slice(5)}
                />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Area
                  type="monotone"
                  dataKey="logs"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="url(#fillLogs)"
                />
                <Area
                  type="monotone"
                  dataKey="alerts"
                  stroke="#14b8a6"
                  strokeWidth={2.2}
                  fill="url(#fillAlerts)"
                />
              </AreaChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card className="soc-card lg:col-span-4">
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="size-4 text-primary" />
            Severity Distribution
          </CardTitle>
          <CardDescription className="text-xs">
            Breakdown by classification level
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Tabs defaultValue="alerts" className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-background/70">
              <TabsTrigger value="alerts">Alerts</TabsTrigger>
              <TabsTrigger value="logs">Logs</TabsTrigger>
            </TabsList>

            <TabsContent value="alerts" className="mt-3">
              <SeverityDonut data={alertSeverityData} total={totalAlerts} label="Alerts" />
            </TabsContent>
            <TabsContent value="logs" className="mt-3">
              <SeverityDonut data={logSeverityData} total={totalLogs} label="Logs" />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
})

export default DashboardCharts
