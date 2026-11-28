import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Eye, ShieldCheck } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import { fmtAdc, fmtDateTime } from '@/lib/format'
import { uid } from '@/lib/utils'
import type { Alert } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

export function AlertActionDialog({
  alert,
  action,
  open,
  onOpenChange,
}: {
  alert: Alert | null
  action: 'acknowledge' | 'resolve'
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setNote('')
      setError(null)
    }
  }, [open, alert?.id])

  const mutation = useMutation({
    mutationFn: async () => {
       if (!alert || !profile) throw new Error(t('No alert selected.'))
      const trimmed = note.trim()
      if (action === 'resolve' && trimmed.length < 6) {
         throw new Error(t('Record what was verified and why the condition is considered resolved.'))
      }
      const now = new Date().toISOString()
      const next = await repository.updateAlert(alert.id, {
        status: action === 'acknowledge' ? 'acknowledged' : 'resolved',
        acknowledgedAt: alert.acknowledgedAt ?? now,
        acknowledgedBy: alert.acknowledgedBy ?? profile.fullName,
        resolvedAt: action === 'resolve' ? now : null,
        resolvedBy: action === 'resolve' ? profile.fullName : null,
      })
      if (trimmed) {
        await repository.addAlertNote(alert.id, {
          id: uid('note'),
          authorId: profile.id,
          authorName: profile.fullName,
          body: trimmed,
          createdAt: now,
        })
      }
      await recordActivity({
        organizationId: alert.organizationId,
        actor: profile,
        category: 'alert',
         message:
           action === 'acknowledge'
              ? `Alert acknowledged — ${alert.title}`
              : `Alert resolved — ${alert.title}`,
        detail:
          trimmed ||
          (action === 'acknowledge'
             ? t('Operator acknowledged the alert. Incident remains open until verified.')
             : t('Operator resolved the alert after verification.')),
        severity: action === 'acknowledge' ? 'info' : 'info',
      })
      return next
    },
    onSuccess: () => {
      toast({
         title: action === 'acknowledge' ? t('Alert acknowledged') : t('Alert resolved'),
        description:
          action === 'acknowledge'
             ? t('The alert stays visible until an operator resolves it after verification.')
             : t('Resolution recorded with your note in the audit trail.'),
        variant: 'success',
      })
      void queryClient.invalidateQueries({ queryKey: ['alerts'] })
      void queryClient.invalidateQueries({ queryKey: ['activity'] })
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
      onOpenChange(false)
    },
         onError: (err) => setError(err instanceof Error ? t(err.message) : t('Unable to update the alert.')),
  })

  if (!alert) return null

  const Icon = action === 'acknowledge' ? Eye : CheckCircle2

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-accent/25 bg-accent/10 text-accent">
              <Icon className="h-4 w-4" />
            </span>
            <div>
       <DialogTitle>{action === 'acknowledge' ? t('Acknowledge alert') : t('Resolve alert')}</DialogTitle>
               <DialogDescription>{t(alert.title)}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded border border-border bg-surface-deep/40 p-3 text-[11px] leading-relaxed text-ink-muted">
          <div className="flex justify-between gap-3">
             <span>{t('Detected')}</span>
            <span className="font-mono text-ink">{fmtDateTime(alert.createdAt)}</span>
          </div>
          <div className="mt-1 flex justify-between gap-3">
             <span>{t('Reading at detection')}</span>
            <span className="font-mono text-ink">
              {alert.readingValue !== null ? `${fmtAdc(alert.readingValue)} ADC` : '—'}
            </span>
          </div>
          <div className="mt-1 flex justify-between gap-3">
             <span>{t('Threshold')}</span>
            <span className="font-mono text-ink">
              {alert.thresholdValue !== null ? `${fmtAdc(alert.thresholdValue)} ADC` : '—'}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <Label htmlFor="alert-note">
             {action === 'resolve' ? t('Verification and resolution note') : t('Acknowledgment note (optional)')}
          </Label>
          <Textarea
            id="alert-note"
            className="mt-1.5"
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              action === 'resolve'
                 ? t('Area inspected, source isolated, readings normal for 15 minutes…')
                 : t('Area being checked. Ventilation increased. Operator on site.')
            }
          />
          {action === 'resolve' ? (
            <p className="mt-1 text-[10px] text-ink-faint">
               {t('A falling reading does not automatically close an incident. This note is the record of human verification.')}
            </p>
          ) : null}
          {error ? <p className="mt-1.5 text-[11px] text-danger">{error}</p> : null}
        </div>

        <div className="mt-3 flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
          <p className="text-[10px] leading-relaxed text-ink-faint">
            {action === 'acknowledge'
               ? t('Acknowledgment records who is responding. It does not close the alert or the incident.')
               : t('Resolution is a manual safety decision. The incident record and timeline remain available for review.')}
          </p>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
             {t('Cancel')}
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending
               ? t('Recording…')
              : action === 'acknowledge'
                 ? t('Acknowledge')
                 : t('Resolve alert')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
