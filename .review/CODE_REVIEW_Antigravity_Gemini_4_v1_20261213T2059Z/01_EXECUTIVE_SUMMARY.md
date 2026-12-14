# Executive Summary

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Risks and Issues ->](02_RISKS_AND_ISSUES.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)

## Overall Verdict

`saleor-graphql-automation` has matured substantially since the `2026-09-10` Codex v1 review (`d76e094`). All 14 roadmap items across Phases 0 to 3 and all seven triage items (`TRIAGE-01` to `TRIAGE-07`) have landed, producing a clean TypeScript Screenplay architecture, a passing deterministic verification gate (`npm run verify`: 56 unit tests, 35 contract tests, 3 smoke scenarios, 9 API scenarios, and validated Serenity HTML reports), digest-pinned loopback-only Docker services, and a scheduled upstream schema drift monitor. However, deeper inspection at `da033db` exposes genuine assurance gaps beneath the green gate: three HIGH risks in the smoke-safety guard (`R-01`), fulfilment task/mock contract (`R-02`), and schema-contract gate (`R-03`), plus unwired latency enforcement (`R-04`), dependency audit drift (`R-05`), and stale cross-document claims contradicting [docs/backlog.md](../../docs/backlog.md) (`R-06`).

## Design Quality

- **Clear Screenplay separation and cross-actor state discipline:** Transport concerns stay isolated inside [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts), scenario-scoped cross-actor state flows cleanly through a shared typed Serenity `Notepad` in [prepareScenarioActors.ts](../../src/screenplay/actors/prepareScenarioActors.ts) and [CheckoutNotes.ts](../../src/screenplay/checkout/CheckoutNotes.ts), and Cucumber World state is explicitly typed via [SaleorWorld.ts](../../features/support/SaleorWorld.ts) with compile-time negative tests in [screenplay-boundaries.ts](../../tests/types/screenplay-boundaries.ts).
- **Strong fail-closed intent and evidence boundaries:** The repository deliberately separates deterministic embedded-SUT CI evidence from live pinned-Docker acceptance (ADR-009), isolates smoke and API Serenity report suites without double-counting ([check-reports.ts](../../scripts/check-reports.ts)), and separates built-in GraphQL specification directives from domain directives (ADR-010).
- **Assurance controls still have edge-case gaps:** Three flagship guardrails weaken under non-happy-path inputs: [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) skips nested feature directories and allows unmapped steps by default (`R-01`), [check-schema-contract.ts](../../scripts/check-schema-contract.ts) falls back to offline self-comparison when `--endpoint` lacks a value (`R-03`), and [FulfillOrder.ts](../../src/screenplay/tasks/FulfillOrder.ts) hides empty stock or empty fulfilments behind hardcoded/synthetic fallbacks (`R-02`).
- **Partial feature-to-runtime wiring:** `NFR-1` latency enforcement (`assertLatencyWithin`, `LastOperationLatency`) is unit-tested in isolation but never invoked during BDD execution (`R-04`), while `@serenity-js/assertions` is declared directly in [package.json](../../package.json) without being used in step glue (`R-08`).
- **Monolithic embedded mock server:** [server.ts](../../src/mock/server.ts) has grown to 917 lines combining SDL, fixture catalogue data, state maps, resolvers, auth heuristics, and HTTP lifecycle, with several behavioural simplifications (single-line checkout, hardcoded order line item, missing `order(id:)` auth check, unverified warehouse stock) that diverge from live Saleor 3.23 (`R-02`, `R-07`).

## Code Quality

- **Strict TypeScript and crisp error taxonomy:** [tsconfig.json](../../tsconfig.json) enforces `strict: true` with ESM `NodeNext` resolution, compiling cleanly with zero errors; [GraphQLOperationError.ts](../../src/screenplay/errors/GraphQLOperationError.ts) provides a well-structured hierarchy (`GraphQLTimeoutError`, `GraphQLNetworkError`, `GraphQLHttpError`, `GraphQLInvalidJsonError`, `GraphQLSyntaxError`, `GraphQLDomainError`, `GraphQLLatencyError`).
- **Thorough unit and contract testing for newer Phase 3 modules:** [reports.spec.ts](../../tests/unit/reports.spec.ts) (8 tests, including JS injection non-execution and stale landing-page deletion) and [schema-monitor.spec.ts](../../tests/contract/schema-monitor.spec.ts) (12 tests covering SDL byte limits, timeouts, URL credential scrubbing, and ADR-010 directives) demonstrate high engineering rigour.
- **Residual runtime defects in helper utilities:** An exported helper `getActor()` in [src/screenplay/actors/index.ts](../../src/screenplay/actors/index.ts) (lines 16-25) throws Serenity `ConfigurationError` on any unconfigured actor (`R-08`); non-numeric timeout/latency env vars produce `NaN` in [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) and [wait-for-sut.ts](../../scripts/wait-for-sut.ts) (`R-04`); and `null` JSON payloads trigger a `TypeError` misclassified as `NETWORK` (`R-04`).
- **Residual `any` and unchecked JSON boundaries:** While `TRIAGE-07` removed `any` from World and Task boundaries, unchecked `response.json()` casts remain in [hooks.ts](../../features/support/hooks.ts) (line 50), [check-schema-contract.ts](../../scripts/check-schema-contract.ts) (line 88), and [wait-for-sut.ts](../../scripts/wait-for-sut.ts) (line 24), alongside `GraphQLResponse<any>` in [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) (lines 33, 65).
- **Consistent small-module task layout with one split:** Checkout and fulfilment GraphQL documents are centralised and contract-validated in [operations.ts](../../src/screenplay/checkout/operations.ts), whereas the five Phase-1 documents remain private inline strings inside individual Task classes without contract validation (`R-03`).

