# Frontend implementation inventory

## Routes

| Route            | Page               | Implemented behavior                                                                                                                |
| ---------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `/login`         | Authentication     | Validated live login adapter, pending/error states, explicit demo role selection                                                    |
| `/`              | SOC dashboard      | Record-derived metrics, period filter, activity/severity charts, network graph, event stream, incident triage, service availability |
| `/simulations`   | Simulation lab     | Baseline/R1/R2/R3, seed/duration, preparation, deterministic run/stop, progress/counters, run history                               |
| `/events`        | Event explorer     | Search/type/time/simulation filters, pagination, pause view, original payload dialog                                                |
| `/incidents`     | Incident workspace | Severity/status/rule/period filters, priority sorting, context/evidence/ownership, filtered CSV                                     |
| `/incidents/:id` | Investigation      | Frozen rule definition, risk breakdown, evidence pagination, ownership, analysis/closure, recorded timeline, response controls      |
| `/responses`     | Response center    | State filter, approval confirmation, asynchronous execution, failures, verification, reversal, controlled demo outcomes             |
| `/resources`     | Resources          | Ten monitored accounts, privilege/state/version, five assets, sensitivity/criticality, confirmed blocked IPs                        |
| `/rules`         | Detection rules    | Read-only analyst view; admin edits with validation and version increment for future runs                                           |
| `/audit`         | Audit & reports    | Recorded engine/user actions, search/action filters, pagination, actor/entity/correlation metadata, incident CSV                    |
| `/health`        | System health      | Explicit unknown/unavailable states, frontend notification status, retry, controlled demo context outage/recovery                   |

## Reusable motion and interaction components

The latest brief specifies twelve sidebar destinations, plus login and investigation: fourteen screens. The additional routes are `/threat-map`, `/network` and `/settings`. No Bolt screenshots were available. Panel order follows the explicit brief and the requested purple palette.

Threat Map provides simulation/search/lens filters, a central SOC topology and node investigation links. Network Monitor provides actual per-source aggregates, confirmed block state, sort/filter and source-preserving event drill-down. Settings applies persisted motion, topology animation, table density, alert-toast and UTC-clock preferences immediately, with confirmed display reset. These browser preferences grant no permissions and store no tokens.

The severity timeline counts received events in five-minute buckets over the last loaded hour. Severity comes from associated incident evidence; unmatched records are UNCLASSIFIED. The graph prioritizes recently detected incident nodes, then event volume, with at most three nodes per type. Its center represents SOC observation, not a router or physical network. Blocked event outcomes do not alone establish an executed response.

`src/components/animations/` contains `AnimatedNumber`, `RiskGauge`, `ThreatPulse`, `IncidentAlert`, `EventStream`, `NetworkGraph`, `StatusTransition`, `TimelineReveal`, `ServiceHealthIndicator`, `CyberSkeleton`, `ConnectionStatus`, `ResponseExecutionFlow`, `Reveal` and a short skippable `Intro`.

It also includes `RouteTransition`; page loading retains the application shell. The dashboard adds a priority focus gauge, a simulation monitor, scope selection and severity links into matching investigations. Demo replay has explicit pause, below-threshold/exact-threshold controls and confirmed reset. Source styles are split by area, with restrained hover and light effects.

Motion uses transform/opacity where possible. The SVG risk gauge uses one finite stroke transition. Chart and number animations respect reduced motion. CSS disables continuous animations under reduced motion and pauses them when the tab is hidden. Event streams are pausable and evidence remains accessible without animation. The graph uses recorded relationships and abstract positions, with keyboard-focusable nodes. No geography, packet capture, background scan or attack probability is invented.

## Architecture

The theme preference has a separate, validated Zustand store (`src/stores/theme.ts`) with system/dark/light choices, safe localStorage handling and cross-tab rehydration. `PreferencesProvider` applies the resolved theme before React paints; the head bootstrap in `index.html` resolves it before the application loads. The shared semantic palette in `src/styles/palettes.css` covers all existing feature CSS, SVG presentation properties, charts, tooltips, dialogs and controls. `ThemeToggle` preserves native keyboard activation and exposes its action through an accessible name. Theme state contains no authentication or business records.

Feature modules use shared primitives, domain schemas and a typed data adapter. TanStack Query owns query state; Zustand holds the in-memory session, navigation state, notifications and toasts. React Hook Form and Zod validate inputs. React Router lazy-loads pages; Recharts and Motion have separate production chunks. Fonts are bundled locally. No external analytics or font CDN is required.

`DemoEngine` is a deterministic teaching model, not a substitute backend. It records its own actions and generates events through the documented rule boundaries. IDs are reproducible UUID-shaped values and IPs are reserved documentation addresses. Initial fixtures comprise seven replayed runs, with one incomplete-context incident. Demo changes persist across client navigation and reset on document reload.

## Deliberate limits

- Actual REST, JWT, WebSocket, SOAP, gRPC and PostgreSQL integration is unverified and not claimed.
- Inventory, audit, health, simulation polling, response listing/verification and expanded investigation payloads need backend contracts.
- Duration 10–120 seconds and seed bounds are demo controls; live launch is disabled while its contract is absent.
- Rule editing in the local UI is bounded to 1–1,000 events to keep browser replay responsive; reconcile live validation limits with OpenAPI.
- Demo response outcomes emulate resource-adapter confirmations and failures. They are explicitly labeled and never mixed with live records.
- Client-side self-assignment is implemented. Selecting other analysts needs a platform-user directory contract.
- Bounded pagination replaces virtualization for the current 15-row explorer. An aggregate/streaming contract is needed for high-volume data.
- Demo history is in memory; there is no fake persistence or browser-stored production token.
- Automated accessibility checks supplement keyboard/mobile testing; they are not a complete manual accessibility audit.
