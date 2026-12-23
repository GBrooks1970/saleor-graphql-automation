---
version: 1
created: 2026-12-21T16:43Z
updated: 2026-12-23T10:48Z
project: saleor-graphql-automation
type: implementation-plan
item: SGR-MAINT-06
status: implemented
approved: "2026-12-21"
approved-by: Gary Brooks
merge-authority: owner
delivered: "2026-12-23"
delivered-by: Antigravity (merged on owner authority)
pull-request: GBrooks1970/saleor-graphql-automation#37
merge-commit: 739ecdf
language: en-GB
---

# Implementation plan: SGR-MAINT-06 - XPS-01 Tranche 2 remediation, Cucumber 13 and Serenity 3.50 alignment, fail-closed gates, functional fixes and weekly dependency audit

Read the [development workflow](../../README.md#development-workflow), [project contract](../project-contract.md), [canonical backlog](../backlog.md), [decision register](../decision-register.md), and [plan index](_index.md). This child implementation plan operates under the owner-approved portfolio umbrella plan `XPS-01 v1` (approved 2026-12-14 by Gary Brooks; Decisions D1, D2, D4 and D6 apply) and scopes only the verified residual deltas on `main` at `4771f2c` after the concurrent December merges (`SGR-MAINT-03` to `SGR-MAINT-05` in PRs #31, #33 and #34) while coordinating cleanly with open PR #35 (`p13/saleor-kanban`).

## Goal, scope, exclusions and acceptance criteria

**Goal.** Deliver one consolidated Tranche 2 maintenance PR (`SGR-MAINT-06`, closing `SGR-MAINT-02` Stage B and retiring Stage A's temporary `zod` override) for `saleor-graphql-automation` that resolves every verified remaining finding from the merged [Antigravity Gemini 4 v1 code review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z/00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) (`R-01` to `R-08`, net of PRs #31, #33 and #34), eliminates all live `npm audit` findings under `XPS-01` D4, introduces the portfolio-standard weekly scheduled dependency-audit workflow (`XPS-01` D6), hardens remaining fail-closed verdict scripts with mandatory failing negative controls, repairs verified fulfilment, mock, telemetry and auth-refresh defects, hardens CI supply-chain hygiene, and reconciles all remaining documentation and Section D backlog contradictions.

### In scope

  - **Workstream A (Theme 1, `SGR-MAINT-02` Stage B and `XPS-01` D4 / D6 - dependencies, override retirement and weekly audit):**
    - Upgrade `@cucumber/cucumber` from `^12.9.0` (`12.9.0`) to `13.3.0` (`XPS-01` D4 / `SGR-MAINT-02` Stage B), removing vulnerable `glob@13.0.6` and `minimatch@10.2.6` cleanly from the dependency graph.
    - Upgrade all installed `@serenity-js/*` packages (`core`, `cucumber`, `console-reporter`, `html-reporter`, `web`, and `assertions` if retained under Q5) to aligned `3.50.0` (per Q2(a)), retiring the Stage A override `overrides["@serenity-js/html-reporter"].zod` (`@serenity-js/html-reporter@3.50.0` natively declares `zod: "4.6.7"`) and clearing the five `@serenity-js/*` `semver` audit entries (`@serenity-js/core@3.50.0` natively declares `semver: "7.8.6"`).
    - Under Q2(a), add a parent-scoped patch override `"overrides": { "@cucumber/cucumber": { "semver": "7.8.6" } }` (same-minor patch `7.8.5 -> 7.8.6`, `engines.node: ">=10"`) to clear `GHSA-rfgr-cjwv-66j6` on `@cucumber/cucumber@13.3.0`'s exact `semver: "7.8.5"` pin, with an explicit removal trigger recorded in `docs/dependency-audit-policy.md` and `docs/backlog.md`.
    - After PR #35 merges first (per Q1(a)), add `"portfolio-kanban-generator": "1.2.1"` (zero transitive dependencies, `engines.node: ">=18"`) to `devDependencies` and update `lint:kanban` and `kanban:sync` to invoke the lockfile-pinned binary directly rather than `npx --yes` (`XPS-01` Theme 5.1).
    - Add `scripts/check-dependency-audit.ts`, `npm run audit:ci`, `docs/dependency-audit-policy.md`, and `.github/workflows/dependency-audit.yml` (Mondays 06:00 UTC, `workflow_dispatch`, path-filtered `pull_request`, read-only permissions, `concurrency`, `timeout-minutes: 10`, fail-closed JSON audit validation, and 7-day artefact retention).
  - **Workstream B (Theme 2 - verified residual fail-closed guard deltas after PRs #31, #33 and #34):**
    - `scripts/check-smoke-safety.ts` (`R-01` residual): extract a shared recursive `features/**/*.feature` walker reused by `scripts/check-reports.ts`, flip `@smoke` step classification to deny-by-default for any unmapped step, and add a runtime read-only mutation guard inside `CallGraphQL` for smoke runs using `graphql`'s `parse()`.
    - `scripts/check-schema-contract.ts` and `scripts/monitor-schema.ts` (`R-03` residual): fail closed (exit `1`) when `--endpoint` is passed without a URL value or followed by another flag, split `CriticalityLevel.Dangerous` into its own `dangerous: string[]` bucket surfaced in both CLI stdout and monitor `summary.md` / `report.json`, and run `assertValidSchema()` inside `loadBaselineSchema()`.
    - Operation contract coverage (`R-03` residual): export the five Phase-1 inline GraphQL documents (`GetShopInfo`, `GetProducts`, `TokenCreate`, `TokenRefresh`, `GetCurrentUser`) alongside the nine `CHECKOUT_OPERATIONS` in a unified registry (`ALL_GRAPHQL_OPERATIONS`, 14 documents total) and validate all 14 against `schema/saleor-3.23.graphql` in `npm run test:contract`.
    - `scripts/wait-for-sut.ts` (`SGR-MAINT-04` residual): replace the raw `res.json()` cast with `hasShopName()` from `src/support/graphql-shapes.ts`.
  - **Workstream C (Theme 3 - functional, oracle, telemetry and mock fidelity fixes for `R-02`, `R-04`, `R-07`, `R-08`):**
    - `src/screenplay/tasks/FulfillOrder.ts` (`R-02` HIGH): filter to unfulfilled lines (`line.quantity > line.quantityFulfilled`) instead of `Math.max(1, line.quantity - line.quantityFulfilled)`, remove the hardcoded Saleor warehouse ID fallback (`V2FyZWhvdXNlOjQwOGFmNzU2LTBhMGYtNDc0OS05NjhjLWQyY2I1YWQyZTA1ZA==`), require a warehouse stock entry satisfying `(quantity - quantityAllocated) >= unfulfilledQty`, remove the synthetic `'FULFILLED'` fallback record, throw if `updatedOrder.fulfillments.length === 0`, select `updatedOrder.fulfillments.at(-1)`, and fix the misleading comment.
    - `src/mock/server.ts` (`R-02` HIGH and `R-07` MEDIUM): enforce `context.authUser?.isStaff` on `order(id:)`, validate `orderLineId`, `warehouse`, remaining unfulfilled quantity and available warehouse stock in `orderFulfill` (deducting stock on fulfilment), store selected product/variant and base subtotal on `MockCheckout` so `checkoutComplete` builds accurate order lines and `checkoutDeliveryMethodUpdate` does not double-charge shipping, validate `channel` in `products`, preserve admin role on admin `tokenRefresh`, and cap loopback request body size (1 MiB).
    - `src/screenplay/abilities/CallGraphQL.ts`, `src/screenplay/errors/GraphQLOperationError.ts`, `features/support/hooks.ts`, `scripts/wait-for-sut.ts` (`R-04` MEDIUM): add a strict positive-integer environment parser (`src/support/env.ts`) rejecting `NaN`, non-numeric or `<= 0` values; wire active NFR-1 latency enforcement through `requireTransportSuccess` (under Q3(a)); classify non-object JSON payloads (`null`, primitives, arrays) as `INVALID_JSON` preserving HTTP status; check `Authorization` headers case-insensitively; replace remaining `any` in touched transport/script files with `unknown`; add `AbortSignal.timeout` and diagnostic error logging to `hooks.ts` and `AbortSignal.timeout` to `wait-for-sut.ts`.
    - `src/screenplay/tasks/RefreshToken.ts`, `features/support/SaleorWorld.ts`, `features/step_definitions/auth_steps.ts` (`R-07` MEDIUM): clear stale auth token before `tokenRefresh`, capture the pre-refresh access token on `SaleorWorld`, and assert `refreshedToken !== previousAccessToken` plus empty `TheToken.errors()`.
    - `src/screenplay/actors/index.ts`, `src/screenplay/index.ts`, step definitions and Gherkin (`R-08` LOW): remove the unused crashing `actors/index.ts` barrel (`SaleorActors` / `getActor`, verified zero callers), implement the owner's Q5 choice on `@serenity-js/assertions`, and normalise `features/order_fulfilment.feature` prose (`fulfills`/`fulfillment` -> `fulfils`/`fulfilment`) together with matching step definitions and `KNOWN_STEP_OPERATIONS`.
  - **Workstream D (Theme 4 and Section D - documentation, ADR and backlog reconciliation, coordinated with PR #35):**
    - Remove the obsolete active weekly `braces` watch paragraph from `docs/schema-monitoring.md` (line 86).
    - Reconcile stale historical merge rows in `docs/implementation-plans/_index.md` (`SGR-MAINT-02` Stage A PR #26 `10319df` and PR #21 `4660ce0`) alongside updating `SGR-MAINT-06`.
    - Update `design-document.md`, `docs/live-sut-validation.md`, `docs/reporting.md`, `docs/project-contract.md`, `docs/decision-register.md` (`ADR-002` Cucumber 13 / Serenity 3.50), and `README.md` (including Q4 `test:checkout` tag alignment and PR #35's `1.2.1` Kanban pin wording).
    - Update `docs/backlog.md` on top of PR #35's v16 template (to v17): close `SGR-MAINT-02`, record and resolve `SGR-MAINT-06`, fix section dates, and regenerate `saleor-graphql-automation_implementation-kanban_v1.html` via `npm run kanban:sync && npm run lint:kanban`.
  - **Workstream E (Theme 5 - CI supply-chain hygiene, SHA-pinned Actions, timeouts/concurrency and Windows/CLI ergonomics):**
    - Pin all GitHub Actions across `.github/workflows/ci.yml`, `.github/workflows/schema-monitor.yml`, and `.github/workflows/dependency-audit.yml` to verified 40-character commit SHAs with version comments and `persist-credentials: false`.
    - Add workflow-level `concurrency` (`cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}`, preserving `deploy-pages`'s `cancel-in-progress: false`), `timeout-minutes` (`verify`: 15, `deploy-pages`: 10), and `npm run audit:ci` in `.github/workflows/ci.yml`.
    - Add `npm run test:dry-run` (and test whether Cucumber 13 supports `loader` / document `node --import tsx` clearly for bare `cucumber-js` on Windows and Linux).
    - Add container `healthcheck:` blocks (`db`, `cache`, `api`) with `condition: service_healthy` in `docker/docker-compose.yml` while keeping exact sha256 digests and `127.0.0.1` bindings unchanged (validated via `docker compose config --quiet`).
    - Add `tests/unit/workflow-gates.spec.ts` validating workflow SHA pins, permissions, timeouts, concurrency, absence of `npx --yes`, and `check-dependency-audit.ts` fail-closed negative controls.

### Exclusions (out of scope)

  - **Already merged `SGR-MAINT-03`, `SGR-MAINT-04` and `SGR-MAINT-05` work:** Do not re-implement or revert the empty/missing/no-Feature/zero-smoke checks in `scripts/check-smoke-safety.ts`, the bad-baseline checks and ADR-011 offline parse labelling in `scripts/check-schema-contract.ts`, or `src/support/graphql-shapes.ts` (`hasShopName`, `isIntrospectionData`) merged in PRs #31 (`fa75730`), #33 (`61fc0cb`) and #34 (`42529f3`).
  - **Re-implementing PR #35 (`p13/saleor-kanban`):** PR #35's backlog reshape, Kanban board, and `check-reports.ts` board staging remain owned by PR #35; `SGR-MAINT-06` sequences on top of PR #35 (Q1(a)) rather than duplicating it.
  - **Creating a new `CHANGELOG.md`:** Empirical inspection at `main@4771f2c` confirms `saleor-graphql-automation` has no `CHANGELOG.md` (its canonical change trail is `docs/backlog.md`, `docs/implementation-logs/`, and `docs/walkthroughs/`). Adding a brand-new `CHANGELOG.md` is excluded unless explicitly requested.
  - **Major upgrades outside `XPS-01` D4:** `@graphql-inspector/core` (`4.2.2 -> 9.1.0`), `graphql` (`16.14.2 -> 17.1.0`), and `typescript` (`5.9.3 -> 7.0.2`) are clean in `npm audit` and remain out of scope for this maintenance pass.
  - **Live Docker SUT execution and `SGR-P2-02` live acceptance:** Excluded from this deterministic PR per ADR-009 unless separately authorised under Q6(b); `npm run verify` remains strictly Docker-free.
  - **Autonomous merging or cross-repository edits inside this project PR:** Owner retains sole merge authority on every PR; paired handover `v9` in `test-automation-portfolio` (`XPS-01` D2) and `portfolio-prompts/registry.yml` sync (`"multi-line checkout"` note correction and updated gate list) follow in separate support-repository PRs only after merge and exact-main CI pass.

### Acceptance criteria

  - `npm ci` succeeds cleanly on Node 24 with `npm ls --all` exiting `0` and zero unresolved peer dependency errors between `@cucumber/cucumber@13.3.0` and `@serenity-js/cucumber@3.50.0`.
  - `npm audit --package-lock-only --omit=dev` exits `0` (`0` vulnerabilities); `npm audit --package-lock-only` exits `0` (`0` vulnerabilities under Q2(a), or `0` HIGH/CRITICAL with documented moderate residue under Q2(c)); `overrides["@serenity-js/html-reporter"].zod` is removed from `package.json`.
  - `npm run audit:ci`, `npm run typecheck`, `npm run lint:kanban` (offline with zero `npx --yes`), `npm run test:dry-run`, `docker compose -f docker/docker-compose.yml config --quiet`, and full `npm run verify` all exit `0`.
  - Every mandatory failing negative control listed in Verification fails as expected when injected (and every new regression test for `R-01` to `R-04` and `R-07` fails before the fix and passes after it).
  - PR CI (`.github/workflows/ci.yml` and `.github/workflows/dependency-audit.yml` PR trigger) passes on the PR head, and after owner merge exact-main CI (`Verify` and `Publish living documentation` to GitHub Pages) passes.
  - Zero live contradictions remain between `docs/backlog.md`, `saleor-graphql-automation_implementation-kanban_v1.html`, `README.md`, `design-document.md`, `docs/decision-register.md`, `docs/schema-monitoring.md`, `docs/live-sut-validation.md`, `docs/reporting.md`, `docs/project-contract.md`, `docs/dependency-audit-policy.md`, and `docs/implementation-plans/_index.md`.

## Evidence gathered before planning

All evidence below was gathered read-only on `2026-12-21` against `saleor-graphql-automation` `main` at `4771f2c` (Windows host, Node `v24.18.0`, npm `11.16.0`, `git status --short` clean before writing this proposal). No code edits, installs, commits, branches, pushes or Docker operations were performed.

### Concurrent merges on `main` (`4771f2c`) and open PR #35

| Source | Observed state on `2026-12-21` | Consequence for `SGR-MAINT-06` |
|---|---|---|
| PRs #31 (`fa75730`), #33 (`61fc0cb`), #34 (`42529f3`) (`SGR-MAINT-03` to `05`) | Merged on `main` ahead of review PR #32 (`4771f2c`). Delivered empty/missing/no-Feature/zero-smoke checks in [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts), bad-baseline fail-closed handling and ADR-011 parse-check labelling in [check-schema-contract.ts](../../scripts/check-schema-contract.ts), and `hasShopName` / `isIntrospectionData` in [graphql-shapes.ts](../../src/support/graphql-shapes.ts) (`77` unit tests across 18 suites, `38` contract tests across 7 suites). | Do not duplicate `SGR-MAINT-03` to `05`. Scope Workstream B strictly to the verified residual Theme 2 deltas confirmed in live source below. |
| Open PR #35 (`p13/saleor-kanban`, *Reshape the backlog to the template and add the Kanban board (P-13 stage 3)*) | Sole open PR (`isDraft: false`, `mergeStateStatus: CLEAN`, CI run `50848690396` passed `2026-12-21T16:41:23Z`). Modifies `docs/backlog.md` (+288/-121 lines, v16 `risk-block` format, 19 tickets), `package.json`, `.github/workflows/ci.yml`, `README.md`, `docs/reporting.md`, `scripts/check-reports.ts`, `tests/unit/reports.spec.ts` (79 unit tests), and adds `saleor-graphql-automation_implementation-kanban_v1.html`. Uses `npx --yes portfolio-kanban-generator@1.2.1` in `package.json` while its `README.md` prose cites `1.2.0`. | Put sequencing to the owner (Q1): recommend merging PR #35 first to eliminate a 400-line backlog/workflow merge conflict, then pinning `portfolio-kanban-generator@1.2.1` in `devDependencies` (zero deps), removing `npx --yes`, aligning the README version string, and updating the v16 backlog + board in `SGR-MAINT-06`. |
| Latest handover (`session-notes/saleor-graphql-automation_session-notes_v8_20261103T2348Z.md`) | Predates PRs #26 through #34 (still describes `SGR-MAINT-02` Stage A as draft PR #26). | Refresh paired handover `v9` in portfolio root after `SGR-MAINT-06` merges (`XPS-01` D2). |
| Root file inventory | `CHANGELOG.md` does not exist on `main@4771f2c`; `docs/templates/implementation-plan.template.md` is present. | Keep existing governance layout without inventing an unauthorised `CHANGELOG.md`. |

### Live read-only dependency audit and registry compatibility (`2026-12-21`)

| Check | Live observed output | Consequence for `SGR-MAINT-06` |
|---|---|---|
| `npm audit --package-lock-only --omit=dev --json` | Exit `0`: `0` vulnerabilities across 6 production dependencies (`@graphql-inspector/core@4.2.2`, `graphql@16.14.2`, and transitive deps). | Production runtime graph is clean; weekly workflow enforces 0-tolerance on `--omit=dev`. |
| `npm audit --package-lock-only` | Exit `1`: **9 moderate severity vulnerabilities** (`0` critical, `0` high, `0` low): `glob@13.0.6` (`GHSA-3g3m-2fjr-6pw4`, `GHSA-qxr8-q827-836c`, `GHSA-c6wh-w8c3-cv3g`), `minimatch@10.2.6` (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`), and newly disclosed `semver` (`GHSA-rfgr-cjwv-66j6`, ReDoS in range parsing affecting `7.0.0 - 7.8.5`, fixed in `7.8.6`) affecting both `node_modules/semver@7.7.4` (under `@cucumber/cucumber@12.9.0`) and `node_modules/@serenity-js/core/node_modules/semver@7.8.5` (marking all 5 installed `@serenity-js/*@3.46.0` packages). | Audit drift grew from 2 moderate packages on 2026-12-13 to 9 moderate entries on 2026-12-21 because of `GHSA-rfgr-cjwv-66j6`. Both `@cucumber/cucumber` and `@serenity-js/*` upgrades are required to clear all 9 entries cleanly. |
| `npm view @cucumber/cucumber@13.3.0` | Latest `13.3.0`; `engines.node: "22 \|\| 24 \|\| >=26"`; drops `glob` and `minimatch` completely; depends on `@cucumber/gherkin@42.0.1`, `@cucumber/messages@34.2.1`, and exact `"semver": "7.8.5"`. | `13.3.0` eliminates all 5 `glob`/`minimatch` advisories and matches project `engines.node: "^22.22.2 \|\| ^24.15.0"`, but still exact-pins vulnerable `semver@7.8.5`, requiring a scoped `semver@7.8.6` patch override (Q2(a)) to reach `0` audit vulnerabilities. |
| `npm view @serenity-js/cucumber@3.46.0 / 3.49.1 / 3.50.0` | All three declare `peerDependencies["@cucumber/cucumber"]: "^7.3.2 \|\| ^8.5.0 \|\| ^9.1.0 \|\| ^10.0.0 \|\| ^11.0.0 \|\| ^12.0.0 \|\| ^13.0.0"`. Both `3.49.1` and `3.50.0` depend on `@cucumber/gherkin@42.0.1` and `@cucumber/messages@34.2.1`. | Clean peer and message-protocol compatibility with `@cucumber/cucumber@13.3.0`. |
| `npm view @serenity-js/core` & `@serenity-js/html-reporter` (`3.49.1` vs `3.50.0`) | `@serenity-js/core@3.49.1` and `3.50.0` both declare `"semver": "7.8.6"`. `@serenity-js/html-reporter@3.49.1` declares `"zod": "4.6.6"`; `3.50.0` declares `"zod": "4.6.7"`, `engines.node: "^22.22.2 \|\| ^24.15.0 \|\| ^26.0.0"`. `semver@7.8.6` declares `engines.node: ">=10"`. | Upgrading all installed `@serenity-js/*` packages to `3.50.0` (Q2(a)) satisfies the `SGR-MAINT-02` Stage A override-removal trigger (`zod` override deleted) AND clears all five `@serenity-js/*` `semver` audit entries natively. |
| `npm view portfolio-kanban-generator@1.2.1` | `version: "1.2.1"`, `engines.node: ">=18"`, zero runtime dependencies. | Safe to add directly to `devDependencies` after PR #35 merges, eliminating `npx --yes` with zero transitive footprint. |

### Verified source-level residual defects on `main` (`4771f2c`)

| Area and source location | Verified current behaviour on `4771f2c` | Consequence for `SGR-MAINT-06` |
|---|---|---|
| [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) lines 87-109, 154 | Still uses flat `fs.readdirSync(featuresDir)` (misses nested `features/**/*.feature` loaded by [cucumber.json](../../cucumber.json) lines 3, 14, 25 and [check-reports.ts](../../scripts/check-reports.ts) lines 15-25) and returns `null` (allow) for any unmapped step not matching the 5-token regex. | Extract shared recursive walker, flip smoke step guard to deny-by-default for unmapped steps, and add runtime `CallGraphQL` mutation blocking in smoke suite (`R-01`). |
| [check-schema-contract.ts](../../scripts/check-schema-contract.ts) lines 127-137, 169-184 | Still lets bare `--endpoint` (without a following URL) skip `if (isLiveRequested && liveUrl)` and exit `0` offline; still merges `CriticalityLevel.Dangerous` into `nonBreaking`. | Fail closed on bare/flag-valued `--endpoint`, split `dangerous: string[]` in `validateContract()` and [monitor-schema.ts](../../scripts/monitor-schema.ts), and add `assertValidSchema()` in `loadBaselineSchema()` (`R-03`). |
| [checkout-operations.spec.ts](../../tests/contract/checkout-operations.spec.ts) vs 5 Phase-1 Tasks | Validates only 9 checkout/fulfilment documents; `GetShopInfo`, `GetProducts`, `TokenCreate`, `TokenRefresh`, and `GetCurrentUser` remain private strings excluded from `test:contract`. | Export all 14 operations centrally and validate all 14 against `schema/saleor-3.23.graphql` (`R-03`). |
| [FulfillOrder.ts](../../src/screenplay/tasks/FulfillOrder.ts) lines 55-62, 89-93 & [server.ts](../../src/mock/server.ts) lines 575, 610-612, 624-644, 690, 773-795, 831-857 | Hardcoded warehouse ID fallback, unchecked stock counts, `Math.max(1, line.quantity - line.quantityFulfilled)` over-fulfilment, synthetic `'FULFILLED'` fallback, `[0]` index; mock omits staff auth on `order(id:)`, omits line/warehouse/stock validation in `orderFulfill`, hardcodes `'Apple Juice'` order lines, double-charges delivery updates, ignores `channel`, and strips admin role on `tokenRefresh`. | Fix all `R-02` HIGH defects (resolving `SGR-P2-02` AC #5 contradiction) and targeted `R-07` mock fidelity gaps with unit regression tests. |
| [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) lines 33, 47-48, 65, 97-103, 119, 148-161; [hooks.ts](../../features/support/hooks.ts) lines 45-59; [wait-for-sut.ts](../../scripts/wait-for-sut.ts) lines 9, 14-25 | `assertLatencyWithin` has zero non-test callers (contradicting `design-document.md` line 40 and `SGR-P2-03`); `parseInt` produces `NaN` silently disabling timeouts/SLA; HTTP 200 `null` JSON misclassifies as `NETWORK` `status: 0`; case-sensitive `Authorization` check; `hooks.ts` and `wait-for-sut.ts` lack `AbortSignal.timeout`; `wait-for-sut.ts` still casts `res.json()`. | Add strict `parsePositiveIntEnv`, wire NFR-1 latency enforcement (Q3(a)), classify non-object JSON as `INVALID_JSON`, add timeouts/logging and `hasShopName` (`R-04`). |
| [RefreshToken.ts](../../src/screenplay/tasks/RefreshToken.ts) lines 28-42; [auth_steps.ts](../../features/step_definitions/auth_steps.ts) lines 62-71 | Does not call `clearAuthToken()` before refresh; `Then` step checks only truthy token without verifying rotation or empty errors. | Clear stale token before refresh and assert `refreshedToken !== previousAccessToken` plus empty `TheToken.errors()` (`R-07`). |
| [actors/index.ts](../../src/screenplay/actors/index.ts) lines 5-25; [order_fulfilment.feature](../../features/order_fulfilment.feature) lines 12, 22, 24; [package.json](../../package.json) line 38 | `SaleorActors` and crashing `getActor()` have zero callers; `@serenity-js/assertions` has zero imports; `order_fulfilment.feature` uses US `fulfills`/`fulfillment`; `npx cucumber-js --dry-run` fails without `--import tsx`. | Remove dead `actors/index.ts`, resolve `@serenity-js/assertions` under Q5, align Gherkin to en-GB, add `npm run test:dry-run` (`R-08`). |
| Six drifted documents (`docs/schema-monitoring.md:86`, `_index.md:16,21`, `design-document.md`, `docs/live-sut-validation.md:15`, `README.md:40-41,60-100,137-138`, `docs/project-contract.md:10`) | Active `braces` watch contradiction, stale draft PR #26 / PR #21 rows, `SGR-P2-02` still listed under Target Roadmap, inaccurate `test:checkout` claim, missing `Staff`/FR-5/`src/mock/`/`schema-monitor.yml`. | Reconcile all drifted records in Workstream D alongside backlog v17 and Kanban sync (`R-06`, Section D). |
| GitHub Actions SHAs verified via `gh api` (`2026-12-21`) | `actions/checkout@v7` -> `3d3c42e5aac5ba805825da76410c181273ba90b1`; `actions/setup-node@v7` -> `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`; `actions/upload-artifact@v7` -> `cf430e030ddbb5b0abf93d22962f4752f3646cd9`; `actions/upload-pages-artifact@v5` -> `184611a949513b20f61dfa428290541c8711cfdf`; `actions/deploy-pages@v5` -> `368f82528645a54fb793d4d04e342629a3f51346`. | Pin all actions across `ci.yml`, `schema-monitor.yml`, and `dependency-audit.yml` to immutable 40-char SHAs with `# vN` comments and `persist-credentials: false` (`Theme 5`). |

## Proposed design

### Workstream A: Dependencies, Cucumber 13 / Serenity 3.50 alignment and weekly audit (`Theme 1`, `SGR-MAINT-02` Stage B, `XPS-01` D4 & D6)

  - **Manifest and lockfile (`package.json`, `package-lock.json`):**
    - Upgrade `@cucumber/cucumber` from `^12.9.0` to exact `"13.3.0"` (eliminating `glob` and `minimatch` cleanly).
    - Align all installed `@serenity-js/*` packages (`core`, `cucumber`, `console-reporter`, `html-reporter`, `web`, and `assertions` if Q5(a) is chosen) to exact `"3.50.0"` (or `"3.49.1"` if Q2(b) is chosen), removing inconsistent caret vs exact pins across the Serenity family.
    - Delete `overrides["@serenity-js/html-reporter"].zod` (`SGR-MAINT-02` Stage A removal trigger met natively by `@serenity-js/html-reporter@3.50.0` declaring `zod: "4.6.7"`).
    - Under Q2(a), add `"overrides": { "@cucumber/cucumber": { "semver": "7.8.6" } }` so `npm audit --package-lock-only` reaches `0` vulnerabilities across all severities. Document the removal trigger in `docs/dependency-audit-policy.md` and `docs/backlog.md`: delete this override once an upstream `@cucumber/cucumber` release declares `semver >= 7.8.6` natively.
    - After PR #35 merges (Q1(a)), add `"portfolio-kanban-generator": "1.2.1"` to `devDependencies` and update `lint:kanban` / `kanban:sync` to invoke `portfolio-kanban-generator` from local `node_modules/.bin` without `npx --yes`.
    - Add `"audit:ci": "npm audit --package-lock-only --omit=dev && npm audit --package-lock-only --audit-level=high"` and `"test:dry-run": "node scripts/run-cucumber.mjs default --dry-run --format summary"`.
    - Regenerate `package-lock.json` in an isolated commit on Node 24, verify `npm ci`, `npm ls --all`, `npm explain semver`, `npm explain zod`, and confirm zero `glob` / `minimatch` packages remain under `@cucumber/cucumber`.
  - **Fail-closed audit evidence validator (`scripts/check-dependency-audit.ts`):**
    - Accepts `--prod-report <path>` and `--full-report <path>` (generated by `npm audit --package-lock-only --omit=dev --json` and `npm audit --package-lock-only --json`), parses JSON strictly without `eval`, fails closed (exit `1`) if either file is missing, empty, invalid JSON, or lacks numeric `metadata.vulnerabilities` counts (`info`, `low`, `moderate`, `high`, `critical`), fails closed if `prod` has any vulnerability (`> 0`) or `full` has any `high` or `critical` vulnerability (or any `moderate` vulnerability when `--strict-all` is set), and emits a concise Markdown summary suitable for `$GITHUB_STEP_SUMMARY`.
  - **Weekly scheduled audit workflow (`.github/workflows/dependency-audit.yml`) and policy (`docs/dependency-audit-policy.md`):**
    - Triggers: `schedule` (`cron: '0 6 * * 1'`, Mondays 06:00 UTC), `workflow_dispatch`, and `pull_request` on paths `.github/workflows/dependency-audit.yml`, `package.json`, `package-lock.json`, `docs/dependency-audit-policy.md`, `scripts/check-dependency-audit.ts`.
    - Hardening: `permissions: { contents: read }`, `concurrency: { group: dependency-audit-${{ github.ref }}, cancel-in-progress: false }`, `timeout-minutes: 10`, SHA-pinned actions with `persist-credentials: false`, Node 24 with npm cache.
    - Steps: `npm ci`; capture `target/audit/audit-prod.json` and `target/audit/audit-full.json` via `--package-lock-only --ignore-scripts --json`; run `tsx scripts/check-dependency-audit.ts --prod-report target/audit/audit-prod.json --full-report target/audit/audit-full.json --summary target/audit/summary.md`; append summary to `$GITHUB_STEP_SUMMARY`; upload `target/audit/` (`if: always()`, `if-no-files-found: error`, `retention-days: 7`).
    - Policy (`docs/dependency-audit-policy.md`): defines the 0-production and HIGH/CRITICAL fail-closed gates, exception schema (advisory, package path, owner, reason, expiry, tracking link), weekly cadence, current post-upgrade audit counts, retirement of the `zod` override, and the `@cucumber/cucumber -> semver@7.8.6` override removal trigger.

### Workstream B: Verified residual Theme 2 fail-closed guard hardening

  - **Shared recursive feature discovery (`src/support/feature-files.ts`):**
    - Export `collectFeatureFiles(featuresDir: string): string[]` returning sorted POSIX-normalised relative paths for every `.feature` file recursively under `featuresDir`. Reuse this helper in both `scripts/check-smoke-safety.ts` and `scripts/check-reports.ts` so discovery parity with `cucumber.json` (`features/**/*.feature`) is structurally guaranteed.
  - **Deny-by-default smoke safety (`scripts/check-smoke-safety.ts`) and runtime mutation guard (`src/screenplay/abilities/CallGraphQL.ts`):**
    - Update `findMutatingStep()` / add `classifySmokeStep()` so for any step inside an `@smoke` scenario:
      - Matched `mutation` entry -> `Operation Violation` naming `operationName`.
      - Matched `setup`, `query`, or `assertion` entry -> allowed.
      - Unmatched step -> rejected by default (`Unmapped Step Violation`), appending a heuristic hint if mutation keywords appear.
    - Add an optional `readOnly?: boolean` flag on `CallGraphQL` (enabled by `prepareScenarioActors()` when `process.env.SERENITY_REPORT_SUITE === 'smoke'`). Before dispatching `fetch()`, parse the GraphQL document with `parse(query)` from `graphql` and throw a `GraphQLOperationError` (`DOMAIN_ERROR`) if any `OperationDefinition` has `operation === 'mutation'` or if the document is not parseable GraphQL. This turns NFR-6 into a defence-in-depth runtime control as well as a static Gherkin gate.
  - **Fail-closed schema contract and `Dangerous` criticality separation (`scripts/check-schema-contract.ts`, `scripts/monitor-schema.ts`):**
    - Argument parsing: when `args.includes('--endpoint')`, require `const candidate = args[endpointArgIndex + 1]` to be a non-empty, non-whitespace string not starting with `'--'`. If missing or invalid (so `isLiveRequested && !liveUrl`), print `FAIL-CLOSED: --endpoint requires a target GraphQL URL.` and return exit code `1`.
    - Criticality separation: extend `ContractValidationResult` with `dangerous: string[]`. Inside `validateContract()`, route `CriticalityLevel.Breaking` to `directiveSpecDifferences` or `domainBreaking` (unchanged ADR-010 rules), route `CriticalityLevel.Dangerous` to `dangerous`, and route `CriticalityLevel.NonBreaking` to `nonBreaking`. Surface `Dangerous changes` as a dedicated bullet in `check-schema-contract.ts` stdout and a dedicated `## Dangerous changes: N` section in `monitor-schema.ts` `formatMonitorSummary()` (replacing the conflated `"Other changes (includes dangerous changes)"` heading).
    - Baseline structural validity: call `assertValidSchema(schema)` inside `loadBaselineSchema()` so semantically broken SDL also fails closed.
    - Unified 14-operation contract validation: create `src/screenplay/operations/index.ts` exporting the 5 Phase-1 documents (`GET_SHOP_INFO_QUERY`, `GET_PRODUCTS_QUERY`, `TOKEN_CREATE_MUTATION`, `TOKEN_REFRESH_MUTATION`, `GET_CURRENT_USER_QUERY`), importing them into `QueryShopInfo.ts`, `BrowseCatalogue.ts`, `Authenticate.ts`, `RefreshToken.ts`, and `QueryCurrentUser.ts`, and combining them with `CHECKOUT_OPERATIONS` into `ALL_GRAPHQL_OPERATIONS` (14 documents). Validate all 14 documents in `tests/contract/checkout-operations.spec.ts` (or companion `tests/contract/graphql-operations.spec.ts` keeping existing suite green), plus a negative control proving an invalid field fails `validate()`.
    - Reuse `hasShopName()` from `src/support/graphql-shapes.ts` inside `scripts/wait-for-sut.ts` (closing the final `SGR-MAINT-04` unchecked cast).

### Workstream C: Functional, oracle, telemetry and mock fixes (`R-02`, `R-04`, `R-07`, `R-08`)

  - **Fulfilment task (`src/screenplay/tasks/FulfillOrder.ts`):**
    - Compute `unfulfilledLines = orderDetail.lines.filter((line) => line.quantity - line.quantityFulfilled > 0)`; throw an explicit error if `unfulfilledLines.length === 0`.
    - For each unfulfilled line, compute `unfulfilledQty = line.quantity - line.quantityFulfilled`. Search `line.variant?.stocks` for entries where `(s.quantity - s.quantityAllocated) >= unfulfilledQty`, preferring `'Default Warehouse'` if sufficient and otherwise taking the first sufficient warehouse. Remove the hardcoded base64 warehouse ID fallback completely; throw a clear error naming the line ID and required quantity if no warehouse holds sufficient available stock.
    - After `requireOperationPayload`, throw if `updatedOrder.fulfillments.length === 0` (removing the synthetic `{ id: '', status: 'FULFILLED', lines: [] }` fallback), and store `updatedOrder.fulfillments.at(-1)!` in `CheckoutNotes`.
  - **Embedded mock SUT (`src/mock/server.ts`):**
    - `order(id:)`: require `context.authUser?.isStaff`; if missing or non-staff, throw a GraphQL permission error (`MANAGE_ORDERS` required).
    - `orderFulfill`: validate each requested line exists on `order.lines` (else return domain error `NOT_FOUND`), validate each stock entry's `warehouse` exists on `matchingLine.variant.stocks` (else return domain error `INVALID` with `warehouse`), validate `reqQty > 0`, `reqQty <= (matchingLine.quantity - matchingLine.quantityFulfilled)`, and `reqQty <= (stock.quantity - stock.quantityAllocated)` (else return domain error `INSUFFICIENT_STOCK` with `warehouse` and `orderLines`), and update `stock.quantityAllocated` / `stock.quantity` when creating the fulfilment.
    - Checkout and auth fidelity (`R-07`): store `baseSubtotal` and selected line metadata (`productName`, `variantName`, `variantId`, `unitPrice`, `stocks`) on `MockCheckout` so `checkoutDeliveryMethodUpdate` calculates `baseSubtotal + method.price.amount` idempotently and `checkoutComplete` emits accurate order lines; check `channel === 'default-channel'` (or known mock channels) in `products` (returning empty edges / error for invalid channels); preserve admin role when `tokenRefresh` receives `mock-refresh-token-admin-*`; enforce a 1 MiB body-size ceiling on incoming mock HTTP requests returning HTTP `413`.
  - **Transport hardening and NFR-1 latency enforcement (`src/support/env.ts`, `CallGraphQL.ts`, `GraphQLOperationError.ts`, `hooks.ts`, `wait-for-sut.ts`):**
    - Create `src/support/env.ts` exporting `parsePositiveIntEnv(name: string, fallback: number): number`: when `process.env[name]` is unset or empty, return `fallback`; otherwise require `/^[1-9]\d*$/` (positive integer string) and `Number.isSafeInteger(parsed)`, throwing a clear `Error` on `NaN`, `0`, negative, decimal or non-numeric strings. Use it in `CallGraphQL`, `hooks.ts`, and `wait-for-sut.ts`.
    - In `CallGraphQL.execute()`:
      - Guard non-object JSON payloads (`typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)`) as `invalidJson = true` (`errorCategory = 'INVALID_JSON'`, preserving HTTP status).
      - Check `Authorization` case-insensitively before injecting Bearer token.
      - Populate `maxLatencyMs: this.defaultMaxLatencyMs` on `GraphQLResponse` (mirroring existing `timeoutMs`).
      - Replace `any` on `lastResponse`, `getLastResponse<T = unknown>()`, and `catch (err: unknown)` with `unknown`.
    - Under Q3(a), enforce `maxLatencyMs` inside `requireTransportSuccess()` (in `src/screenplay/errors/GraphQLOperationError.ts`) via a shared `assertResponseLatency(operation, latencyMs, maxLatencyMs)` helper also used by `CallGraphQL.assertLatencyWithin()`. Because `execute()` itself still returns the response object without throwing, direct unit tests in `tests/unit/call-graphql.spec.ts` remain green, while every one of the 14 Screenplay Tasks automatically enforces `SALEOR_GRAPHQL_MAX_LATENCY_MS` during BDD runs.
    - In `features/support/hooks.ts`: pass `signal: AbortSignal.timeout(probeTimeoutMs)` to the live readiness `fetch()` and include the caught error's message in the thrown fail-closed diagnostic.
    - In `scripts/wait-for-sut.ts`: add per-probe `AbortSignal.timeout`, strict `parsePositiveIntEnv('SUT_TIMEOUT_MS', 60000)`, and `hasShopName()`.
  - **Auth refresh hygiene (`RefreshToken.ts`, `SaleorWorld.ts`, `auth_steps.ts`):**
    - Call `ability.clearAuthToken()` before executing `TOKEN_REFRESH_MUTATION` in `RefreshToken.ts`.
    - Record `previousAccessToken?: string` on `SaleorWorld` (captured before `RefreshToken.using(token)` in `auth_steps.ts`), and assert in `Then('a refreshed JWT token should be issued')` that `token` is truthy, `token !== this.previousAccessToken`, and `(await actorCalled('Customer').answer(TheToken.errors())).length === 0`.
  - **Dead code removal, `@serenity-js/assertions` and en-GB alignment (`R-08`):**
    - Delete `src/screenplay/actors/index.ts` and remove its re-export from `src/screenplay/index.ts`.
    - Under Q5(a), migrate `Then` step definitions (`catalogue_steps.ts`, `auth_steps.ts`, `checkout_steps.ts`, `fulfilment_steps.ts`) to `actor.attemptsTo(Ensure.that(actual, expectation))` using `@serenity-js/assertions` so Serenity HTML living documentation shows nested assertion activities; if Q5(b) is selected, remove `@serenity-js/assertions` from `package.json` `devDependencies` instead.
    - Align `features/order_fulfilment.feature` lines 12, 22, 24 to en-GB (`fulfils`, `fulfilment`), updating `features/step_definitions/fulfilment_steps.ts` and `KNOWN_STEP_OPERATIONS` in `scripts/check-smoke-safety.ts` in lockstep.

### Workstream D and E: Documentation reconciliation, SHA-pinned CI and CLI ergonomics (`Theme 4`, `Theme 5`, `R-06`, `R-08`)

  - **Documentation reconciliation:**
    - `docs/schema-monitoring.md`: delete the obsolete active weekly `braces` watch claim on line 86 and replace with a concise reconciliation note referencing `SGR-MAINT-01` (`GHSA-vfj7-8cjw-p6xm` withdrawn) and `docs/dependency-audit-policy.md`.
    - `docs/decision-register.md`: amend `ADR-002` to record `Serenity/JS 3.50.x + Cucumber 13.x` (`XPS-01` D4 / `SGR-MAINT-06`).
    - `design-document.md`, `docs/live-sut-validation.md`, `docs/reporting.md`, `docs/project-contract.md`, `README.md`: update delivered Phase 2/3 statuses (`FR-5` delivered, `Staff` actor, `src/mock/`, `schema-monitor.yml`, `dependency-audit.yml`, `docs/dependency-audit-policy.md`, Serenity `3.50.0`, `test:checkout` / `test:fulfilment` / `test:mutating` per Q4, `test:dry-run`, host-aware Docker storage guidance matching `AGENTS.md`, and `1.2.1` Kanban generator pin after PR #35).
    - `docs/backlog.md` (v16 -> v17 on top of PR #35): close `SGR-MAINT-02`, add and close `SGR-MAINT-06` with empirical verification counts, update section headings, and run `npm run kanban:sync && npm run lint:kanban`.
    - `docs/implementation-plans/_index.md`: reconcile stale rows for `SGR-MAINT-02` (PR #26 `10319df` Stage A + Stage B closed by `SGR-MAINT-06`) and `Maintenance` (PR #21 `4660ce0`).
  - **CI supply-chain and Windows/CLI ergonomics:**
    - Pin all five GitHub Actions (`checkout`, `setup-node`, `upload-artifact`, `upload-pages-artifact`, `deploy-pages`) to verified 40-char SHAs across `ci.yml`, `schema-monitor.yml`, and `dependency-audit.yml` with `persist-credentials: false`.
    - Add workflow-level `concurrency` (`cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}`), job `timeout-minutes` (`15` on `verify`, `10` on `deploy-pages`), and `npm run audit:ci` in `.github/workflows/ci.yml`.
    - Verify during Cucumber 13 upgrade whether `"loader": ["tsx"]` (or `--import tsx` documentation + `npm run test:dry-run`) allows clean Windows and Linux dry-run execution without breaking `run-cucumber.mjs` Serenity reporting.
    - Add `healthcheck:` blocks (`db`, `cache`, `api`) and `condition: service_healthy` in `docker/docker-compose.yml` while leaving image digests and `127.0.0.1` bindings unchanged.

### Alternatives considered, trade-offs and risks

  - **Alternative 1 (Recommended): One consolidated Tranche 2 PR (`SGR-MAINT-06`) sequenced immediately after PR #35 merges, using logically isolated commits per workstream.**
    - *Pros:* Matches `XPS-01` D1, avoids a 400-line backlog/CI merge conflict with PR #35, eliminates PR #35's `npx --yes` in the same dependency commit, and keeps rollback atomic per commit or per PR.
    - *Cons:* Larger single PR (mitigated by strict workstream commit boundaries and full per-workstream verification evidence).
  - **Alternative 2: Split into three PRs (dependencies/audit PR, code-hardening PR, docs/CI PR).**
    - *Pros:* Smaller individual diffs.
    - *Cons:* Causes repeated `package.json`, `docs/backlog.md`, Kanban board, and GitHub Pages churn; splits closely coupled fixes (`FulfillOrder` + `server.ts` + `backlog.md`, `check-smoke-safety.ts` + `order_fulfilment.feature`).
  - **Alternative 3: Keep `@cucumber/cucumber@12.9.0` and accept moderate advisories.**
    - *Rejected:* Contradicts owner-approved `XPS-01` Decision D4 (`@cucumber/cucumber` 12 -> 13 Stage B) and leaves 9 moderate vulnerabilities open.
  - **Key risks and mitigations:**
    - *Risk 1 - `@cucumber/cucumber@13.3.0` + `@serenity-js/cucumber@3.50.0` behavioural or ESM loader shift:* Although peer ranges and `@cucumber/messages@34.2.1` / `@cucumber/gherkin@42.0.1` align cleanly, Cucumber 13 is a major bump. *Mitigation:* Isolate the dependency upgrade in its own commit, run `npm ci && npm run verify` immediately, inspect generated Serenity `smoke` and `api` HTML/JSON reports, and verify `check:reports` passes completely.
    - *Risk 2 - Scoped `semver@7.8.6` override under `@cucumber/cucumber@13.3.0`:* Low risk (`7.8.5 -> 7.8.6` is a single patch ReDoS fix with `engines.node: ">=10"`). *Mitigation:* Verify via `npm explain semver`, `npm ls --all`, `npm run verify`, and document the exact removal trigger in `docs/dependency-audit-policy.md`.
    - *Risk 3 - Active NFR-1 latency enforcement flaking on slow CI runners:* Embedded mock calls complete in <50 ms locally and in CI, well below the `2000` ms default (`SALEOR_GRAPHQL_MAX_LATENCY_MS`). *Mitigation:* Keep `SALEOR_GRAPHQL_MAX_LATENCY_MS` configurable via environment variable and test threshold enforcement deterministically with mock delays in unit tests rather than tight real-wall-clock margins in CI.
    - *Risk 4 - Enforcing staff auth on mock `order(id:)` breaking an existing test:* Checked all tests (`mock-fulfilment.spec.ts` already passes `'mock-jwt-token-admin-ey99999'` on `GET_ORDER_DETAILS_QUERY`; `fulfilment_steps.ts` authenticates `Staff` in `Background`). *Mitigation:* Run full `npm run verify` after the mock change and add explicit unauthenticated and customer-token negative tests.
    - *Risk 5 - Node 22 runtime verification remains untested on this Node 24 workstation:* *Mitigation:* Record honestly in the implementation log that CI and local checks ran on Node 24 while declared `engines.node` remains compatible with both Node 22 and Node 24 across all upgraded packages.

## Steps

All steps execute only after explicit owner approval of `SGR-MAINT-06 v1` (including answers to Q1 to Q6).

1. **Sequence PR #35 and prepare branch:** If Q1(a) is approved, wait for owner merge of PR #35 (`p13/saleor-kanban`), fast-forward local `main` to the post-PR-#35 commit, and verify `git status --short` is clean. Create branch `maint/sgr-maint-06-xps-01-tranche-2` from updated `main`.
2. **Commit approved plan and index first:** Record the owner's verbatim decision, date, identity, version, scope and merge authority in this plan (`status: approved`, `approved: "<UTC date>"`), update `docs/implementation-plans/_index.md`, and commit those two planning records alone before any dependency, code or workflow edit.
3. **Specification / ADR prerequisites:** Update `docs/decision-register.md` (`ADR-002` for Cucumber 13 and Serenity/JS 3.50) and author `docs/dependency-audit-policy.md` defining audit thresholds, weekly schedule, and override removal triggers.
4. **Workstream A - Dependency upgrades and lockfile refresh (isolated commit):**
   - Update `package.json`: `@cucumber/cucumber` -> `"13.3.0"`, all installed `@serenity-js/*` packages -> `"3.50.0"` (per Q2(a) and Q5), remove `overrides["@serenity-js/html-reporter"].zod`, add `overrides["@cucumber/cucumber"].semver: "7.8.6"` (per Q2(a)), add `"portfolio-kanban-generator": "1.2.1"` to `devDependencies` and drop `npx --yes` from `lint:kanban` / `kanban:sync` (per Q1(a)), and add `audit:ci` and `test:dry-run` scripts (plus Q4 `test:checkout` / `test:fulfilment` / `test:mutating` scripts).
   - Regenerate `package-lock.json` on Node 24, run `npm ci`, `npm ls --all`, `npm audit --package-lock-only --omit=dev`, `npm audit --package-lock-only`, and `npm run verify` to establish a clean post-upgrade baseline before code edits.
5. **Workstream B - Residual Theme 2 fail-closed gates (tests-first, then implementation):**
   - Add failing negative-control tests first in `tests/unit/smoke-safety.spec.ts` (nested subdirectory violation, unmapped smoke step), `tests/unit/call-graphql.spec.ts` (runtime smoke mutation blocked before `fetch`), `tests/contract/schema-contract.spec.ts` (bare `--endpoint`, `--endpoint --live`, `CriticalityLevel.Dangerous` separated from `nonBreaking`, semantically invalid baseline), `tests/contract/schema-monitor.spec.ts` (`Dangerous` rendered in own section), `tests/contract/checkout-operations.spec.ts` (all 14 operations + invalid-field negative control), and `tests/unit/dependency-audit.spec.ts` (missing/malformed/vulnerable audit JSON). Record pre-fix failures.
   - Implement `src/support/feature-files.ts`, `scripts/check-dependency-audit.ts`, and updates to `scripts/check-smoke-safety.ts`, `scripts/check-reports.ts`, `scripts/check-schema-contract.ts`, `scripts/monitor-schema.ts`, `scripts/wait-for-sut.ts`, `src/screenplay/operations/index.ts`, Phase-1 Task files, and `CallGraphQL.ts` runtime read-only guard. Confirm all new tests pass.
6. **Workstream C - Functional, telemetry, mock and Screenplay fixes (tests-first, then implementation):**
   - Add failing regression tests first in `tests/unit/fulfill-order.spec.ts` (insufficient stock rejection without hardcoded warehouse ID, empty `fulfillments` rejection without synthetic `'FULFILLED'`, `at(-1)` selection, already-fulfilled line skipped), `tests/unit/mock-fulfilment.spec.ts` (unauthenticated/customer `order(id:)` rejected, invalid `orderLineId`, unknown `warehouse`, insufficient stock), `tests/unit/mock-checkout.spec.ts` (real selected variant in order line, idempotent delivery method update, invalid channel, admin token refresh role), `tests/unit/call-graphql.spec.ts` (`NaN` env rejection, non-object JSON classified as `INVALID_JSON`, case-insensitive `Authorization`, NFR-1 latency failure through `requireTransportSuccess`), and `tests/unit/refresh-token.spec.ts` (stale token cleared on transport error). Record pre-fix failures.
   - Implement `src/support/env.ts` and updates to `FulfillOrder.ts`, `src/mock/server.ts`, `CallGraphQL.ts`, `GraphQLOperationError.ts`, `hooks.ts`, `wait-for-sut.ts`, `RefreshToken.ts`, `SaleorWorld.ts`, `auth_steps.ts`, remove `src/screenplay/actors/index.ts` and its export in `src/screenplay/index.ts`, apply Q4 tags (`@checkout` / `@fulfilment`), apply Q5 (`Ensure.that` migration or devDependency removal), and align `order_fulfilment.feature` / `fulfilment_steps.ts` / `KNOWN_STEP_OPERATIONS` to en-GB.
7. **Workstream E - CI workflows, Compose healthchecks and workflow-gate tests:**
   - Create `.github/workflows/dependency-audit.yml`; update `.github/workflows/ci.yml` and `.github/workflows/schema-monitor.yml` with SHA-pinned Actions, `persist-credentials: false`, `concurrency`, `timeout-minutes`, and `audit:ci`.
   - Add `healthcheck:` blocks and `condition: service_healthy` to `docker/docker-compose.yml` (preserving all sha256 digests and `127.0.0.1` ports); verify `docker compose -f docker/docker-compose.yml config --quiet`.
   - Add `tests/unit/workflow-gates.spec.ts` with mandatory failing negative controls.
8. **Workstream D - Documentation, backlog and Kanban reconciliation:**
   - Update `docs/schema-monitoring.md`, `design-document.md`, `docs/live-sut-validation.md`, `docs/reporting.md`, `docs/project-contract.md`, `README.md`, `docs/implementation-plans/_index.md` (historical PR #26 / #21 merge evidence), and `docs/backlog.md` (v16 -> v17, closing `SGR-MAINT-02` and recording `SGR-MAINT-06`).
   - Run `npm run kanban:sync` and `npm run lint:kanban` (verifying offline execution without `npx --yes`).
9. **Full verification, records and PR publication:**
   - Run every check in Verification below, record captured evidence in an immutable implementation log (`docs/implementation-logs/YYYY-MM-DD_sgr-maint-06-xps-01-tranche-2-remediation.md`) and walkthrough (`docs/walkthroughs/YYYY-MM-DD_sgr-maint-06-xps-01-tranche-2-remediation.md`), push branch and open one PR on `GBrooks1970/saleor-graphql-automation`, verify green PR CI across both `ci.yml` and `dependency-audit.yml`, and stop for explicit owner merge authority.
10. **Stop points:** Pause and propose a revised plan (`_v2.md`) if:
    - `@cucumber/cucumber@13.3.0` + `@serenity-js/cucumber@3.50.0` exhibits an incompatible Serenity event/report regression;
    - `npm audit` discloses a new HIGH/CRITICAL advisory without a compatible fix;
    - Q5(a) (`Ensure.that`) requires altering Gherkin step wording or Serenity report schema validation unexpectedly.

## Verification

### Positive checks (all must exit `0` on Node 24)

  - `npm ci` and `npm ls --all` (zero missing/invalid peer dependencies; `npm explain semver` confirms `7.8.6` everywhere; `npm explain zod` confirms native `4.6.7` with no override; `glob` and `minimatch` absent under `@cucumber/cucumber`).
  - `npm audit --package-lock-only --omit=dev` -> `0` vulnerabilities.
  - `npm audit --package-lock-only` -> `0` vulnerabilities (under Q2(a)) or `0` HIGH/CRITICAL with documented moderate residue (under Q2(c)); `npm run audit:ci` -> exit `0`.
  - `npm run lint:kanban` -> exits `0` offline via local `portfolio-kanban-generator@1.2.1` (zero `npx` fetch).
  - `npm run test:dry-run` -> exits `0` (9 scenarios, 49 steps).
  - `npm run test:checkout -- --dry-run` (under Q4(a)) -> selects strictly 1 checkout scenario (`checkout_stateful.feature`), not `order_fulfilment.feature`.
  - `npm run verify` -> exits `0`: `typecheck` (0 errors, including `tests/types/screenplay-boundaries.ts`), `test:unit` (all existing 77/79 + new unit tests passing), `check:smoke-safety` (9 scenarios, 3 `@smoke`, 0 violations), `test:contract` (all existing 38 + new contract tests across all 14 operations), `test:smoke` (3/3 passing), `test:api` (9/9 passing), and `check:reports` (`smoke=3, api=9`, Kanban board staged if PR #35 merged, landing page generated).
  - `docker compose -f docker/docker-compose.yml config --quiet` -> exits `0` (Docker-free YAML validation).
  - Hosted GitHub Actions PR CI: `.github/workflows/ci.yml` (`Verify`, including `audit:ci` and `lint:kanban`) and `.github/workflows/dependency-audit.yml` (`pull_request` trigger, uploading `target/audit/` and writing step summary) both green; after owner merge, exact-main CI and GitHub Pages deployment green.

### Mandatory failing negative controls (every control must fail / reject as designed)

1. **Nested feature directory bypass (`tests/unit/smoke-safety.spec.ts`):** Place a `@mutating` + `@smoke` scenario inside `nested/sub/bad.feature` -> `runSmokeSafetyCheck(tmpDir)` MUST return `1` (fails on unchanged `main@4771f2c`, passes after fix).
2. **Unmapped step inside `@smoke` (`tests/unit/smoke-safety.spec.ts`):** Place an `@smoke` scenario with an unmapped step `"When the user deletes an unpublished draft"` -> `runSmokeSafetyCheck(tmpDir)` MUST return `1` (`Unmapped Step Violation`).
3. **Runtime read-only mutation guard (`tests/unit/call-graphql.spec.ts`):** Invoke `CallGraphQL` with `readOnly: true` on `mutation { checkoutComplete(id: "1") { confirmationNeeded } }` -> MUST throw before `fetch()` is called (zero network calls).
4. **Bare `--endpoint` fail-closed bypass (`tests/contract/schema-contract.spec.ts`):** Call `runContractCheck(['--endpoint'])` and `runContractCheck(['--endpoint', '--live'])` -> BOTH MUST return `1` with `FAIL-CLOSED` diagnostic (fails on unchanged `main@4771f2c`, which exited `0`).
5. **`CriticalityLevel.Dangerous` separation (`tests/contract/schema-contract.spec.ts` & `schema-monitor.spec.ts`):** Diff two schemas where an enum value is added (or input default changed) -> `result.dangerous.length` MUST be `>= 1`, `result.nonBreaking.length` MUST be `0`, `result.domainBreaking.length` MUST be `0`, and `summary.md` MUST render a `## Dangerous changes: 1` section.
6. **Phase-1 operation contract negative control (`tests/contract/checkout-operations.spec.ts`):** Validate a mutated `GetShopInfo` query selecting non-existent field `shop { nonexistentField }` against `schema/saleor-3.23.graphql` -> `validate()` MUST return a non-empty error list.
7. **`FulfillOrder` and mock fulfilment negative controls (`tests/unit/fulfill-order.spec.ts` & `mock-fulfilment.spec.ts`):**
   - Feed an order whose variant has `quantity: 1, quantityAllocated: 1` (0 available stock) to `FulfillOrder` -> MUST throw (never falling back to a hardcoded warehouse ID).
   - Return `fulfillments: []` from `orderFulfill` -> `FulfillOrder` MUST throw (never fabricating `'FULFILLED'`).
   - Query mock `order(id:)` without a token and with a customer token -> MUST reject with permission error.
   - Call mock `orderFulfill` with an unknown `orderLineId`, an unknown `warehouse`, and `quantity` exceeding available stock -> EACH MUST return `order: null` and a typed domain error (`NOT_FOUND` / `INVALID` / `INSUFFICIENT_STOCK`).
8. **`CallGraphQL` env, JSON and NFR-1 latency negative controls (`tests/unit/call-graphql.spec.ts`):**
   - Set `SALEOR_GRAPHQL_TIMEOUT_MS="invalid"` or `"0"` -> MUST throw configuration error (never `NaN`).
   - Return HTTP `200` with JSON `null` -> MUST return `status: 200` and `errorCategory: 'INVALID_JSON'` (never `status: 0, NETWORK`).
   - Execute a slow operation exceeding `SALEOR_GRAPHQL_MAX_LATENCY_MS` through `requireTransportSuccess` -> MUST throw `GraphQLLatencyError`.
9. **Audit validator and workflow-gate negative controls (`tests/unit/dependency-audit.spec.ts` & `workflow-gates.spec.ts`):**
   - Feed missing file, malformed JSON, a synthetic prod vulnerability, and a synthetic HIGH dev vulnerability to `check-dependency-audit.ts` -> EACH MUST exit non-zero.
   - Feed workflow YAML with a floating `@v7` tag, `npx --yes`, missing `timeout-minutes`, or missing `permissions: contents: read` to the workflow checker -> EACH MUST fail.

## Delivery

  - **Repository:** `GBrooks1970/saleor-graphql-automation` (single consolidated PR under `XPS-01` D1, sequenced after PR #35 merges per Q1(a)).
  - **Branch:** `maint/sgr-maint-06-xps-01-tranche-2` (created from updated `origin/main`).
  - **Planned commit boundaries inside the PR:**
    1. Approved plan (`SGR-MAINT-06 v1`) and `docs/implementation-plans/_index.md` commit (before implementation).
    2. ADR-002 update and `docs/dependency-audit-policy.md`.
    3. Dependency upgrade commit (`package.json`, `package-lock.json`: `@cucumber/cucumber@13.3.0`, `@serenity-js/*@3.50.0`, `zod` override retired, `semver@7.8.6` override added, `portfolio-kanban-generator@1.2.1` pinned).
    4. Workstream B fail-closed guards (`check-smoke-safety.ts`, `check-schema-contract.ts`, `monitor-schema.ts`, `wait-for-sut.ts`, `feature-files.ts`, `operations/index.ts`, `check-dependency-audit.ts` + negative-control tests).
    5. Workstream C functional, mock, telemetry and Screenplay fixes (`FulfillOrder.ts`, `server.ts`, `CallGraphQL.ts`, `GraphQLOperationError.ts`, `env.ts`, `hooks.ts`, `RefreshToken.ts`, `SaleorWorld.ts`, step definitions, `order_fulfilment.feature`, dead `actors/index.ts` removal + tests).
    6. Workstream E CI workflows (`.github/workflows/dependency-audit.yml`, `ci.yml`, `schema-monitor.yml`), `docker/docker-compose.yml` healthchecks, and `workflow-gates.spec.ts`.
    7. Workstream D documentation reconciliation, `docs/backlog.md` v17, regenerated `saleor-graphql-automation_implementation-kanban_v1.html`, implementation log and walkthrough.
  - **Merge authority:** Owner (`Gary Brooks`) retains sole authority to merge PR #35 and the `SGR-MAINT-06` PR separately after reviewing green CI evidence.
  - **Post-merge follow-up (separate support-repository PRs after `SGR-MAINT-06` merges and exact-main CI + Pages pass):**
    - Append `Outcome` to this plan and `docs/implementation-plans/_index.md` in `saleor-graphql-automation`.
    - Author paired handover `v9` (`session-notes/saleor-graphql-automation_session-notes_v9_*.{md,html}`) and rebuild `session-notes/manifest.json` in `test-automation-portfolio` (`XPS-01` D2).
    - Sync `portfolio-prompts/registry.yml` for `saleor-graphql-automation` (correcting the `"multi-line checkout"` note to single-line checkout and adding `npm run audit:ci` and `npm run lint:kanban` to `gates`).

## Rollback

  - **Full rollback after merge:** Open a revert PR on `main` using `git revert -m 1 <merge-sha>`, run `npm ci && npm run verify`, and redeploy Pages cleanly via exact-main CI.
  - **Partial rollback (if Cucumber 13 / Serenity 3.50 causes an unexpected reporting regression):** Because the dependency upgrade is isolated in its own commit (commit 3), revert only that commit (restoring `package.json`, `package-lock.json`, and `ADR-002`) while retaining all fail-closed guard fixes, `FulfillOrder` / mock / telemetry repairs, SHA-pinned CI workflows, weekly audit workflow, and documentation reconciliations.

## Decisions put to the owner

Already authorised under `XPS-01 v1` (2026-12-14, Gary Brooks) and carried forward without re-asking: **D1** (consolidated per-repo child plan and PR, owner merges), **D2** (post-merge paired handover refresh), **D4** (`@cucumber/cucumber` 12 -> 13 Stage B), and **D6** (weekly scheduled dependency-audit workflow).

Six bounded residual choices are put to the owner alongside approval of `SGR-MAINT-06 v1`:

  - **Q1 (Sequencing with open PR #35 `p13/saleor-kanban`):** PR #35 is open, non-draft, mergeable (`CLEAN`), and passed CI (`50848690396`); it reshapes `docs/backlog.md` to v16 (`+288/-121` lines) and adds `npx --yes portfolio-kanban-generator@1.2.1` in `package.json` / `ci.yml`. Choose `(a)` merge PR #35 first, then branch `SGR-MAINT-06` on top of it, replacing `npx --yes` with lockfile-pinned `portfolio-kanban-generator@1.2.1` in `devDependencies`, updating v16 -> v17, and regenerating the board cleanly (recommended), or `(b)` execute `SGR-MAINT-06` from `4771f2c` ahead of PR #35 and rebase PR #35 later.
  - **Q2 (`@serenity-js/*` alignment and scoped `semver@7.8.6` patch override under `@cucumber/cucumber@13.3.0`):** Live `npm audit` on `2026-12-21` shows 9 moderate entries including new `semver` ReDoS `GHSA-rfgr-cjwv-66j6`; `@serenity-js/*@3.50.0` clears all 5 Serenity `semver` entries natively (`semver@7.8.6`) and retires the Stage A `zod` override (`zod@4.6.7`), while `@cucumber/cucumber@13.3.0` still exact-pins `semver@7.8.5`. Choose `(a)` align all installed `@serenity-js/*` packages to `3.50.0` AND add parent-scoped `overrides["@cucumber/cucumber"].semver: "7.8.6"` (with explicit removal trigger in `docs/dependency-audit-policy.md`) to reach `0` total audit vulnerabilities (recommended), `(b)` align `@serenity-js/*` to `3.49.1` with the same `semver@7.8.6` override, or `(c)` align `@serenity-js/*` to `3.50.0` without any `semver` override and document the 2 residual moderate `semver@7.8.5` entries under `blockAtOrAbove: high`.
  - **Q3 (NFR-1 latency enforcement, `R-04`):** Choose `(a)` wire active `maxLatencyMs` enforcement (default `2000` ms via `SALEOR_GRAPHQL_MAX_LATENCY_MS`) through `requireTransportSuccess()` sharing one helper with `CallGraphQL.assertLatencyWithin()` so `design-document.md` line 40 and `SGR-P2-03` are empirically enforced across all 14 Tasks and all BDD scenarios (recommended), or `(b)` keep `assertLatencyWithin()` opt-in and narrow `design-document.md` and `docs/backlog.md` claims to opt-in telemetry.
  - **Q4 (`npm run test:checkout` tag scope, `R-06`):** `npm run test:checkout` currently passes `--tags "@mutating"`, running both checkout and fulfilment scenarios despite `README.md` stating checkout only. Choose `(a)` tag `checkout_stateful.feature` with `@checkout` and `order_fulfilment.feature` with `@fulfilment`, narrow `test:checkout` to `@checkout`, and add `test:fulfilment` and `test:mutating` (recommended), or `(b)` keep `test:checkout` running `@mutating` and update `README.md` / `docs/live-sut-validation.md` to document all mutating journeys.
  - **Q5 (`@serenity-js/assertions` disposition, `R-08`):** `@serenity-js/assertions` is declared in `devDependencies` with zero imports while all step definitions use `node:assert`. Choose `(a)` adopt `Ensure.that` from `@serenity-js/assertions@3.50.0` in `Then` step definitions so assertions appear as nested activities in Serenity HTML living documentation (recommended), or `(b)` remove the unused direct entry from `devDependencies` and keep `node:assert`.
  - **Q6 (Live pinned-Docker acceptance for `SGR-P2-02` and Compose healthchecks, `R-02` & `R-08`):** Choose `(a)` keep `SGR-MAINT-06` strictly Docker-free per ADR-009 (validating new `docker-compose.yml` `healthcheck:` blocks via `docker compose config --quiet` only, and recording live `SGR-P2-02` acceptance explicitly as a separate authorised follow-up in `docs/backlog.md` and `docs/live-sut-validation.md`) (recommended), or `(b)` additionally authorise a separate live pinned-Docker run of checkout and fulfilment against Saleor 3.23 (after confirming host Docker storage per `AGENTS.md`).

| Decision | Options | Recommended | Owner's answer |
|---|---|---|---|
| **Q1 - PR #35 sequencing and Kanban pin** | `(a)` Merge PR #35 first, then branch `SGR-MAINT-06` and pin `portfolio-kanban-generator@1.2.1` offline; `(b)` Run `SGR-MAINT-06` ahead of PR #35 | **(a)** Merge PR #35 first | **(a)** Approved 2026-12-21 (satisfied: PR #35 and PR #36 merged on `main@d45a438`) |
| **Q2 - Serenity version & `semver@7.8.6` override** | `(a)` `@serenity-js/*@3.50.0` + scoped `@cucumber/cucumber -> semver@7.8.6` (`0` audit findings); `(b)` `3.49.1` + same override; `(c)` `3.50.0` with no override (2 moderate residual) | **(a)** `3.50.0` + scoped `semver@7.8.6` | **(a)** Approved 2026-12-21 |
| **Q3 - NFR-1 latency enforcement (`R-04`)** | `(a)` Wire active enforcement via `requireTransportSuccess()` (default 2000 ms); `(b)` Keep opt-in and amend docs | **(a)** Active enforcement | **(a)** Approved 2026-12-21 |
| **Q4 - `test:checkout` tag scope (`R-06`)** | `(a)` Add `@checkout` / `@fulfilment`, narrow `test:checkout`, add `test:fulfilment` & `test:mutating`; `(b)` Keep `@mutating` and update docs | **(a)** Separate `@checkout` / `@fulfilment` | **(a)** Approved 2026-12-21 |
| **Q5 - `@serenity-js/assertions` (`R-08`)** | `(a)` Adopt `Ensure.that` in `Then` steps; `(b)` Drop unused direct `devDependency` | **(a)** Adopt `Ensure.that` | **(a)** Approved 2026-12-21 |
| **Q6 - Live Docker acceptance for `SGR-P2-02`** | `(a)` Keep PR Docker-free (ADR-009), record live acceptance as separate follow-up; `(b)` Authorise live Docker run | **(a)** Docker-free PR + separate follow-up | **(a)** Approved 2026-12-21 |

## Owner authorisation

Approved on `2026-12-21` by owner **Gary Brooks** for exact plan version **`SGR-MAINT-06 v1`**:

> Plan approved:
> 1 - auth-separation-screenplay-poc
> 2 - bfx-ws-screenplay
> 3 - auth-separation
> 4 - saleor-graphql-automation
> 5 - orangehrm-pim-automation

  - **Scope:** Plan `SGR-MAINT-06 v1` as written, with all residual choices `Q1` to `Q6` approved as recommended option `(a)`. Prerequisite `Q1(a)` is satisfied because PR #35 (`695ee53`) and PR #36 (`d45a438`) merged onto `main` before implementation began.
  - **Branch:** `maint/sgr-maint-06-xps-01-tranche-2-remediation` cut from `main@d45a438`.
  - **Merge authority:** Owner (`Gary Brooks`) retains sole authority to merge the resulting pull request.

## Outcome

In progress on branch `maint/sgr-maint-06-xps-01-tranche-2-remediation` (cut from `main@d45a438`); awaiting PR CI confirmation and explicit owner (`Gary Brooks`) merge authority. Plan frontmatter remains `status: in-progress` and `delivered: in-progress` until post-merge exact-main CI and Pages verification complete.

  - **Commits delivered on branch (before final docs commit):** `2829fd7` (plan approval), `c5f6082` (ADR-002 + dependency audit policy), `075757d` (isolated dependency upgrade: `@cucumber/cucumber@13.3.0`, `@serenity-js/*@3.50.0`, `portfolio-kanban-generator@1.2.1`, `zod` override retired, scoped `@cucumber/cucumber -> semver@7.8.6`), `2020391` (Workstream B fail-closed guards & audit validator), `363e691` (Workstream C functional/mock/telemetry/auth-refresh/`Ensure.that`/tag/en-GB fixes), `0e52edd` (Workstream E SHA-pinned workflows, weekly `dependency-audit.yml`, Compose healthchecks, `workflow-gates.spec.ts`).
  - **Local verification (Node `v24.18.0`, npm `11.16.0`, Docker-free per `Q6(a)`):** `npm ci` + `npm ls --all` clean (`0` peer errors; `glob` and `minimatch` absent); `npm audit --package-lock-only --omit=dev` = `0`, `npm audit --package-lock-only` = `0`, `npm run audit:ci` exit `0`; `npm run lint:kanban` exit `0` offline (`20 ticket(s), 20 Done`); `npm run test:dry-run` exit `0` (`9 scenarios, 58 steps`); `npm run test:checkout -- --dry-run --format summary` (`1 scenario`); `npm run test:fulfilment -- --dry-run --format summary` (`1 scenario`); `npm run test:mutating -- --dry-run --format summary` (`2 scenarios`); `npm run verify` exit `0` (`typecheck` 0 errors, `111/111` unit across 23 suites, `check:smoke-safety` 9 scenarios / 3 `@smoke` / 0 violations, `50/50` contract across 7 suites / 14 operations, `3/3` smoke, `9/9` API, `check:reports` green); `docker compose -f docker/docker-compose.yml config --quiet` exit `0`.
  - **Mandatory negative controls (NC-1 to NC-9):** all 9 verified (pre-fix failures and post-fix passes recorded in [implementation log](../implementation-logs/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md)).
  - **Records:** [implementation log](../implementation-logs/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md), [walkthrough](../walkthroughs/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md), `docs/backlog.md` v17, regenerated `saleor-graphql-automation_implementation-kanban_v1.html`.
  - **Honest limitations:** Node 22 runtime was not executed on this Node 24 workstation (Risk 5); separate live pinned-Docker acceptance for `SGR-P2-02` remains tracked as a separately authorised follow-up per ADR-009 / `Q6(a)`.
  - **Merge & exact-head `main` verification (2026-12-23):** Hosted PR CI (`50927673927` `Verify`, `50927674063` `Lockfile dependency audit`) passed 2/2. Owner authorised merge of [PR #37](https://github.com/GBrooks1970/saleor-graphql-automation/pull/37) into `main` at `739ecdf` (`2026-12-23`). Exact-head post-merge `main` `CI` run [`51292234503`](https://github.com/GBrooks1970/saleor-graphql-automation/actions/runs/51292234503) passed (including `Publish living documentation`), and live GitHub Pages (`https://gbrooks1970.github.io/saleor-graphql-automation/`) returned HTTP `200` (`1,503` bytes — `Saleor GraphQL — Living documentation`). Plan closed (`status: implemented`, `delivered: "2026-12-23"`, `20/20 Done`, project resting).
