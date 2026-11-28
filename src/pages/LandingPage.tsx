import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircuitBoard,
  Cpu,
  Database,
  FileBarChart,
  FlaskConical,
  Gauge,
  KeyRound,
  Layers,
  Lock,
  Radio,
  ServerCog,
  ShieldAlert,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Users,
  WifiOff,
  Workflow,
  Zap,
} from 'lucide-react'
import { BrandMark } from '@/components/domain/Brand'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MiniSparkline } from '@/components/charts/Charts'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { isDemoMode } from '@/iot'
import { MQ2_SPEC } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { LanguageSwitcher } from '@/components/domain/LanguageSwitcher'
import { useLanguage } from '@/providers/LanguageProvider'

const previewSeries = [
  { adc: 742 }, { adc: 760 }, { adc: 731 }, { adc: 748 }, { adc: 769 }, { adc: 752 },
  { adc: 781 }, { adc: 770 }, { adc: 795 }, { adc: 764 }, { adc: 748 }, { adc: 773 },
  { adc: 802 }, { adc: 786 }, { adc: 771 }, { adc: 755 }, { adc: 778 }, { adc: 760 },
]

const modules = [
  {
    icon: Gauge,
    title: 'Industrial command center',
    description:
      'Facility condition, live raw ADC, device availability, active warnings and critical incidents in a single operational view.',
  },
  {
    icon: Radio,
    title: 'Real-time gas monitoring',
    description:
      'Stream MQ-2 telemetry with freshness checks, threshold evaluation, calibrated estimates and explicit sensor health.',
  },
  {
    icon: AlertTriangle,
    title: 'Safety alert engine',
    description:
      'Separate gas, stale-data, sensor-fault and connectivity alerts. Manual acknowledgment and resolution — no silent auto-closing.',
  },
  {
    icon: Cpu,
    title: 'Device lifecycle',
    description:
      'Register ESP32 nodes, assign facilities, set per-sensor thresholds, record calibration and inspect telemetry history.',
  },
  {
    icon: Workflow,
    title: 'Remote operations',
    description:
      'Command approved non-safety actuators through the backend with confirmation, timeouts, acknowledgments and audit logs.',
  },
  {
    icon: FileBarChart,
    title: 'Analytics & evidence',
    description:
      'Trend analysis, alert frequency, telemetry coverage, CSV extracts and printable incident-ready PDF reports.',
  },
]

const loop = [
  {
    icon: Cpu,
    label: 'ESP32 + MQ-2',
    detail: 'Samples raw ADC locally. Runs its own buzzer/relay safety logic without the cloud.',
  },
  {
    icon: ServerCog,
    label: 'MQTT bridge',
    detail: 'Authenticated subscriber validates payloads, rejects replays and writes to Postgres.',
  },
  {
    icon: ShieldAlert,
    label: 'Safety engine',
    detail: 'Applies per-device thresholds, raises alerts, opens incidents and notifies on-call roles.',
  },
  {
    icon: Users,
    label: 'Operator response',
    detail: 'Acknowledges with a note, verifies the area, resolves the alert and documents the incident.',
  },
]

const scenarios = [
  { label: 'Normal operation', tone: 'safe' as const },
  { label: 'Gradual rise', tone: 'warning' as const },
  { label: 'Warning threshold', tone: 'warning' as const },
  { label: 'Danger threshold', tone: 'danger' as const },
  { label: 'Recovery to baseline', tone: 'safe' as const },
  { label: 'Device disconnect', tone: 'muted' as const },
]

