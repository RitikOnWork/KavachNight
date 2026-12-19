import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { useTranslation } from '@/hooks/useTranslation'

export function RouteLoading() {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-[60vh] place-items-center" aria-label={t('common.loading')} aria-busy="true">
      <div className="w-full max-w-2xl">
        <LoadingSkeleton variant="card" />
      </div>
    </div>
  )
}
