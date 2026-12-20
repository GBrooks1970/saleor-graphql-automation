# Canonical Project Backlog: saleor-graphql-automation

**Current Version:** v16 (2026-12-20). Reshaped to the portfolio's shared risk-scored backlog template so the shared Kanban generator (`risk-block` dialect) can read it, under portfolio P-13 completion plan v1, stage 3 (decision D2 (a)). Every item, its ID, score and evidence is kept; the five SGR-MAINT items gain score breakdowns (owner decision, 2026-12-20). The board is `saleor-graphql-automation_implementation-kanban_v1.html`.
**Previous version:** v15 (SGR-MAINT-03 to 05 merged in #33, `61fc0cb`, on 2026-12-13; exact-main CI passed). v14 delivered them under the owner-approved [negative-controls plan](implementation-plans/2026-12-13_sgr-maint-03-05-negative-controls.md). v13 added SGR-MAINT-05 from P-15 batch 2. v12 added two unauthorised LOW candidates from portfolio reviews.
**Last Updated:** 2026-12-20
**Project:** Fourteenth Portfolio Project (P-12) — Saleor GraphQL Automation  
**Repository:** `GBrooks1970/saleor-graphql-automation`  

This backlog tracks the roadmap (SGR-P0 to SGR-P3) and maintenance (SGR-MAINT) items of the Saleor GraphQL project, ordered by priority score, highest first.

**Priority Scoring System:**
- **Score = Security Impact (0–10) + Breakage Probability (0–10) + Maintenance Burden (0–10)**
- **HIGH (20–30):** Critical — immediate action required
- **MEDIUM (10–19):** Important — schedule within current sprint cycle
- **LOW (0–9):** Desirable — schedule when capacity allows

**Status vocabulary** (template): `READY TO START`, `IN PROGRESS` and `BLOCKED` are open work; `COMPLETE` is a delivery; `RECORDED` is an accepted risk. The Kanban generator maps them to columns (COMPLETE → Done, IN PROGRESS → In Progress, READY TO START → Ready, BLOCKED → Backlog, RECORDED → Parked). After editing this file run `npm run kanban:sync` and commit the board; CI fails when the two disagree.

---

## 1. Backlog Summary Table

The roadmap scores and priorities are as originally recorded. Under the template, a resolved item's board badge follows its score band, so SGR-P2-01 (19, recorded HIGH) shows MEDIUM and SGR-P3-01 (12) and SGR-P3-02 (11), recorded LOW, show MEDIUM.

| ID | Title | Phase | Type | Status | Priority | Score |
|:---|:---|:---:|:---:|:---:|:---:|:---:|
| **SGR-P0-01** | Docker SUT Feasibility Probe (Saleor 3.23) | 0 | SPIKE | Done | HIGH | 24 |
| **SGR-P1-01** | Repository Scaffold, Governance & Registry | 1 | ENABLER | Done | HIGH | 22 |
| **SGR-P1-02** | Pinned SUT Docker Compose & HTTP Poller | 1 | INFRA | Done | HIGH | 21 |
| **SGR-P1-03** | Screenplay Core: `CallGraphQL` Ability & Actors | 1 | CORE | Done | HIGH | 21 |
| **SGR-P1-04** | FR-1: Catalogue Read BDD Journey | 1 | FEATURE | Done | HIGH | 20 |
| **SGR-P1-05** | FR-3: Authentication Lifecycle BDD Journey | 1 | FEATURE | Done | HIGH | 20 |
| **SGR-P1-06** | FR-4: Schema Contract Snapshot & Diff Gate | 1 | CONTRACT | Done | HIGH | 22 |
| **SGR-P1-07** | NFR-6: Demo-Safe Read-Only Smoke Profile | 1 | QUALITY | Done | MEDIUM | 18 |
| **SGR-P1-08** | GitHub Actions CI & `npm run verify` Gate | 1 | CI/CD | Done | HIGH | 20 |
| **SGR-P2-01** | FR-2: Stateful Checkout BDD Journey | 2 | FEATURE | Done | HIGH | 19 |
| **SGR-P2-02** | FR-5: Staff Order Fulfilment Journey | 2 | FEATURE | Done | MEDIUM | 16 |
| **SGR-P2-03** | NFR-1 & NFR-2: Latency Telemetry & Error Model | 2 | QUALITY | Done | MEDIUM | 15 |
| **SGR-P3-01** | Living Documentation & GitHub Pages | 3 | SHOWCASE | Done | LOW | 12 |
| **SGR-P3-02** | Upstream Schema Drift & Alerting Monitor | 3 | RELIABILITY | Done | LOW | 11 |
| **SGR-MAINT-01** | Reconcile the withdrawn braces advisory and obsolete watch claims | n/a | MAINT | Done | LOW | 6 |
| **SGR-MAINT-02** | Review compatible remediation for the current dependency audit findings | n/a | MAINT | In Progress | MEDIUM | 12 |
| **SGR-MAINT-03** | Fail the smoke-safety check when it finds no scenarios | n/a | MAINT | Done | LOW | 8 |
| **SGR-MAINT-04** | Check GraphQL response shapes instead of casting `response.json()` | n/a | MAINT | Done | LOW | 8 |
| **SGR-MAINT-05** | Prove the schema contract check fails on a missing or malformed baseline | n/a | MAINT | Done | MEDIUM | 11 |

SGR-MAINT scores were set on 2026-12-20, at the owner's request, from the template rubric, each kept inside the item's recorded priority band; breakdowns are in the item entries below.

---

## 2. Outstanding Risks

### HIGH Priority (Score: 20–30)

None.

### MEDIUM Priority (Score: 10–19)

#### Risk SGR-MAINT-02: Review compatible remediation for the current dependency audit findings — Score: 12

Original heading: SGR-MAINT-02: current dependency compatibility review and Stage A HIGH remediation.
**Priority Score:** Security Impact (5) + Breakage Probability (3) + Maintenance Burden (4) = **12 points**
**Status:** IN PROGRESS: Stage A delivered (HIGH findings cleared); residual MODERATE scope open.

**Problem:**
**Status: Stage A delivered (HIGH findings cleared); residual MODERATE scope open. Priority: MEDIUM.** On 1 November (reconfirmed on 3 November before Stage A), `npm audit --package-lock-only --ignore-scripts --json` exited 1 with **five affected packages: two high and three moderate; zero low/critical**:

- **HIGH (resolved in Stage A, 2026-11-03):** `zod` ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), affecting `<4.6.6`, patched in `4.6.6`) and its dependent `@serenity-js/html-reporter@3.46.0` (which pins `zod: "4.4.3"`, while upstream `@serenity-js/html-reporter@3.49.0` still pins `4.6.5`). Stage A adds the parent-scoped npm override `"@serenity-js/html-reporter": { "zod": "4.6.6" }` in `package.json`, updating only `node_modules/zod` (`4.4.3` → `4.6.6`) in `package-lock.json` while keeping all six `@serenity-js/*` packages at `3.46.0` and `@cucumber/cucumber` at `12.9.0`. Post-change `npm audit --audit-level=high --package-lock-only --ignore-scripts` exits **0** (`0 HIGH`, `0 CRITICAL`, `0 LOW`, `3 MODERATE`), and `npm run verify` passes in **39.04 s** (typecheck clean, `56/56` unit tests across 14 suites, `check:smoke-safety` 0 violations across 9 scenarios, `35/35` contract tests across 6 suites, `3/3` smoke scenarios, `9/9` API scenarios, and `check:reports` `Complete reports: smoke=3, api=9; landing page generated.`). **Override removal trigger:** remove `overrides["@serenity-js/html-reporter"].zod` once `@serenity-js/html-reporter` is upgraded to a release that declares `zod >= 4.6.6` natively.
- **MODERATE (residual open scope — Stage B decision pending):** `glob` ([GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), fixed in `14.0.2`), `minimatch` ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), fixed in `11.0.1`), and their dependent `@cucumber/cucumber@12.9.0`. Resolving this chain cleanly requires a separate Stage B migration to `@cucumber/cucumber@13.3.0` (or explicit owner risk acceptance), which remains outside Stage A.

