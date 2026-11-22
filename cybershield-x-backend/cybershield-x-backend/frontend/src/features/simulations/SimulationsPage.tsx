import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Activity,
  ArrowUpRight,
  Check,
  Copy,
  FlaskConical,
  LockKeyhole,
  Play,
  ShieldAlert,
  Square,
  Waves,
} from 'lucide-react'
import { Link } from 'react-router'
import { useAction, useCollection, useData } from '../../hooks/useData'
import { useUI } from '../../stores/ui'
import {
  Badge,
  Button,
  DetailItem,
  EmptyState,
  ErrorState,
  Field,
  PageHeader,
  Panel,
  StatusBadge,
} from '../../components/ui/Primitives'
import { formatTime, shortId } from '../../utils/format'
import { AnimatedNumber, CyberSkeleton, StatusTransition } from '../../components/animations/Motion'
import { DemoReplayControls, DemoResetButton } from './DemoReplayControls'

const formSchema = z.object({
  scenario: z.enum(['BASELINE', 'R1', 'R2', 'R3']),
  duration: z.number().int().min(10).max(120),
  seed: z.number().int().min(0).max(2147483647),
})
type Form = z.infer<typeof formSchema>
const scenarios = [
  {
    id: 'BASELINE',
    name: 'Normal baseline',
    description: 'Ordinary traffic that stays below rule thresholds.',
    icon: Activity,
    type: 'CONTROL SCENARIO',
    detail: 'No incident expected',
    tone: 'green',
  },
  {
    id: 'R1',
    name: 'Brute-force suspicion',
    description: 'Repeated authentication failures for one account and source IP.',
    icon: LockKeyhole,
    type: 'AUTH_FAILURE',
    detail: '20 events / 60 seconds',
    tone: 'red',
  },
  {
    id: 'R2',
    name: 'Abnormal request volume',
    description: 'A burst of request logs for one source IP and resource.',
    icon: Waves,
    type: 'REQUEST',
    detail: '100 events / 10 seconds',
    tone: 'amber',
  },
  {
    id: 'R3',
    name: 'Repeated denied access',
    description: 'Denied access attempts to a sensitive resource.',
    icon: ShieldAlert,
    type: 'ACCESS_DENIED',
    detail: '10 events / 60 seconds',
    tone: 'purple',
  },
] as const
export default function SimulationsPage() {
  const { adapter, mode } = useData(),
    runs = useCollection('simulations'),
    rules = useCollection('rules'),
    [selectedId, setSelectedId] = useState<string | null>(null)
  const start = useAction(
    (data: Form) => adapter.startSimulation(data),
    'Simulation request recorded. Track its confirmed state below.',
  )
  const stop = useAction((id: string) => adapter.stopSimulation(id), 'Simulation stop confirmed.')
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<Form>({
    resolver: zodResolver(formSchema),
    defaultValues: { scenario: 'R1', duration: 20, seed: 42 },
  })
  const scenario = useWatch({ control, name: 'scenario' }),
    active = runs.data?.find((s) => ['RUNNING', 'PREPARING', 'STOPPING'].includes(s.status))
  const selected =
    runs.data?.find((s) => s.id === selectedId) ??
    active ??
    runs.data?.find((s) => s.id === start.data?.id) ??
    start.data ??
    runs.data?.[0]
  const elapsed = selected?.elapsedSeconds ?? 0
  const progress =
    selected?.status === 'COMPLETED'
      ? 100
      : selected?.status === 'PREPARING'
        ? 0
        : Math.min(100, (elapsed / (selected?.duration ?? 1)) * 100)
  return (
    <div>
      <PageHeader
        title="Simulation lab"
        description="Reproducible scenarios. Explainable detections. A controlled environment."
        actions={
          <>
            <DemoResetButton />
            <Badge tone={mode === 'demo' ? 'amber' : 'accent'} dot>
              {mode === 'demo' ? 'DETERMINISTIC DEMO REPLAY' : 'LIVE BACKEND CONTROL'}
            </Badge>
          </>
        }
      />
      <div className="notice">
        <FlaskConical size={17} />
        <span>
          All scenarios represent a fictional enterprise. R2 injects request logs; it does not
          generate network saturation traffic.
        </span>
      </div>
      <form
        onSubmit={handleSubmit((data) => {
          setSelectedId(null)
          start.mutate(data)
        })}
      >
        <div className="section-toolbar">
          <div className="section-label">
            <span className="tiny-square" />
            01 / SELECT A SCENARIO
          </div>
          <span className="muted small">Rule parameters are frozen for each new simulation</span>
        </div>
        <div className="scenario-grid">
          {scenarios.map((item) => (
            <label
              key={item.id}
              className={`scenario-card ${scenario === item.id ? 'selected' : ''} scenario-${item.tone}`}
            >
              <input type="radio" value={item.id} {...register('scenario')} />
              <div className="scenario-card-top">
                <span className="scenario-icon">
                  <item.icon size={24} />
                </span>
                <span className="scenario-radio">
                  {scenario === item.id && <Check size={11} />}
                </span>
              </div>
              <span className="mono scenario-code">
                {item.id === 'BASELINE' ? 'BASELINE' : `SCENARIO ${item.id}`}
              </span>
              <h2>{item.name}</h2>
              <p>{item.description}</p>
              <div className="scenario-card-bottom">
                <span>{item.type}</span>
                <strong>
                  {item.id === 'BASELINE'
                    ? item.detail
                    : rules.data?.find((rule) => rule.id === item.id)
                      ? `${rules.data.find((rule) => rule.id === item.id)!.threshold} events / ${rules.data.find((rule) => rule.id === item.id)!.windowSeconds} seconds`
                      : 'Rule parameters unavailable'}
                </strong>
              </div>
            </label>
          ))}
        </div>
        <div className="simulation-grid">
          <Panel
            title="02 / Configure execution"
            subtitle="Use the same seed to reproduce the same target and event pattern"
          >
            <div className="panel-body">
              <div className="form-two-columns">
                <Field
                  label="Duration (seconds)"
                  error={errors.duration?.message}
                  hint="Demo range: 10–120 seconds. Live bounds await the API contract."
                >
                  <input
                    type="number"
                    min={10}
                    max={120}
                    {...register('duration', { valueAsNumber: true })}
                  />
                </Field>
                <Field
                  label="Deterministic seed"
                  error={errors.seed?.message}
                  hint="A fixed integer controls fictional target selection."
                >
                  <input
                    type="number"
                    min={0}
                    max={2147483647}
                    {...register('seed', { valueAsNumber: true })}
                  />
                </Field>
              </div>
              <div className="simulation-selection">
                <span className="mono">SELECTED SCENARIO</span>
                <Badge tone="accent">{scenario}</Badge>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setValue('seed', 42)
                    setValue('duration', 20)
                  }}
                >
                  Reset defaults
                </button>
              </div>
              {mode === 'live' && (
                <p className="notice">
                  Live launch limits and progress polling are not specified. Reconcile these
                  contracts before enabling launch.
                </p>
              )}
              <div className="form-actions">
                <span className="muted small">
                  <ShieldAlert size={13} />
                  No response executes without approval
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!!active || start.isPending || mode === 'live'}
                >
                  <Play size={15} />
                  {start.isPending
                    ? 'Requesting…'
                    : active
                      ? 'Simulation active'
                      : 'Launch simulation'}
                </Button>
              </div>
              {start.error && <ErrorState error={start.error} />}
            </div>
          </Panel>
          <Panel
            title="Execution monitor"
            subtitle="Progress reflects the recorded simulation state"
            action={selected && <StatusTransition status={selected.status} />}
          >
            {selected ? (
              <div className="panel-body">
                <div className="execution-top">
                  <span className="execution-scenario">{selected.scenario}</span>
                  <div>
                    <strong>
                      {selected.scenario === 'BASELINE'
                        ? 'Normal baseline traffic'
                        : scenarios.find((s) => s.id === selected.scenario)?.name}
                    </strong>
                    <span className="mono muted">SEED {selected.seed}</span>
                  </div>
                </div>
                <div className="execution-progress">
                  <span>
                    {selected.status === 'PREPARING'
                      ? 'Waiting for initial resource context'
                      : selected.status === 'STOPPED'
                        ? 'Generation stopped · queue drained'
                        : selected.status === 'RUNNING'
                          ? 'Replay in progress'
                          : 'Recorded run'}
                    <strong>{Math.round(progress)}%</strong>
                  </span>
                  <div className="progress-track">
                    <div style={{ width: `${progress}%` }} />
                  </div>
                </div>
                <div className="execution-counters">
                  <DetailItem label="Received events">
                    <strong className="big-number">
                      <AnimatedNumber value={selected.eventCount} />
                    </strong>
                  </DetailItem>
                  <DetailItem label="Configured duration">
                    <strong className="big-number">
                      {selected.duration}
                      <small>s</small>
                    </strong>
                  </DetailItem>
                </div>
                <div className="id-box">
                  <span className="mono">{selected.id}</span>
                  <button
                    type="button"
                    aria-label="Copy simulation ID"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(selected.id)
                        .then(() => useUI.getState().toast('Simulation ID copied.'))
                        .catch(() =>
                          useUI.getState().toast('Clipboard access unavailable.', 'error'),
                        )
                    }}
                  >
                    <Copy size={14} />
                  </button>
                </div>
                {mode === 'demo' && <DemoReplayControls simulation={selected} />}
                <div className="form-actions">
                  <Link className="text-link" to={`/?simulationId=${selected.id}`}>
                    Follow in SOC
                    <ArrowUpRight size={14} />
                  </Link>
                  <Link className="text-link" to={`/events?simulationId=${selected.id}`}>
                    Inspect events
                    <ArrowUpRight size={14} />
                  </Link>
                  {['RUNNING', 'PREPARING'].includes(selected.status) && (
                    <Button
                      type="button"
                      variant="danger"
                      disabled={stop.isPending}
                      onClick={() => stop.mutate(selected.id)}
                    >
                      <Square size={13} />
                      Stop simulation
                    </Button>
                  )}
                </div>
              </div>
            ) : runs.isPending ? (
              <CyberSkeleton />
            ) : (
              <EmptyState
                title="Ready when you are"
                description="Select a scenario and launch it to inspect its execution."
              />
            )}
          </Panel>
        </div>
      </form>
      <Panel
        className="section-margin"
        title="Simulation history"
        subtitle="Previous runs retain their incidents, evidence and frozen rule versions"
        action={<Badge tone="muted">{runs.data?.length ?? 0} RUNS</Badge>}
      >
        {runs.error && <ErrorState error={runs.error} retry={() => void runs.refetch()} />}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>SIMULATION</th>
                <th>SCENARIO</th>
                <th>SEED</th>
                <th>STATUS</th>
                <th>RECEIVED EVENTS</th>
                <th>STARTED (UTC)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {runs.data?.map((run) => (
                <tr key={run.id}>
                  <td className="mono">SIM-{shortId(run.id)}</td>
                  <td>
                    <Badge tone="accent">{run.scenario}</Badge>
                  </td>
                  <td className="mono">{run.seed}</td>
                  <td>
                    <StatusBadge status={run.status} />
                  </td>
                  <td className="mono">{run.eventCount}</td>
                  <td className="mono muted">{formatTime(run.startedAt)}</td>
                  <td>
                    <Button type="button" variant="ghost" onClick={() => setSelectedId(run.id)}>
                      Inspect
                      <ArrowUpRight size={13} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
