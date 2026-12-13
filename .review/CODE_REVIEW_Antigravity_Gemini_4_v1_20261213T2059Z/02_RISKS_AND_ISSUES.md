# Risks and Issues

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Project Review ->](03_PROJECT_REVIEWS/PROJECT_001_SALEOR_GRAPHQL_AUTOMATION.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)

Findings are ordered from highest to lowest priority and cross-checked against [backlog.md](../../docs/backlog.md) (v13, 2026-12-13) at commit `da033db`.

---

## R-01 - HIGH - Smoke-safety guard has silent-pass blind spots (subdirectories, empty inputs, and allow-by-default unmapped steps)

- **Risk Description/Explanation:** [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) is the automated gate backing NFR-6 (`@smoke` is guaranteed read-only). While `TRIAGE-01` fixed tag inheritance by adopting `@cucumber/gherkin` pickle compilation, three structural blind spots remain:
  1. **Non-recursive feature discovery:** `validateSmokeSafety()` scans only immediate children of `features/` using `fs.readdirSync(featuresDir)`, whereas [cucumber.json](../../cucumber.json) loads `features/**/*.feature` recursively and [check-reports.ts](../../scripts/check-reports.ts) walks subdirectories recursively. Any feature placed in a subdirectory is executed by Cucumber under `--profile smoke` while completely invisible to the safety guard.
  2. **Silent pass on missing or empty input:** If `featuresDir` does not exist, has zero `.feature` files, or has zero `@smoke` scenarios, `validateSmokeSafety()` returns `violations: []` and exits `0`.
  3. **Allow-by-default step allowlist with incomplete fallback heuristic:** `findMutatingStep()` checks a static hand-maintained regex array (`KNOWN_STEP_OPERATIONS`) and falls back to `/\b(mutation|checkout|charged?|tokenCreate|tokenRefresh)\b/i`. Any new step text not in `KNOWN_STEP_OPERATIONS` that omits those five tokens (for example, steps mentioning `fulfil`, `order`, `create`, `update`, `delete`, `cancel`, `refund`, `authenticate`, or `refresh`) silently returns `null` (safe). Separately, [authentication.feature](../../features/authentication.feature) executes `tokenCreate` and `tokenRefresh` mutations (classified as `mutation` in `KNOWN_STEP_OPERATIONS` lines 52-55) without an `@mutating` tag, relying solely on the absence of `@smoke`.
- **Evidence Outline:**
  - [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) (lines 132-143) returns empty violations for missing folders and uses non-recursive `readdirSync`.
  - [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) (lines 83-105) returns `null` when a step fails to match `KNOWN_STEP_OPERATIONS` or the five-token fallback regex.
  - [cucumber.json](../../cucumber.json) (lines 3, 14, 25) declares `"paths": ["features/**/*.feature"]`.
  - [check-reports.ts](../../scripts/check-reports.ts) (lines 15-25) uses recursive `visit(directory)` for the same `features/` tree.
  - Read-only probe against `validateSmokeSafety()` on 2026-12-13 returned `{"totalScenarios":0,"smokeScenarios":0,"violations":[]}` for (a) an empty directory, (b) a missing directory, and (c) a directory containing `nested/bad.feature` with `@mutating` on `Feature` and `@smoke` on `Scenario`.
  - **Backlog comparison:** Extends unauthorised candidate `SGR-MAINT-03` ([backlog.md](../../docs/backlog.md) lines 144, 165-170), which captures only missing/empty directories; the subdirectory discovery mismatch and allow-by-default unmapped-step blind spot are unrecorded.

```typescript
// scripts/check-smoke-safety.ts (lines 132-136)
if (!fs.existsSync(featuresDir)) {
  return { totalScenarios: 0, smokeScenarios: 0, violations: [] };
}

const featureFiles = fs.readdirSync(featuresDir).filter((f) => f.endsWith('.feature'));
```

- **Impact Analysis:** Reorganising `features/` into domain subfolders (a common scaling step), renaming a mutating step, or mispointing the features directory causes `npm run check:smoke-safety` to exit `0` without inspecting the offending scenarios, undermining the demo-safe NFR-6 guarantee in [README.md](../../README.md) (line 63).
- **Refactor Recommendation and Strategy:**
  - Share a recursive `.feature` file walker between [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) and [check-reports.ts](../../scripts/check-reports.ts).
  - Fail closed when `totalScenarios === 0` or `smokeScenarios === 0`, with unit tests for missing, empty, and nested directories.
  - Flip `findMutatingStep()` for `@smoke` scenarios to **deny-by-default** (reject any step not explicitly classified as `setup`, `query`, or `assertion`).
  - Add a runtime transport guard in [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) (active when `SERENITY_REPORT_SUITE === 'smoke'` or an explicit read-only flag is set) that parses the GraphQL document with `graphql`'s `parse()` and throws before network dispatch if any `OperationDefinition` has `operation === 'mutation'`.

