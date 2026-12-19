import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { SectionHeader } from '@/components/common/SectionHeader'
import { SeverityPill } from '@/components/common/SeverityPill'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button, Card, CardContent } from '@/components/ui'
import { usePolling } from '@/hooks/usePolling'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime } from '@/lib/utils'
import { getIncidents } from '@/services/incidents'
import { getReports } from '@/services/reports'
import { getUsers } from '@/services/userService'
import type { Report, RiskLevel } from '@/types'

interface ReportListItem {
  report: Report
  severity: RiskLevel
  userName: string
  city: string
}

export function ReportsPage() {
  const { t } = useTranslation()

  const loadReports = useCallback(async () => {
    const [reportResponse, incidentResponse, userResponse] = await Promise.all([
      getReports(),
      getIncidents(),
      getUsers(),
    ])
    if (reportResponse.error) throw new Error(reportResponse.error.message)
    if (incidentResponse.error) throw new Error(incidentResponse.error.message)
    if (userResponse.error) throw new Error(userResponse.error.message)

    const incidents = incidentResponse.data ?? []
    const users = userResponse.data ?? []
    const incidentById = new Map(incidents.map((incident) => [incident.id, incident]))
    const userById = new Map(users.map((user) => [user.id, user]))

    return (reportResponse.data ?? []).map<ReportListItem>((report) => {
      const incident = incidentById.get(report.incidentId)
      const user = incident ? userById.get(incident.userId) : undefined
      return {
        report,
        severity: incident?.severity ?? 'low',
        userName: user?.name ?? report.incidentId,
        city: user?.city ?? '—',
      }
    })
  }, [])

  const { data, loading, error, refresh } = usePolling(loadReports, 5_000)

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-16 rounded-xl bg-elevated/60 shimmer" />
        <LoadingSkeleton variant="list" rows={3} />
      </div>
    )
  }

  if (error) {
    return <ErrorState message={error.message} onRetry={() => void refresh()} />
  }

  if (!data?.length) {
    return (
      <div className="space-y-6">
        <SectionHeader title={t('reports.title')} subtitle={t('reports.subtitle')} />
        <EmptyState message={t('reports.noReports')} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <SectionHeader title={t('reports.title')} subtitle={t('reports.subtitle')} />
      <div className="grid gap-4 md:grid-cols-2">
        {data.map((item) => (
          <Card key={item.report.id} variant="glass">
            <CardContent className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    {t('reports.incidentId')} · {item.report.incidentId}
                  </p>
                  <p className="mt-2 font-medium">{item.userName}</p>
                  <p className="text-xs text-muted-foreground">{item.city}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <SeverityPill severity={item.severity} />
                  <StatusBadge status={item.report.status} />
                </div>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">{item.report.summary}</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {t('reports.generatedAt')}: {formatRelativeTime(item.report.createdAt)}
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link to={`/reports/${item.report.id}`}>
                    {t('common.view')} <ChevronRight className="ml-2 size-4" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
