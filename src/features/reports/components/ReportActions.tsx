import { Copy, Link2, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'

interface ReportActionsProps {
  summary: string
  shareUrl: string
}

export function ReportActions({ summary, shareUrl }: ReportActionsProps) {
  const { t } = useTranslation()

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summary)
      toast.success(t('reports.summaryCopied'))
    } catch {
      toast.error(t('reports.copyFailed'))
    }
  }

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success(t('reports.linkCopied'))
    } catch {
      toast.error(t('reports.copyFailed'))
    }
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button onClick={() => window.print()}>
        <Printer className="mr-2 size-4" />
        {t('reports.printPdf')}
      </Button>
      <Button variant="outline" onClick={() => void handleCopy()}>
        <Copy className="mr-2 size-4" />
        {t('reports.copySummary')}
      </Button>
      <Button variant="outline" onClick={() => void handleShare()}>
        <Link2 className="mr-2 size-4" />
        {t('reports.shareLink')}
      </Button>
    </div>
  )
}
