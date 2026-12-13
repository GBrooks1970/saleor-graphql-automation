<!--
  AUDIENCE: Engineers and AI agents reviewing development session history.
  PURPOSE:  Record what was built, what was decided, what broke, and what was learned
            during a development session. Immutable once written — append only.
  LOCATION: docs/implementation-logs/YYYY-MM-DD_[topic].md
  TEMPLATE: docs/templates/implementation-log.template.md
-->

# SGR-MAINT-03 to 05: Negative Controls for the Smoke-Safety and Schema Contract Checks — 2026-12-13

## Session Summary

Implemented the owner-approved [negative-controls plan v1](../implementation-plans/2026-12-13_sgr-maint-03-05-negative-controls.md) (approved 2026-12-13, D1 to D4 as recommended) on branch `fix/sgr-maint-03-05-negative-controls`, stacked on the plan branch `docs/sgr-maint-03-05-plan` (PR #31), from `main` `da033db`. Tests were written first and run against the unchanged scripts: every new behavioural control failed. The fixes then made all of them pass, and `npm run verify` passed.

---

## Objectives

1. ✅ Baseline `npm run verify` on `main` `da033db` (Node `v24.22.3`): exit 0; unit 56/56 (14 suites); smoke safety 9 scenarios (3 `@smoke`); contract 35/35 (6 suites); `check:reports` smoke=3, api=9.
2. ✅ Two no-behaviour changes so tests can call the code: `runSmokeSafetyCheck(featuresDir)` extracted from `main()`, and an optional `{ baselinePath }` for `runContractCheck()`.
3. ✅ Negative-control tests written and run against the unchanged checks; all failed (below).
4. ✅ Fixes implemented; all new tests pass.
5. ✅ README, ADR-011, backlog v14, this log and the walkthrough.

---

## Test Results

### Must-fail run (unchanged checks)

| Test file | Result | Failing tests |
|---|---|---|
| `tests/unit/smoke-safety.spec.ts` | 17 tests, 13 pass, **4 fail** | missing features folder; folder with no `.feature` files; `.feature` file with no Feature; scenarios but no `@smoke` (D1) |
| `tests/contract/schema-contract.spec.ts` | 17 tests, 13 pass, **4 fail** | missing baseline (`ENOENT`, unhandled rejection); empty baseline; invalid SDL (`Syntax Error: Expected Name, found "}"`); offline output not labelled a parse check |
| `tests/unit/graphql-shapes.spec.ts` | **fails to load** | `ERR_MODULE_NOT_FOUND`: the guard module did not exist yet |

The real `features/` positive control passed in the must-fail run, as it should.

Because the shape test failed on a missing module rather than on behaviour, the gap in `hooks.ts` was also shown directly. The unchanged readiness test is `Boolean(json?.data?.shop?.name)`:

```text
{"data":{"shop":{"name":123}}} -> current hooks.ts treats as healthy: true
{"data":{"shop":{"name":{}}}} -> current hooks.ts treats as healthy: true
{"data":{"shop":{"name":" "}}} -> current hooks.ts treats as healthy: true
```

### After the fixes

| Check | Before | After |
|---|---|---|
| `tests/unit/smoke-safety.spec.ts` | 4 of 17 fail | 17/17 pass |
| `tests/contract/schema-contract.spec.ts` | 4 of 17 fail | 17/17 pass |
| `tests/unit/graphql-shapes.spec.ts` | does not load | 16/16 pass |
| `npm run typecheck` | clean | clean |
| `npm run verify` | exit 0 | exit 0 |
| `test:unit` | 56/56, 14 suites | 77/77, 18 suites |
| `check:smoke-safety` | 9 scenarios (3 `@smoke`) | 9 scenarios (3 `@smoke`), 0 violations |
| `test:contract` | 35/35, 6 suites | 38/38, 7 suites |
| `check:reports` | smoke=3, api=9 | smoke=3, api=9 |

`npm run check:schema` after the fix:

```text
[check-schema-contract] No live endpoint requested: running the baseline parse check (not a drift check; see ADR-011).
[check-schema-contract] Drift is detected by `npm run check:schema:live` and the daily schema monitor.
[check-schema-contract] Baseline parse check passed: the snapshot loads and diffs cleanly against itself.
```

---

## Changes Implemented

### 1. Smoke safety (SGR-MAINT-03, D1 (a))

`scripts/check-smoke-safety.ts`: `validateSmokeSafety()` reports an `Input Violation` for a missing folder, no `.feature` files, a `.feature` file with no Feature (previously skipped silently), zero scenarios, and zero `@smoke` scenarios. `runSmokeSafetyCheck()` returns the exit code; `main()` calls it. Existing fixtures all contain an `@smoke` scenario, so their violation counts are unchanged.

### 2. Schema contract baseline (SGR-MAINT-05, D2 (a))

`scripts/check-schema-contract.ts`: a baseline load failure now prints `FAIL-CLOSED: baseline <path> could not be loaded: <reason>` and returns 1, instead of an unhandled rejection. Offline output names itself a baseline parse check and points to the live check and the monitor. Recorded as ADR-011.

### 3. Response shapes (SGR-MAINT-04, D3 (a))

New `src/support/graphql-shapes.ts` with `hasShopName()` and `isIntrospectionData()`. `features/support/hooks.ts` uses `hasShopName()`. `fetchLiveSchema()` reports GraphQL errors and a missing `__schema.types` separately before `buildClientSchema`. No new dependency.

---

## Technical Decisions

- **Tests first, with only no-behaviour refactors before the must-fail run.** The plan allowed exactly two: the `runSmokeSafetyCheck()` extraction and the `baselinePath` option. Both default to today's behaviour.
- **One PR for all three items (D4 (a)).** SGR-MAINT-04 and -05 both touch `check-schema-contract.ts`.
- **The implementation branch is stacked on the plan branch.** Its PR shows the plan commits until PR #31 merges.

---

## Documentation Updates

- `README.md`: the `check:schema` and `check:smoke-safety` rows.
- `docs/decision-register.md`: ADR-011.
- `docs/backlog.md`: v14; SGR-MAINT-03 to 05 done, awaiting merge.
- `docs/walkthroughs/2026-12-13_sgr-maint-03-05-negative-controls.md`.

---

## Lessons Learned

- A test that fails because a module is missing proves the test runs, not that the old code was wrong. The direct `hooks.ts` probe above supplies that evidence.
- SGR-MAINT-04 was smaller than its backlog entry suggested: both paths already failed closed on most bad shapes. The real gap was a truthy-but-wrong shop name.

---

## Recommendations / Next Steps

- Owner: merge PR #31 (plan) and then the implementation PR, when satisfied. Then record the Outcome, merge commit and exact-main CI in the plan and index.
