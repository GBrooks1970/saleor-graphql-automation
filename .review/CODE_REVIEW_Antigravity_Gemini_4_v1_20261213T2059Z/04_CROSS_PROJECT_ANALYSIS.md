# Cross-Cutting Analysis

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Recommendations ->](05_RECOMMENDATIONS.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)

Per single-repository template customisation rules, this section analyses cross-cutting alignment across internal repository subsystems: BDD specifications (`features/`), Screenplay core (`src/screenplay/`), embedded mock SUT (`src/mock/`), verification scripts (`scripts/`), Docker stack (`docker/`), CI workflows (`.github/workflows/`), and documentation (`README.md`, `design-document.md`, `docs/`).

## 1. Tool-Agnostic Tests

- **Clean separation of Gherkin intent from Serenity/GraphQL mechanics:** Feature files in [features/](../../features/) describe business outcomes (catalogue discovery, login/refresh, checkout payment, staff fulfilment) with minimal framework leakage, except for two explicit GraphQL operation names (`tokenCreate`, `tokenRefresh`) in the narrative of [authentication.feature](../../features/authentication.feature) (line 5) and `Transaction Flow API` in [checkout_stateful.feature](../../features/checkout_stateful.feature) (line 8).
- **Direct HTTP `fetch` avoids Saleor SDK lock-in (ADR-001):** [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) depends only on standard Node `fetch` and `AbortSignal.timeout`, keeping transport portable across any GraphQL server without SDK upgrades.
- **Step glue couples tightly to Cucumber World and `node:assert`:** While Tasks and Questions depend only on `@serenity-js/core`, all four step definition files use `node:assert` directly rather than Serenity `Ensure.that(...)`, and `SaleorWorld` holds `credentials`, `savedRefreshToken`, and `checkoutChannel` outside Serenity `TakeNotes`.
- **Single-stack runner dependency:** Running Cucumber directly requires `--import tsx` injected via [run-cucumber.mjs](../../scripts/run-cucumber.mjs); plain `npx cucumber-js --dry-run` fails without that wrapper (`R-08`).

## 2. Code-Agnostic Tests

- **N/A - Single-language TypeScript repository:** This repository tests a Python/Django SUT (Saleor 3.23) through its language-agnostic GraphQL HTTP boundary using one TypeScript harness and an in-process TypeScript mock server; there are no polyglot test stacks to compare for cross-language parity.

## 3. Single Source of Truth

- **Features and pinned SDL are authoritative, but discovery and operation registries split:** [cucumber.json](../../cucumber.json) and [check-reports.ts](../../scripts/check-reports.ts) read `features/**/*.feature` recursively, whereas [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) (line 136) reads only top-level `features/*.feature` (`R-01`).
- **Two sources of truth for GraphQL operations:** Checkout and fulfilment documents live centrally in [operations.ts](../../src/screenplay/checkout/operations.ts) and are contract-tested against `schema/saleor-3.23.graphql`, whereas the five Phase-1 queries/mutations are inline private constants inside their Task classes and bypass [checkout-operations.spec.ts](../../tests/contract/checkout-operations.spec.ts) (`R-03`).
- **Two schemas with unverified equivalence:** The pinned 30,978-line Saleor 3.23 baseline ([saleor-3.23.graphql](../../schema/saleor-3.23.graphql)) and the hand-written 323-line `MOCK_SCHEMA_SDL` ([server.ts](../../src/mock/server.ts) lines 5-327) are never automatically verified for type/enum alignment (`R-07`).
- **Backlog authority vs satellite docs:** [docs/backlog.md](../../docs/backlog.md) (v13) is maintained cleanly as canonical status, but six other documents have drifted behind it (`R-06`).

## 4. API Contract Compliance

