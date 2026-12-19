import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'

interface TriageSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (reasonKey: string) => void
}

export function TriageSheet({ open, onOpenChange, onConfirm }: TriageSheetProps) {
  const { t } = useTranslation()
  const [selectedReason, setSelectedReason] = useState<string | null>(null)
  const reasons = [
    'checkin.feelingUnwell',
    'checkin.veryCold',
    'checkin.heaterNotWorking',
    'checkin.strandedOutside',
    'checkin.other',
  ]

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen)
    if (!nextOpen) setSelectedReason(null)
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-[min(92vw,430px)]">
        <SheetTitle className="font-display text-2xl">{t('checkin.triageTitle')}</SheetTitle>
        <SheetDescription className="mt-2">{t('checkin.triageDescription')}</SheetDescription>
        <div className="mt-6 grid gap-3">
          {reasons.map((reasonKey) => (
            <Button
              key={reasonKey}
              variant={selectedReason === reasonKey ? 'primary' : 'outline'}
              size="lg"
              className="h-14 justify-start text-left"
              onClick={() => setSelectedReason(reasonKey)}
            >
              {selectedReason === reasonKey && <CheckCircle2 className="mr-3 size-5" />}
              {t(reasonKey)}
            </Button>
          ))}
        </div>
        <Button
          variant="destructive"
          size="touch"
          className="mt-6 w-full"
          disabled={!selectedReason}
          onClick={() => selectedReason && onConfirm(selectedReason)}
        >
          {t('checkin.confirmHelp')}
        </Button>
      </SheetContent>
    </Sheet>
  )
}
