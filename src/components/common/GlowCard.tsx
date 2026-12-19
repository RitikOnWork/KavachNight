import type { HTMLAttributes } from 'react'
import { Card } from '@/components/ui'
import { cn } from '@/lib/utils'

interface GlowCardProps extends HTMLAttributes<HTMLDivElement> {
  glow?: 'primary' | 'cyan' | 'success' | 'warning' | 'danger'
}

const glowStyles = {
  primary: 'border-primary/25 shadow-[0_0_32px_rgba(47,107,255,.16)]',
  cyan: 'border-accent/25 shadow-[0_0_32px_rgba(34,211,238,.16)]',
  success: 'border-success/25 shadow-[0_0_32px_rgba(34,197,94,.14)]',
  warning: 'border-warning/25 shadow-[0_0_32px_rgba(245,158,11,.14)]',
  danger: 'border-danger/25 shadow-[0_0_32px_rgba(239,68,68,.14)]',
}

export function GlowCard({ className, glow = 'primary', ...props }: GlowCardProps) {
  return (
    <Card
      variant="glass"
      className={cn('overflow-hidden bg-card/85 backdrop-blur-xl', glowStyles[glow], className)}
      {...props}
    />
  )
}
