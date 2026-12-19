import type { ButtonProps } from '@/components/ui/button'
import { Button } from '@/components/ui/button'

interface ActionButtonProps extends Omit<ButtonProps, 'variant'> {
  touch?: boolean
}

export function PrimaryButton({ touch = false, size, ...props }: ActionButtonProps) {
  return <Button variant="primary" size={touch ? 'touch' : size} {...props} />
}

export function DangerButton({ touch = false, size, ...props }: ActionButtonProps) {
  return <Button variant="destructive" size={touch ? 'touch' : size} {...props} />
}

export function GhostButton({ touch = false, size, ...props }: ActionButtonProps) {
  return <Button variant="ghost" size={touch ? 'touch' : size} {...props} />
}
