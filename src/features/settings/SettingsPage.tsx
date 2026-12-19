import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorState } from '@/components/common/ErrorState'
import { SectionHeader } from '@/components/common/SectionHeader'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Slider,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import {
  getMonitoringSettings,
  getUser,
  saveEmergencyContacts,
  saveMonitoringSettings,
  saveProfileSettings,
} from '@/services/userService'
import { getNotificationPreferences, saveNotificationPreferences } from '@/services/notificationService'
import { useUiStore } from '@/store/uiStore'
import type {
  EmergencyContactSettings,
  MonitoringSettings,
  NotificationPreferences,
  ProfileSettings,
  UserLanguage,
} from '@/types'

const DEFAULT_PROFILE: ProfileSettings = {
  name: '',
  phone: '',
  address: '',
  uiLanguage: 'en',
  checkinLanguage: 'hi',
}

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  push: true,
  sms: true,
  call: true,
  email: true,
  caregiverAlerts: true,
  escalationDelayMinutes: 5,
  snoozeDurationMinutes: 15,
  quietHours: { start: '23:00', end: '07:00' },
}

const DEFAULT_MONITORING: MonitoringSettings = {
  temperatureThresholdC: 2,
  aqiThreshold: 300,
  slaSeconds: 60,
  checkInScheduleTime: '03:00',
}

