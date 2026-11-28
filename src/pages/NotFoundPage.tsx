import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Compass, Home, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrandMark } from '@/components/domain/Brand'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLanguage } from '@/providers/LanguageProvider'

export default function NotFoundPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Page not found'))
  const location = useLocation()
  const inApp = location.pathname.startsWith('/app')

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col items-center justify-center px-6 py-12 text-center">
        <BrandMark size="lg" />
        <span className="mt-12 flex h-14 w-14 items-center justify-center rounded-lg border border-warn/30 bg-warn/10 text-warn">
          <Compass className="h-7 w-7" />
        </span>
         <p className="mt-5 font-mono text-xs uppercase tracking-label text-warn">{t('404 · Route not found')}</p>
         <h1 className="mt-2 font-display text-3xl font-semibold text-ink">{t('This control-room view does not exist.')}</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
           {t('The requested route is not part of this INDUSTRAX workspace. Safety monitoring on the device remains independent.')}
        </p>
        <p className="mt-4 max-w-lg break-all font-mono text-[10px] text-ink-faint">{location.pathname}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link to={inApp ? '/app' : '/'}>
               <Home /> {inApp ? t('Back to overview') : t('Back to landing')}
            </Link>
          </Button>
          {inApp ? (
            <Button asChild variant="secondary">
              <Link to="/app/alerts">
                 <ShieldAlert /> {t('Alert center')}
              </Link>
            </Button>
          ) : (
            <Button asChild variant="secondary">
              <Link to="/login">
                 <ArrowLeft /> {t('Sign in')}
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
