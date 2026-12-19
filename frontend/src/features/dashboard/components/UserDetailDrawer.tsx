import { HeartPulse, MapPin, Phone, UserRound } from 'lucide-react'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Avatar, AvatarFallback, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime } from '@/lib/utils'
import type { User } from '@/types'

interface UserDetailDrawerProps {
  user: User | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function UserDetailDrawer({ user, open, onOpenChange }: UserDetailDrawerProps) {
  const { t } = useTranslation()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[min(92vw,420px)] overflow-y-auto">
        {user && (
          <div className="space-y-6">
            <div>
              <SheetTitle className="font-display text-2xl">{user.name}</SheetTitle>
              <SheetDescription>{user.location.address}</SheetDescription>
            </div>

            <div className="flex items-center gap-4 rounded-xl border border-border/60 bg-elevated/40 p-4">
              <Avatar className="size-14">
                <AvatarFallback className="bg-primary/15 text-lg text-primary">{initials(user.name)}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="font-medium">{user.city}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('dashboard.age')}: {user.age} · {t('dashboard.role')}: {user.role}
                </p>
              </div>
              <StatusBadge status={user.status} />
            </div>

            <div className="grid gap-3">
              <DetailRow
                icon={HeartPulse}
                label={t('dashboard.lastCheckIn')}
                value={formatRelativeTime(user.lastCheckIn)}
              />
              <DetailRow icon={MapPin} label={t('dashboard.location')} value={user.location.address} />
              <DetailRow
                icon={Phone}
                label={t('dashboard.caregiver')}
                value={`${user.caregiver.name} · ${user.caregiver.phone}`}
              />
              <DetailRow icon={UserRound} label={t('dashboard.relation')} value={user.caregiver.relation} />
            </div>

            <DetailSection title={t('dashboard.medicalConditions')} items={user.medicalConditions} />
            <DetailSection title={t('dashboard.medications')} items={user.medications} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function DetailRow({ icon: Icon, label, value }: { icon: typeof HeartPulse; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
      <Icon className="mt-0.5 size-4 text-accent" aria-hidden="true" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-sm">{value}</p>
      </div>
    </div>
  )
}

function DetailSection({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.length ? (
          items.map((item) => (
            <span key={item} className="rounded-full border border-border/60 bg-elevated/40 px-3 py-1 text-xs">
              {item}
            </span>
          ))
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </div>
    </div>
  )
}
