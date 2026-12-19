import { useEffect, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { GlowCard } from '@/components/common/GlowCard'
import { cn } from '@/lib/utils'

export type MetricStatus = 'primary' | 'safe' | 'attention' | 'critical'

interface MetricCardProps {
  label: string
  value: string | number
  icon: LucideIcon
  unit?: string
  trend?: number
  trendLabel?: string
  status?: MetricStatus
  className?: string
  animated?: boolean
}

const statusStyles = {
  primary: 'border-primary/25 bg-primary/10 text-primary',
  safe: 'border-success/25 bg-success/10 text-success',
  attention: 'border-warning/25 bg-warning/10 text-warning',
  critical: 'border-danger/25 bg-danger/10 text-danger',
}

export function MetricCard({
  label,
  value,
  icon: Icon,
  unit,
  trend,
  trendLabel,
  status = 'primary',
  className,
  animated = false,
}: MetricCardProps) {
  const TrendIcon = trend !== undefined && trend < 0 ? TrendingDown : TrendingUp

  return (
    <GlowCard
      glow={
        status === 'safe'
          ? 'success'
          : status === 'attention'
            ? 'warning'
            : status === 'critical'
              ? 'danger'
              : 'primary'
      }
      className={className}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="font-display text-3xl font-semibold tracking-tight">
                {animated && typeof value === 'number' ? <AnimatedCounter value={value} /> : value}
              </p>
              {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
            </div>
          </div>
          <span className={cn('grid size-11 place-items-center rounded-xl border', statusStyles[status])}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
        </div>
        {trend !== undefined && (
          <div className="mt-4 flex items-center gap-2 text-xs">
            <TrendIcon className={cn('size-3.5', trend < 0 ? 'text-danger' : 'text-success')} aria-hidden="true" />
            <span className={trend < 0 ? 'text-danger' : 'text-success'}>
              {trend > 0 ? '+' : ''}
              {trend}%
            </span>
            {trendLabel && <span className="text-muted-foreground">{trendLabel}</span>}
          </div>
        )}
      </div>
    </GlowCard>
  )
}

function AnimatedCounter({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(0)
  const previousValue = useRef(0)

  useEffect(() => {
    const startValue = previousValue.current
    const startTime = performance.now()
    const duration = 650
    let frame = 0

    const update = (time: number) => {
      const progress = Math.min(1, (time - startTime) / duration)
      setDisplayValue(Math.round(startValue + (value - startValue) * progress))
      if (progress < 1) frame = requestAnimationFrame(update)
      else previousValue.current = value
    }

    frame = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <>{displayValue}</>
}
