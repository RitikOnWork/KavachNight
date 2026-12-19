import type { PropsWithChildren } from 'react'
import { TooltipProvider } from '@/components/ui'
import { Toaster } from '@/components/ui/sonner'
import { ErrorBoundary } from '@/app/ErrorBoundary'

export function Providers({ children }: PropsWithChildren) {
  return (
    <ErrorBoundary>
      <TooltipProvider>
        {children}
        <Toaster richColors position="top-right" />
      </TooltipProvider>
    </ErrorBoundary>
  )
}
