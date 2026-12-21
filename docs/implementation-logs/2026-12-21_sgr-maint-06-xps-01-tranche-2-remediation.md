<!--
  AUDIENCE: Engineers and AI agents reviewing development session history.
  PURPOSE:  Record what was built, what was decided, what broke, and what was learned
            during a development session. Immutable once written - append only.
  LOCATION: docs/implementation-logs/YYYY-MM-DD_[topic].md
  TEMPLATE: docs/templates/implementation-log.template.md
-->

# SGR-MAINT-06: XPS-01 Tranche 2 Remediation, Cucumber 13 / Serenity 3.50 Alignment, Fail-Closed Gates, Functional Fixes and Weekly Dependency Audit - 2026-12-21

## Session Summary

Implemented the owner-approved child plan [SGR-MAINT-06 v1](../implementation-plans/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md) (approved 2026-12-21 by Gary Brooks; residual choices Q1 to Q6 all approved as recommended option `(a)`; merge authority strictly `owner`) on branch `maint/sgr-maint-06-xps-01-tranche-2-remediation` cut from `main@d45a438` (following merged PR #35 `695ee53` and PR #36 `d45a438`). The approval record was committed first (`2829fd7`), followed by scoped commits across ADR/policy (`c5f6082`), isolated dependency/lockfile upgrades (`075757d`), Workstream B fail-closed gates (`2020391`), Workstream C functional/mock/telemetry/assertion repairs (`363e691`), Workstream E SHA-pinned CI workflows and Compose healthchecks (`0e52edd`), and Workstream D documentation/backlog v17/Kanban reconciliation. All 9 mandatory failing negative controls were verified to fail before fixes (or reject injected bad inputs) and pass after fixes, `npm audit` dropped from 9 moderate entries to `0/0`, and `npm run verify` passes cleanly on Node `v24.18.0` (Docker-free per Q6(a) and ADR-009).

---

## Objectives

1. [DONE] Record owner approval of `SGR-MAINT-06 v1` (`Q1`-`Q6` as `(a)`) and commit plan + `_index.md` first (`2829fd7`).
2. [DONE] Amend `ADR-002` and author `docs/dependency-audit-policy.md` (`c5f6082`).
3. [DONE] Workstream A (isolated dependency commit `075757d`): upgrade `@cucumber/cucumber` -> `13.3.0`, align all 6 `@serenity-js/*` packages -> `3.50.0`, retire Stage A `zod` override (native `zod@4.6.7`), add scoped `overrides["@cucumber/cucumber"].semver: "7.8.6"`, pin `"portfolio-kanban-generator": "1.2.1"` in `devDependencies` removing `npx --yes`, add `audit:ci` and `test:dry-run`.
4. [DONE] Workstream B (`2020391`): recursive `src/support/feature-files.ts`, deny-by-default `@smoke` step classification + runtime `CallGraphQL` GraphQL AST mutation guard, fail-closed bare/flag `--endpoint` + `CriticalityLevel.Dangerous` separation + `assertValidSchema()` in `loadBaselineSchema()`, centralised 14-operation contract validation (`src/screenplay/operations/index.ts`), `hasShopName()` in `wait-for-sut.ts`, and `scripts/check-dependency-audit.ts`.
5. [DONE] Workstream C (`363e691`): repair `FulfillOrder.ts`, harden `src/mock/server.ts`, add `src/support/env.ts` (`parsePositiveIntEnv`), wire active NFR-1 latency enforcement in `requireTransportSuccess()` (`Q3(a)`), classify non-object JSON as `INVALID_JSON`, check `Authorization` case-insensitively, add `AbortSignal.timeout` + diagnostics in `hooks.ts`/`wait-for-sut.ts`, clear stale tokens before `RefreshToken` with rotation + zero-error checks, delete dead `src/screenplay/actors/index.ts`, adopt `Ensure.that` in `Then` steps (`Q5(a)`), add `@checkout`/`@fulfilment` tags (`Q4(a)`), and align `order_fulfilment.feature` to en-GB.
6. [DONE] Workstream E (`0e52edd`): SHA-pin all 5 Actions across `ci.yml`, `schema-monitor.yml`, and new weekly `dependency-audit.yml` with `persist-credentials: false`, add `concurrency`, job `timeout-minutes`, and `audit:ci` to `ci.yml`, add Compose `healthcheck:` blocks validated via `docker compose config --quiet`, and add `tests/unit/workflow-gates.spec.ts`.
7. [DONE] Workstream D: reconcile `docs/schema-monitoring.md`, `docs/implementation-plans/_index.md` (PR #26 `10319df` and PR #21 `4660ce0`), `design-document.md`, `docs/live-sut-validation.md`, `docs/reporting.md`, `docs/project-contract.md`, `README.md`, `docs/backlog.md` (v16 -> v17), regenerate `saleor-graphql-automation_implementation-kanban_v1.html` offline, and record implementation log, walkthrough and plan Outcome.

---

## Test Results

### Must-fail evidence before fixes

| Negative Control | Test Suite | Pre-fix Result | Observed Pre-fix Failure |
|---|---|---|---|
| NC-1 (nested feature bypass) | `tests/unit/smoke-safety.spec.ts` | FAIL (`0 !== 1`) | Flat `readdirSync` ignored `nested/sub/bad.feature` |
| NC-2 (unmapped `@smoke` step) | `tests/unit/smoke-safety.spec.ts` | FAIL (`0 !== 1`) | Unmapped destructive step returned `null` (allowed) |
| NC-3 (runtime smoke mutation guard) | `tests/unit/call-graphql.spec.ts` | Verified post-impl negative control | `CallGraphQL` previously had no `readOnly` guard; fixed guard blocks mutation and invalid GraphQL before `fetch()` (`fetchCalled === false`) |
| NC-4 (bare `--endpoint` & `--endpoint --live`) | `tests/contract/schema-contract.spec.ts` | FAIL (`0 !== 1` on bare `--endpoint`; `--live` treated as URL) | Bare `--endpoint` fell back offline and exited `0` |
| NC-5 (`Dangerous` separation) | `tests/contract/schema-contract.spec.ts` & `schema-monitor.spec.ts` | FAIL (2 tests) | `result.dangerous` was `undefined`; dangerous enum addition conflated into `nonBreaking` |
| NC-6 (Phase-1 op contract negative control) | `tests/contract/checkout-operations.spec.ts` | Verified post-impl negative control | Mutating `GetShopInfo` with `nonexistentField` produces GraphQL validation error |
| NC-7a (`FulfillOrder` hardening) | `tests/unit/fulfill-order.spec.ts` | FAIL (4/4 new tests failed) | Used hardcoded warehouse ID, fabricated `'FULFILLED'`, sent already-fulfilled lines, selected `[0]` |
| NC-7b (`mock/server.ts` fulfilment & checkout) | `tests/unit/mock-fulfilment.spec.ts` & `mock-checkout.spec.ts` | FAIL (5/5 new tests failed) | `order(id:)` allowed unauthenticated/customer reads; `orderFulfill` accepted bad line/warehouse/stock; hardcoded `'Apple Juice'`; double-charged delivery; ignored `channel`; stripped admin role on refresh; accepted >1 MiB body (`200 !== 413`) |
| NC-8 (`CallGraphQL` env, JSON, case-insensitive auth, NFR-1 latency) | `tests/unit/call-graphql.spec.ts` & `refresh-token.spec.ts` | FAIL (5/5 new tests failed) | Accepted `'invalid'`/`'0'` env vars as `NaN`/0; HTTP 200 `null` JSON returned `status: 0, NETWORK`; duplicate `Authorization` injected; `requireTransportSuccess` did not enforce `maxLatencyMs`; `RefreshToken` sent stale Bearer header and left stale token on network failure |
| NC-9 (audit validator & workflow gates) | `tests/unit/dependency-audit.spec.ts` & `workflow-gates.spec.ts` | FAIL (2/2 live workflow checks failed pre-hardening; 5/5 synthetic workflow & 6/6 audit negative controls reject bad inputs) | Unhardened workflows lacked `dependency-audit.yml`, SHA pins, `persist-credentials: false`, `timeout-minutes`, `concurrency`, and `audit:ci` |

### Final verification results (Node `v24.18.0`, npm `11.16.0`, Docker-free)

| Check / Suite | Before (`main@d45a438`) | After (`SGR-MAINT-06`) | Status |
|---|---|---|---|
| `npm ci` + `npm ls --all` | 187 pkgs | 163 pkgs (0 missing/invalid peer deps; `glob` and `minimatch` absent) | PASS |
| `npm audit --package-lock-only --omit=dev` | 0 | 0 | PASS |
| `npm audit --package-lock-only` | 9 moderate (`glob`, `minimatch`, `semver`) | 0 (all severities) | PASS |
| `npm run audit:ci` | n/a | exit 0 (`0` prod, `0` high/critical full) | PASS |
| `scripts/check-dependency-audit.ts --strict-all` | n/a | exit 0 (`prod=0, full=0`) | PASS |
| `npm run typecheck` | 0 errors | 0 errors (incl. `tests/types/screenplay-boundaries.ts`) | PASS |
| `npm run test:unit` | 79/79 (18 suites) | **111/111 (23 suites)** | PASS |
| `npm run check:smoke-safety` | 9 scenarios (3 `@smoke`), flat scan | 9 scenarios (3 `@smoke`), 0 violations (recursive, deny-by-default) | PASS |
| `npm run test:contract` | 38/38 (7 suites, 9 ops) | **50/50 (7 suites, all 14 ops)** | PASS |
| `npm run test:smoke` | 3/3 | 3/3 (runtime read-only AST guard active) | PASS |
| `npm run test:api` | 9/9 | 9/9 (active NFR-1 latency enforcement + `Ensure.that`) | PASS |
| `npm run check:reports` | smoke=3, api=9; Kanban staged | smoke=3, api=9; Kanban staged (20 Done); landing page generated | PASS |
| `npm run lint:kanban` (offline) | via `npx --yes` (19 tickets) | exit 0 offline via `portfolio-kanban-generator@1.2.1` (20 tickets, 20 Done) | PASS |
| `npm run test:dry-run` | n/a | exit 0 (9 scenarios, 58 steps) | PASS |
| `npm run test:checkout -- --dry-run --format summary` | ran 2 scenarios (`@mutating`) | exit 0 (**1 scenario**, 10 steps: `checkout_stateful.feature` only) | PASS |
| `npm run test:fulfilment -- --dry-run --format summary` | n/a | exit 0 (**1 scenario**, 16 steps: `order_fulfilment.feature` only) | PASS |
| `npm run test:mutating -- --dry-run --format summary` | n/a | exit 0 (**2 scenarios**, 26 steps) | PASS |
| `docker compose -f docker/docker-compose.yml config --quiet` | valid (no healthchecks) | exit 0 (validated `db`, `cache`, `api` healthchecks; Docker-free) | PASS |

---

## Changes Implemented

### 1. Governance, ADR-002 and dependency audit policy (`2829fd7`, `c5f6082`)
- `docs/implementation-plans/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md` and `docs/implementation-plans/_index.md` - recorded verbatim owner approval of `SGR-MAINT-06 v1` (`Q1`-`Q6` as `(a)`).
- `docs/decision-register.md` - amended `ADR-002` for Serenity/JS 3.50.x + Cucumber 13.x.
- `docs/dependency-audit-policy.md` - authored audit threshold policy, weekly cadence, exception schema, `zod` override retirement, and `@cucumber/cucumber -> semver@7.8.6` removal trigger.

### 2. Workstream A: Isolated dependency upgrade (`075757d`)
- `package.json`, `package-lock.json` - upgraded `@cucumber/cucumber` to `13.3.0`, aligned all six `@serenity-js/*` packages to `3.50.0`, deleted `overrides["@serenity-js/html-reporter"].zod`, added `overrides["@cucumber/cucumber"].semver: "7.8.6"`, added exact `"portfolio-kanban-generator": "1.2.1"` in `devDependencies`, removed `npx --yes`, added `audit:ci` and `test:dry-run`.

### 3. Workstream B: Fail-closed gates and audit validator (`2020391`)
- `src/support/feature-files.ts`, `scripts/check-smoke-safety.ts`, `scripts/check-reports.ts` - shared recursive `collectFeatureFiles()`, deny-by-default `classifySmokeStep()` rejecting unmapped `@smoke` steps.
- `src/screenplay/abilities/CallGraphQL.ts`, `src/screenplay/actors/prepareScenarioActors.ts` - runtime GraphQL AST mutation guard (`readOnly: true` when `SERENITY_REPORT_SUITE === 'smoke'`).
- `scripts/check-schema-contract.ts`, `scripts/monitor-schema.ts` - rejected bare/flag-valued `--endpoint`, split `CriticalityLevel.Dangerous` into `dangerous: string[]` surfaced in CLI stdout and monitor `## Dangerous changes: N`, added `assertValidSchema()` in `loadBaselineSchema()`.
- `src/screenplay/operations/index.ts`, Phase-1 Tasks, `tests/contract/checkout-operations.spec.ts` - centralised and contract-validated all 14 operations against `schema/saleor-3.23.graphql`.
- `scripts/wait-for-sut.ts` - replaced unchecked JSON cast with `hasShopName()`.
- `scripts/check-dependency-audit.ts`, `tests/unit/dependency-audit.spec.ts` - fail-closed JSON audit validator with Markdown summary generation.

### 4. Workstream C: Functional, mock, telemetry and assertion fixes (`363e691`)
- `src/screenplay/tasks/FulfillOrder.ts` - filtered unfulfilled lines, verified `(quantity - quantityAllocated) >= unfulfilledQty`, removed hardcoded warehouse ID and synthetic `'FULFILLED'` fallback, selected `fulfillments.at(-1)`.
- `src/mock/server.ts` - enforced `MANAGE_ORDERS` staff auth on `order(id:)`, validated `orderLineId`/`warehouse`/available stock and deducted stock in `orderFulfill`, tracked real selected variant and `baseSubtotal` for idempotent shipping updates, validated `channel`, preserved admin role on `tokenRefresh`, capped request bodies at 1 MiB (HTTP `413`).
- `src/support/env.ts`, `CallGraphQL.ts`, `GraphQLOperationError.ts`, `hooks.ts`, `wait-for-sut.ts` - strict positive-integer env parsing, active NFR-1 latency enforcement via `requireTransportSuccess()`, non-object JSON classified as `INVALID_JSON`, case-insensitive `Authorization` detection, `AbortSignal.timeout` and diagnostic messages.
- `RefreshToken.ts`, `SaleorWorld.ts`, `auth_steps.ts` - cleared stale token before `tokenRefresh`, asserted token rotation (`!== previousAccessToken`) and zero `TheToken.errors()`.
- Deleted dead `src/screenplay/actors/index.ts` and its export in `src/screenplay/index.ts`.
- Adopted `Ensure.that` from `@serenity-js/assertions@3.50.0` across all `Then` step definitions (`Q5(a)`).
- Added `@checkout` / `@fulfilment` tags (`Q4(a)`), narrowed `test:checkout`, added `test:fulfilment` and `test:mutating`, aligned `order_fulfilment.feature` / `fulfilment_steps.ts` / `KNOWN_STEP_OPERATIONS` to en-GB.

### 5. Workstream E: Supply-chain CI hygiene and Compose healthchecks (`0e52edd`)
- `.github/workflows/ci.yml`, `.github/workflows/schema-monitor.yml`, `.github/workflows/dependency-audit.yml` - pinned all 5 Actions to verified 40-char commit SHAs with `persist-credentials: false`, added `concurrency`, job `timeout-minutes`, `npm run audit:ci`, and weekly Monday 06:00 UTC dependency audit workflow.
- `docker/docker-compose.yml` - added `healthcheck:` blocks (`db`, `cache`, `api`) and `condition: service_healthy`, preserving exact sha256 digests and `127.0.0.1` bindings.
- `tests/unit/workflow-gates.spec.ts` - added workflow supply-chain tests with negative controls.

### 6. Workstream D: Documentation, backlog v17 and Kanban reconciliation
- Reconciled `docs/schema-monitoring.md`, `docs/implementation-plans/_index.md`, `design-document.md`, `docs/live-sut-validation.md`, `docs/reporting.md`, `docs/project-contract.md`, `README.md`, `docs/backlog.md` (v16 -> v17), and regenerated `saleor-graphql-automation_implementation-kanban_v1.html` offline (`20 ticket(s), 20 Done`).

---

## Technical Decisions

| Decision | Rationale | Alternatives rejected |
|---|---|---|
| Active NFR-1 latency enforcement inside `requireTransportSuccess()` (`Q3(a)`) | Automatically enforces `SALEOR_GRAPHQL_MAX_LATENCY_MS` across all 14 Screenplay Tasks while keeping `CallGraphQL.execute()` non-throwing for transport unit tests | Leaving `assertLatencyWithin()` opt-in |
| Parent-scoped `overrides["@cucumber/cucumber"].semver: "7.8.6"` (`Q2(a)`) | Clears `GHSA-rfgr-cjwv-66j6` on Cucumber 13.3.0's exact `7.8.5` pin with a single-patch ReDoS fix (`engines.node: ">=10"`) and explicit removal trigger | Accepting 2 residual moderate audit entries |
| Pure TypeScript workflow YAML checker in `workflow-gates.spec.ts` | Avoids adding a phantom dependency on transitive `yaml` while reliably checking SHA pins, `persist-credentials: false`, `npx --yes`, permissions, concurrency, and `timeout-minutes` | Importing transitive `yaml` directly |

---

## Documentation Updates

- `docs/implementation-plans/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md` (approval + Outcome)
- `docs/implementation-plans/_index.md` (v13 -> v14, reconciling PR #26 `10319df` and PR #21 `4660ce0`)
- `docs/decision-register.md` (`ADR-002` amended)
- `docs/dependency-audit-policy.md` (new)
- `docs/schema-monitoring.md` (removed obsolete weekly `braces` watch claim; documented `Dangerous` bucket)
- `design-document.md` (v1.0 -> v1.1)
- `docs/live-sut-validation.md` (FR-5 delivered, `Q4(a)` scripts, Compose healthchecks, host-aware Docker storage)
- `docs/reporting.md` (Serenity 3.50.0, Cucumber 13.3.0, `Ensure.that`, SHA-pinned CI)
- `docs/project-contract.md` (added `audit:ci` and `lint:kanban` gates, `Staff` actor, runtime smoke guard, host-aware Docker storage)
- `README.md` (updated scripts, project tree, Windows CLI dry-run note, dependency audit section)
- `docs/backlog.md` (v16 -> v17) and `saleor-graphql-automation_implementation-kanban_v1.html` (regenerated offline)
- `docs/walkthroughs/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md` (new)

---

## Lessons Learned

- Node 22 runtime verification was not executed on this Node `v24.18.0` workstation (Risk 5 recorded honestly); all upgraded packages remain compatible with `engines.node: "^22.22.2 || ^24.15.0"` and CI runs on Node 24.
- Testing semantically invalid SDL (`type Orphan { name: String }`) vs unknown field types highlighted that `buildSchema()` catches unknown type references itself whereas missing `Query` root types require `assertValidSchema()`.
- Dry-run step count under Cucumber 13 (`npm run test:dry-run`) empirically reports `9 scenarios, 58 steps` (including Background steps across `order_fulfilment.feature`).

---

## Recommendations / Next Steps

- [ ] Owner (`Gary Brooks`): review PR CI (`ci.yml` and `dependency-audit.yml`) and decide whether to merge the `SGR-MAINT-06` PR.
- [ ] Post-merge: verify exact-main CI (`Verify` and `Publish living documentation`), then mark plan `SGR-MAINT-06` `status: implemented` / `delivered: "<date>"` and refresh paired handover `v9` + `portfolio-prompts/registry.yml` in `test-automation-portfolio`.
- [ ] Separate authorised follow-up (`Q6(a)`): execute live pinned-Docker acceptance for `SGR-P2-02` staff order fulfilment once scheduled.
- [ ] Override watch: remove `overrides["@cucumber/cucumber"].semver` once an upstream `@cucumber/cucumber` release declares `semver >= 7.8.6` natively.

---

*Session logged: 2026-12-21. Author: Antigravity subagent under owner authority (Gary Brooks).*
