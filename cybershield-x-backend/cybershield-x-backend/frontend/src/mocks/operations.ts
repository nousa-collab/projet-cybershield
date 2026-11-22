import type {
  AuditEntry,
  DemoOutcome,
  Incident,
  ResponseAction,
  Snapshot,
  User,
} from '../types/domain'

interface Port {
  state(): Snapshot
  getResponse(id: string): { incident: Incident; response: ResponseAction }
  nextId(): string
  advance(): void
  emit(): void
  outcome(): DemoOutcome
  later(callback: () => void, milliseconds: number): void
  record(action: string, entityId: string, actorId: string, result: string): AuditEntry
}
interface Operation {
  id: string
  responseId: string
  kind: 'execute' | 'revert'
  expectedVersion: number
  before: boolean
  after: boolean
  status: 'pending' | 'success' | 'failure'
  result: string
  appliedVersion?: number
}

// A local resource-service model. Private outcomes are distinct from the last
// confirmed inventory shown to the analyst; verifying an operation never executes it again.
export class DemoResponseService {
  private port: Port
  private operations = new Map<string, Operation>()
  private pending = new Map<string, string>()
  private versions = new Map<string, number>()
  private actualStates = new Map<string, boolean>()
  constructor(port: Port) {
    this.port = port
  }
  reset() {
    this.operations.clear()
    this.pending.clear()
    this.versions.clear()
    this.actualStates.clear()
  }
  private key(response: ResponseAction) {
    return `${response.type}:${response.targetId}`
  }
  private version(response: ResponseAction) {
    const account = this.port.state().inventory.accounts.find((a) => a.id === response.targetId)
    return Math.max(this.versions.get(this.key(response)) ?? 0, account?.version ?? 0)
  }
  private state(response: ResponseAction) {
    return (
      this.actualStates.get(this.key(response)) ??
      (response.type === 'IP_BLOCK'
        ? this.port.state().inventory.blockedIps.includes(response.targetId)
        : (this.port.state().inventory.accounts.find((a) => a.id === response.targetId)?.enabled ??
          true))
    )
  }
  private publish(response: ResponseAction) {
    const inventory = this.port.state().inventory,
      value = this.state(response)
    if (response.type === 'IP_BLOCK') {
      inventory.blockedIps = inventory.blockedIps.filter((ip) => ip !== response.targetId)
      if (value) inventory.blockedIps.push(response.targetId)
    } else {
      const account = inventory.accounts.find((a) => a.id === response.targetId)
      if (account) {
        account.enabled = value
        account.version = this.version(response)
      }
    }
  }
  private execute(operation: Operation, response: ResponseAction, outcome: DemoOutcome) {
    if (operation.status !== 'pending') return
    if (
      outcome === 'failure' ||
      outcome === 'conflict' ||
      this.version(response) !== operation.expectedVersion
    ) {
      operation.status = 'failure'
      operation.result =
        outcome === 'failure'
          ? 'Demo SOAP service unavailable. No new state change confirmed.'
          : 'CONFLICT: the demo target version changed. The previous confirmed state is preserved.'
      return
    }
    const version = operation.expectedVersion + 1
    this.actualStates.set(this.key(response), operation.after)
    this.versions.set(this.key(response), version)
    operation.appliedVersion = version
    operation.status = 'success'
    operation.result =
      operation.kind === 'execute'
        ? 'Demo resource service confirmed the state change.'
        : 'Demo resource service confirmed restoration of the previous state.'
  }
  approve(id: string, actor: User) {
    const { incident, response } = this.port.getResponse(id)
    if (response.status !== 'PROPOSEE') throw new Error('Only a proposed response can be approved.')
    this.port.advance()
    const before = this.state(response),
      outcome = this.port.outcome()
    const operation: Operation = {
      id: response.operationId,
      responseId: id,
      kind: 'execute',
      expectedVersion: this.version(response),
      before,
      after: response.type === 'IP_BLOCK',
      status: 'pending',
      result: '',
    }
    this.operations.set(operation.id, operation)
    this.pending.set(id, operation.id)
    response.previousState = before
    response.approvedBy = actor.id
    response.status = 'VALIDEE'
    response.updatedAt = this.port.state().clock
    response.lastError = null
    this.port.record('RESPONSE_APPROVED', incident.id, actor.id, operation.id)
    this.port.emit()
    this.port.later(() => {
      this.port.advance()
      response.status = 'EN_COURS'
      response.updatedAt = this.port.state().clock
      this.port.record('RESPONSE_EXECUTING', incident.id, 'demo-resources', operation.id)
      this.port.emit()
    }, 450)
    this.port.later(() => {
      this.port.advance()
      this.execute(operation, response, outcome)
      response.status =
        operation.status === 'failure' ? 'ECHEC' : outcome === 'unknown' ? 'A_VERIFIER' : 'REUSSIE'
      response.result =
        response.status === 'A_VERIFIER'
          ? 'Demo execution result lost. Verify the original operationId before any retry.'
          : operation.result
      response.lastError = response.status === 'ECHEC' ? operation.result : null
      response.updatedAt = this.port.state().clock
      if (response.status === 'REUSSIE') this.publish(response)
      this.port.record(
        'RESPONSE_RESULT',
        incident.id,
        'demo-resources',
        `${response.status} · ${operation.id} · ${response.result}`,
      )
      this.port.emit()
    }, 2000)
    return response
  }
  verify(id: string, actor: User) {
    const { incident, response } = this.port.getResponse(id)
    if (response.status !== 'A_VERIFIER')
      throw new Error('This response does not require verification.')
    const operation = this.operations.get(this.pending.get(id) ?? '')
    if (!operation || operation.status === 'pending')
      throw new Error('The original operation has no final result yet.')
    this.port.advance()
    response.status =
      operation.status === 'failure'
        ? operation.kind === 'revert'
          ? 'REUSSIE'
          : 'ECHEC'
        : operation.kind === 'revert'
          ? 'ANNULEE'
          : 'REUSSIE'
    if (operation.kind === 'revert')
      response.revertStatus = operation.status === 'success' ? 'REUSSIE' : 'ECHEC'
    this.publish(response)
    response.lastError = operation.status === 'failure' ? operation.result : null
    response.result = `Demo ${operation.kind === 'revert' ? 'reversal' : 'execution'} result recovered using the original operationId; no duplicate execution. ${operation.result}`
    response.updatedAt = this.port.state().clock
    this.port.record('RESPONSE_VERIFIED', incident.id, actor.id, operation.id)
    this.port.emit()
  }
  revert(id: string, actor: User) {
    const { incident, response } = this.port.getResponse(id)
    if (response.status !== 'REUSSIE')
      throw new Error('Only confirmed successful responses can be reverted.')
    const original = this.operations.get(response.operationId)
    if (!original?.appliedVersion || response.previousState === null)
      throw new Error('The original confirmed operation is unavailable.')
    this.port.advance()
    const outcome = this.port.outcome()
    const operation: Operation = {
      id: this.port.nextId(),
      responseId: id,
      kind: 'revert',
      expectedVersion: original.appliedVersion,
      before: this.state(response),
      after: response.previousState,
      status: 'pending',
      result: '',
    }
    this.operations.set(operation.id, operation)
    this.pending.set(id, operation.id)
    response.revertOperationId = operation.id
    response.lastError = null
    this.port.record('REVERT_REQUESTED', incident.id, actor.id, operation.id)
    if (outcome === 'conflict' || this.version(response) !== operation.expectedVersion) {
      operation.status = 'failure'
      operation.result = 'CONFLICT: the target changed concurrently. Reversal requires review.'
      response.revertStatus = 'ECHEC'
      response.lastError = operation.result
      this.port.record(
        'REVERT_CONFLICT',
        incident.id,
        actor.id,
        `${operation.id} · ${operation.result}`,
      )
      this.port.emit()
      throw new Error(operation.result)
    }
    response.status = 'EN_COURS'
    response.revertStatus = 'EN_COURS'
    response.updatedAt = this.port.state().clock
    this.port.emit()
    this.port.later(() => {
      this.port.advance()
      this.execute(operation, response, outcome)
      response.status =
        operation.status === 'failure'
          ? 'REUSSIE'
          : outcome === 'unknown'
            ? 'A_VERIFIER'
            : 'ANNULEE'
      response.revertStatus =
        operation.status === 'failure' ? 'ECHEC' : outcome === 'unknown' ? 'A_VERIFIER' : 'REUSSIE'
      response.lastError = operation.status === 'failure' ? operation.result : null
      response.result =
        response.revertStatus === 'A_VERIFIER'
          ? 'Demo reversal result lost. Verify the reversal operationId before any retry.'
          : operation.status === 'failure'
            ? 'Demo reversal failed. Protection remains in its last confirmed state.'
            : operation.result
      response.updatedAt = this.port.state().clock
      if (response.status === 'ANNULEE') this.publish(response)
      this.port.record(
        'REVERT_RESULT',
        incident.id,
        'demo-resources',
        `${response.revertStatus} · ${operation.id}`,
      )
      this.port.emit()
    }, 1700)
    return response
  }
}
