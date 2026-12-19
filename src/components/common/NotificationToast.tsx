import { Bell, CircleAlert, Info } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui'

export type NotificationToastVariant = 'info' | 'warning' | 'critical'

interface NotificationToastProps {
  variant: NotificationToastVariant
  title: string
  description: string
  triggerLabel: string
}

const icons = {
  info: Info,
  warning: Bell,
  critical: CircleAlert,
}

export function NotificationToast({ variant, title, description, triggerLabel }: NotificationToastProps) {
  const Icon = icons[variant]

  const showToast = () => {
    const options = { description }
    if (variant === 'info') toast.info(title, options)
    if (variant === 'warning') toast.warning(title, options)
    if (variant === 'critical') toast.error(title, options)
  }

  return (
    <Button
      variant={variant === 'critical' ? 'destructive' : variant === 'warning' ? 'outline' : 'secondary'}
      onClick={showToast}
    >
      <Icon className="mr-2 size-4" aria-hidden="true" />
      {triggerLabel}
    </Button>
  )
}
