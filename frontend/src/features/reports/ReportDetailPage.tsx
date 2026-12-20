import { useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { Bot, HeartHandshake, ShieldCheck, UserRound } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { SeverityPill } from '@/components/common/SeverityPill'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle, Separator } from '@/components/ui'
import { usePolling } from '@/hooks/usePolling'
import { useTranslation } from '@/hooks/useTranslation'
import { formatDateTime, formatRelativeTime } from '@/lib/utils'
import { getIncident } from '@/services/incidents'
import { getEmergencyReport } from '@/services/reports'
import type { TimelineActor } from '@/types'
import { getActorKey } from '@/features/incidents/incident-utils'
import { ReportActions } from '@/features/reports/components/ReportActions'
import { createReportHash, createReportSummary, getReportTimeline } from '@/features/reports/report-utils'

export function ReportDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()

  const loadReport = useCallback(async () => {
    if (!id) throw new Error(t('reports.reportNotFound'))
    const reportResponse = await getEmergencyReport(id)
    if (reportResponse.error) throw new Error(reportResponse.error.message)
    if (!reportResponse.data) throw new Error(t('reports.reportNotFound'))

    const incidentResponse = await getIncident(reportResponse.data.incidentId)
    if (incidentResponse.error) throw new Error(incidentResponse.error.message)
    if (!incidentResponse.data) throw new Error(t('reports.reportNotFound'))

    return { report: reportResponse.data, incident: incidentResponse.data }
  }, [id, t])

  const { data, loading, error, refresh } = usePolling(loadReport, 5_000)

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" />
        <LoadingSkeleton variant="list" rows={4} />
      </div>
    )
  }

  if (error) {
    return <ErrorState message={error.message} onRetry={() => void refresh()} />
  }

  if (!data) {
    return <EmptyState message={t('reports.reportNotFound')} />
  }

  const { report, incident } = data
  const summary = createReportSummary(report)
  const reportHash = createReportHash(report)
  const timeline = getReportTimeline(report)
  const shareUrl = report.s3Url ?? `https://s3.mock.kavachnight.local/${report.id}`

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <ReportActions summary={summary} shareUrl={shareUrl} />
      </div>

      <article className="print-area rounded-xl border border-border/60 bg-card/90 p-5 shadow-glass sm:p-8">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <Logo />
          <div className="text-left sm:text-right">
            <p className="text-xs uppercase tracking-[0.16em] text-primary">{t('reports.detail')}</p>
            <p className="mt-2 font-mono text-sm">{report.id}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('reports.generatedAt')}: {formatDateTime(report.generatedAt)}
            </p>
          </div>
        </header>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <SeverityPill severity={incident.severity} />
          <StatusBadge status={incident.stage} />
          <span className="text-xs text-muted-foreground">
            {t('reports.incidentId')}: {report.incidentId}
          </span>
        </div>

        <Separator className="my-6" />

        <section>
          <h1 className="font-display text-2xl font-semibold">{t('reports.incidentSummary')}</h1>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">{summary}</p>
        </section>

        <div className="mt-7 grid gap-5 lg:grid-cols-2">
          <Card variant="glass" className="print:border print:border-black/20 print:bg-white">
            <CardHeader>
              <CardTitle>{t('reports.personDetails')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm">
              <DetailRow label={t('reports.name')} value={report.user.name} />
              <DetailRow label={t('reports.age')} value={`${report.user.age}`} />
              <DetailRow label={t('reports.address')} value={report.gps.address} />
              <DetailRow
                label={t('reports.gps')}
                value={`${report.gps.lat.toFixed(4)}, ${report.gps.lng.toFixed(4)}`}
              />
              <DetailRow
                label={t('reports.language')}
                value={report.user.language === 'hi' ? t('settings.hindi') : t('settings.english')}
              />
            </CardContent>
          </Card>

          <Card variant="glass" className="print:border print:border-black/20 print:bg-white">
            <CardHeader>
              <CardTitle>{t('reports.medicalContext')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DetailList label={t('reports.conditions')} items={report.medicalInfo.conditions} />
              <DetailList label={t('reports.medications')} items={report.medicalInfo.medications} />
            </CardContent>
          </Card>

          <Card variant="glass" className="print:border print:border-black/20 print:bg-white">
            <CardHeader>
              <CardTitle>{t('reports.environmentAtIncident')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <DetailRow label={t('reports.outdoor')} value={`${report.environment.outdoorTempC.toFixed(1)}°C`} />
              <DetailRow label={t('reports.apparent')} value={`${report.environment.apparentTempC.toFixed(1)}°C`} />
              <DetailRow label={t('reports.aqi')} value={`${report.environment.aqi}`} />
              <DetailRow label={t('reports.wind')} value={`${report.environment.windKmh} km/h`} />
              <DetailRow label={t('reports.indoor')} value={`${report.environment.indoorTempC.toFixed(1)}°C`} />
              <DetailRow label={t('reports.heater')} value={report.environment.heaterStatus} />
              <DetailRow label={t('reports.co')} value={report.environment.coPpm === undefined ? 'Unknown / disconnected' : `${report.environment.coPpm.toFixed(1)} ppm`} />
            </CardContent>
          </Card>

          <Card variant="glass" className="print:border print:border-black/20 print:bg-white">
            <CardHeader>
              <CardTitle>{t('reports.emergencyContacts')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <DetailRow label={t('reports.caregiver')} value={report.user.caregiver.name} />
              <DetailRow label={t('reports.phone')} value={report.user.caregiver.phone} />
              <DetailRow label={t('reports.relation')} value={report.user.caregiver.relation} />
            </CardContent>
          </Card>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Card variant="glass" className="print:border print:border-black/20 print:bg-white">
            <CardHeader>
              <CardTitle>{t('reports.timeline')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {timeline.map((event) => (
                <div key={event.id} className="flex gap-3 rounded-xl border border-border/60 p-3">
                  <ActorIcon actor={event.actor} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{event.title}</p>
                      <span className="text-xs text-muted-foreground">{t(getActorKey(event.actor))}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{event.detail}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatRelativeTime(event.at)}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card variant="glass" className="print:border print:border-black/20 print:bg-white">
            <CardHeader>
              <CardTitle>{t('reports.recommendedSteps')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3 text-sm">
                <li className="rounded-xl border border-border/60 p-3">1. {t('reports.recommendedOne')}</li>
                <li className="rounded-xl border border-border/60 p-3">2. {t('reports.recommendedTwo')}</li>
                <li className="rounded-xl border border-border/60 p-3">3. {t('reports.recommendedThree')}</li>
              </ol>
              <p className="mt-4 text-xs text-muted-foreground">
                {t('reports.actionsTaken')}: {report.actionsTaken.join(', ')}
              </p>
            </CardContent>
          </Card>
        </div>

        <footer className="mt-7 border-t border-border/60 pt-5 text-xs text-muted-foreground">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{t('reports.auditFooter')}</span>
            <span className="font-mono">
              {t('reports.reportHash')}: {reportHash}
            </span>
          </div>
        </footer>
      </article>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/40 pb-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{value}</span>
    </div>
  )
}

function DetailList({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{items.length ? items.join(', ') : '—'}</p>
    </div>
  )
}

function ActorIcon({ actor }: { actor: TimelineActor }) {
  if (actor === 'ai_agent') return <Bot className="size-4 text-primary" />
  if (actor === 'policy_engine') return <ShieldCheck className="size-4 text-accent" />
  if (actor === 'caregiver') return <HeartHandshake className="size-4 text-success" />
  return <UserRound className="size-4 text-muted-foreground" />
}
