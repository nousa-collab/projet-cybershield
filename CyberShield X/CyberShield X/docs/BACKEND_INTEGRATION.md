# Backend integration — verified boundaries

Source of truth: `docs/Cahier_des_charges_CyberShield_X.docx`, version 1.0, 15 October 2026. The document was found beside this workspace and copied without modification. No backend implementation, running services, OpenAPI, WSDL, XSD or Protobuf contract was supplied. This frontend does not claim integration or acceptance of the complete SOA system.

## Browser boundary

The browser calls only the core REST API (`/api/v1`) and the core notification WebSocket (`/ws`). It never calls SOAP, gRPC, PostgreSQL, internal simulator endpoints or real protection services.

The core is responsible for authentication and role enforcement, ingestion transactions and deduplication, authoritative detection, SOAP context, response idempotency and operation verification, audit integrity, pagination and CSV permissions. The frontend enforces user-facing restrictions, but the server must independently enforce every authorization and lifecycle invariant.

## Enable verified operations

1. Obtain the actual OpenAPI document and representative success/error payloads. Reconcile the schemas in `src/types/domain.ts` and mappings in `src/services/adapters/live.ts`.
2. Configure `.env` from `.env.example`. `API_PROXY_TARGET` controls the Vite development proxy. It is not a browser secret. In production, serve `/api/v1` through a reverse proxy or configure a CORS-enabled API base URL.
3. Confirm authentication payload, JWT expiration units, role names, response ownership, permissions and 401 behavior. Tokens stay in memory and are cleared on environment switch, logout or expiration.
4. Set `VITE_API_CONTRACT_VERIFIED=true` only after the relevant schemas match. Restart Vite after changing environment variables.
5. Verify the WebSocket authentication handshake and envelope separately before setting `VITE_WS_CONTRACT_VERIFIED=true`. The current implementation expects a backend-authorized browser handshake (for example, a secure cookie issued by the core); it never appends a JWT to a URL. Adapt the handshake to the actual contract.
6. Switch environment from the application header and sign in with a real platform account. Never use monitored fictional account identities as platform credentials.

Both flags default to false. Live queries fail visibly when gated; they never substitute demo records. Contract flags are build-time configuration, not an authorization boundary.

## Operations explicitly specified

All paths below are relative to `/api/v1`. Their methods and purposes are verified against the specification; their JSON wire shapes are not defined there.

| Operation                        | Frontend adapter        | Contract still needed                                                              |
| -------------------------------- | ----------------------- | ---------------------------------------------------------------------------------- |
| POST `/auth/login`               | `login`                 | Request fields; token/user envelope; expiration; roles; optional WS cookie         |
| POST `/simulations`              | `startSimulation`       | Scenario field naming, duration units and limits; seed constraints; initial status |
| POST `/simulations/{id}/stop`    | `stopSimulation`        | Queue drain/status response and polling                                            |
| GET `/events`                    | `events`                | Pagination envelope and bases; filter parameter names; outcome values              |
| GET `/incidents`                 | `incidents`, `incident` | Filters; embedded evidence/context/responses/timeline or separate detail endpoints |
| PATCH `/incidents/{id}`          | `patchIncident`         | Assignment/status/comment payload; optimistic concurrency; transition errors       |
| POST `/incidents/{id}/responses` | `proposeResponse`       | Target/type fields; returned action envelope                                       |
| POST `/responses/{id}/approve`   | `approveResponse`       | Idempotency key ownership; asynchronous result/operation polling                   |
| POST `/responses/{id}/revert`    | `revertResponse`        | Separate reversal operation ID; previous state; version conflicts                  |
| GET, PUT `/rules/{id}`           | `rules`, `updateRule`   | Versioning, payload fields, conflict behavior; server role enforcement             |
| GET `/incidents/export`          | `exportIncidents`       | Shared filters, pagination-independent export, CSV escaping, permissions           |

## Proposed frontend DTOs (unverified)

The internal schemas are explicit and runtime-validated by Zod. They are an adapter boundary, **not an assertion that the backend implements these shapes**. Change the mapping when the actual wire schema differs.

