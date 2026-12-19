import { useId, useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, Tabs, TabsList, TabsTrigger } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { computeRisk } from '@/lib/riskEngine'
import { formatTime } from '@/lib/utils'
import type { EnvironmentalReading, RiskAssessment, User } from '@/types'

type TrendMetric = 'risk' | 'temperature' | 'aqi'

interface RiskTrendChartProps {
  history: EnvironmentalReading[]
  user: User
  currentRisk: RiskAssessment
}

function getUserSignals(user: User) {
  if (user.status === 'critical') {
    return { missedCheckIns: 2, heartRateAbnormal: true, gpsStalled: true }
  }
  if (user.status === 'attention') {
    return { missedCheckIns: 1, heartRateAbnormal: false, gpsStalled: false }
  }
  return { missedCheckIns: 0, heartRateAbnormal: false, gpsStalled: false }
}

export function RiskTrendChart({ history, user, currentRisk }: RiskTrendChartProps) {
  const { t } = useTranslation()
  const [metric, setMetric] = useState<TrendMetric>('risk')
  const gradientId = `risk-trend-${useId().replace(/:/g, '')}`

  const data = useMemo(
    () =>
      history.map((reading, index) => {
        const risk = computeRisk(reading, { id: user.id }, getUserSignals(user), reading.timestamp)
        const isLatest = index === history.length - 1
        return {
          timestamp: reading.timestamp,
          risk: isLatest && currentRisk.userId === user.id ? currentRisk.score : risk.score,
          temperature: reading.outdoorTempC,
          aqi: reading.aqi,
        }
      }),
    [currentRisk, history, user],
  )

  const metricLabels: Record<TrendMetric, string> = {
    risk: t('dashboard.risk'),
    temperature: t('dashboard.temperature'),
    aqi: t('dashboard.aqi'),
  }

  const domain: [number, number] | undefined = metric === 'risk' ? [0, 100] : metric === 'aqi' ? [0, 500] : undefined

  return (
    <Card variant="glass" className="min-w-0">
      <CardHeader className="flex-row items-center justify-between gap-4">
        <CardTitle>{t('dashboard.riskTrend')}</CardTitle>
        <Tabs value={metric} onValueChange={(value) => setMetric(value as TrendMetric)}>
          <TabsList>
            <TabsTrigger value="risk">{t('dashboard.risk')}</TabsTrigger>
            <TabsTrigger value="temperature">{t('dashboard.temperature')}</TabsTrigger>
            <TabsTrigger value="aqi">{t('dashboard.aqi')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="h-[320px] pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2F6BFF" stopOpacity={0.48} />
                <stop offset="100%" stopColor="#22D3EE" stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.4} vertical={false} />
            <XAxis
              dataKey="timestamp"
              tickFormatter={(value: string) => formatTime(value)}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis
              domain={domain}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              labelFormatter={(value) => formatTime(String(value))}
              formatter={(value) => [String(value), metricLabels[metric]]}
              contentStyle={{
                background: 'hsl(var(--popover))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '12px',
              }}
            />
            {metric === 'risk' && <ReferenceLine y={70} stroke="#EF4444" strokeDasharray="5 5" label="70" />}
            <Area
              type="monotone"
              dataKey={metric}
              stroke="#22D3EE"
              strokeWidth={2.5}
              fill={`url(#${gradientId})`}
              activeDot={{ r: 5, fill: '#2F6BFF', stroke: '#22D3EE', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
