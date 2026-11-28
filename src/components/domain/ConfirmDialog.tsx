import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/providers/LanguageProvider'

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  onConfirm,
  children,
  pending,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger' | 'warning'
  onConfirm: () => void | Promise<void>
  children?: ReactNode
  pending?: boolean
}) {
  const { t } = useLanguage()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-start gap-3">
            {tone !== 'default' ? (
              <span
                className={
                  tone === 'danger'
                    ? 'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-danger/30 bg-danger/10 text-danger'
                    : 'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-warn/30 bg-warn/10 text-warn'
                }
              >
                <AlertTriangle className="h-4 w-4" />
              </span>
            ) : null}
            <div>
          <DialogTitle>{t(title)}</DialogTitle>
          {description ? <DialogDescription className="mt-1">{t(description)}</DialogDescription> : null}
            </div>
          </div>
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
             {t(cancelLabel)}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'default'}
            onClick={() => void onConfirm()}
            disabled={pending}
          >
             {pending ? t('Working…') : t(confirmLabel)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