export function SettingsPage() {
  const { t } = useTranslation()
  const uiLocale = useUiStore((state) => state.locale)
  const checkinLocale = useUiStore((state) => state.checkinLocale)
  const setLocale = useUiStore((state) => state.setLocale)
  const setCheckinLocale = useUiStore((state) => state.setCheckinLocale)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [profile, setProfile] = useState<ProfileSettings>(DEFAULT_PROFILE)
  const [notifications, setNotifications] = useState<NotificationPreferences>(DEFAULT_NOTIFICATIONS)
  const [monitoring, setMonitoring] = useState<MonitoringSettings>(DEFAULT_MONITORING)
  const [contacts, setContacts] = useState<EmergencyContactSettings[]>([])
  const [profileError, setProfileError] = useState<string | null>(null)
  const [contactError, setContactError] = useState<string | null>(null)
  const [contactDraft, setContactDraft] = useState<EmergencyContactSettings | null>(null)
  const [otpOpen, setOtpOpen] = useState(false)
  const [otpContactId, setOtpContactId] = useState<string | null>(null)
  const [otp, setOtp] = useState('')

  const loadSettings = useCallback(() => {
    setLoading(true)
    setLoadError(null)
    void Promise.all([
      getUser('user-delhi-01'),
      getNotificationPreferences('user-delhi-01'),
      getMonitoringSettings('user-delhi-01'),
    ]).then(([userResponse, notificationResponse, monitoringResponse]) => {
      if (userResponse.error || notificationResponse.error || monitoringResponse.error) {
        setLoadError(
          userResponse.error?.message ??
            notificationResponse.error?.message ??
            monitoringResponse.error?.message ??
            t('settings.loadFailed'),
        )
      } else if (userResponse.data) {
        const user = userResponse.data
        setProfile({
          name: user.name,
          phone: user.phone ?? user.caregiver.phone,
          address: user.location.address,
          uiLanguage: uiLocale,
          checkinLanguage: checkinLocale,
        })
        setContacts([
          {
            id: 'primary-caregiver',
            name: user.caregiver.name,
            phone: user.caregiver.phone,
            relation: user.caregiver.relation,
            verified: true,
          },
        ])
      }

      if (notificationResponse.data) setNotifications(notificationResponse.data)
      if (monitoringResponse.data) setMonitoring(monitoringResponse.data)
      setLoading(false)
    })
  }, [checkinLocale, t, uiLocale])

  useEffect(() => {
    const timer = window.setTimeout(loadSettings, 0)
    return () => window.clearTimeout(timer)
  }, [loadSettings])

  const hasValidPhone = (phone: string) => /^[0-9]{10}$/.test(phone.replace(/\D/g, ''))

  async function handleSaveProfile() {
    if (!profile.name.trim() || !profile.address.trim()) {
      setProfileError(t('settings.profileRequired'))
      toast.error(t('settings.profileRequired'))
      return
    }
    if (!hasValidPhone(profile.phone)) {
      setProfileError(t('settings.phoneInvalid'))
      toast.error(t('settings.phoneInvalid'))
      return
    }
    setProfileError(null)
    const response = await saveProfileSettings('user-delhi-01', profile)
    if (response.error) {
      toast.error(response.error.message)
      return
    }
    setLocale(profile.uiLanguage)
    setCheckinLocale(profile.checkinLanguage)
    toast.success(t('settings.saved'))
  }

  async function handleSaveNotifications() {
    const response = await saveNotificationPreferences('user-delhi-01', notifications)
    if (response.error) {
      toast.error(response.error.message)
      return
    }
    toast.success(t('settings.saved'))
  }

  async function handleSaveMonitoring() {
    const response = await saveMonitoringSettings('user-delhi-01', monitoring)
    if (response.error) {
      toast.error(response.error.message)
      return
    }
    toast.success(t('settings.saved'))
  }

  async function handleSaveContacts(nextContacts: EmergencyContactSettings[]) {
    const response = await saveEmergencyContacts('user-delhi-01', nextContacts)
    if (response.error) {
      toast.error(response.error.message)
      return
    }
    setContacts(nextContacts)
    setContactDraft(null)
    toast.success(t('settings.contactSaved'))
  }

  function openContactEditor(contact?: EmergencyContactSettings) {
    setContactDraft(
      contact ?? {
        id: `contact-${Date.now()}`,
        name: '',
        phone: '',
        relation: '',
        verified: false,
      },
    )
  }

  function saveContactDraft() {
    if (!contactDraft || !contactDraft.name.trim() || !hasValidPhone(contactDraft.phone)) {
      setContactError(t('settings.contactValidation'))
      toast.error(t('settings.contactValidation'))
      return
    }
    setContactError(null)
    const nextContacts = contacts.some((contact) => contact.id === contactDraft.id)
      ? contacts.map((contact) => (contact.id === contactDraft.id ? contactDraft : contact))
      : [...contacts, contactDraft]
    void handleSaveContacts(nextContacts)
  }

  function verifyOtp() {
    if (!/^[0-9]{6}$/.test(otp)) {
      toast.error(t('settings.otpInvalid'))
      return
    }
    if (otp !== '123456') {
      toast.error(t('settings.otpInvalid'))
      return
    }
    setContacts((current) =>
      current.map((contact) => (contact.id === otpContactId ? { ...contact, verified: true } : contact)),
    )
    setOtpOpen(false)
    setOtp('')
    toast.success(t('settings.verified'))
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-16 rounded-xl bg-elevated/60 shimmer" />
        <div className="h-96 rounded-xl bg-elevated/60 shimmer" />
      </div>
    )
  }

  if (loadError) {
    return <ErrorState message={loadError} onRetry={loadSettings} />
  }

  return (
    <div className="space-y-6">
      <SectionHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <Tabs defaultValue="profile" className="space-y-5">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
          <TabsTrigger value="profile">{t('settings.profile')}</TabsTrigger>
          <TabsTrigger value="notifications">{t('settings.notifications')}</TabsTrigger>
          <TabsTrigger value="language">{t('settings.language')}</TabsTrigger>
          <TabsTrigger value="monitoring">{t('settings.monitoring')}</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card variant="glass">
            <CardHeader>
              <CardTitle>{t('settings.profile')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field
                label={t('settings.profileName')}
                value={profile.name}
                onChange={(value) => setProfile({ ...profile, name: value })}
              />
              <Field
                label={t('settings.profilePhone')}
                value={profile.phone}
                onChange={(value) => setProfile({ ...profile, phone: value })}
              />
              <Field
                label={t('settings.profileAddress')}
                value={profile.address}
                onChange={(value) => setProfile({ ...profile, address: value })}
              />
              {profileError && <p className="text-sm text-danger">{profileError}</p>}
              <Button onClick={() => void handleSaveProfile()}>{t('settings.save')}</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card variant="glass">
            <CardHeader>
              <CardTitle>{t('settings.notifications')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <SwitchRow
                  label={t('settings.sms')}
                  checked={notifications.sms}
                  onChange={(sms) => setNotifications({ ...notifications, sms })}
                />
                <SwitchRow
                  label={t('settings.email')}
                  checked={notifications.email}
                  onChange={(email) => setNotifications({ ...notifications, email })}
                />
                <SwitchRow
                  label={t('settings.push')}
                  checked={notifications.push}
                  onChange={(push) => setNotifications({ ...notifications, push })}
                />
                <SwitchRow
                  label={t('settings.voiceCall')}
                  checked={notifications.call}
                  onChange={(call) => setNotifications({ ...notifications, call })}
                />
              </div>
              <p className="rounded-lg border border-warning/25 bg-warning/5 p-3 text-sm text-warning">
                {t('settings.quietHoursNote')}
              </p>
              <SliderField
                label={t('settings.escalationDelay')}
                value={notifications.escalationDelayMinutes}
                min={1}
                max={30}
                unit={t('settings.minutes')}
                onChange={(escalationDelayMinutes) => setNotifications({ ...notifications, escalationDelayMinutes })}
              />
              <SliderField
                label={t('settings.snoozeDuration')}
                value={notifications.snoozeDurationMinutes}
                min={5}
                max={60}
                unit={t('settings.minutes')}
                onChange={(snoozeDurationMinutes) => setNotifications({ ...notifications, snoozeDurationMinutes })}
              />
              <Button onClick={() => void handleSaveNotifications()}>{t('settings.save')}</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="language">
          <Card variant="glass">
            <CardHeader>
              <CardTitle>{t('settings.language')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <LanguageSelector
                label={t('settings.defaultUiLanguage')}
                value={profile.uiLanguage}
                onChange={(uiLanguage) => setProfile({ ...profile, uiLanguage })}
              />
              <LanguageSelector
                label={t('settings.checkinPromptLanguage')}
                value={profile.checkinLanguage}
                onChange={(checkinLanguage) => setProfile({ ...profile, checkinLanguage })}
              />
              <Button onClick={() => void handleSaveProfile()}>{t('settings.save')}</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monitoring">
          <Card variant="glass">
            <CardHeader>
              <CardTitle>{t('settings.monitoring')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <SliderField
                label={t('settings.temperatureThreshold')}
                value={monitoring.temperatureThresholdC}
                min={-5}
                max={10}
                unit="°C"
                onChange={(temperatureThresholdC) => setMonitoring({ ...monitoring, temperatureThresholdC })}
              />
              <SliderField
                label={t('settings.aqiThreshold')}
                value={monitoring.aqiThreshold}
                min={50}
                max={500}
                unit=""
                onChange={(aqiThreshold) => setMonitoring({ ...monitoring, aqiThreshold })}
              />
              <SliderField
                label={t('settings.slaSeconds')}
                value={monitoring.slaSeconds}
                min={30}
                max={180}
                unit={t('settings.seconds')}
                onChange={(slaSeconds) => setMonitoring({ ...monitoring, slaSeconds })}
              />
              <Field
                label={t('settings.checkInSchedule')}
                value={monitoring.checkInScheduleTime}
                type="time"
                onChange={(checkInScheduleTime) => setMonitoring({ ...monitoring, checkInScheduleTime })}
              />
              <Button onClick={() => void handleSaveMonitoring()}>{t('settings.save')}</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card variant="glass">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t('settings.emergencyContacts')}</CardTitle>
          <Button size="sm" onClick={() => openContactEditor()}>
            <Plus className="mr-2 size-4" />
            {t('settings.addContact')}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {contacts.length === 0 && <p className="text-sm text-muted-foreground">{t('settings.noContacts')}</p>}
          {contacts.map((contact) => (
            <div
              key={contact.id}
              className="flex flex-col gap-3 rounded-xl border border-border/60 bg-background/40 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{contact.name}</p>
                <p className="text-xs text-muted-foreground">
                  {contact.relation} · {contact.phone}
                </p>
              </div>
              <span className={`text-xs ${contact.verified ? 'text-success' : 'text-warning'}`}>
                {contact.verified ? t('settings.verified') : t('settings.notVerified')}
              </span>
              {!contact.verified && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setOtpContactId(contact.id)
                    setOtpOpen(true)
                  }}
                >
                  {t('settings.verifyOtp')}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => openContactEditor(contact)}
                aria-label={t('settings.editContact')}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void handleSaveContacts(contacts.filter((item) => item.id !== contact.id))}
                aria-label={t('settings.removeContact')}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          {contactError && <p className="text-sm text-danger">{contactError}</p>}
        </CardContent>
      </Card>

      {contactDraft && (
        <Dialog open={contactDraft !== null} onOpenChange={(open) => !open && setContactDraft(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {contactDraft.id.startsWith('contact-') ? t('settings.editContact') : t('settings.addContact')}
              </DialogTitle>
            </DialogHeader>
            <Field
              label={t('settings.contactName')}
              value={contactDraft.name}
              onChange={(name) => setContactDraft({ ...contactDraft, name })}
            />
            <Field
              label={t('settings.contactPhone')}
              value={contactDraft.phone}
              onChange={(phone) => setContactDraft({ ...contactDraft, phone })}
            />
            <Field
              label={t('settings.relation')}
              value={contactDraft.relation}
              onChange={(relation) => setContactDraft({ ...contactDraft, relation })}
            />
            <Button onClick={saveContactDraft}>{t('settings.save')}</Button>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={otpOpen} onOpenChange={setOtpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('settings.otpTitle')}</DialogTitle>
            <DialogDescription>{t('settings.otpDescription')}</DialogDescription>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">{t('settings.otpMockHint')}</p>
          <Input
            value={otp}
            onChange={(event) => setOtp(event.target.value)}
            placeholder={t('settings.otpPlaceholder')}
            inputMode="numeric"
            maxLength={6}
          />
          <Button onClick={verifyOtp}>
            <CheckCircle2 className="mr-2 size-4" />
            {t('settings.verify')}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'time'
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium">{label}</span>
      <Input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/40 p-4">
      <span className="text-sm font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  )
}

function SliderField({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  unit: string
  onChange: (value: number) => void
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className="font-mono text-sm text-primary">
          {value} {unit}
        </span>
      </div>
      <Slider value={[value]} min={min} max={max} step={1} onValueChange={([next]) => onChange(next)} />
    </div>
  )
}

function LanguageSelector({
  label,
  value,
  onChange,
}: {
  label: string
  value: UserLanguage
  onChange: (locale: UserLanguage) => void
}) {
  const { t } = useTranslation()
  return (
    <div>
      <p className="mb-3 text-sm font-medium">{label}</p>
      <div className="flex gap-3">
        <Button variant={value === 'en' ? 'primary' : 'outline'} onClick={() => onChange('en')}>
          {t('settings.english')}
        </Button>
        <Button variant={value === 'hi' ? 'primary' : 'outline'} onClick={() => onChange('hi')}>
          {t('settings.hindi')}
        </Button>
      </div>
    </div>
  )
}
