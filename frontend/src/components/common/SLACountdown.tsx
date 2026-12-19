import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface SLACountdownProps {
  seconds: number
  label: string
  className?: string
  onComplete?: () => void
}

function formatCountdown(seconds: number) {
  const safeSeconds = Math.max(0, seconds)
  const minutes = Math.floor(safeSeconds / 60)
  const remainder = safeSeconds % 60
  return `${minutes.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`
}

export function SLACountdown({ seconds, label, className, onComplete }: SLACountdownProps) {
  const [remaining, setRemaining] = useState(seconds)
  const completed = useRef(false)

  useEffect(() => {
    const timeout = window.setTimeout(() => setRemaining(seconds), 0)
    completed.current = false
    return () => window.clearTimeout(timeout)
  }, [seconds])

  useEffect(() => {
    if (remaining <= 0) {
      if (!completed.current) {
        completed.current = true
        onComplete?.()
      }
      return
    }

    const timeout = window.setTimeout(() => setRemaining((value) => value - 1), 1000)
    return () => window.clearTimeout(timeout)
  }, [remaining, onComplete])

  const progress = seconds > 0 ? (remaining / seconds) * 100 : 0
  const formatted = formatCountdown(remaining)

  return (
    <div
      className={cn('relative grid size-28 place-items-center', className)}
      role="timer"
      aria-label={`${label}: ${formatted}`}
    >
      <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="none" stroke="hsl(var(--border))" strokeWidth="8" />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="hsl(var(--accent))"
          strokeWidth="8"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - progress}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="text-center">
        <p className="font-display text-xl font-semibold tabular-nums">{formatted}</p>
        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      </div>
    </div>
  )
}