export default function LandingPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Industrial gas monitoring'))
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <BrandMark />
          <nav className="hidden items-center gap-6 text-xs text-ink-muted md:flex">
            <a href="#platform" className="transition-colors hover:text-ink">{t('Platform')}</a>
            <a href="#sensor" className="transition-colors hover:text-ink">{t('Sensor integrity')}</a>
            <a href="#safety" className="transition-colors hover:text-ink">{t('Safety model')}</a>
            <a href="#demo" className="transition-colors hover:text-ink">{t('Demo mode')}</a>
            <a href="#security" className="transition-colors hover:text-ink">{t('Security')}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/login">{t('Sign in')}</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/register">
                {t('Start workspace')} <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-40" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/30 to-transparent" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-5 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">
                <CircuitBoard className="h-3 w-3" /> {t('Industrial IIoT')}
              </Badge>
              <Badge variant="muted">{t('ESP32 + MQ-2 ready')}</Badge>
              <Badge variant="warning">
                <FlaskConical className="h-3 w-3" /> {t('Demo mode available')}
              </Badge>
            </div>
            <h1 className="mt-6 max-w-2xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">
              {t('Gas safety operations, engineered for the plant floor.')}
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-[15px]">
              {t('INDUSTRAX is an industrial IoT monitoring platform for combustible gas and smoke sensing. It turns raw MQ-2 telemetry into traceable safety events, accountable operator response and defensible reports — while the device keeps its own local alarm logic.')}
            </p>
            <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
              <Button asChild size="lg">
                <Link to={isDemoMode ? '/login' : '/register'}>
                  {isDemoMode ? t('Enter demo workspace') : t('Create organization')} <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <a href="#platform">
                  {t('Explore the platform')} <ChevronRight />
                </a>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-ink-faint">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-safe" /> {t('No hardware required to evaluate')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-safe" /> {t('Simulated data explicitly labelled')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-safe" /> {t('Org-level isolation')}
              </span>
            </div>
          </div>

          {/* Command center preview */}
          <div className="relative">
            <div className="absolute -inset-3 rounded-xl border border-border/60 bg-surface/20" />
            <div className="relative overflow-hidden rounded-lg border border-border-strong bg-surface shadow-lift">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-accent" />
                  <span className="font-mono text-[10px] uppercase tracking-label text-ink-muted">
                    {t('Command center / demo preview')}
                  </span>
                </div>
                 <Badge variant="warning">{t('Demo data')}</Badge>
              </div>
              <div className="border-b border-border bg-warn/[0.06] px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-warn" />
                    <div>
                       <p className="font-mono text-xs font-semibold uppercase tracking-wider text-warn">{t('Warning')}</p>
                      <p className="mt-0.5 text-[10px] text-ink-muted">
                         {t('1 active warning · 1 device offline · monitoring continues')}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-ink-faint">14:32:08 UTC</span>
                </div>
              </div>
              <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
                {[
                  { label: 'Devices', value: '5', hint: '4 online' },
                  { label: 'Avg raw ADC', value: '812', hint: '4 reporting' },
                  { label: 'Open incidents', value: '1', hint: 'under review' },
                ].map((stat) => (
                  <div key={stat.label} className="px-4 py-3">
                     <p className="label-caps">{t(stat.label)}</p>
                    <p className="mono-readout mt-1.5 text-xl font-semibold">{stat.value}</p>
                     <p className="text-[10px] text-ink-faint">{t(stat.hint)}</p>
                  </div>
                ))}
              </div>
              <div className="px-4 pt-4">
                <div className="flex items-center justify-between">
                   <p className="text-[10px] uppercase tracking-label text-ink-faint">{t('Line A · raw ADC series')}</p>
                   <span className="text-[10px] text-ink-faint">{t('Illustrative')}</span>
                </div>
                <MiniSparkline data={previewSeries} height={64} />
              </div>
              <div className="space-y-2 p-4 pt-2">
                {[
                  { id: 'INDX-ESP32-001', facility: 'Production Area', state: 'safe', value: '778 ADC' },
                  { id: 'INDX-ESP32-004', facility: 'Mechanical Workshop', state: 'warning', value: '2,120 ADC' },
                  { id: 'INDX-ESP32-003', facility: 'Warehouse', state: 'offline', value: 'no heartbeat' },
                ].map((device) => (
                  <div key={device.id} className="flex items-center justify-between rounded border border-border bg-surface-deep/40 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          device.state === 'safe' && 'bg-safe',
                          device.state === 'warning' && 'bg-warn',
                          device.state === 'offline' && 'bg-ink-faint',
                        )}
                      />
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[10px] text-ink">{device.id}</p>
                         <p className="truncate text-[9px] text-ink-faint">{t(device.facility)}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-ink-muted">{t(device.value)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-border bg-surface-deep/50 px-4 py-2 text-[9px] text-ink-faint">
                 {t('Generated by the built-in simulator · not physical hardware')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROOF STRIP */}
      <section className="border-b border-border bg-surface-deep/40">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-border px-5 sm:grid-cols-4">
          {[
            { value: '3-tier', label: 'Safety states: safe / warning / danger' },
            { value: '0', label: 'Cloud-controlled safety shutdowns' },
            { value: 'RLS', label: 'Organization isolation at database layer' },
            { value: '100%', label: 'Telemetry source labelling' },
          ].map((item) => (
            <div key={item.label} className="px-4 py-6 first:pl-0 last:pr-0">
              <p className="mono-readout text-lg font-semibold text-ink">{item.value}</p>
               <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">{t(item.label)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* PLATFORM */}
      <section id="platform" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
          <div className="max-w-2xl">
            <p className="label-caps">{t('Platform')}</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
              {t('One control room for the full safety loop.')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {t('Six operational modules, one data model. Built so the demo you evaluate today is the same pipeline the ESP32 will feed tomorrow.')}
            </p>
          </div>
          <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <div key={module.title} className="group bg-surface p-6 transition-colors hover:bg-surface-raised/60">
                <span className="flex h-9 w-9 items-center justify-center rounded border border-border bg-surface-deep/60 text-accent">
                  <module.icon className="h-4 w-4" />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-ink">{t(module.title)}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">{t(module.description)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SENSOR INTEGRITY */}
      <section id="sensor" className="border-b border-border bg-surface-deep/30">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-2 lg:items-center lg:py-20">
          <div>
             <p className="label-caps">{t('Sensor integrity')}</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
              {t('Honest about what an MQ-2 can and cannot tell you.')}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              {t(MQ2_SPEC.limitations)}
            </p>
            <div className="mt-6 space-y-3">
              {[
                {
                  icon: SlidersHorizontal,
                  title: 'Raw ADC is the primary record',
                  body: 'Every reading stores the 0–4095 ADC value, voltage, timestamp, source and calibration state.',
                },
                {
                  icon: KeyRound,
                  title: 'Calibration is explicit, not implied',
                  body: 'ppm estimates appear only after a clean-air and reference-concentration calibration is recorded.',
                },
                {
                  icon: ShieldAlert,
                  title: 'Thresholds are per device',
                  body: 'Warning and danger limits are configured for the installation — never universal “safe ppm” claims.',
                },
              ].map((item) => (
                <div key={item.title} className="flex gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-surface text-accent">
                    <item.icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                     <p className="text-xs font-medium text-ink">{t(item.title)}</p>
                     <p className="mt-0.5 text-2xs leading-relaxed text-ink-muted">{t(item.body)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-border-strong bg-surface shadow-lift">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
               <p className="font-mono text-[10px] uppercase tracking-label text-ink-muted">{t('Sensor readout contract')}</p>
              <Badge variant="muted">MQ-2</Badge>
            </div>
            <div className="grid grid-cols-2 divide-x divide-border border-b border-border">
              <div className="p-5">
                 <p className="label-caps">{t('Raw ADC')}</p>
                <p className="mono-readout mt-2 text-3xl font-semibold">1,250</p>
                <p className="mt-1 text-[10px] text-ink-faint">{t('12-bit · 0–4095')}</p>
              </div>
              <div className="p-5">
                 <p className="label-caps">{t('Estimated concentration')}</p>
                 <p className="mt-2 font-mono text-lg font-medium text-ink-faint">{t('Not calibrated')}</p>
                 <p className="mt-1 text-[10px] text-ink-faint">{t('ppm disabled until calibrated')}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-px bg-border">
              {[
                ['Voltage', '1.52 V'],
                ['Gas class', 'Combustible / smoke'],
                ['Sensor status', 'Uncalibrated'],
                ['Source', 'DEMO'],
                ['Timestamp', 'ISO-8601'],
                ['Freshness limit', '180 s'],
              ].map(([label, value]) => (
                <div key={label} className="bg-surface px-5 py-3">
                   <p className="text-[9px] uppercase tracking-label text-ink-faint">{t(label)}</p>
                  <p className="mt-1 font-mono text-[11px] text-ink">{t(value)}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-border bg-surface-deep/50 px-5 py-3">
              <p className="font-mono text-[10px] leading-relaxed text-ink-faint">
                {'{ "device_id": "INDX-ESP32-001", "raw_adc": 1250, "estimated_ppm": null, "mode": "demo" }'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SAFETY MODEL */}
      <section id="safety" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
               <p className="label-caps">{t('Safety model')}</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
                 {t('The cloud is an observer. The device is the last line of defence.')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                 {t('Network loss must never silence an alarm. Remote control is limited to approved non-safety equipment, and nothing is marked “executed” until the device confirms it.')}
              </p>
            </div>
            <Badge variant="danger" className="w-fit">
               <WifiOff className="h-3 w-3" /> {t('Fail-safe by design')}
            </Badge>
          </div>

          <div className="mt-10 grid gap-3 md:grid-cols-4">
            {loop.map((step, index) => (
              <div key={step.label} className="relative rounded-lg border border-border bg-surface p-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded border border-accent/25 bg-accent/[0.08] text-accent">
                    <step.icon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[10px] text-ink-faint">0{index + 1}</span>
                </div>
                 <p className="mt-4 text-xs font-semibold text-ink">{t(step.label)}</p>
                 <p className="mt-1.5 text-2xs leading-relaxed text-ink-muted">{t(step.detail)}</p>
                {index < loop.length - 1 ? (
                  <ChevronRight className="absolute -right-2.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-ink-faint md:block" />
                ) : null}
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {[
              {
                icon: Siren,
                title: 'Local alarms remain independent',
                body: 'Buzzer, relay and interlock logic run on the ESP32. Cloud outage does not disable them.',
              },
              {
                icon: ShieldCheck,
                title: 'No cloud emergency shutdown',
                body: 'Fire protection, safety ventilation and emergency alarms are explicitly outside remote control.',
              },
              {
                icon: Activity,
                title: 'Manual resolution only',
                body: 'A falling reading does not close an incident. Operators verify, document and resolve.',
              },
            ].map((item) => (
              <div key={item.title} className="rounded-lg border border-border bg-surface-deep/40 p-5">
                <item.icon className="h-4 w-4 text-ink-muted" />
                 <p className="mt-3 text-xs font-medium text-ink">{t(item.title)}</p>
                 <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{t(item.body)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DEMO MODE */}
      <section id="demo" className="border-b border-border bg-surface-deep/30">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
          <div>
             <p className="label-caps">{t('Demo mode')}</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
               {t('Evaluate the whole platform before the hardware exists.')}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
               {t('A deterministic sensor simulator publishes MQTT telemetry through the same ingestion, threshold, alert, incident and notification pipeline intended for the ESP32. Every generated reading is marked')} <span className="font-mono text-warn">mode: demo</span>.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {scenarios.map((scenario) => (
                <span
                  key={scenario.label}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[10px]',
                    scenario.tone === 'safe' && 'border-safe/25 bg-safe/[0.06] text-safe',
                    scenario.tone === 'warning' && 'border-warn/25 bg-warn/[0.06] text-warn',
                    scenario.tone === 'danger' && 'border-danger/25 bg-danger/[0.06] text-danger',
                    scenario.tone === 'muted' && 'border-border bg-white/[0.03] text-ink-muted',
                  )}
                >
                  <span className="h-1 w-1 rounded-full bg-current" />
                   {t(scenario.label)}
                </span>
              ))}
            </div>
            <Button asChild variant="secondary" className="mt-7">
              <Link to="/login">
                 {t('Open the simulator')} <ArrowRight />
              </Link>
            </Button>
          </div>

          <div className="rounded-lg border border-border-strong bg-surface p-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
               <p className="text-xs font-semibold text-ink">{t('Simulation control')}</p>
               <Badge variant="warning">{t('Demo only')}</Badge>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                { label: 'Run normal profile', icon: Activity, tone: 'safe' },
                { label: 'Ramp to warning', icon: AlertTriangle, tone: 'warning' },
                { label: 'Trigger danger state', icon: Siren, tone: 'danger' },
                { label: 'Disconnect device', icon: WifiOff, tone: 'muted' },
              ].map((action) => (
                <div
                  key={action.label}
                  className="flex items-center gap-2.5 rounded border border-border bg-surface-deep/50 px-3 py-2.5"
                >
                  <action.icon
                    className={cn(
                      'h-3.5 w-3.5',
                      action.tone === 'safe' && 'text-safe',
                      action.tone === 'warning' && 'text-warn',
                      action.tone === 'danger' && 'text-danger',
                      action.tone === 'muted' && 'text-ink-faint',
                    )}
                  />
                   <span className="text-[11px] text-ink-muted">{t(action.label)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded border border-border bg-surface-deep/60 p-3 font-mono text-[10px] leading-relaxed text-ink-faint">
              <p><span className="text-accent">industrax</span>/org_demo/INDX-ESP32-001/telemetry</p>
              <p className="mt-1">{'{ raw_adc: 2120, mode: "demo", ts: "…" }'}</p>
               <p className="mt-1 text-ink-muted">{t('→ validated → persisted → threshold evaluated → alert raised')}</p>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-ink-faint">
               {t('Demo and hardware readings share the schema but never share a source label. The interface distinguishes them everywhere.')}
            </p>
          </div>
        </div>
      </section>

      {/* ROLES + SECURITY */}
      <section id="security" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
               <p className="label-caps">{t('Access control')}</p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
                 {t('Four roles. Clear accountability.')}
              </h2>
              <div className="mt-6 overflow-hidden rounded-lg border border-border">
                {[
                  ['Super Admin', 'Platform administration and support access', Lock],
                  ['Organization Admin', 'Facilities, devices, thresholds, team, simulator', Building2],
                  ['Operator', 'Monitor, acknowledge, resolve, approved commands', Activity],
                  ['Viewer', 'Read-only dashboards, analytics and reports', Users],
                ].map(([role, description, Icon], index) => {
                  const RoleIcon = Icon as typeof Lock
                  return (
                    <div
                      key={role as string}
                      className={cn(
                        'flex items-start gap-3 bg-surface px-4 py-3.5',
                        index !== 0 && 'border-t border-border',
                      )}
                    >
                      <RoleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                      <div>
                         <p className="text-xs font-medium text-ink">{t(role as string)}</p>
                         <p className="mt-0.5 text-2xs text-ink-muted">{t(description as string)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
               <p className="label-caps">{t('Security & deployment')}</p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
                 {t('Built for production constraints, not just screenshots.')}
              </h2>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Database, title: 'Postgres + RLS', body: 'Organization membership verified in policy, not only in React.' },
                  { icon: Layers, title: 'Separated IoT layer', body: 'MQTT adapter, validation and ingestion isolated from UI code.' },
                  { icon: Lock, title: 'Server-held secrets', body: 'Broker credentials and service keys never reach the browser.' },
                  { icon: Zap, title: 'Realtime pipeline', body: 'Supabase Realtime for cloud, local event bus for offline demo.' },
                  { icon: BarChart3, title: 'Evidence exports', body: 'CSV data extracts and printable report generation.' },
                  { icon: KeyRound, title: 'Audit trail', body: 'Commands, acknowledgments, alerts and operator notes recorded.' },
                ].map((item) => (
                  <div key={item.title} className="rounded-lg border border-border bg-surface p-4">
                    <item.icon className="h-4 w-4 text-accent" />
                     <p className="mt-3 text-xs font-medium text-ink">{t(item.title)}</p>
                     <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{t(item.body)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden border-b border-border bg-surface-deep/40">
        <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-30" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 sm:flex-row sm:items-center">
          <div>
             <p className="label-caps">{t('Ready when you are')}</p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
               {t('Start with simulated data. Connect the ESP32 later.')}
            </h2>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-ink-muted">
               {t('Create an organization and explore the full safety workflow — or sign in with a seeded role to see the demo workspace immediately.')}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <Button asChild size="lg">
               <Link to="/register">{t('Create workspace')} <ArrowRight /></Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
               <Link to="/login">{t('Sign in')}</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="bg-background">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <BrandMark />
            <p className="mt-3 max-w-xs text-2xs leading-relaxed text-ink-faint">
               {t('Industrial IoT gas monitoring and safety management. Designed for factories, warehouses, workshops, chemical storage and confined-space demonstrations.')}
            </p>
          </div>
          <div>
             <p className="label-caps">{t('Platform')}</p>
            <ul className="mt-3 space-y-2 text-2xs text-ink-muted">
               <li><a href="#platform" className="hover:text-ink">{t('Command center')}</a></li>
               <li><a href="#sensor" className="hover:text-ink">{t('Sensor integrity')}</a></li>
               <li><a href="#safety" className="hover:text-ink">{t('Safety model')}</a></li>
               <li><a href="#demo" className="hover:text-ink">{t('Demo simulator')}</a></li>
            </ul>
          </div>
          <div>
             <p className="label-caps">{t('Workspace')}</p>
            <ul className="mt-3 space-y-2 text-2xs text-ink-muted">
               <li><Link to="/login" className="hover:text-ink">{t('Sign in')}</Link></li>
               <li><Link to="/register" className="hover:text-ink">{t('Create organization')}</Link></li>
               <li><Link to="/forgot-password" className="hover:text-ink">{t('Reset password')}</Link></li>
            </ul>
          </div>
          <div>
             <p className="label-caps">{t('Operational note')}</p>
            <p className="mt-3 text-2xs leading-relaxed text-ink-faint">
               {t('INDUSTRAX supports safety operations; it is not a certified gas detection system. MQ-2 readings require calibration and validation for the specific installation and target gas.')}
            </p>
          </div>
        </div>
        <div className="border-t border-border">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-4 text-[10px] text-ink-faint">
             <span>© {new Date().getFullYear()} INDUSTRAX. {t('Competition build.')}</span>
             <span className="font-mono">{isDemoMode ? t('DEMO DEPLOYMENT') : t('LIVE DEPLOYMENT')} · v1.0.0</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