Plan: [dependency compatibility remediation](implementation-plans/2026-11-03_sgr-maint-02-dependency-compatibility.md). Evidence and verification: [implementation log](implementation-logs/2026-11-03_sgr-maint-02-dependency-remediation.md).

**Success Criteria:**
- [x] Stage A: the HIGH `zod` chain is cleared (`0 HIGH`), delivered 2026-11-03.
- [ ] Stage B: the residual MODERATE `glob` / `minimatch` / `@cucumber/cucumber` chain is resolved through a migration to `@cucumber/cucumber@13.3.0`, or the owner records explicit risk acceptance.

### LOW Priority (Score: 0–9)

None.

### Resolved Risks

Delivered roadmap and maintenance items, highest score first within each group. Item text is kept as originally recorded.

#### Risk SGR-P0-01: Docker SUT Feasibility Probe (Saleor 3.23) — Score: 24

**Status:** COMPLETE
**Phase:** 0 · **Type:** SPIKE · **Recorded priority:** HIGH

No item detail was recorded beyond the summary row.

#### Risk SGR-P1-01: Repository Scaffold, Governance & Registry — Score: 22

**Status:** COMPLETE
**Phase:** 1 · **Type:** ENABLER · **Recorded priority:** HIGH

**Problem:**
Initialize git repository, configure `.gitignore`, `package.json`, `tsconfig.json`, register in portfolio root, author initial ADRs and project contract.

