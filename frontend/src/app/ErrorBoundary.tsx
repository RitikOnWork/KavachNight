import { Component, type ErrorInfo, type PropsWithChildren } from 'react'
import { useTranslation } from '@/hooks/useTranslation'

interface ErrorBoundaryProps extends PropsWithChildren {
  title: string
  description: string
  retryLabel: string
}

interface ErrorBoundaryState {
  hasError: boolean
}

class ErrorBoundaryClass extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('KavachNight render error', error, errorInfo)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="grid min-h-screen place-items-center bg-background px-6 text-center text-foreground" role="alert">
        <div className="max-w-md rounded-xl border border-danger/30 bg-card p-8 shadow-[0_0_32px_rgba(239,68,68,.16)]">
          <h1 className="font-display text-2xl font-semibold">{this.props.title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">{this.props.description}</p>
          <button
            type="button"
            className="mt-6 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => window.location.reload()}
          >
            {this.props.retryLabel}
          </button>
        </div>
      </div>
    )
  }
}

export function ErrorBoundary({ children }: PropsWithChildren) {
  const { t } = useTranslation()
  return (
    <ErrorBoundaryClass
      title={t('errorBoundary.title')}
      description={t('errorBoundary.description')}
      retryLabel={t('errorBoundary.retry')}
    >
      {children}
    </ErrorBoundaryClass>
  )
}
