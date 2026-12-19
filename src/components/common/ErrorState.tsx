import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'

interface ErrorStateProps {
  message?: string
  onRetry?: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const { t } = useTranslation()
  return (
    <div
      className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-danger/25 bg-danger/5 p-6 text-center"
      role="alert"
    >
      <AlertTriangle className="size-8 text-danger" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium">{t('common.error')}</p>
      {message && <p className="mt-2 max-w-md text-xs text-muted-foreground">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="mr-2 size-4" />
          {t('common.retry')}
        </Button>
      )}
    </div>
  )
}