---

## R-02 - HIGH - `FulfillOrder` uses a hardcoded warehouse fallback, fabricates a `FULFILLED` record on empty responses, and lacks mock stock checks

- **Risk Description/Explanation:** The staff order fulfilment task ([FulfillOrder.ts](../../src/screenplay/tasks/FulfillOrder.ts)) and its mock SUT backing ([server.ts](../../src/mock/server.ts)) contain four correctness defects:
  1. **Hardcoded Saleor warehouse Global ID fallback & unchecked stock:** Despite the inline comment `// Find warehouse with available quantity or fallback to first stock warehouse`, lines 57-60 match only `s.warehouse.name === 'Default Warehouse'` without checking whether `s.quantity - s.quantityAllocated >= unfulfilledQty`, and fall back to a hardcoded base64 warehouse ID (`'V2FyZWhvdXNlOjQwOGFmNzU2LTBhMGYtNDc0OS05NjhjLWQyY2I1YWQyZTA1ZA=='`) copied from one specific seeded database.
  2. **Over-fulfilment on already fulfilled lines:** Line 62 computes `Math.max(1, line.quantity - line.quantityFulfilled)`, requesting quantity `1` even for a line whose `quantityFulfilled === quantity` instead of filtering to unfulfilled lines.
  3. **Fabricated `'FULFILLED'` state & wrong fulfilment index:** Lines 89-93 evaluate `updatedOrder.fulfillments[0] ?? { id: '', status: 'FULFILLED', lines: [] }`. If the SUT returns an empty `fulfillments` array, the task invents a fake `'FULFILLED'` object so `TheFulfillment.latestStatus()` falsely passes; when multiple partial fulfilments exist, `[0]` reads the oldest rather than latest record.
  4. **Missing mock permission & stock validation:** In [server.ts](../../src/mock/server.ts), `order(id:)` (line 575) checks no staff authentication (unlike Saleor 3.23's `MANAGE_ORDERS` requirement), and `orderFulfill` (lines 831-857) never verifies that `reqLine.orderLineId` exists on the order, never verifies that `warehouse` exists on the variant's stocks, and never checks or deducts available warehouse stock. Furthermore, unlike `SGR-P2-01`, no live pinned-Docker acceptance evidence exists in `docs/implementation-logs/` for `SGR-P2-02`.
- **Evidence Outline:**
  - [FulfillOrder.ts](../../src/screenplay/tasks/FulfillOrder.ts) (lines 56-62, 89-93).
  - [server.ts](../../src/mock/server.ts) (lines 575, 831-857).
  - [backlog.md](../../docs/backlog.md) (line 84) and [2026-10-07_sgr-p2-02-staff-order-fulfilment.md](../../docs/implementation-logs/2026-10-07_sgr-p2-02-staff-order-fulfilment.md) (lines 14, 54).
  - **Backlog contradiction:** **Directly contradicts `docs/backlog.md` line 84 (`SGR-P2-02` AC #5 marked Done)**, which claims *"Deterministic embedded SUT supports order lookup and fulfillment mutation with warehouse allocation checks."*

```typescript
// src/screenplay/tasks/FulfillOrder.ts (lines 57-62, 89-93)
const preferredStock = line.variant?.stocks?.find((s) => s.warehouse.name === 'Default Warehouse')
  ?? line.variant?.stocks?.[0];
const warehouseId = preferredStock?.warehouse?.id
  ?? 'V2FyZWhvdXNlOjQwOGFmNzU2LTBhMGYtNDc0OS05NjhjLWQyY2I1YWQyZTA1ZA==';
const unfulfilledQty = Math.max(1, line.quantity - line.quantityFulfilled);
// ...
const fulfillmentRecord: FulfillmentRecord = updatedOrder.fulfillments[0] ?? {
  id: '',
  status: 'FULFILLED',
  lines: [],
};
```

- **Impact Analysis:** Running `order_fulfilment.feature` against any fresh Saleor database with different warehouse UUIDs or multi-warehouse stock can fail silently or send bogus warehouse IDs; a broken SUT returning zero fulfilments is partially masked by the fabricated `'FULFILLED'` fallback; and unit/BDD tests against the mock cannot catch invalid line IDs, missing staff auth on `order(id:)`, or insufficient warehouse stock.
- **Refactor Recommendation and Strategy:**
  - Remove the hardcoded warehouse ID fallback; select a stock entry satisfying `(s.quantity - s.quantityAllocated) >= unfulfilledQty` and throw a clear domain error if none exists.
  - Filter `orderDetail.lines` to those with `line.quantity > line.quantityFulfilled` before constructing `input.lines`, failing fast if none are unfulfilled.
  - Throw if `updatedOrder.fulfillments.length === 0`, and store `updatedOrder.fulfillments.at(-1)` as the latest fulfilment record.
  - Enforce `context.authUser?.isStaff` on mock `order(id:)` and validate `orderLineId`, `warehouse`, and available stock in mock `orderFulfill`, adding negative unit tests to [mock-fulfilment.spec.ts](../../tests/unit/mock-fulfilment.spec.ts).
  - Run and log pinned-Docker live acceptance for `SGR-P2-02` (see recorded question `Q-03`).

---

## R-03 - HIGH - Schema contract gate has a bare `--endpoint` fail-closed bypass, mislabels `Dangerous` changes, and omits Phase-1 operations

- **Risk Description/Explanation:** Four gaps affect FR-4 / ADR-010 schema contract verification:
  1. **Bare `--endpoint` silently passes offline:** In [check-schema-contract.ts](../../scripts/check-schema-contract.ts) (lines 138-153), `isLiveRequested` becomes `true` when `--endpoint` is present, but if no URL argument follows `--endpoint` (or it is empty), `liveUrl` remains `undefined`, `if (isLiveRequested && liveUrl)` evaluates `false`, and execution falls through to offline baseline-vs-baseline self-comparison, exiting `0`.
  2. **`CriticalityLevel.Dangerous` conflated with `NonBreaking`:** `validateContract()` (lines 111-121) routes all non-`Breaking` inspector changes into `nonBreaking: string[]` and logs them as `Non-breaking changes / enhancements` (line 169). GraphQL Inspector's `CriticalityLevel.Dangerous` (for example, adding a new enum value or modifying an input default) is hidden inside `nonBreaking`.
  3. **Unchecked JSON cast and untested baseline/offline failure paths:** [check-schema-contract.ts](../../scripts/check-schema-contract.ts) (line 88) casts `response.json()` directly to `{ data?: any; errors?: any[] }` without shape validation (alongside [hooks.ts](../../features/support/hooks.ts) line 50 and [wait-for-sut.ts](../../scripts/wait-for-sut.ts) line 24). Furthermore, no unit test in [schema-contract.spec.ts](../../tests/contract/schema-contract.spec.ts) feeds a missing, empty, or corrupt baseline file to `loadBaselineSchema()` / `runContractCheck()`, and offline `npm run check:schema` validates baseline against itself (only proving the file parses, not contract compatibility).
  4. **Phase-1 GraphQL documents excluded from offline contract validation:** [checkout-operations.spec.ts](../../tests/contract/checkout-operations.spec.ts) validates only the 9 checkout/fulfilment documents in `CHECKOUT_OPERATIONS`. The 5 Phase-1 documents (`GetShopInfo`, `GetProducts`, `TokenCreate`, `TokenRefresh`, `GetCurrentUser`) are private strings inside their Task files and are never validated against `schema/saleor-3.23.graphql` in `npm run test:contract`. (A manual read-only check during this review confirmed all 5 currently pass with 0 errors, so this is a regression-coverage gap rather than a present mismatch.)
- **Evidence Outline:**
  - [check-schema-contract.ts](../../scripts/check-schema-contract.ts) (lines 88, 111-121, 138-153, 187-196).
  - [checkout-operations.spec.ts](../../tests/contract/checkout-operations.spec.ts) (lines 5-19) vs inline queries in [QueryShopInfo.ts](../../src/screenplay/tasks/QueryShopInfo.ts) (lines 6-16), [BrowseCatalogue.ts](../../src/screenplay/tasks/BrowseCatalogue.ts) (lines 6-39), [Authenticate.ts](../../src/screenplay/tasks/Authenticate.ts) (lines 6-24), [RefreshToken.ts](../../src/screenplay/tasks/RefreshToken.ts) (lines 6-17), and [QueryCurrentUser.ts](../../src/screenplay/tasks/QueryCurrentUser.ts) (lines 6-14).
  - Empirical probe on 2026-12-13: `npx tsx scripts/check-schema-contract.ts --endpoint` logged `Running in offline deterministic mode (validating baseline self-consistency)...` and exited `0`.
  - **Backlog comparison:** Confirms unauthorised candidates `SGR-MAINT-04` (LOW, [backlog.md](../../docs/backlog.md) lines 145, 172-177) and `SGR-MAINT-05` (MEDIUM, lines 146, 179-189), while identifying three additional gaps (`--endpoint` fail-closed bypass, `Dangerous` change conflation, and unvalidated Phase-1 documents). Note that open PR #31 proposes a plan for `SGR-MAINT-03..05` but is not merged on `main`.

```typescript
// scripts/check-schema-contract.ts (lines 138-153)
const isLiveRequested =
  args.includes('--live') ||
  args.includes('--endpoint') ||
  Boolean(process.env.SALEOR_GRAPHQL_URL);
let liveUrl: string | undefined;

const endpointArgIndex = args.indexOf('--endpoint');
if (endpointArgIndex !== -1 && args[endpointArgIndex + 1]) {
  liveUrl = args[endpointArgIndex + 1];
} else if (process.env.SALEOR_GRAPHQL_URL) {
  liveUrl = process.env.SALEOR_GRAPHQL_URL;
} else if (args.includes('--live')) {
  liveUrl = 'http://127.0.0.1:8000/graphql/';
}

if (isLiveRequested && liveUrl) { // bare '--endpoint' skips this block and exits 0 offline
```

- **Impact Analysis:** A misconfigured CI or shell variable passing `--endpoint ""` or bare `--endpoint` produces a false-green exit `0`; dangerous schema changes are buried in `nonBreaking`; and edits to Phase-1 GraphQL queries can drift from `schema/saleor-3.23.graphql` without failing `test:contract`.
- **Refactor Recommendation and Strategy:**
  - Reject bare or empty `--endpoint` (including `--endpoint --other-flag`) with non-zero exit when `isLiveRequested && !liveUrl`.
  - Split `ContractValidationResult` into `domainBreaking`, `directiveSpecDifferences`, `dangerous`, and `nonBreaking` using `CriticalityLevel.Dangerous`, surfacing dangerous changes distinctly in both `check-schema-contract.ts` and `monitor-schema.ts`.
  - Add runtime shape validation before calling `buildClientSchema()`, add negative unit tests for missing/empty/corrupt baseline SDL, and label offline `check:schema` explicitly as a baseline parse/validity check (`assertValidSchema`).
  - Export all 14 GraphQL documents from a central operations registry (or per-domain modules) and validate all 14 in `tests/contract/`.

---

## R-04 - MEDIUM - NFR-1 latency enforcement is unwired in BDD runs, invalid numeric env vars disable timeouts/SLA checks, and non-object JSON is misclassified as `NETWORK`

- **Risk Description/Explanation:** Three transport and telemetry reliability gaps exist in [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) and readiness probes:
  1. **Unwired NFR-1 latency enforcement:** `CallGraphQL.assertLatencyWithin()` and [LastOperationLatency.ts](../../src/screenplay/questions/LastOperationLatency.ts) exist and are exported, yet neither is called by any Screenplay Task or step definition. Every BDD scenario ignores `SALEOR_GRAPHQL_MAX_LATENCY_MS` completely.
  2. **Silent `NaN` disabling of timeouts and latency limits:** `parseInt(process.env.SALEOR_GRAPHQL_TIMEOUT_MS || '15000', 10)` (line 47) and `parseInt(process.env.SALEOR_GRAPHQL_MAX_LATENCY_MS || '2000', 10)` (line 48) produce `NaN` on non-numeric strings. Passing `NaN` to `AbortSignal.timeout(NaN)` throws inside the `try/catch` (lines 125-129), leaving `signal` `undefined` (no timeout at all!), while `latency > NaN` (line 100) is always `false` (latency check silently disabled). The same `parseInt` bug appears in [wait-for-sut.ts](../../scripts/wait-for-sut.ts) (line 9), where `fetch()` (line 14) also lacks `AbortSignal.timeout`, as does the live SUT probe in [hooks.ts](../../features/support/hooks.ts) (line 44).
  3. **Misclassification of valid non-object JSON and case-sensitive auth header check:** If an endpoint returns HTTP 200 with JSON `null` (or a primitive/array), line 159 evaluates `json.errors?.length`, throwing `TypeError` which is caught by lines 175-199 and misreported as `status: 0, errorCategory: 'NETWORK'`. Line 119 checks `!combinedHeaders['Authorization']` case-sensitively, risking duplicate headers if lowercase `authorization` is supplied.
- **Evidence Outline:**
  - Static search across all 54 `.ts` files found `assertLatencyWithin` only in [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) (line 97) and [call-graphql.spec.ts](../../tests/unit/call-graphql.spec.ts) (lines 199, 215, 221), and `LastOperationLatency` only in [LastOperationLatency.ts](../../src/screenplay/questions/LastOperationLatency.ts) and [src/screenplay/index.ts](../../src/screenplay/index.ts) (line 11).
  - [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) (lines 47-48, 97-103, 119, 125-129, 148-161, 175-199).
  - [hooks.ts](../../features/support/hooks.ts) (lines 44-58) swallows the actual probe exception in `catch {}` and passes no `AbortSignal.timeout`.
  - [wait-for-sut.ts](../../scripts/wait-for-sut.ts) (lines 9, 14-18).
  - Empirical probe on 2026-12-13 confirmed: `SALEOR_GRAPHQL_TIMEOUT_MS="invalid"` -> `NaN` timeout, `assertLatencyWithin()` did not throw, and HTTP 200 `null` JSON returned `{"status":0,"errorCategory":"NETWORK","errors":[{"message":"Cannot read properties of null (reading 'errors')"}]}`.
  - **Backlog contradiction:** **Directly contradicts [backlog.md](../../docs/backlog.md) (line 90, `SGR-P2-03` marked Done)** and [design-document.md](../../design-document.md) (line 40, claiming *"Active SLA threshold assertions (`assertLatencyWithin`, `LastOperationLatency`, configurable max latency default 2,000ms via `SALEOR_GRAPHQL_MAX_LATENCY_MS`) are fully enforced"*).
- **Impact Analysis:** Latency regressions are never detected during BDD runs despite documented SLA claims; misconfigured environment variables silently remove request timeouts; and unexpected non-object JSON responses produce misleading `NETWORK` diagnostics.
- **Refactor Recommendation and Strategy:**
  - Wire `assertLatencyWithin` into `requireOperationSuccess` (or explicit `@smoke`/`@api` SLA assertions) with an explicit policy for mock vs live thresholds, or narrow the `design-document.md` / backlog claim if latency checks are intentionally opt-in (see `Q-02`).
  - Add a shared `parsePositiveIntEnv(name, fallback)` helper that throws on non-numeric or `<= 0` inputs instead of silently producing `NaN`.
  - Verify `typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)` after `response.json()`, classifying non-object payloads as `INVALID_JSON` while preserving HTTP status.
  - Add bounded `AbortSignal.timeout(...)` to [hooks.ts](../../features/support/hooks.ts) and [wait-for-sut.ts](../../scripts/wait-for-sut.ts), and log the caught error reason in `hooks.ts`.

---

## R-05 - MEDIUM - Dependency audit drift (2 moderate packages, 5 advisories), no CI audit step, and met `zod` override-removal trigger

- **Risk Description/Explanation:**
  1. **Active moderate advisories with drifted backlog counts:** `npm audit --package-lock-only --ignore-scripts` on 2026-12-13 exits `1` with **2 moderate** affected devDependency packages (`0 critical, 0 high, 0 low`; `--audit-level=high` exits `0`), carrying **5 advisories** (three newly published since the 2026-11-03 audit recorded in `docs/backlog.md`):
     - `glob@13.0.6`: `GHSA-3g3m-2fjr-6pw4`, `GHSA-qxr8-q827-836c`, `GHSA-c6wh-w8c3-cv3g`.
     - `minimatch@10.2.6`: `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` (CVSS 5.4).
  2. **Temporary `zod` override removal trigger is now satisfied upstream:** [package.json](../../package.json) (lines 48-52) carries `"overrides": { "@serenity-js/html-reporter": { "zod": "4.6.6" } }`, whose documented removal trigger in [backlog.md](../../docs/backlog.md) (line 160) is an upstream `@serenity-js/html-reporter` release declaring `zod >= 4.6.6` natively. Live npm registry inspection on 2026-12-13 confirmed `@serenity-js/html-reporter@3.49.1` now declares `"zod": "4.6.6"` natively.
  3. **No automated dependency audit in CI:** Neither [ci.yml](../../.github/workflows/ci.yml) nor [schema-monitor.yml](../../.github/workflows/schema-monitor.yml) executes `npm audit`, so newly published advisories accumulate invisibly between manual reviews.
  4. **Outdated direct packages & inconsistent Serenity ranges:** [package.json](../../package.json) (lines 38-43) declares four `@serenity-js/*` packages with `^3.44.1` and pins `@serenity-js/html-reporter` and `@serenity-js/web` to exact `3.46.0` (all six resolve to `3.46.0`, latest `3.49.1`); `@graphql-inspector/core` is at `4.2.2` while `latest` is `9.1.0` (5 major versions behind, clean in audit).
- **Evidence Outline:**
  - [package.json](../../package.json) (lines 32-52) and [package-lock.json](../../package-lock.json).
  - [ci.yml](../../.github/workflows/ci.yml) (lines 1-64).
  - [backlog.md](../../docs/backlog.md) (lines 143, 158-163, 198).
  - Empirical `npm audit` and `npm view @serenity-js/html-reporter dependencies.zod` outputs recorded in full in [Annex](ANNEX/DEPENDENCY_SECURITY_LICENCE_AND_VALIDATION.md).
  - **Backlog comparison:** `SGR-MAINT-02` is open (MEDIUM), but its recorded state (`3 MODERATE` packages, 2 advisories, upstream reporter still on `zod@4.6.5`) is superseded by the 2026-12-13 state (`2 MODERATE` packages, 5 advisories, upstream reporter `3.49.1` natively on `zod@4.6.6`).
- **Impact Analysis:** Moderate dev-toolchain advisories remain open without CI alerting, and a manual npm override persists past its stated retirement condition.
- **Refactor Recommendation and Strategy:**
  - Under `SGR-MAINT-02` (after owner approval per `Q-01`), execute Stage B (`@cucumber/cucumber` `12.9.0` -> `13.3.0`) to eliminate `glob`/`minimatch` cleanly, and align all six `@serenity-js/*` packages to `3.49.1` so `overrides["@serenity-js/html-reporter"].zod` can be removed.
  - Add a scheduled or CI `npm audit --audit-level=high --package-lock-only --ignore-scripts` check (with moderate visibility in job summary) so future advisories surface automatically.

---

## R-06 - MEDIUM - Stale and contradictory documentation across six maintained documents

- **Risk Description/Explanation:** Multiple maintained documents contradict [backlog.md](../../docs/backlog.md) (v13) or actual repository scripts:
  1. **Active `braces` watch contradiction:** [docs/schema-monitoring.md](../../docs/schema-monitoring.md) (line 86) states *"The separate owner-approved weekly `braces` fix watch is active in the app on Mondays at 09:00"*, directly contradicting `SGR-MAINT-01` in [backlog.md](../../docs/backlog.md) (lines 136, 150-152), which closed the withdrawn `braces` advisory (`GHSA-vfj7-8cjw-p6xm`, withdrawn 2026-10-23) and confirmed the watch no longer exists.
  2. **Unreconciled plan index:** [docs/implementation-plans/_index.md](../../docs/implementation-plans/_index.md) (line 15) still lists `SGR-MAINT-02` Stage A as `"draft PR awaiting owner review"` despite PR #26 having merged as `10319df`, and line 20 omits merge evidence for PR #21 (`4660ce0`).
  3. **Stale Phase 2 status in design and live runbook:** [design-document.md](../../design-document.md) (lines 3, 17, 34, 54, 59-100, 108-109) still states `Status: Approved & Active (Phase 2)` and lists `FR-5: Staff Order Fulfilment (SGR-P2-02)` as `[Target Roadmap]` (even while lines 112-118 record Phase 3 completion!), omits the `Staff` actor, and shows a Phase 1 directory tree. [docs/live-sut-validation.md](../../docs/live-sut-validation.md) (line 15) likewise lists `SGR-P2-02` under `Target Roadmap`.
  4. **Inaccurate `test:checkout` and `verify` claims in README:** [README.md](../../README.md) (line 137) states `npm run test:checkout` *"Runs only the `@mutating` stateful checkout journey"*, whereas [package.json](../../package.json) (line 20) runs `--tags "@mutating"`, which executes **both** `checkout_stateful.feature` and `order_fulfilment.feature` (2 scenarios, 24 steps - verified empirically via dry-run). [README.md](../../README.md) also omits `Staff` (line 60), FR-5 fulfilment (lines 62, 84-88), `schema-monitor.yml` (line 72), `src/mock/` (line 92), and `check:smoke-safety` in the `verify` summary (line 138), and line 40-41 describes `npm run verify` as confirming `"both schema controls"` when `verify` runs `test:contract` rather than `check:schema:live`.
  5. **Stale Screenplay vocabulary in project contract & minor backlog heading lag:** [docs/project-contract.md](../../docs/project-contract.md) (line 10) omits `Staff` and all Phase 2 Tasks/Questions; [backlog.md](../../docs/backlog.md) (line 138) retains heading date `(2026-11-03)` above entries added on `2026-12-12` and `2026-12-13`.
- **Evidence Outline:**
  - [docs/schema-monitoring.md](../../docs/schema-monitoring.md) (line 86) vs [backlog.md](../../docs/backlog.md) (lines 136, 150-152).
  - [docs/implementation-plans/_index.md](../../docs/implementation-plans/_index.md) (lines 15, 20) vs `git log` (`10319df`, `4660ce0`).
  - [design-document.md](../../design-document.md) (lines 3, 17, 34, 40, 54, 59-100, 108-118) and [docs/live-sut-validation.md](../../docs/live-sut-validation.md) (line 15).
  - [README.md](../../README.md) (lines 40-41, 60-62, 68-100, 137-138), [package.json](../../package.json) (lines 20, 27), and [docs/project-contract.md](../../docs/project-contract.md) (line 10).
  - Dry-run probe: `node --import tsx node_modules/@cucumber/cucumber/bin/cucumber.js --profile api --tags "@mutating" --dry-run --format summary` -> `2 scenarios (2 skipped), 24 steps (24 skipped)`.
- **Impact Analysis:** Contradictory claims about active automations, delivered journeys, and CLI command scope erode reviewer trust and can cause operators running `npm run test:checkout` against a live Saleor instance to execute unintended fulfilment mutations.
- **Refactor Recommendation and Strategy:**
  - Reconcile all five satellite documents against [backlog.md](../../docs/backlog.md) v13 in a dedicated docs-sync PR (removing the obsolete braces-watch paragraph from `docs/schema-monitoring.md`, updating `_index.md` merge evidence, updating `design-document.md`, `docs/live-sut-validation.md`, `README.md`, and `docs/project-contract.md`).
  - Either tag checkout scenarios with `@checkout` so `npm run test:checkout` matches its documented scope, or rename/document the script clearly as all `@mutating` journeys.

---

## R-07 - MEDIUM - Embedded mock fidelity gaps and weak auth-refresh verification hide SUT divergences

- **Risk Description/Explanation:**
  1. **Mock behavioural shortcuts in [server.ts](../../src/mock/server.ts):**
     - `checkoutCreate` (lines 624-644) reads only `input.lines[0]`, silently ignoring any multi-line input.
     - `checkoutComplete` (lines 773-795) hardcodes `'Apple Juice'` / `'500 ml'` / variant `UHJvZHVjdFZhcmlhbnQ6Mzg0` / price `1.99` on the created order line regardless of which variant was actually placed in the checkout.
     - `checkoutDeliveryMethodUpdate` (line 690) adds `method.price.amount` onto the mutated `checkout.totalPrice.gross.amount`, double-charging shipping if the delivery method is updated twice.
     - `products` (line 550) ignores `channel`, returning the same catalogue even for an invalid channel slug.
     - `tokenRefresh` (line 611) always mints a non-admin token (`'mock-jwt-token-refreshed-ey112233'`), stripping admin role if a staff user refreshes; auth parsing (lines 878-882) grants staff privileges to any header matching `Bearer mock-jwt-token` + `admin`.
  2. **Permissive mock SDL never checked against pinned Saleor 3.23 schema:** `MOCK_SCHEMA_SDL` ([server.ts](../../src/mock/server.ts) lines 5-327) replaces Saleor enums with `String` (`country: String`, `status: String!`, `paymentStatus: String!`, `availableActions: [String!]`) and makes `orderFulfill(order: ID)` nullable rather than matching `schema/saleor-3.23.graphql`, with no contract check enforcing subset compatibility.
  3. **Weak token-rotation test and missing pre-refresh token clearing:** [RefreshToken.ts](../../src/screenplay/tasks/RefreshToken.ts) (lines 28-41) does not call `ability.clearAuthToken()` before executing `tokenRefresh` (unlike [Authenticate.ts](../../src/screenplay/tasks/Authenticate.ts) line 40, so a transport failure leaves the stale token attached), and [auth_steps.ts](../../features/step_definitions/auth_steps.ts) (lines 68-71) asserts only `assert.ok(token)` without checking that the refreshed JWT differs from the pre-refresh JWT or that `TheToken.errors()` is empty.
- **Evidence Outline:**
  - [server.ts](../../src/mock/server.ts) (lines 5-327, 550, 611, 624-644, 690, 773-795, 878-882).
  - [RefreshToken.ts](../../src/screenplay/tasks/RefreshToken.ts) (lines 28-41).
  - [auth_steps.ts](../../features/step_definitions/auth_steps.ts) (lines 37-40, 62-71) and [TheToken.ts](../../src/screenplay/questions/TheToken.ts) (lines 44-54).
  - **Backlog comparison:** Not tracked in [backlog.md](../../docs/backlog.md).
- **Impact Analysis:** Tests running against the embedded mock can pass when queries supply invalid enum values, invalid channel slugs, wrong delivery-update totals, or when token rotation fails to issue a new token.
- **Refactor Recommendation and Strategy:**
  - Store the selected variant(s) and base subtotal on `MockCheckout` so `checkoutComplete` builds real order lines and `checkoutDeliveryMethodUpdate` recalculates `subtotal + shipping`.
  - Validate `channel` and adopt real enum types in `MOCK_SCHEMA_SDL` (or add a contract test verifying that mock responses satisfy the pinned Saleor schema types).
  - Clear stale auth state before `tokenRefresh` (or explicitly document why the old bearer is/is not sent) and store the pre-refresh token on `SaleorWorld` so `auth_steps.ts` verifies `refreshedToken !== previousToken`.

---

## R-08 - LOW - Broken dead export (`getActor`), unused `@serenity-js/assertions`, non-standalone Cucumber dry-run, and minor polish

- **Risk Description/Explanation:** Four lower-severity maintainability and developer-experience defects remain:
  1. **Broken dead code in public barrel export:** [src/screenplay/actors/index.ts](../../src/screenplay/actors/index.ts) (re-exported from [src/screenplay/index.ts](../../src/screenplay/index.ts) line 2) exports `SaleorActors` and `getActor`, neither of which is used anywhere in the repository (`hooks.ts` uses `prepareScenarioActors.ts`). `getActor()` line 18 writes `if (!actor.abilityTo(CallGraphQL))` - empirically confirmed to throw Serenity `ConfigurationError` on any fresh actor because `actor.abilityTo()` throws when an ability is absent instead of returning `undefined`.
  2. **Unused `@serenity-js/assertions` and absent `Ensure` activities in Serenity reports:** [package.json](../../package.json) (line 38) declares `"@serenity-js/assertions": "^3.44.1"`, with zero imports anywhere in the codebase. All four step definition files use `node:assert`, so Serenity HTML living documentation omits nested `Ensure.that(...)` assertion activities under `Then` steps. (By contrast, `@serenity-js/web@3.46.0` is verified as a required peerDependency of `@serenity-js/html-reporter@3.46.0`.)
  3. **Direct `npx cucumber-js --dry-run` fails without wrapper:** [cucumber.json](../../cucumber.json) relies on [run-cucumber.mjs](../../scripts/run-cucumber.mjs) injecting `--import tsx`; invoking standard `npx cucumber-js --profile default --dry-run` fails with `ERR_MODULE_NOT_FOUND` on `.js` ESM imports from `.ts` sources.
  4. **Minor typing, spelling, and Compose healthcheck polish:** `CallGraphQL.lastResponse` / `getLastResponse<T = any>()` ([CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) lines 33, 65) and three `catch (err: any)` clauses still use `any`; [order_fulfilment.feature](../../features/order_fulfilment.feature) (lines 12, 22, 24) mixes en-US `fulfills`/`fulfillment` into Gherkin prose despite [docs/project-contract.md](../../docs/project-contract.md) (line 15) requiring en-GB across Gherkin step descriptions; and [docker-compose.yml](../../docker/docker-compose.yml) omits `healthcheck:` blocks on `db`, `cache`, and `api`.
- **Evidence Outline:**
  - [src/screenplay/actors/index.ts](../../src/screenplay/actors/index.ts) (lines 5-25) and [src/screenplay/index.ts](../../src/screenplay/index.ts) (line 2). Empirical probe threw `ConfigurationError: ProbeActor can PerformActivities... They can't, however, CallGraphQL yet.`
  - Static search: `@serenity-js/assertions` = 0 imports; `node:assert` = 16 imports across all 4 step definition files and tests.
  - Empirical run: `npx cucumber-js --profile default --dry-run` exited `1` (`ERR_MODULE_NOT_FOUND` for `prepareScenarioActors.js`), whereas `node --import tsx node_modules/@cucumber/cucumber/bin/cucumber.js --profile default --dry-run` exited `0` (9 scenarios, 49 steps).
  - [CallGraphQL.ts](../../src/screenplay/abilities/CallGraphQL.ts) (lines 33, 65, 175), [order_fulfilment.feature](../../features/order_fulfilment.feature) (lines 12, 22, 24), [docker-compose.yml](../../docker/docker-compose.yml) (lines 1-53).
  - **Backlog comparison:** `TRIAGE-07` and `SGR-P3-01` closed Codex v1's R-07 for World/Task typing and HTML reporting; these items are remaining polish.
- **Impact Analysis:** Any external caller or future test importing `getActor` crashes immediately; Serenity HTML reports are less expressive on `Then` assertions; and standard Cucumber dry-run commands fail unless the operator knows to pass `--import tsx`.
- **Refactor Recommendation and Strategy:**
  - Remove [src/screenplay/actors/index.ts](../../src/screenplay/actors/index.ts) (if superseded by `prepareScenarioActors.ts`) or fix `getActor` using a `try/catch` around `actor.abilityTo(CallGraphQL)` with a unit test.
  - Decide whether to adopt `Ensure.that` from `@serenity-js/assertions` in `Then` steps (recommended for pedagogical value in Serenity living docs) or remove `@serenity-js/assertions` from `package.json` (see `Q-05`).
  - Add an `npm run test:dry-run` script (or `loader` configuration) so dry-runs work cleanly, replace remaining `any` with `unknown`, align Gherkin prose to en-GB, and consider `healthcheck:` + `condition: service_healthy` in `docker/docker-compose.yml`.

---

[<- Previous: Executive Summary](01_EXECUTIVE_SUMMARY.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Project Review ->](03_PROJECT_REVIEWS/PROJECT_001_SALEOR_GRAPHQL_AUTOMATION.md)