- **Strong bidirectional diffing and ADR-010 directive hygiene:** [schema-contract.spec.ts](../../tests/contract/schema-contract.spec.ts) proves detection of field removal, incompatible return types, new non-nullable arguments, and custom domain directive removal (`@doc`, `@webhookEventsInfo`) while cleanly separating built-in GraphQL specification directives (`@specifiedBy`, `@oneOf`, `@deprecated`, `@include`, `@skip`).
- **Hardened daily upstream drift monitor:** [monitor-schema.ts](../../scripts/monitor-schema.ts) compares the official Saleor 3.23 SDL (or optional explicit introspection) against the committed baseline, bounds download size to 10 MiB and timeout to 15 s, hashes both schemas, and never mutates the baseline.
- **Contract blind spots remain:** Bare `--endpoint` without a URL argument silently falls back to offline exit `0` in [check-schema-contract.ts](../../scripts/check-schema-contract.ts) (`R-03`), `CriticalityLevel.Dangerous` changes are lumped into `nonBreaking` (`R-03`), unchecked JSON casts exist at introspection and health-check boundaries (`SGR-MAINT-04`), and Phase-1 operations lack automated schema validation (`R-03`).
- **Offline `check:schema` is a parse check, not a diff gate:** Running `npm run check:schema` diffs `baseline` against `baseline` ([check-schema-contract.ts](../../scripts/check-schema-contract.ts) line 188), confirming SDL parseability rather than drift detection (`SGR-MAINT-05`).

## 5. Screenplay Parity

- **Consistent Task and Question structure across all four journeys:** All 14 Tasks extend `@serenity-js/core` `Task` with strongly typed `performAs(actor: Actor)` signatures guarded by compile-time `@ts-expect-error` assertions in [screenplay-boundaries.ts](../../tests/types/screenplay-boundaries.ts).
- **Asymmetric error and auth hygiene across Phase 1 vs Phase 2:** Checkout/fulfilment tasks share `CheckoutNotes` and `requireOperationPayload`; `Authenticate` clears stale tokens before login, whereas `RefreshToken` does not clear stale tokens before refresh (`R-07`); and `FulfillOrder` introduces defensive fallbacks (hardcoded warehouse ID, synthetic `'FULFILLED'` record) that break fail-fast parity with the rest of the suite (`R-02`).
- **Split assertion style breaks Serenity living-doc richness:** `Given`/`When` steps emit nested Serenity Task activities, while `Then` steps call `node:assert` directly rather than `Ensure.that(...)` from `@serenity-js/assertions`, leaving `Then` assertions absent from Serenity activity trees (`R-08`).
- **Dormant actor factory diverges from live hook setup:** [prepareScenarioActors.ts](../../src/screenplay/actors/prepareScenarioActors.ts) prepares `Guest`, `Customer`, `Admin`, and `Staff` cleanly, while the unused [actors/index.ts](../../src/screenplay/actors/index.ts) remains exported with a crashing `getActor()` helper (`R-08`).

## 6. Batch File Design

- **N/A for Windows `.bat`/`.ps1` batch files - repo uses cross-platform Node scripts in `package.json` and `scripts/`.** Evaluating those Node script wrappers instead:
- **Clean cross-platform report lifecycle wrappers:** [clean-reports.mjs](../../scripts/clean-reports.mjs) and [run-cucumber.mjs](../../scripts/run-cucumber.mjs) validate path containment (`target/site/serenity`), preserve Cucumber exit codes, and work identically on Windows PowerShell and Linux GitHub Actions runners.
- **Script naming vs tag-filter mismatch:** `npm run test:checkout` ([package.json](../../package.json) line 20) delegates to `node scripts/run-cucumber.mjs checkout --tags "@mutating"`, which executes both `checkout_stateful.feature` and `order_fulfilment.feature` despite [README.md](../../README.md) (line 137) claiming it runs only checkout (`R-06`).
- **Missing standalone dry-run script:** Because `cucumber.json` requires `--import tsx`, exposing an `npm run test:dry-run` wrapper would keep CLI usage consistent with `test:smoke` and `test:api` (`R-08`).

## 7. Documentation Alignment

- **Strong governance scaffolding, uneven sync cadence:** [docs/backlog.md](../../docs/backlog.md) (v13), [docs/reporting.md](../../docs/reporting.md), and the immutable logs in `docs/implementation-logs/` are disciplined and truthful about evidence limits (for example, noting untested failure-alert email receipt).
- **Direct contradictions with `docs/backlog.md`:** [docs/schema-monitoring.md](../../docs/schema-monitoring.md) (line 86) claims the withdrawn `braces` weekly watch is still active; [design-document.md](../../design-document.md) (lines 3, 17, 34, 40, 108) and [docs/live-sut-validation.md](../../docs/live-sut-validation.md) (line 15) still show delivered `SGR-P2-02` as target roadmap and claim active NFR-1 latency enforcement; and [docs/implementation-plans/_index.md](../../docs/implementation-plans/_index.md) (line 15) still lists merged PR #26 as a draft PR (`R-04`, `R-06`).
- **Stale inventories in entry-point docs:** [README.md](../../README.md) (lines 60-100, 137-138) and [docs/project-contract.md](../../docs/project-contract.md) (line 10) lag behind the Phase 2/3 codebase by omitting `Staff`, FR-5 fulfilment, `src/mock/`, `schema-monitor.yml`, and `check:smoke-safety` in the `verify` table entry (`R-06`).
- **Cross-repository note (registry drift):** Portfolio `registry.yml` (outside this repo) describes `saleor-graphql-automation` as covering `"multi-line checkout"`, whereas the delivered scenario in [checkout_stateful.feature](../../features/checkout_stateful.feature) is single-line (`design-document.md` line 17 accurately keeps multi-line checkout on the roadmap).

