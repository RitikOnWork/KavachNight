import { Link } from 'react-router-dom'
import { Button } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-[70vh] place-items-center text-center">
      <div>
        <p className="text-8xl font-semibold text-primary/20">404</p>
        <h1 className="mt-4 text-3xl font-semibold">{t('notFound.title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('notFound.subtitle')}</p>
        <Button asChild className="mt-6">
          <Link to="/dashboard">{t('navigation.dashboard')}</Link>
        </Button>
      </div>
    </div>
  )
}
