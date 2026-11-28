import { Link } from 'react-router-dom'
import { ArrowRight, FlaskConical, Pause, Play } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { StatusDot } from './StatusBadge'
import { useSimulatorSnapshot, usePermissions } from '@/hooks/useWorkspace'
import { isDemoMode, simulator } from '@/iot'
import { fmtRelative } from '@/lib/format'
import { useToast } from '@/providers/ToastProvider'
import { useLanguage } from '@/providers/LanguageProvider'

export function DemoStatusStrip({ compact = false }: { compact?: boolean }) {
  const sim = useSimulatorSnapshot()
  const { can } = usePermissions()
  const { toast } = useToast()
  const { t } = useLanguage()
  if (!isDemoMode) return null

  const toggle = () => {
    if (sim.running) {
      simulator.pause()
       toast({ title: t('Simulation paused'), description: t('Devices will age out of freshness thresholds.'), variant: 'warning' })
    } else {
      simulator.start()
       toast({ title: t('Simulation running'), description: t('DEMO telemetry is publishing through the MQTT pipeline.'), variant: 'success' })
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warn/20 bg-warn/[0.045] px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <FlaskConical className="h-4 w-4 shrink-0 text-warn" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-ink">
             {t('DEMO sensor simulator')}
            <Badge variant={sim.running ? 'warning' : 'muted'}>
              <StatusDot tone={sim.running ? 'warning' : 'muted'} pulse={sim.running} />
               {sim.running ? t('Running') : t('Paused')}
            </Badge>
            <span className="font-mono text-[10px] text-ink-faint">{sim.speed}×</span>
          </p>
          {!compact ? (
            <p className="mt-0.5 text-[10px] text-ink-faint">
               {sim.tickCount} {t('ticks')} · {t('last publish')} {t(fmtRelative(sim.lastTick))} · {t('telemetry labelled DEMO')}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {can('simulator.control') ? (
          <button
            type="button"
            onClick={toggle}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1.5 text-[10px] font-medium text-ink-muted transition-colors hover:text-ink"
          >
            {sim.running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
             {sim.running ? t('Pause') : t('Resume')}
          </button>
        ) : null}
        <Link
          to="/app/demo"
          className="inline-flex items-center gap-1 text-[10px] font-medium text-warn hover:underline"
        >
           {t('Simulator')} <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  )
}