## 8. Logging Alignment

- **Consistent prefixed CLI logging across scripts:** Verification scripts use bracketed prefixes (`[check-smoke-safety]`, `[check-schema-contract]`, `[check-reports]`, `[monitor-schema]`, `[wait-for-sut]`, `[Cucumber Hooks]`, `[Checkout Evidence]`), making CI logs straightforward to scan.
- **Machine-readable structured output in newer Phase 3 tooling only:** [monitor-schema.ts](../../scripts/monitor-schema.ts) emits structured `report.json` + Markdown `summary.md` and [hooks.ts](../../features/support/hooks.ts) emits Serenity HTML/JSON artefacts + `ConsoleReporter`, whereas `check-schema-contract.ts` and `check-smoke-safety.ts` emit console text only.
- **Diagnostic suppression in live hook probe:** [hooks.ts](../../features/support/hooks.ts) (lines 56-58) catches and discards the live readiness fetch error before throwing a generic `unavailable or unhealthy` message, hindering triage of TLS/DNS vs HTTP/JSON failures (`R-04`).
- **Safe secret hygiene in logs:** [monitor-schema.ts](../../scripts/monitor-schema.ts) (lines 38-40, 123-128) explicitly rejects URLs containing credentials/query parameters and omits raw server error bodies from reports, and [Authenticate.ts](../../src/screenplay/tasks/Authenticate.ts) (line 35) logs only the email address (never the password) in Serenity step descriptions.

## 9. Test Coverage Metrics

- **Tracked repository footprint (commit `da033db`):** 115 tracked files total, comprising 54 TypeScript files (5,931 lines), 2 `.mjs` scripts, 4 `.feature` files (9 scenarios, 49 steps), 1 baseline GraphQL schema (30,978 lines, 1,482 types, 1,075,551 bytes), 1 Docker Compose stack, and 2 GitHub Actions workflows.
- **Deterministic test inventory (verified green via `npm run verify` on 2026-12-13):**
  - Typecheck: `tsc --noEmit` (0 errors, including compile-time negative assertions in [screenplay-boundaries.ts](../../tests/types/screenplay-boundaries.ts)).
  - Unit tests (`npm run test:unit`): **56/56 passing across 14 suites** (`call-graphql`: 11, `graphql-errors`: 15, `mock-checkout`: 1, `mock-fulfilment`: 4, `reports`: 8, `scenario-state`: 5, `smoke-safety`: 12).
  - Contract tests (`npm run test:contract`): **35/35 passing across 6 suites** (`checkout-operations`: 9, `schema-contract`: 14, `schema-monitor`: 12).
  - BDD execution (`npm run test:smoke` / `npm run test:api`): **3/3 read-only `@smoke` scenarios** (11 steps, subset of `@api`) and **9/9 total `@api` scenarios** (49 steps: 3 catalogue, 4 auth, 1 checkout, 1 fulfilment).
- **Coverage asymmetries:** Unit/contract coverage is strong on infrastructure scripts (`reports`, `monitor-schema`, `graphql-errors`), whereas BDD scenario depth is narrow (1 happy-path checkout scenario, 1 happy-path fulfilment scenario, 1 negative BDD scenario across all 4 features), zero tests measure code coverage (`c8`/`--experimental-test-coverage` is not configured), and zero automated tests cover the 5 Phase-1 GraphQL documents against `schema/saleor-3.23.graphql` (`R-03`).

---

[<- Previous: Project Review](03_PROJECT_REVIEWS/PROJECT_001_SALEOR_GRAPHQL_AUTOMATION.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Recommendations ->](05_RECOMMENDATIONS.md)
