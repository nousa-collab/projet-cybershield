# Verification — 15 October 2026

Verified locally on Windows with Node **24.14.0**, npm **11.9.0**, Vite **8.3.4**, Vitest **5.0.4**, Playwright **1.64.1** and installed Google Chrome **155.0.8059.40**.

| Check                      | Actual result                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| Dependency reproducibility | `npm ci --no-audit --no-fund --maxsockets=6 --fetch-retries=4` passed                                |
| Type checking              | `npm run typecheck` passed                                                                           |
| Lint                       | `npm run lint` passed without warnings (ESLint 10.12.0)                                              |
| Unit/component suite       | **89 tests passed**, 8 files                                                                         |
| Browser workflow suite     | **35 tests passed**, Chromium engine using installed Chrome                                          |
| Mobile follow-up           | 112 production layouts passed (14 screens x 4 widths x 2 themes)                                     |
| Accessibility              | Automated axe WCAG 2 A/AA and 2.1 AA checks passed on all fourteen production screens in both themes |
| Production build           | `npm run build` passed; lazy page chunks and separate chart/motion bundles emitted in `dist/`        |
| Production browser smoke   | Fourteen screenshots rendered from `http://127.0.0.1:4173`; zero page and console errors             |

The optional Playwright Chromium binary download timed out. Tests and production screenshots used the already-installed Chrome channel; this is a real browser run, not a skipped browser test. The README documents both launch methods.

## Coverage of frontend behavior

The completed clean dependency installation contained 308 packages; the purple refactor required no new dependency. The current installed tree also passed `npm ls --depth=0`. `npm run verify` passed formatting, TypeScript, ESLint, all 89 unit/component tests and the production build. The separate full browser suite passed all 35 tests. No failure remains in these final checks. The purple palette initially exposed several text contrast regressions; these were corrected. A continuously scaling SVG halo made the click target unstable under normal motion; the halo now pulses with opacity and preserves its click bounds. All 112 production viewport checks passed without JavaScript errors.

Additional verified workflows: paused replay immediately below and exactly at each rule threshold; scoped SOC navigation; deterministic reset cancelling pending timers; reception windows unaffected by analyst audit actions; one-second frozen rule window; operation-result recovery without duplicate execution; a dedicated reversal operation ID; target-version conflicts during reversal and across IP responses; and reversal failure displayed separately from the last confirmed protection.

- Exact R1 19/20, R2 99/100 and R3 9/10 thresholds; strict lower window boundary; simulation isolation; baseline control; event validation, duplicate rejection and conflicting ID reuse.
- Severity boundaries, score cap, privileged/critical bonuses, incomplete context and score recovery.
- Analyst read-only rules, direct adapter role enforcement, administrator version changes, frozen simulation rule parameters.
- Event rendering, filters, pagination, original evidence inspection and stream pause.
- Proposal versus approval versus execution; delayed confirmation; failure without protection; A_VERIFIER and original-operation recovery; executing/unknown responses blocking closure; required closing comment.
- Account suspension and reversal, IP block and reversal, unknown reversal recovery and target version conflicts.
- Token expiry, HTTP 401/403, correlation IDs, mutation timeouts without automatic retry, demo/live cache and authentication separation.
- WebSocket reconnection, authoritative REST refresh, bounded notification deduplication and stopping reconnects during environment changes.
- Filtered CSV content/download, formula neutralization, quoting and omission of secret fields.
- Global commands, notification dialog, interactive relationship graph, all fourteen screens at a mobile viewport, mobile sign-out, no page overflow and automated accessibility checks.

Additional purple SOC checks cover all twelve sidebar destinations, the requested panel order, clickable topology nodes under normal motion, source-preserving event drill-down, severity-chart pointer tooltips, settings persistence and confirmed reset, evidence-derived severity without inventing event risk, bucket boundaries, newly detected low-volume sources remaining visible, and failed incident loading never being represented as an absence of incidents.

No Bolt screenshot comparison was possible because no reference images were supplied. Firefox and Safari remain untested.

The dual-theme checks also passed first-visit system detection, reacting to OS changes, explicit selection surviving navigation/login/reload, synchronization between tabs, confirmed reset to the system theme, invalid/blocked storage fallback, and pre-paint palette application while application scripts were blocked. Chart tooltips, node-inspection dialogs and response-approval confirmations passed automated contrast checks in both themes.

## Acceptance boundaries

The unit tests exercise a deterministic **frontend demo model**. Browser tests exercise the implemented interface and that isolated model. Mocked API tests exercise the client boundary. These results do **not** establish that the backend implements its API, authorization, transactions, detection, SOAP operations, gRPC ingestion, persistence or performance guarantees.

The distributed T01–T11 acceptance suite and Q01–Q03 load/latency measurements remain unverified because actual services and their contracts were not supplied. No successful SOAP call, real blocking action, packet capture, measured service latency or live backend health has been claimed.

Missing and provisional contracts are listed in [BACKEND_INTEGRATION.md](BACKEND_INTEGRATION.md). Live-mode flags default to false; missing data never falls back to demo fixtures.

## Local artifacts

Current dual-theme results are in `artifacts/responsive-result-dark.json`, `artifacts/responsive-result-light.json`, `artifacts/accessibility-result-dark.json` and `artifacts/accessibility-result-light.json`. They record 56 viewport checks and 14 page accessibility checks per theme against the production preview. `artifacts/theme-browser-full-output.txt` retains the 35 browser test results, and `artifacts/theme-verify-output.txt` retains the final verification output.

`artifacts/screenshots/dark/` and `artifacts/screenshots/light/` each contain dashboard, Threat Map, Network Monitor, Settings, investigation, login and mobile captures. `artifacts/preview-result-dark.json` and `artifacts/preview-result-light.json` record the browser version, preview origin and page/console errors. Generated artifacts and browser reports are ignored by Git.

To reproduce the checks while `npm run preview -- --host 127.0.0.1 --port 4173` is running:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'
$env:CYBERSHIELD_PREVIEW_URL = 'http://127.0.0.1:4173'
foreach ($themeVariant in @('dark', 'light')) {
  $env:CYBERSHIELD_THEME = $themeVariant
  node scripts/responsive-check.mjs
  node scripts/accessibility-check.mjs
  node scripts/capture.mjs
}
```

Automated accessibility checks supplement keyboard and viewport testing. They are not a complete manual assistive-technology audit. Chromium was tested; Firefox and Safari were not tested in this environment.