```ts
type Page<T> = { items: T[]; total: number; page: number; pageSize: number }
type LoginInput = { login: string; password: string }
type LoginOutput = {
  user: { id: string; login: string; role: 'ADMIN' | 'ANALYST' }
  token: string
  expiresAt: number
} // epoch milliseconds
type SimulationInput = { scenario: 'BASELINE' | 'R1' | 'R2' | 'R3'; duration: number; seed: number }
type IncidentPatch = {
  assignedTo?: string | null
  status?: 'NOUVEAU' | 'EN_ANALYSE' | 'RESOLU' | 'FAUX_POSITIF'
  comment?: string
}
type ResponseInput = { type: 'ACCOUNT_SUSPEND' | 'IP_BLOCK'; targetId: string }
```

Proposed filters: `search`, `type`, `severity`, `status`, `ruleId`, `simulationId`, `from`, `to`, `sort`, `page`, `pageSize`. Dates are UTC ISO 8601. Internal pages use one-based pagination. The live mapper must translate this if the actual server uses zero-based Spring pagination or a different envelope.

The proposed incident DTO includes `ruleSnapshot`, `baseScore`, contextual `bonuses` with an `evaluated` flag, `evidence`, `responses` and recorded `timeline`. The specification only describes entity fields, not an expanded detail payload. No GET `/incidents/{id}` has been invented: the provisional detail adapter looks up an exact ID in a filtered incident list. Replace it with a verified detail endpoint if provided.

## Missing operations — deliberately not guessed

| Capability                                      | Current live behavior                                                                                                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List/get simulation runs and progress           | Explicit missing-contract state. Live launch UI is disabled until limits and monitoring contracts exist. Typed start/stop operations are implemented.                       |
| List/read response actions and poll operations  | Explicit missing-contract state. Incident-embedded actions can render only if the expanded incident contract is verified.                                                   |
| Verify an `A_VERIFIER` execution or reversal    | Live verification button disabled. The core must use `GetOperationStatus` with the existing operation ID before any retry.                                                  |
| List monitored accounts, assets and blocked IPs | Explicit missing-contract state; typed inventory adapter interface is provided.                                                                                             |
| List audit entries                              | Explicit missing-contract state. No synthetic entries are added in live mode.                                                                                               |
| Backend service health                          | All services remain `unknown` until a health read contract and measurements exist. Frontend WebSocket connectivity is shown separately.                                     |
| Platform-user directory                         | Self-assignment works through the authenticated user; arbitrary analyst assignment needs a user-list contract.                                                              |
| Dashboard aggregates                            | Counts/charts are computed from loaded records, not an invented summary endpoint. A banner identifies truncation at 1,000 events. An aggregate endpoint is needed at scale. |

## Notifications and recovery

The provisional envelope is `{ id, type, entityId, timestamp }`, where `type` is `incident.created`, `incident.updated` or `response.updated`. Field names, unique notification IDs and authentication are unverified. Notifications never directly mutate domain records. They invalidate scoped TanStack Query caches. Reconnection refetches authoritative REST state; duplicate IDs are ignored in a bounded 1,000-entry set. Backoff starts at one second and caps at 30 seconds. Environment changes close the old socket.

## Failures, retries and concurrency

Errors are expected to contain `{ code, message, correlationId }` as specified. HTTP 401 clears the session; HTTP 403 remains a visible authorization error. HTTP timeouts abort after ten seconds. A timed-out mutation may still have executed on the server: the UI refreshes authoritative state and never automatically repeats it. There is no frontend-generated successful protection in live mode.

The specification makes approval idempotent but does not define a REST idempotency-header contract. The frontend sends one approval request and disables repeat interaction. The backend must retain `operationId` and idempotently handle repeated approval. A reversal needs its own core-generated operation ID and must check the target version; the frontend cannot establish either fact from a click.

## Required backend integration verification

The demo adapter alone exposes `demo` playback/reset capabilities. The live adapter does not expose them. Optional response-view fields (`revertOperationId`, `revertStatus`, `lastError`) preserve a separate reversal identity and failure result in the local model; reconcile these with actual backend action/operation DTOs instead of assuming identical field names. Recovery in the demo reads an existing operation result and does not execute the resource mutation again.

Run T01–T11 against actual services, including expired JWTs, 19/20, 99/100, 9/10 boundaries, strict reception windows, retransmitted batches, SOAP context recovery, confirmed response execution/reversal, reversal conflicts, lost results, gRPC resumption, filtered CSV and authorization. Q01–Q03 performance goals require measured service-side runs and reference hardware. Frontend demo tests do not establish any of those distributed-system guarantees.