**Success Criteria:**
- [x] Repository initialized, linked to GitHub, all governance files present.

#### Risk SGR-P1-06: FR-4: Schema Contract Snapshot & Diff Gate — Score: 22

**Status:** COMPLETE
**Phase:** 1 · **Type:** CONTRACT · **Recorded priority:** HIGH

**Problem:**
Author introspection snapshot `schema/saleor-3.23.graphql` and bidirectional breaking-change diff test suite with `@graphql-inspector/core`.

**Success Criteria:**
- [x] `npm run test:contract` passes positive snapshot comparison and catches injected breaking changes.

#### Risk SGR-P1-02: Pinned SUT Docker Compose & HTTP Poller — Score: 21

**Status:** COMPLETE
**Phase:** 1 · **Type:** INFRA · **Recorded priority:** HIGH

**Problem:**
Provide reproducible local and CI container orchestration pinned to immutable digests, storing volumes on `E:\_DockerData`. Include TypeScript HTTP health check poller.

**Success Criteria:**
- [x] SUT services boot cleanly and poller returns HTTP 200 on `{ shop { name } }`.

#### Risk SGR-P1-03: Screenplay Core: `CallGraphQL` Ability & Actors — Score: 21

**Status:** COMPLETE
**Phase:** 1 · **Type:** CORE · **Recorded priority:** HIGH

**Problem:**
Implement Serenity/JS `CallGraphQL` ability supporting typed queries/mutations, header injection, JWT bearer auth, error extraction, and actor models (`Guest`, `Customer`, `Admin`).

**Success Criteria:**
- [x] Unit tests in `tests/unit/call-graphql.spec.ts` pass 100%.

#### Risk SGR-P1-04: FR-1: Catalogue Read BDD Journey — Score: 20

**Status:** COMPLETE
**Phase:** 1 · **Type:** FEATURE · **Recorded priority:** HIGH

**Problem:**
Implement Cucumber Gherkin scenarios for anonymous product browsing, channel filtering, and cursor pagination.

**Success Criteria:**
- [x] `npm run test:api` executes catalogue read scenarios green.

