import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Activity,
  ArrowUpRight,
  Clock3,
  LockKeyhole,
  Pencil,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { useAction, useCollection, useData } from '../../hooks/useData'
import type { Rule } from '../../types/domain'
import {
  Badge,
  Button,
  DetailItem,
  ErrorState,
  Field,
  Modal,
  PageHeader,
  Panel,
} from '../../components/ui/Primitives'
import { CyberSkeleton } from '../../components/animations/Motion'

const schema = z.object({
  threshold: z.number().int().min(1).max(1000),
  windowSeconds: z.number().int().min(1).max(3600),
  baseScore: z.number().int().min(0).max(100),
  enabled: z.boolean(),
})
type Values = z.infer<typeof schema>
function RuleEditor({ rule, close }: { rule: Rule; close: () => void }) {
  const { adapter, user } = useData(),
    {
      register,
      handleSubmit,
      formState: { errors },
    } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: rule })
  const update = useAction(
    (values: Values) => adapter.updateRule({ ...rule, ...values }, user!),
    'New rule version saved. It applies to new simulations only.',
  )
  return (
    <form
      className="dialog-body"
      onSubmit={handleSubmit(async (values) => {
        try {
          await update.mutateAsync(values)
          close()
        } catch {
          /* Preserve invalid or conflicting edits for review. */
        }
      })}
    >
      <Badge tone="purple">
        ADMINISTRATOR · {rule.id} v{rule.version}
      </Badge>
      <p>
        Save a new version for future simulations. Existing simulations retain their frozen rule
        parameters.
      </p>
      <div className="form-two-columns">
        <Field label="Event threshold" error={errors.threshold?.message}>
          <input type="number" {...register('threshold', { valueAsNumber: true })} />
        </Field>
        <Field label="Window duration (seconds)" error={errors.windowSeconds?.message}>
          <input type="number" {...register('windowSeconds', { valueAsNumber: true })} />
        </Field>
      </div>
      <Field label="Base risk score (0–100)" error={errors.baseScore?.message}>
        <input type="number" {...register('baseScore', { valueAsNumber: true })} />
      </Field>
      <label className="checkbox-label">
        <input type="checkbox" {...register('enabled')} />
        Enable this rule for new simulations
      </label>
      {update.error && <ErrorState error={update.error} />}
      <div className="dialog-actions">
        <Button type="button" disabled={update.isPending} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={update.isPending}>
          {update.isPending ? 'Saving…' : 'Save new rule version'}
          <ArrowUpRight size={14} />
        </Button>
      </div>
    </form>
  )
}
export default function RulesPage() {
  const query = useCollection('rules'),
    { user } = useData(),
    [editing, setEditing] = useState<Rule | null>(null),
    admin = user?.role === 'ADMIN'
  return (
    <div>
      <PageHeader
        title="Detection rules"
        description="Transparent thresholds. Versioned decisions. Evidence you can explain."
        actions={
          <Badge tone={admin ? 'purple' : 'muted'}>
            <LockKeyhole size={12} />
            {admin ? 'ADMINISTRATOR ACCESS' : 'ANALYST · READ ONLY'}
          </Badge>
        }
      />
      <div className="notice">
        <Clock3 size={17} />
        <span>
          Rule updates apply to <strong>new simulations only</strong>. Each execution freezes its
          rule versions at launch, and each incident preserves its detection parameters.
        </span>
      </div>
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {query.isPending ? (
        <CyberSkeleton rows={6} />
      ) : (
        <div className="rules-grid">
          {query.data?.map((rule) => (
            <Panel key={rule.id} className={`rule-panel rule-panel-${rule.id}`}>
              <div className="panel-body">
                <div className="rule-card-top">
                  <span className={`incident-rule-mark rule-${rule.id}`}>{rule.id}</span>
                  <Badge tone={rule.enabled ? 'green' : 'muted'} dot>
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                  <span className="mono muted">v{rule.version}</span>
                </div>
                <h2>{rule.name}</h2>
                <Badge tone="muted">
                  <Activity size={12} />
                  {rule.eventType}
                </Badge>
                <div className="rule-threshold">
                  <strong>{rule.threshold}</strong>
                  <span>
                    events in <b>{rule.windowSeconds}s</b>
                  </span>
                </div>
                <div className="rule-definition">
                  {rule.id === 'R1'
                    ? 'Same account + source IP'
                    : rule.id === 'R2'
                      ? 'Same source IP + resource'
                      : 'Same account + sensitive resource'}
                </div>
                <div className="rule-details">
                  <DetailItem label="Base score">
                    <span className="mono">{rule.baseScore} / 100</span>
                  </DetailItem>
                  <DetailItem label="Window clock">
                    <code>receivedAt</code>
                  </DetailItem>
                  <DetailItem label="Critical resource bonus">
                    <code>+20</code>
                  </DetailItem>
                  <DetailItem label="Privileged account bonus">
                    <code>+20</code>
                  </DetailItem>
                </div>
                <Button disabled={!admin} onClick={() => setEditing(rule)}>
                  {admin ? <Pencil size={14} /> : <LockKeyhole size={14} />}
                  {admin ? 'Edit rule parameters' : 'Administrator required'}
                </Button>
              </div>
            </Panel>
          ))}
        </div>
      )}
      <Panel
        className="section-margin"
        title={
          <>
            <SlidersHorizontal size={17} />
            Shared detection principles
          </>
        }
      >
        <div className="principles-grid">
          <div>
            <ShieldCheck size={20} />
            <h3>Isolated windows</h3>
            <p>
              Events are grouped within a simulation. A previous run cannot contribute to a new rule
              match.
            </p>
          </div>
          <div>
            <Activity size={20} />
            <h3>Unique evidence</h3>
            <p>
              An eventId is processed once. One active incident exists for a simulation, rule and
              grouping key.
            </p>
          </div>
          <div>
            <Clock3 size={20} />
            <h3>Strict reception time</h3>
            <p>
              The lower window bound is exclusive, the upper bound inclusive: t − duration &lt;
              receivedAt ≤ t.
            </p>
          </div>
        </div>
      </Panel>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit detection rule">
        {editing && <RuleEditor key={editing.id} rule={editing} close={() => setEditing(null)} />}
      </Modal>
    </div>
  )
}
