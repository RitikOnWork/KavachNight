import { cn } from '@/lib/utils'

interface LoadingSkeletonProps {
  variant?: 'card' | 'metric' | 'list'
  className?: string
  rows?: number
}

export function LoadingSkeleton({ variant = 'card', className, rows = 3 }: LoadingSkeletonProps) {
  if (variant === 'metric') {
    return (
      <div className={cn('shimmer rounded-xl border border-border/60 bg-elevated/60 p-5', className)}>
        <div className="h-3 w-24 rounded bg-muted" />
        <div className="mt-4 h-8 w-20 rounded bg-muted" />
      </div>
    )
  }

  if (variant === 'list') {
    return (
      <div className={cn('space-y-3', className)} aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="shimmer rounded-xl border border-border/60 bg-elevated/60 p-4">
            <div className="h-3 w-2/3 rounded bg-muted" />
            <div className="mt-3 h-2 w-full rounded bg-muted" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className={cn('shimmer rounded-xl border border-border/60 bg-elevated/60 p-5', className)} aria-hidden="true">
      <div className="h-4 w-1/2 rounded bg-muted" />
      <div className="mt-4 h-24 rounded-lg bg-muted" />
      <div className="mt-4 h-3 w-3/4 rounded bg-muted" />
    </div>
  )
}
