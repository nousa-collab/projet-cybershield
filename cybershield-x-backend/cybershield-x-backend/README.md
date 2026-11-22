# CyberShield X : backend (Java 17, Spring Boot 3.3)

Microservices behind a single gateway, as specified in the v2 requirements (cahier des charges).

| Service | Style | Responsibility | Port |
|---|---|---|---|
| gateway | Spring Cloud Gateway | JWT check, routing `/api/v1` and `/ws`, CORS, circuit breaker with 503 fallback | 8080 (published) |
| incident-service | REST, WebSocket, gRPC client, SOAP client | auth, simulations, ingestion and dedup, rules R1 to R3, score, incidents, responses, audit | 8081 |
| simulator-service | gRPC server, SOAP client (A3) | deterministic traffic, resumable `StreamEvents` | gRPC 9090, actuator 8082 |
| resource-service | SOAP, contract first (`contracts/soap/resources.xsd`) | fictional accounts and assets, blocked IPs, idempotent execute/revert | 8083 |
| frontend | nginx | the uploaded React app, proxying `/api` and `/ws` | 3000 (published) |

## Run

1. Copy the frontend sources into `frontend/`, then `cp frontend-overlay/* frontend/`.
2. `cp .env.example .env` and replace every `change-me` value (`JWT_SECRET` needs at least 32 bytes).
3. `docker compose up --build`
4. Open http://localhost:3000 and sign in with `ADMIN_LOGIN` / `ADMIN_PASSWORD` (or the analyst pair).
5. Contract: `http://localhost:8080/v3/api-docs`, Swagger at `http://localhost:8080/swagger-ui.html`.

## Path compatibility

The frontend calls some paths that differ from the v2 specification. Both forms are served, so the frontend needs no code change:

| Specification | Frontend | Behaviour |
|---|---|---|
| POST `/auth/tokens` (201) | POST `/auth/login` | same response |
| PATCH `/simulations/{id}` `{"status":"STOPPED"}` | POST `/simulations/{id}/stop` | stop |
| POST `/responses/{id}/approvals` (201, 202 if A_VERIFIER) | POST `/responses/{id}/approve` | approval |
| POST `/responses/{id}/reversals` | POST `/responses/{id}/revert` | reversal |
| GET `/incidents` with `Accept: text/csv` | GET `/incidents/export` | CSV export, formula-safe |
| WebSocket `/ws/v1` | `/ws` | rewritten by the gateway |

## Security model

- Passwords: BCrypt. Platform users are created from `ADMIN_*` and `ANALYST_*` on first start.
- JWT (HS256): verified by the gateway, then re-verified in the core, which enforces roles (`PUT /rules/{id}` is ADMIN only).
- Internal calls carry `SERVICE_TOKEN`: gRPC metadata `x-service-token`, SOAP HTTP header `X-Service-Token`.
- XML: the SOAP endpoint validates requests against the XSD. Spring WS does not resolve external entities.

## Failure behaviour

- resource-service down: simulation launch is refused with 503 before anything is created; SOAP reads answer 503; a response whose outcome is unknown becomes `A_VERIFIER` and is reconciled with `GetOperationStatus` using the same `operationId`, never re-executed under a new one.
- simulator-service down: a simulation stays `PREPARING` and is retried every 10 s.
- stream interrupted: the core reconnects with `after_sequence` from its stored cursor, backing off from 1 s to 30 s.

## Tests

- Unit: `mvn -pl incident-service test` (score thresholds and severity bands).
- Threshold, window, and dedup behaviour should be covered with integration tests; they are not included yet.

## Known gaps (stated, not hidden)

- Not built or run in the authoring environment (no Maven, Docker, or Maven Central access). Expect to fix small compile or version issues on the first `mvn package`.
- WebSocket: connections are not authenticated; notifications carry only ids and types and never domain data. The spec's authenticated handshake is not implemented.
- SOAP faults carry the fault type as a prefix of the faultstring, not in a typed XSD `detail` element.
- Ingestion stores one event per transaction; the spec's micro-batches are not implemented.
- Performance goals Q01 to Q03 are not measured.
- Integration tests (Testcontainers), the CI pipeline, and the Postman collection are not included.
