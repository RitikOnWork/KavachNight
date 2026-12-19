import { useId } from 'react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/hooks/useTranslation'

interface LogoProps {
  variant?: 'full' | 'icon-only'
  className?: string
  iconClassName?: string
}

export function Logo({ variant = 'full', className, iconClassName }: LogoProps) {
  const { t } = useTranslation()
  const gradientId = `kavach-logo-${useId().replace(/:/g, '')}`

  return (
    <div className={cn('flex items-center gap-3', className)} aria-label={t('brand.name')}>
      <svg
        viewBox="0 0 64 64"
        role="img"
        aria-hidden={variant === 'full'}
        className={cn('size-10 shrink-0', iconClassName)}
      >
        <defs>
          <linearGradient id={gradientId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2F6BFF" />
            <stop offset="1" stopColor="#22D3EE" />
          </linearGradient>
          <filter id={`${gradientId}-glow`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path
          d="M32 4 54 12v18c0 13.9-8.9 24.6-22 30C18.9 54.6 10 43.9 10 30V12L32 4Z"
          fill={`url(#${gradientId})`}
          filter={`url(#${gradientId}-glow)`}
        />
        <path
          d="M32 10 48 16v14c0 10.3-6.2 18.3-16 23-9.8-4.7-16-12.7-16-23V16l16-6Z"
          fill="#050B1A"
          fillOpacity=".42"
        />
        <path d="M39.8 20.7a10.5 10.5 0 1 0 6.7 16.1A13 13 0 0 1 39.8 20.7Z" fill="#EAFBFF" />
        <path d="M19.5 31.5h8m-4-4v8" stroke="#22D3EE" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {variant === 'full' && (
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold tracking-tight text-foreground">{t('brand.name')}</p>
          <p className="text-[10px] uppercase tracking-[0.17em] text-muted-foreground">{t('brand.tagline')}</p>
        </div>
      )}
    </div>
  )
}
