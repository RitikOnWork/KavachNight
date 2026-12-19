import { useState } from 'react'
import { CheckCircle2, Clock3, Phone, ShieldAlert, Snowflake } from 'lucide-react'
import { toast } from 'sonner'
import { DangerButton, PrimaryButton } from '@/components/common/Buttons'
import { GlowCard } from '@/components/common/GlowCard'
import { SLACountdown } from '@/components/common/SLACountdown'
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime } from '@/lib/utils'
import { sendCheckin } from '@/services/checkin'
import { resolveIncident } from '@/services/incidents'
import { useCheckinStore } from '@/store/checkinStore'
import { useSimulationStore } from '@/store/simulationStore'
import { useUiStore } from '@/store/uiStore'
import { ChatPanel } from '@/features/checkin/components/ChatPanel'
import { TriageSheet } from '@/features/checkin/components/TriageSheet'
import { VoicePanel } from '@/features/checkin/components/VoicePanel'

export function CheckinPage() {
  const { t } = useTranslation()
  const uiLocale = useUiStore((state) => state.locale)
  const checkinLocale = useUiStore((state) => state.checkinLocale)
  const setLocale = useUiStore((state) => state.setLocale)
  const setCheckinLocale = useUiStore((state) => state.setCheckinLocale)
  const outdoorTempC = useSimulationStore((state) => state.outdoorTempC)
  const pendingIncidentId = useCheckinStore((state) => state.pendingIncidentId)
  const lastCheckInAt = useCheckinStore((state) => state.lastCheckInAt)
  const safeConfirmed = useCheckinStore((state) => state.safeConfirmed)
  const helpRequested = useCheckinStore((state) => state.helpRequested)
  const markSafe = useCheckinStore((state) => state.markSafe)
  const markHelp = useCheckinStore((state) => state.markHelp)
  const [activeMode, setActiveMode] = useState<'buttons' | 'chat' | 'voice'>('buttons')
  const [helpSheetOpen, setHelpSheetOpen] = useState(false)
  const [processing, setProcessing] = useState(false)

  async function handleSafe() {
    setProcessing(true)
    const checkinResponse = await sendCheckin({
      userId: 'user-delhi-01',
      incidentId: pendingIncidentId ?? undefined,
      channel: 'push',
      language: checkinLocale,
    })

    if (checkinResponse.error) {
      toast.error(checkinResponse.error.message)
      setProcessing(false)
      return
    }

    if (pendingIncidentId) {
      const resolveResponse = await resolveIncident(pendingIncidentId, 'resolved')
      if (resolveResponse.error) {
        toast.error(resolveResponse.error.message)
        setProcessing(false)
        return
      }
    }

    markSafe()
    setProcessing(false)
  }

  async function handleHelpConfirm(reasonKey: string) {
    setProcessing(true)
    const response = await sendCheckin({
      userId: 'user-delhi-01',
      incidentId: pendingIncidentId ?? undefined,
      channel: 'call',
      language: checkinLocale,
    })
    setProcessing(false)

    if (response.error) {
      toast.error(response.error.message)
      return
    }

    markHelp(reasonKey)
    setHelpSheetOpen(false)
  }

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-accent">{t('checkin.alertTitle')}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('checkin.lastCheckIn')}: {formatRelativeTime(lastCheckInAt)}
          </p>
        </div>
        <div className="flex rounded-full border border-border/60 bg-card/70 p-1">
          <Button
            variant={uiLocale === 'en' ? 'primary' : 'ghost'}
            size="sm"
            className="rounded-full"
            onClick={() => {
              setLocale('en')
              setCheckinLocale('en')
            }}
          >
            {t('checkin.english')}
          </Button>
          <Button
            variant={uiLocale === 'hi' ? 'primary' : 'ghost'}
            size="sm"
            className="rounded-full"
            onClick={() => {
              setLocale('hi')
              setCheckinLocale('hi')
            }}
          >
            {t('checkin.hindi')}
          </Button>
        </div>
      </div>

      <GlowCard glow="cyan" className="p-6">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
            <Snowflake className="size-7" aria-hidden="true" />
          </span>
          <div className="flex-1">
            <p className="font-display text-xl font-semibold leading-relaxed">
              {t('checkin.alertPrefix')} {outdoorTempC.toFixed(0)}°C {t('checkin.alertSuffix')}
            </p>
            <div className="mt-4 flex items-center gap-3 text-sm text-muted-foreground">
              <Clock3 className="size-4 text-accent" />
              <span>{t('checkin.slaHint')}</span>
            </div>
          </div>
          <SLACountdown seconds={60} label={t('checkin.response')} className="hidden size-24 sm:grid" />
        </div>
      </GlowCard>

      {safeConfirmed && (
        <GlowCard glow="success" className="animate-scale-in p-6 text-center">
          <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden="true" />
          <p className="mt-4 font-display text-2xl font-semibold text-success">{t('checkin.safeSuccessTitle')}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t('checkin.safeSuccessDetail')}</p>
        </GlowCard>
      )}

      {helpRequested && (
        <GlowCard glow="danger" className="animate-scale-in p-6 text-center">
          <ShieldAlert className="mx-auto size-14 text-danger" aria-hidden="true" />
          <p className="mt-4 font-display text-2xl font-semibold text-danger">{t('checkin.helpConfirmedTitle')}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t('checkin.helpConfirmedDetail')}</p>
        </GlowCard>
      )}

      <Tabs value={activeMode} onValueChange={(value) => setActiveMode(value as typeof activeMode)}>
        <TabsList className="grid h-12 w-full grid-cols-3">
          <TabsTrigger value="buttons">{t('checkin.modeButtons')}</TabsTrigger>
          <TabsTrigger value="chat">{t('checkin.modeChat')}</TabsTrigger>
          <TabsTrigger value="voice">{t('checkin.modeVoice')}</TabsTrigger>
        </TabsList>

        <TabsContent value="buttons" className="mt-5">
          <div className="grid gap-4">
            <PrimaryButton
              touch
              className="w-full bg-success text-white hover:bg-success/90"
              loading={processing}
              onClick={() => void handleSafe()}
              disabled={safeConfirmed}
            >
              <CheckCircle2 className="mr-3 size-7" />
              {processing ? t('checkin.processing') : t('checkin.safeButton')}
            </PrimaryButton>
            <DangerButton
              touch
              className="w-full"
              onClick={() => setHelpSheetOpen(true)}
              disabled={processing || helpRequested}
            >
              <ShieldAlert className="mr-3 size-7" />
              {t('checkin.helpButton')}
            </DangerButton>
          </div>
        </TabsContent>

        <TabsContent value="chat" className="mt-5">
          <ChatPanel key={checkinLocale} locale={checkinLocale} />
        </TabsContent>

        <TabsContent value="voice" className="mt-5">
          <VoicePanel
            key={checkinLocale}
            locale={checkinLocale}
            userId="user-delhi-01"
            incidentId={pendingIncidentId}
          />
        </TabsContent>
      </Tabs>

      <TriageSheet
        open={helpSheetOpen}
        onOpenChange={setHelpSheetOpen}
        onConfirm={(reasonKey) => void handleHelpConfirm(reasonKey)}
      />

      <Button
        asChild
        variant="destructive"
        size="sm"
        className="fixed bottom-24 right-4 z-40 rounded-full shadow-[0_0_24px_rgba(239,68,68,.35)]"
      >
        <a href="tel:112">
          <Phone className="mr-2 size-4" />
          {t('checkin.emergencyCall')} · {t('checkin.emergencyNumber')}
        </a>
      </Button>
    </div>
  )
}
