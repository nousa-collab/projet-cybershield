import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ChevronLast, FlaskConical, Pause, Play, RotateCcw, StepForward } from 'lucide-react'
import { useAction, useData } from '../../hooks/useData'
import type { Simulation } from '../../types/domain'
import { Badge, Button, Modal } from '../../components/ui/Primitives'

export function DemoReplayControls({ simulation }: { simulation: Simulation }) {
  const { adapter } = useData(),
    controls = adapter.demo
  const info = controls?.replayInfo(simulation.id)
  const pause = useAction((paused: boolean) => controls!.pauseReplay(simulation.id, paused))
  const step = useAction((target: 'next' | 'beforeThreshold' | 'threshold') =>
    controls!.stepReplay(simulation.id, target),
  )
  if (!controls || !info || simulation.status !== 'RUNNING') return null
  return (
    <div className="demo-replay-controls">
      <div className="replay-checkpoint-heading">
        <FlaskConical size={16} />
        <strong>Threshold demonstration</strong>
        <Badge tone={info.paused ? 'amber' : 'accent'}>
          {info.paused ? 'REPLAY PAUSED' : 'AUTO REPLAY'}
        </Badge>
      </div>
      <div className="threshold-counter">
        <span className="mono">
          {info.burstCount}
          <small> / {info.threshold}</small>
        </span>
        <div>
          <strong>
            {!info.enabled
              ? 'Rule disabled for this run'
              : info.burstCount < info.threshold
                ? 'Below the detection threshold'
                : 'Rule threshold reached'}
          </strong>
          <small>
            {simulation.scenario} v{info.ruleVersion} · {info.windowSeconds}s reception window
          </small>
        </div>
      </div>
      <div className="replay-buttons">
        <Button type="button" disabled={pause.isPending} onClick={() => pause.mutate(!info.paused)}>
          {info.paused ? <Play size={13} /> : <Pause size={13} />}
          {info.paused ? 'Resume replay' : 'Pause replay'}
        </Button>
        <Button
          type="button"
          disabled={!info.paused || info.burstCount >= info.threshold - 1 || step.isPending}
          onClick={() => step.mutate('beforeThreshold')}
        >
          <ChevronLast size={13} />
          Reach {info.threshold - 1}
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={!info.paused || info.burstCount >= info.threshold || step.isPending}
          onClick={() => step.mutate('threshold')}
        >
          <StepForward size={13} />
          Send event {info.threshold}
        </Button>
      </div>
      <p className="fine-print">
        Demo playback controls only. No live ingestion or SOAP operation is triggered. Reception
        timestamps remain inside the frozen rule window.
      </p>
    </div>
  )
}
export function DemoResetButton() {
  const { adapter, mode } = useData(),
    [open, setOpen] = useState(false),
    navigate = useNavigate()
  const reset = useAction(async () => {
    if (!adapter.demo) throw new Error('Demo controls are unavailable in live mode.')
    await adapter.demo.reset()
  }, 'Demo workspace reset to its deterministic starting fixtures.')
  if (mode !== 'demo') return null
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <RotateCcw size={14} />
        Reset demo
      </Button>
      <Modal
        open={open}
        onClose={() => {
          if (!reset.isPending) setOpen(false)
        }}
        title="Reset the demo workspace"
      >
        <div className="dialog-body">
          <Badge tone="amber">DEMO MODE ONLY</Badge>
          <p>
            This stops active replay and pending demo responses, then restores the initial seven
            runs, six incidents, resource states and rule versions. Changes made in this browser
            session will be discarded.
          </p>
          <p className="fine-print">
            Your selected demo role stays active. This control cannot affect a real backend.
          </p>
          <div className="dialog-actions">
            <Button disabled={reset.isPending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={reset.isPending}
              onClick={async () => {
                try {
                  await reset.mutateAsync(undefined)
                  setOpen(false)
                  navigate('/')
                } catch {
                  /* Mutation feedback remains visible. */
                }
              }}
            >
              Restore demo fixtures
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
