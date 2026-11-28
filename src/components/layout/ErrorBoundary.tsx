import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertOctagon, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/providers/LanguageProvider'

interface Props {
  children: ReactNode
}
interface State {
  hasError: boolean
  message: string
}

function ErrorFallback({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  const { t } = useLanguage()
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-lg border border-danger/25 bg-surface p-7">
        <span className="flex h-10 w-10 items-center justify-center rounded-md border border-danger/25 bg-danger/10 text-danger">
          <AlertOctagon className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-lg font-semibold text-ink">{t('Something went wrong')}</h1>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {t('The interface hit an unexpected error. Safety monitoring on the device is unaffected. The error was logged to the browser console.')}
        </p>
        {message ? (
          <pre className="mt-3 overflow-x-auto rounded border border-border bg-surface-deep/60 p-2.5 font-mono text-[10px] text-danger/90">
            {message}
          </pre>
        ) : null}
        <div className="mt-5 flex gap-2">
          <Button onClick={onRetry}>
            <RotateCcw /> {t('Try again')}
          </Button>
          <Button variant="secondary" onClick={() => window.location.assign('/app')}>
            {t('Reload workspace')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[INDUSTRAX] Unhandled UI error', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return <ErrorFallback message={this.state.message} onRetry={() => this.setState({ hasError: false, message: '' })} />
    }
    return this.props.children
  }
}
