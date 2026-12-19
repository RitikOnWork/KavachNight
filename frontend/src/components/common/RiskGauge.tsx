import { useId } from 'react'
import { cn } from '@/lib/utils'

interface RiskGaugeProps {
  value: number
  label: string
  unit?: string
  className?: string
}

function getGaugeColor(value: number) {
  if (value >= 70) return '#EF4444'
  if (value >= 40) return '#F59E0B'
  return '#22C55E'
}

export function RiskGauge({ value, label, unit = '%', className }: RiskGaugeProps) {
  const safeValue = Math.min(100, Math.max(0, value))
  const gradientId = `risk-${useId().replace(/:/g, '')}`
  const color = getGaugeColor(safeValue)

  return (
    <div
      className={cn('flex flex-col items-center', className)}
      role="img"
      aria-label={`${label}: ${safeValue}${unit}`}
    >
      <svg viewBox="0 0 200 112" className="w-full max-w-[240px]" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="18" y1="92" x2="182" y2="92" gradientUnits="userSpaceOnUse">
            <stop stopColor="#22D3EE" />
            <stop offset=".55" stopColor="#2F6BFF" />
            <stop offset="1" stopColor={color} />
          </linearGradient>
        </defs>
        <path
          d="M18 92 A82 82 0 0 1 182 92"
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M18 92 A82 82 0 0 1 182 92"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="14"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - safeValue}
          className="transition-[stroke-dashoffset] duration-700"
        />
        <text x="100" y="83" textAnchor="middle" fill="hsl(var(--foreground))" fontSize="34" fontWeight="600">
          {safeValue}
        </text>
        <text x="100" y="102" textAnchor="middle" fill="hsl(var(--muted-foreground))" fontSize="12">
          {unit}
        </text>
      </svg>
      <p className="mt-1 text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  )
}
