import { Line, LineChart, ResponsiveContainer } from 'recharts'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Avatar, AvatarFallback, Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime } from '@/lib/utils'
import type { EnvironmentalReading, User } from '@/types'

interface MonitoredUsersProps {
  users: User[]
  historyByUser: Record<string, EnvironmentalReading[]>
  selectedUserId: string
  onSelect: (userId: string) => void
}

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function MonitoredUsers({ users, historyByUser, selectedUserId, onSelect }: MonitoredUsersProps) {
  const { t } = useTranslation()

  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle>{t('dashboard.monitoredUsersTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {users.map((user) => {
          const history = historyByUser[user.id] ?? []
          const sparkData = history.slice(-8).map((reading, index) => ({
            index,
            temperature: reading.outdoorTempC,
          }))

          return (
            <button
              key={user.id}
              type="button"
              onClick={() => onSelect(user.id)}
              className={`rounded-xl border p-4 text-left transition-colors hover:border-primary/40 ${
                selectedUserId === user.id
                  ? 'border-primary/50 bg-primary/8 shadow-[0_0_24px_rgba(47,107,255,.12)]'
                  : 'border-border/60 bg-background/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <Avatar>
                  <AvatarFallback className="bg-primary/15 text-primary">{initials(user.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="truncate font-medium">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.city}</p>
                    </div>
                    <StatusBadge status={user.status} />
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {t('dashboard.lastCheckIn')}: {formatRelativeTime(user.lastCheckIn)}
                  </p>
                </div>
              </div>
              <div className="mt-3 h-10">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sparkData}>
                    <Line
                      type="monotone"
                      dataKey="temperature"
                      stroke="#22D3EE"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </button>
          )
        })}
      </CardContent>
    </Card>
  )
}
