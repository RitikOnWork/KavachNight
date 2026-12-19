import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatTime } from '@/lib/utils'
import type { EnvironmentalReading } from '@/types'
import { getAqiCategory } from '@/features/environment/environment-utils'

interface EnvironmentChartsProps {
  history: EnvironmentalReading[]
  current: EnvironmentalReading
}

export function EnvironmentCharts({ history, current }: EnvironmentChartsProps) {
  const { t } = useTranslation()
  const chartData = useMemo(() => {
    const data = history.map((reading) => ({
      ...reading,
      categoryColor: getAqiCategory(reading.aqi).color,
    }))
    if (data.length) {
      data[data.length - 1] = { ...current, categoryColor: getAqiCategory(current.aqi).color }
    } else {
      data.push({ ...current, categoryColor: getAqiCategory(current.aqi).color })
    }
    return data
  }, [current, history])

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card variant="glass" className="min-w-0 xl:col-span-2">
        <CardHeader>
          <CardTitle>{t('environment.temperatureChart')}</CardTitle>
        </CardHeader>
        <CardContent className="h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 10, left: -18, bottom: 8 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.35} vertical={false} />
              <XAxis
                dataKey="timestamp"
                tickFormatter={(value: string) => formatTime(value)}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={28}
              />
              <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                labelFormatter={(value) => formatTime(String(value))}
                contentStyle={{
                  background: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="outdoorTempC"
                name={t('environment.outdoorTemperature')}
                stroke="#2F6BFF"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="apparentTempC"
                name={t('environment.apparentTemperature')}
                stroke="#22D3EE"
                strokeWidth={2.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card variant="glass" className="min-w-0">
        <CardHeader>
          <CardTitle>{t('environment.aqiChart')}</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.35} vertical={false} />
              <XAxis
                dataKey="timestamp"
                tickFormatter={(value: string) => formatTime(value)}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={28}
              />
              <YAxis
                domain={[0, 500]}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                labelFormatter={(value) => formatTime(String(value))}
                contentStyle={{
                  background: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                }}
              />
              <ReferenceLine y={300} stroke="#EF4444" strokeDasharray="5 5" />
              <Bar dataKey="aqi" radius={[4, 4, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.timestamp} fill={entry.categoryColor} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card variant="glass" className="min-w-0">
        <CardHeader>
          <CardTitle>{t('environment.indoorOutdoorChart')}</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.35} vertical={false} />
              <XAxis
                dataKey="timestamp"
                tickFormatter={(value: string) => formatTime(value)}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={28}
              />
              <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                labelFormatter={(value) => formatTime(String(value))}
                contentStyle={{
                  background: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                }}
              />
              <Bar
                dataKey="outdoorTempC"
                name={t('environment.outdoorTemperature')}
                fill="#2F6BFF"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="indoorTempC"
                name={t('environment.indoorTemperature')}
                fill="#22D3EE"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  )
}