## Main Highlights

- **Truthful operational discipline:** Clear refusal to conflate embedded-mock CI runs with live Saleor Docker acceptance ([README.md](../../README.md) line 120, [live-sut-validation.md](../../docs/live-sut-validation.md) line 3, [check-reports.ts](../../scripts/check-reports.ts) line 75).
- **Hardened report integrity gate:** [check-reports.ts](../../scripts/check-reports.ts) parses Serenity `data.js` strictly as JSON without `eval`, validates every scenario against compiled Gherkin pickles, enforces zero failed/skipped/pending counts, and deletes any stale `index.html` on failure.
- **Hardened upstream schema monitor:** [monitor-schema.ts](../../scripts/monitor-schema.ts) bounds decoded SDL streams at 10 MiB, scrubs credentials/query strings from rejected URLs, records baseline and upstream SHA-256 hashes, and runs daily with read-only permissions in [schema-monitor.yml](../../.github/workflows/schema-monitor.yml).
- **Modern CI and container hygiene:** All three SUT container images in [docker-compose.yml](../../docker/docker-compose.yml) are sha256-digest-pinned and bound exclusively to `127.0.0.1`; both GitHub Actions workflows use Node 24-ready action majors (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `deploy-pages@v5`) with least-privilege job permissions.
- **Auditability and governance trail:** Ten ADRs in [decision-register.md](../../docs/decision-register.md), immutable implementation logs, versioned implementation plans, and explicit backlog reconciliation provide an unusually transparent engineering history.

## Pedagogical Value

- **Effective teaching exemplar for GraphQL Screenplay:** Mid-level QA engineers can trace an entire headless commerce journey from Gherkin (`features/`) through typed Tasks and Questions (`src/screenplay/`) to raw GraphQL documents (`operations.ts`) without SDK obfuscation (ADR-001).
- **Strong demonstration of contract testing vs E2E:** Contrasting static operation validation ([checkout-operations.spec.ts](../../tests/contract/checkout-operations.spec.ts)), bidirectional breaking-change diffing ([schema-contract.spec.ts](../../tests/contract/schema-contract.spec.ts)), and upstream drift monitoring ([schema-monitor.spec.ts](../../tests/contract/schema-monitor.spec.ts)) clearly teaches layered GraphQL assurance.
- **Teaching hazard where prose outpaces code:** Because [design-document.md](../../design-document.md), [docs/schema-monitoring.md](../../docs/schema-monitoring.md), [docs/live-sut-validation.md](../../docs/live-sut-validation.md), and [README.md](../../README.md) contain stale statements (`R-06`), and because `NFR-1` latency enforcement (`R-04`) and mock warehouse checks (`R-02`) are weaker than documented, learners reading docs before source code could adopt inaccurate mental models.

## Validation Summary and Backlog Alignment

- **Executed locally (Docker-free, Node `v24.18.0`, npm `11.16.0`):**
  - `npm run verify`: **PASS** (exit `0`, 111.6 s) - `tsc --noEmit` (0 errors), `test:unit` (56/56 across 14 suites), `check:smoke-safety` (9 scenarios, 3 `@smoke`, 0 violations), `test:contract` (35/35 across 6 suites), `test:smoke` (3/3 scenarios), `test:api` (9/9 scenarios), `check:reports` (`smoke=3, api=9; landing page generated`).
  - `npm run check:schema`: **PASS** (exit `0`, 1,482 baseline types self-consistent).
  - `node --import tsx node_modules/@cucumber/cucumber/bin/cucumber.js --profile default --dry-run`: **PASS** (exit `0`, 9 scenarios, 49 steps); `--profile smoke --dry-run`: **PASS** (exit `0`, 3 scenarios, 11 steps). Plain `npx cucumber-js --profile default --dry-run` failed with `ERR_MODULE_NOT_FOUND` because `cucumber.json` requires `--import tsx` (`R-08`).
  - `docker compose -f docker/docker-compose.yml config --quiet`: **PASS** (exit `0`).
  - `npm audit --audit-level=high --package-lock-only --ignore-scripts`: **PASS** (exit `0`); `npm audit --package-lock-only --ignore-scripts`: **EXIT 1** (2 moderate vulnerabilities: `glob`, `minimatch`; 0 critical/high/low).
- **Intentionally skipped:** Starting Docker Compose Saleor services (`sut:up`, `sut:migrate`, `sut:seed`), `npm run sut:wait`, `npm run check:schema:live`, and live E2E execution against Saleor 3.23 (excluded by review scope).
- **Backlog alignment (`docs/backlog.md` v13):** Backlog claims 1 open item (`SGR-MAINT-02`, MEDIUM) plus 3 unauthorised candidates (`SGR-MAINT-03` LOW, `SGR-MAINT-04` LOW, `SGR-MAINT-05` MEDIUM; note open PR #31 proposes a plan for them on a separate branch). This review confirms those candidates and identifies direct contradictions with `docs/backlog.md` on `SGR-P2-02` AC #5 (`R-02`), `SGR-P2-03` latency enforcement (`R-04`), `SGR-MAINT-02` current audit counts and override-removal readiness (`R-05`), and stale satellite docs contradicting `SGR-MAINT-01` and Phase 2/3 completion (`R-06`).

---

[<- Previous: Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Risks and Issues ->](02_RISKS_AND_ISSUES.md)