#### Risk SGR-P1-05: FR-3: Authentication Lifecycle BDD Journey — Score: 20

**Status:** COMPLETE
**Phase:** 1 · **Type:** FEATURE · **Recorded priority:** HIGH

**Problem:**
Implement Cucumber Gherkin scenarios for `tokenCreate`, authenticated profile queries, invalid credential rejection, and token refresh.

**Success Criteria:**
- [x] `npm run test:api` executes authentication scenarios green.

#### Risk SGR-P1-08: GitHub Actions CI & `npm run verify` Gate — Score: 20

**Status:** COMPLETE
**Phase:** 1 · **Type:** CI/CD · **Recorded priority:** HIGH

**Problem:**
Author `.github/workflows/ci.yml` and wire `npm run verify` covering typecheck, unit, contract, smoke, and API tests.

**Success Criteria:**
- [x] Local `npm run verify` exits code 0; GitHub Actions workflow passes on push to `main`.

#### Risk SGR-P2-01: FR-2: Stateful Checkout BDD Journey — Score: 19

**Status:** COMPLETE
**Phase:** 2 · **Type:** FEATURE · **Recorded priority:** HIGH

**Problem:**
Exercise the Saleor 3.23 checkout lifecycle from variant selection through shipping and billing addresses, delivery selection, modern `transactionCreate`, and `checkoutComplete` producing an order.

**Success Criteria:**
- [x] The scenario is tagged `@api @mutating` and remains excluded from the `@smoke and not @mutating` lane.
- [x] Checkout state is isolated per scenario with unique email and PSP references and shared safely between the Customer and Admin actors.
- [x] Every GraphQL document validates offline against `schema/saleor-3.23.graphql`.
- [x] The deterministic embedded SUT covers the successful lifecycle and the mandatory billing-address failure.
- [x] `npm run verify` passes in full.
- [x] A separate run against an explicitly configured, pinned Saleor Docker SUT produces a fully charged order; explicit live endpoints must fail closed rather than silently use the mock.

**Record:**
- **Evidence boundary:** `npm run verify` is the deterministic CI gate. Live acceptance additionally follows `docs/live-sut-validation.md` and records the returned order number and statuses.
- **Completion evidence:** `docs/implementation-logs/2026-09-08_sgr-p2-01-stateful-checkout.md` records the implementation and deterministic evidence; `docs/implementation-logs/2026-09-10_sgr-p2-01-live-acceptance-closure.md` records the pinned live-SUT acceptance and closure evidence.

#### Risk SGR-P1-07: NFR-6: Demo-Safe Read-Only Smoke Profile — Score: 18

**Status:** COMPLETE
**Phase:** 1 · **Type:** QUALITY · **Recorded priority:** MEDIUM

**Problem:**
Tag read-only scenarios with `@smoke` and implement safety validator script/unit test ensuring no mutating operation runs under the smoke profile.

**Success Criteria:**
- [x] `npm run test:smoke` and `npm run check:smoke-safety` pass.

#### Risk SGR-P2-02: FR-5: Staff Order Fulfilment Journey — Score: 16

**Status:** COMPLETE
**Phase:** 2 · **Type:** FEATURE · **Recorded priority:** MEDIUM

**Problem:**
Implement the staff order fulfilment journey (`features/order_fulfilment.feature`) where an authenticated staff actor locates a confirmed order, verifies unfulfilled lines, allocates warehouse stock, and issues `orderFulfill` transitioning status to `FULFILLED`.

**Success Criteria:**
- [x] The scenario is tagged `@api @mutating` and remains excluded from the smoke lane.
- [x] A staff actor locates an isolated confirmed order and inspects line and stock details.
- [x] The staff actor allocates stock and executes `orderFulfill` mutation, resulting in status `FULFILLED` and verified fulfillment records.
- [x] Screenplay Questions and Tasks are strongly typed (`OrderDetail`, `OrderLineDetail`, `FulfillmentRecord`), eliminating `any`.
- [x] Deterministic embedded SUT supports order lookup and fulfillment mutation with warehouse allocation checks.
- [x] Unit tests (`tests/unit/mock-fulfilment.spec.ts`) validate mock behavior and permissions.
- [x] Deterministic verification gate (`npm run verify`) passes 100%.

