import { Inbox } from 'lucide-react'
import { useTranslation } from '@/hooks/useTranslation'

export function EmptyState({ message }: { message?: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border/70 text-center">
      <Inbox className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="mt-3 text-sm text-muted-foreground">{message ?? t('common.empty')}</p>
    </div>
  )
}
