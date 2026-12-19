import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Search } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { SectionHeader } from '@/components/common/SectionHeader'
import { SeverityPill } from '@/components/common/SeverityPill'
import { SLACountdown } from '@/components/common/SLACountdown'
import { StatusBadge } from '@/components/common/StatusBadge'
import {
  Avatar,
  AvatarFallback,
  Button,
  Card,
  CardContent,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime, getSecondsUntil } from '@/lib/utils'
import { getIncidents } from '@/services/incidents'
import { getUsers } from '@/services/userService'
import { useSimulationStore } from '@/store/simulationStore'
import type { Incident, User } from '@/types'
import {
  filterIncidents,
  sortIncidents,
  type IncidentFilter,
  type IncidentSort,
} from '@/features/incidents/incident-utils'

export function IncidentsPage() {
  const { t } = useTranslation()
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<IncidentFilter>('all')
  const [sort, setSort] = useState<IncidentSort>('time')
  const [search, setSearch] = useState('')
  const simulatedIncident = useSimulationStore((state) => state.simulatedIncident)
  const demoSlaSeconds = useSimulationStore((state) => state.demoSlaSeconds)

  const loadIncidents = useCallback(() => {
    setLoading(true)
    setError(null)
    void Promise.all([getIncidents(), getUsers()])
      .then(([incidentResponse, userResponse]) => {
        if (incidentResponse.error) {
          setError(incidentResponse.error.message)
        } else if (incidentResponse.data) {
          setIncidents(incidentResponse.data)
        }
        if (userResponse.error) {
          setError(userResponse.error.message)
        } else if (userResponse.data) {
          setUsers(userResponse.data)
        }
        setLoading(false)
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : t('common.error'))
        setLoading(false)
      })
  }, [t])

  useEffect(() => {
    const timer = window.setTimeout(loadIncidents, 0)
    return () => window.clearTimeout(timer)
  }, [loadIncidents, simulatedIncident])

  const userById = useMemo(() => new Map(users.map((user) => [user.id, user])), [users])
  const nameById = useMemo(() => new Map(users.map((user) => [user.id, user.name])), [users])
  const visibleIncidents = useMemo(
    () => sortIncidents(filterIncidents(incidents, filter, search, nameById), sort),
    [filter, incidents, nameById, search, sort],
  )

  const filters: { value: IncidentFilter; label: string }[] = [
    { value: 'all', label: t('incidents.all') },
    { value: 'active', label: t('incidents.active') },
    { value: 'acknowledged', label: t('incidents.acknowledgedFilter') },
    { value: 'resolved', label: t('incidents.resolvedFilter') },
  ]

  return (
    <div className="space-y-6">
      <SectionHeader title={t('incidents.title')} subtitle={t('incidents.subtitle')} />

      <Card variant="glass">
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <Button
                key={item.value}
                variant={filter === item.value ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </Button>
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative min-w-[240px]">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('incidents.searchPlaceholder')}
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant={sort === 'severity' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setSort('severity')}
              >
                {t('incidents.sortSeverity')}
              </Button>
              <Button variant={sort === 'time' ? 'primary' : 'outline'} size="sm" onClick={() => setSort('time')}>
                {t('incidents.sortTime')}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingSkeleton variant="list" rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadIncidents} />
      ) : visibleIncidents.length === 0 ? (
        <EmptyState message={t('incidents.noIncidents')} />
      ) : (
        <>
          <div className="hidden lg:block">
            <Card variant="glass">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('incidents.user')}</TableHead>
                    <TableHead>{t('incidents.city')}</TableHead>
                    <TableHead>{t('incidents.severity')}</TableHead>
                    <TableHead>{t('incidents.stage')}</TableHead>
                    <TableHead>{t('incidents.lastCheckIn')}</TableHead>
                    <TableHead>{t('incidents.sla')}</TableHead>
                    <TableHead>{t('incidents.acknowledgement')}</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleIncidents.map((incident) => (
                    <IncidentTableRow
                      key={incident.id}
                      incident={incident}
                      user={userById.get(incident.userId)}
                      demoSlaSeconds={demoSlaSeconds}
                    />
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>

          <div className="grid gap-4 lg:hidden">
            {visibleIncidents.map((incident) => (
              <IncidentCard
                key={incident.id}
                incident={incident}
                user={userById.get(incident.userId)}
                demoSlaSeconds={demoSlaSeconds}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function IncidentTableRow({
  incident,
  user,
  demoSlaSeconds,
}: {
  incident: Incident
  user?: User
  demoSlaSeconds: number
}) {
  const { t } = useTranslation()
  const seconds = incident.id === 'simulated-incident' ? demoSlaSeconds : getSecondsUntil(incident.slaDeadline)

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarFallback className="bg-primary/15 text-primary">
              {initials(user?.name ?? incident.userId)}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium">{user?.name ?? incident.userId}</span>
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">{user?.city ?? '—'}</TableCell>
      <TableCell>
        <SeverityPill severity={incident.severity} />
      </TableCell>
      <TableCell>
        <StatusBadge status={incident.stage} />
      </TableCell>
      <TableCell className="text-muted-foreground">{formatRelativeTime(incident.lastCheckInAt)}</TableCell>
      <TableCell>
        <SLACountdown seconds={seconds} label={t('incidents.sla')} className="size-16" />
      </TableCell>
      <TableCell>
        <span className="text-sm">
          {incident.acknowledgedBy
            ? `${t('incidents.acknowledgedBy')} ${incident.acknowledgedBy}`
            : t('incidents.pending')}
        </span>
      </TableCell>
      <TableCell>
        <Button asChild variant="ghost" size="icon" aria-label={t('common.view')}>
          <Link to={`/incidents/${incident.id}`}>
            <ChevronRight className="size-4" />
          </Link>
        </Button>
      </TableCell>
    </TableRow>
  )
}

function IncidentCard({ incident, user, demoSlaSeconds }: { incident: Incident; user?: User; demoSlaSeconds: number }) {
  const { t } = useTranslation()
  const seconds = incident.id === 'simulated-incident' ? demoSlaSeconds : getSecondsUntil(incident.slaDeadline)

  return (
    <Card variant="glass">
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <Avatar>
            <AvatarFallback className="bg-primary/15 text-primary">
              {initials(user?.name ?? incident.userId)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{user?.name ?? incident.userId}</p>
            <p className="text-xs text-muted-foreground">{user?.city ?? '—'}</p>
          </div>
          <SeverityPill severity={incident.severity} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusBadge status={incident.stage} />
          <span className="text-xs text-muted-foreground">
            {t('incidents.lastCheckIn')}: {formatRelativeTime(incident.lastCheckInAt)}
          </span>
        </div>
        <div className="mt-4 flex items-center justify-between gap-4">
          <SLACountdown seconds={seconds} label={t('incidents.sla')} className="size-20" />
          <div className="text-right">
            <p className="text-xs text-muted-foreground">{t('incidents.acknowledgement')}</p>
            <p className="mt-1 text-sm">
              {incident.acknowledgedBy
                ? `${t('incidents.acknowledgedBy')} ${incident.acknowledgedBy}`
                : t('incidents.pending')}
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="mt-4 w-full">
          <Link to={`/incidents/${incident.id}`}>
            {t('common.view')} <ChevronRight className="ml-2 size-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