**Record:**
- **Completion evidence:** `docs/implementation-logs/2026-10-07_sgr-p2-02-staff-order-fulfilment.md` records implementation and test evidence.

#### Risk SGR-P2-03: NFR-1 & NFR-2: Latency Telemetry & Error Model — Score: 15

**Status:** COMPLETE
**Phase:** 2 · **Type:** QUALITY · **Recorded priority:** MEDIUM

**Problem:**
Add bounded GraphQL requests, latency enforcement, and typed error models across Screenplay Tasks.

**Success Criteria:**
- [x] Tests cover timeout, HTTP, invalid JSON, GraphQL, and domain failures.
- [x] Authentication state is cleared before credential rotation.
- [x] Latency thresholds are configurable.
- [x] Deterministic verification gate (`npm run verify`) passes in full.

**Record:**
- **Completion evidence:** Delivered in PR #10 (`d3ce465`).

#### Risk SGR-P3-01: Living Documentation & GitHub Pages — Score: 12

**Status:** COMPLETE
**Phase:** 3 · **Type:** SHOWCASE · **Recorded priority:** LOW

**Problem:**
Generate navigable Serenity/JS documentation from actual scenario execution and publish verified main results through GitHub Pages.

**Success Criteria:**
- [x] Separate smoke and API reports expose feature narratives, scenario outcomes and nested Screenplay activities without double-counting overlapping scenarios.
- [x] The verification gate rejects missing, partial, failed or skipped reports and builds a landing page only after complete passing results.
- [x] Failed scenario execution remains non-zero and preserves available diagnostic reports.
- [x] PR and main CI retain reports; only successful main pushes can deploy, with Pages permissions confined to the deployment job.
- [x] Pages is configured for GitHub Actions; exact-main CI and the returned hosted URL are verified after merge.

**Record:**
- **Completion evidence:** PR #19 merged as `7524176cc19921c1bbc5f9ca8959aa3aca9c2ffd`. PR CI `38906564811` and exact-main CI `38906680249` passed, including report artifacts and Pages deployment. Hosted browser checks verified the exact merge revision, API 9/9 and smoke 3/3 at https://gbrooks1970.github.io/saleor-graphql-automation/.
- **Plan and operation:** `docs/implementation-plans/2026-10-16_sgr-p3-01-living-documentation.md` and `docs/reporting.md`.

#### Risk SGR-P3-02: Upstream Schema Drift & Alerting Monitor — Score: 11

**Status:** COMPLETE
**Phase:** 3 · **Type:** RELIABILITY · **Recorded priority:** LOW

**Problem:**
Schedule upstream introspection and classify schema changes using the existing fail-closed schema contract gate.

**Success Criteria:**
- [x] Compare official upstream SDL (default) or explicit live introspection against the committed baseline using ADR-010 without offline fallback.
- [x] Report timestamp, source type/URL, revision, baseline and upstream SDL hashes, and all classified changes; preserve reports on failure.
- [x] Fail on domain breaks, missing configuration, unreachable endpoints or invalid introspection; keep other differences visible.
- [x] Schedule daily/manual execution with read-only repository permissions, bounded requests and 30-day artifacts.
- [x] Verify the selected source in a real Actions run after publication; review baseline changes through a separate PR.

**Record:**
- **Status:** Done. PR #20 merged as `c799d0710e7e70fcceb12492ce49e9020126b298`; exact-main CI `39078903688` and manual monitor run `39078905171` passed. The retained report identifies that revision and the official 3.23 SDL, with zero domain breaks and 117 other changes.
- **Update (2026-10-18):** First scheduled execution verified: [run 39107672846](https://github.com/GBrooks1970/saleor-graphql-automation/actions/runs/39107672846), event `schedule`, succeeded on `4660ce06dc2c0a234fc3f62678c1d9ff0b653665`. Created at 07:26:35 UTC (08:26:35 BST), following the daily 07:17 UTC slot. Retained JSON/Markdown reports match the run revision: official 3.23 SDL, compatible, zero domain breaks, zero directive-spec differences and 117 other changes. Notification settings were subsequently verified in the authenticated browser: GitHub and email enabled for failed workflows only, with a default notification email configured and repository subscription set to Participating. Actual failure-alert delivery remains untested; the CLI scope limitation did not prevent browser verification. The verification watch is paused after completion.
- **Plan and operation:** `docs/implementation-plans/2026-10-16_sgr-p3-02-schema-monitor.md` and `docs/schema-monitoring.md`.

#### Risk SGR-MAINT-05: Prove the schema contract check fails on a missing or malformed baseline — Score: 11

Original heading: SGR-MAINT-05: schema contract check untested with a bad baseline.
**Priority Score:** Security Impact (1) + Breakage Probability (6) + Maintenance Burden (4) = **11 points**
**Status:** COMPLETE

**Problem:**
**Status: Done 2026-12-13, merged in [PR #33](https://github.com/GBrooks1970/saleor-graphql-automation/pull/33) (`61fc0cb`). Approved 2026-12-13 (D2 (a)). Priority: MEDIUM.** A missing, empty or malformed baseline now exits 1 with a `FAIL-CLOSED` message, with a test for each; offline mode is labelled a baseline parse check, not a drift check ([ADR-011](decision-register.md)). Evidence: [implementation log](implementation-logs/2026-12-13_sgr-maint-03-05-negative-controls.md).

As found:
Source: the portfolio [verdict-script survey](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/portfolio-docs/PORTFOLIO_VERDICT_SCRIPT_NEGATIVE_CONTROLS_SURVEY_2026-12-12.md) (P-15), read at `bb883b5` and re-checked at `c6805d0`, routed under the owner-approved [batch 2 plan](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/docs/implementation-plans/2026-12-12_p15-phase1-batch2-sort-remaining-rows.md).

`scripts/check-schema-contract.ts` (`check:schema`, `check:schema:live`) is well tested on the live side: an unreachable endpoint, HTTP 503, GraphQL errors, non-JSON and an empty `__schema` all fail closed. Two paths are not:

- **A missing or malformed baseline.** No test feeds the check an absent, empty or unparseable baseline file and expects failure.
- **Offline mode.** It compares the baseline with itself, so it exits 0 whatever the schema is, and cannot detect drift. Its green says only that the baseline file parses.

Suggested: a test for each bad-baseline case, and either make offline mode compare against a second recorded schema or label its result as a parse check rather than a contract check. The unchecked `response.json()` cast in the same script is SGR-MAINT-04.

The survey's other Saleor row not raised here, `scripts/wait-for-sut.ts`, was closed by owner decision: it is a readiness wait outside `verify`, not a verdict on evidence.

#### Risk SGR-MAINT-03: Fail the smoke-safety check when it finds no scenarios — Score: 8

Original heading: SGR-MAINT-03: smoke-safety check passes with no scenarios.
**Priority Score:** Security Impact (1) + Breakage Probability (4) + Maintenance Burden (3) = **8 points**
**Status:** COMPLETE

**Problem:**
**Status: Done 2026-12-13, merged in [PR #33](https://github.com/GBrooks1970/saleor-graphql-automation/pull/33) (`61fc0cb`). Approved 2026-12-13 (D1 (a)). Priority: LOW.** The check now fails on a missing or empty features folder, a `.feature` file with no Feature, zero scenarios, or zero `@smoke` scenarios; four negative-control tests failed before the fix and pass after it. Evidence: [implementation log](implementation-logs/2026-12-13_sgr-maint-03-05-negative-controls.md).

As found:
Source: the portfolio verdict-script survey (P-15), [section 2.1](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/portfolio-docs/PORTFOLIO_VERDICT_SCRIPT_NEGATIVE_CONTROLS_SURVEY_2026-12-12.md#21-gates-found-to-pass-on-empty-or-missing-input), re-read at `main` `bb883b5`.

`scripts/check-smoke-safety.ts` (`check:smoke-safety`, part of `verify`) returns zero scenarios and no violations when `features/` is missing, and finds nothing to check when it holds no `.feature` files; either way it exits 0. So a moved or emptied features folder leaves the read-only smoke guarantee (NFR-6) "checked" without any scenario having been read. Suggested: fail when no scenarios, or no `@smoke` scenarios, are found, with a unit test that feeds an empty folder and expects failure.

#### Risk SGR-MAINT-04: Check GraphQL response shapes instead of casting `response.json()` — Score: 8

Original heading: SGR-MAINT-04: unchecked GraphQL response casts.
**Priority Score:** Security Impact (1) + Breakage Probability (4) + Maintenance Burden (3) = **8 points**
**Status:** COMPLETE

**Problem:**
**Status: Done 2026-12-13, merged in [PR #33](https://github.com/GBrooks1970/saleor-graphql-automation/pull/33) (`61fc0cb`). Approved 2026-12-13 (D3 (a)). Priority: LOW.** Two hand-written guards in `src/support/graphql-shapes.ts` replace the casts; `hooks.ts` no longer accepts a non-string or blank shop name. No new dependency. Evidence: [implementation log](implementation-logs/2026-12-13_sgr-maint-03-05-negative-controls.md).

As found:
Source: the portfolio [green-hid-the-truth report](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/portfolio-docs/PORTFOLIO_TEST_STRATEGY_GREEN_HID_THE_TRUTH_2026-11-11.md#6-known-open-gaps), section 6, found on 2026-11-11 and until now held as a note in the support repository; re-read at `main` `bb883b5`.

`features/support/hooks.ts` (line 50) casts `res.json()` to `{ data?: { shop?: { name?: string } } }`, and `scripts/check-schema-contract.ts` (line 88) casts `response.json()` to `{ data?: any; errors?: any[] }`, without checking the shape. A changed or error response would be read as if it matched. Suggested: a schema check at each boundary (for example a small runtime schema; `zod` is present only as a pinned transitive override today), with tests that feed a malformed response and expect a clear failure.

#### Risk SGR-MAINT-01: Reconcile the withdrawn braces advisory and obsolete watch claims — Score: 6

Original heading: SGR-MAINT-01: withdrawn braces advisory records.
**Priority Score:** Security Impact (2) + Breakage Probability (1) + Maintenance Burden (3) = **6 points**
**Status:** COMPLETE

**Problem:**
GitHub [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) was withdrawn at **2026-10-23T12:53:02Z** because the reported vulnerability is not practically exploitable. The official advisory was rechecked on 1 November. A fresh isolated lockfile-only audit reports no `braces` finding. This closes the specific advisory-based risk without claiming that all dependencies are healthy or that the package code changed.

The local app automation inventory on 1 November contains no braces-fix watch. Its separate one-off `Verify Saleor scheduled schema monitor` automation is PAUSED; the daily GitHub schema monitor is independent. No automation or notification setting was changed in this reconciliation.

Published and merged in [PR #24](https://github.com/GBrooks1970/saleor-graphql-automation/pull/24) (`2449d7df6420d2561444fcab3dcb1e2b3137a452`, merged `2026-11-02T18:27:41Z`). Plan: [withdrawn advisory reconciliation](implementation-plans/2026-11-01_withdrawn-braces-records.md). Evidence and verification: [implementation log](implementation-logs/2026-11-01_withdrawn-braces-records.md).

## 3. Review remediation delivery

- **TRIAGE-06:** Node 24-compatible CI actions delivered through PR #17, merge `3ae08cc71af195571dde481f3a1c562b939700eb`.
- **TRIAGE-07:** Typed Cucumber World and Screenplay boundaries delivered through PR #18, merge `4ca143309ffc74faf957d913434f91a680a94fd1`. Exact-main CI run `38898150194` succeeded on 2026-10-16.
- Portfolio worklist and historical handover reconciliation is separate from this nested repository; their older open statuses are superseded by this merge evidence.

## 4. Maintenance follow-up (2026-10-18)

This section retains the 18 October observations. The dated reconciliation in section 5 (now the SGR-MAINT entries in section 2) supersedes its dependency-risk and watch state; the delivery evidence remains historical evidence.

- Transitive dependency patch: PR #21 updates `brace-expansion` 5.0.9 to 5.0.12. Only the corresponding lockfile entry changes; the full local verification gate passed. Publication and CI evidence are available on the PR.
- Historical audit (18 October): nine high affected packages inherited the then-active `braces` 3.0.3 advisory GHSA-vfj7-8cjw-p6xm. SGR-MAINT-01 below closes that specific advisory-based risk following its withdrawal; no framework downgrade was made.
- Scheduled execution and report retention are verified by run `39107672846`; that observation follow-up is complete. Notification-settings verification is also complete: GitHub and email enabled for failed workflows only, default notification email configured, repository subscription Participating. Actual failure-alert delivery remains untested; neither settings nor a successful run proves delivery.

- **Historical update (2026-10-18):** The owner approved a weekly compatible-fix watch for `braces`. The 1 November automation inventory no longer contains that watch; do not recreate it for the withdrawn advisory. Actual failure-alert delivery remains untested.

## 5. Current maintenance status (2026-11-03, statuses current to 2026-12-13)

| ID | Item | Status | Priority |
|---|---|---|---|
| SGR-MAINT-01 | Reconcile the withdrawn braces advisory and obsolete watch claims | Done 2026-11-01; merged in PR #24 (`2449d7d`, 2026-11-02); exact-main CI passed | LOW |
| SGR-MAINT-02 | Review compatible remediation for the current dependency audit findings | Stage A HIGH remediation delivered 2026-11-03 (`0 HIGH`, `3 MODERATE` remaining); Stage B Cucumber 13 MODERATE option open for separate decision | MEDIUM |
| SGR-MAINT-03 | Fail the smoke-safety check when it finds no scenarios | Done 2026-12-13; merged in PR #33 (`61fc0cb`); exact-main CI passed | LOW |
| SGR-MAINT-04 | Check GraphQL response shapes instead of casting `response.json()` | Done 2026-12-13; merged in PR #33 (`61fc0cb`); exact-main CI passed | LOW |
| SGR-MAINT-05 | Prove the schema contract check fails on a missing or malformed baseline | Done 2026-12-13; merged in PR #33 (`61fc0cb`); exact-main CI passed | MEDIUM |

Item entries for these rows are in section 2 (SGR-MAINT-02 under MEDIUM Priority; the others under Resolved Risks).

### Open backlog summary

| Priority | Open items |
|---|---:|
| HIGH | 0 |
| MEDIUM | 1 (SGR-MAINT-02 — residual MODERATE Cucumber/glob/minimatch chain; Stage A HIGH chain delivered) |
| LOW | 0 |
| **Total outstanding** | **1** |

SGR-MAINT-03, SGR-MAINT-04 (LOW) and SGR-MAINT-05 (MEDIUM), the P-15 candidates, were approved, delivered and merged on 2026-12-13 (PR #33); none is outstanding. All 14 roadmap items and seven TRIAGE items remain delivered. Actual failure-alert delivery is an explicit evidence limitation, not an authorised implementation item; settings inspection and successful scheduled runs do not establish receipt.
