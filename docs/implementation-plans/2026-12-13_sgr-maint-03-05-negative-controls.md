---
version: 1
created: 2026-12-13T14:36Z
updated: 2026-12-13T21:31Z
project: saleor-graphql-automation
type: implementation-plan
item: SGR-MAINT-03, SGR-MAINT-04, SGR-MAINT-05
status: implemented
approved: "2026-12-13"
approved-by: project owner
merge-authority: owner
delivered: "2026-12-13"
delivered-by: Claude Code under owner authority
pull-request: https://github.com/GBrooks1970/saleor-graphql-automation/pull/33
merge-commit: 61fc0cb342495c28675e993de98c21c03e648362
language: en-GB
---

# Negative controls for the smoke-safety and schema contract checks

**Goal.** Prove that the two verdict scripts named by the portfolio verdict-script survey (P-15)
fail on missing, empty or malformed input, and close the gaps that let them pass. This delivers the
three unauthorised candidates in [the backlog](../backlog.md), section 5:

  - **SGR-MAINT-03 (LOW):** `scripts/check-smoke-safety.ts` passes when it finds no scenarios.
  - **SGR-MAINT-04 (LOW):** `features/support/hooks.ts` and `scripts/check-schema-contract.ts`
    cast `response.json()` without checking its shape.
  - **SGR-MAINT-05 (MEDIUM):** `scripts/check-schema-contract.ts` is untested with a missing or
    malformed baseline, and its offline mode compares the baseline with itself.

**In scope:** those two scripts, the readiness check in `hooks.ts`, their tests, and the
documentation that describes them.

**Out of scope:**
  - `scripts/monitor-schema.ts` and its workflow (the survey rated the monitor as controlled).
  - `scripts/wait-for-sut.ts`, which was closed by owner decision in P-15.
  - Any change to the features, the baseline schema or the live SUT.

**Acceptance:** each new negative-control test fails against `main` at `da033db` before the fix
and passes after it; `npm run verify` passes; PR and exact-main CI pass.

## Evidence gathered before planning

Read on 13 December 2026 at `main` `da033db`, in a separate worktree. Nothing was changed or run.

| Finding | Consequence for the plan |
|---|---|
| `validateSmokeSafety()` returns zero scenarios when `features/` is missing, and `main()` then exits 0. A `.feature` file with no `Feature` gives no pickles and is skipped silently. There are 4 feature files and 3 `@smoke` scenarios today. | Fail on zero scenarios and on a feature file with no `Feature` (D1). `main()` calls `process.exit`, so the exit path is extracted into a testable function. |
| `tests/unit/smoke-safety.spec.ts` feeds only policy-violating fixtures. | Add empty, missing and no-Feature fixtures in a temporary folder. |
| `runContractCheck()` always loads `schema/saleor-3.23.graphql`. A missing, empty or malformed baseline makes `readFileSync` or `buildSchema` throw, so the CLI dies on an unhandled rejection: non-zero, but untested and with no clear message. | Let callers pass the baseline path, catch load errors, print a clear FAIL and return 1. Test each case. |
| Offline mode diffs the baseline with itself. The README already calls `check:schema` a "self-consistency" check, and `test:contract` (in `verify`) expects it to exit 0. Drift is detected by `check:schema:live` and the daily schema monitor. | The offline mode is honestly documented, but its output still reads as a contract result. D2 chooses between relabelling it and adding a second comparison. |
| `fetchLiveSchema()` casts the response, but a bad shape makes `buildClientSchema` throw inside the `try`, so it returns `null` and the check fails closed. `tests/contract/schema-monitor.spec.ts` already proves HTTP 503, GraphQL errors, non-JSON and an empty `__schema` fail. | SGR-MAINT-04 makes the shape check explicit rather than closing a live hole. |
| `hooks.ts` treats any truthy `data.shop.name` as healthy; a non-string name would pass. Other wrong shapes already fail closed. | A small type guard that requires a non-empty string, with unit tests. |
| `zod` appears only as an `overrides` entry, not as a dependency. | D3: hand-written guards need no new dependency. |

## Proposed design

1. **Smoke safety (SGR-MAINT-03).**
   - Add `runSmokeSafetyCheck(featuresDir): number`, holding today's `main()` logic and
     returning the exit code. `main()` calls it.
   - `validateSmokeSafety()` reports two new conditions as violations:
     - **No scenarios:** a missing folder, no `.feature` files, or zero scenarios in total.
     - **Unparsed file:** a `.feature` file that yields no `Feature`.
   - Under D1 (a), zero `@smoke` scenarios is also a violation, because the guard exists to
     protect the smoke profile, and an empty profile proves nothing.
2. **Schema contract baseline (SGR-MAINT-05).**
   - `runContractCheck(args, { baselinePath })` accepts an optional baseline path; the default is
     unchanged.
   - A load failure prints `FAIL-CLOSED: baseline ... could not be loaded` with the reason, and
     returns 1.
   - Under D2 (a), offline mode stays a self-consistency check, but its log line, the README row
     and the test name say "baseline parse check (not a drift check)". A new ADR-011 records why:
     drift is detected live and by the monitor.
3. **Response shapes (SGR-MAINT-04).** Under D3 (a), add two small guards in a new
   `src/support/graphql-shapes.ts`:
   - `hasShopName(json)`: requires a non-empty string at `data.shop.name`. `hooks.ts` uses it.
   - `isIntrospectionData(data)`: requires an object `__schema` with a `types` array.
     `fetchLiveSchema()` uses it before `buildClientSchema`, and logs which check failed.

## Steps

1. Commit this plan and its index row (before presenting).
2. After approval, on a branch from `main`:
   - **Tests first.** Add the negative controls below. Run them against the unchanged scripts and
     record each failure in the implementation log. The only code change allowed before this run
     is the no-behaviour extraction of `runSmokeSafetyCheck()` and the optional `baselinePath`
     parameter, so the tests can call the code.
     - `tests/unit/smoke-safety.spec.ts`: missing folder, empty folder, a `.feature` file with no
       `Feature`, and a folder with scenarios but no `@smoke`. Each expects
       `runSmokeSafetyCheck` to return 1. The real `features/` still returns 0.
     - `tests/contract/schema-contract.spec.ts`: missing, empty and malformed baseline files. Each
       expects `runContractCheck([], { baselinePath })` to return 1.
     - `tests/unit/graphql-shapes.spec.ts`: each guard rejects `null`, `{}`, a missing
       `data`, a non-string or empty name, and a `__schema` without `types`; each accepts a
       valid shape.
   - **Fix.** Implement the design above until every test passes.
   - **Documentation.**
     - README: the `check:schema` row.
     - Decision register: ADR-011 (D2).
     - Backlog: SGR-MAINT-03 to 05 done, version bump.
     - An implementation log and a walkthrough, with the must-fail evidence.
3. Run `npm run verify` locally. Open one PR (D4).
4. After the merge, check exact-main CI and record the Outcome here and in the index.

## Verification

  - **Must-fail.** Each new negative-control test is run against the unchanged scripts first, and
    fails. The log records the command, the failing test names and the counts. A test that passes
    before the fix is either wrong or shows the gap was already closed; either way it is recorded,
    not silently kept.
  - **Positive control.** The real `features/` and the real baseline still pass:
    `check:smoke-safety` exits 0 with 3 `@smoke` scenarios, and offline `check:schema` exits 0.
  - `npm run verify` passes: typecheck, unit and contract tests, smoke and API runs against the
    local mock SUT, and report checks.
  - PR CI and exact-main CI pass.

## Delivery and rollback

One branch and one PR in `saleor-graphql-automation` (D4), opened for the owner to merge. No
other repository changes. P-15 is already resolved in the portfolio, so no portfolio record is
needed beyond an optional note.

Revert the PR. The changes are confined to two scripts, one hook, one new helper file, their tests
and the documentation. No baseline, feature or dependency changes.

## Decisions put to the owner

| Decision | Options | Recommended |
|---|---|---|
| D1. What else should the smoke-safety check reject? | (a) Zero scenarios, an unparsed `.feature` file, **and** zero `@smoke` scenarios; (b) only zero scenarios and an unparsed file | (a): an empty smoke profile proves nothing, which is the gap P-15 exists to catch |
| D2. Offline `check:schema` mode | (a) Keep it as a baseline parse check, label it as one in its output, test and README, and record ADR-011; (b) compare against a second recorded schema, which adds a snapshot to maintain | (a): drift is already detected live and by the daily monitor |
| D3. Response shapes (SGR-MAINT-04) | (a) Two small hand-written type guards, no new dependency; (b) add `zod` as a direct dependency; (c) close SGR-MAINT-04 by decision, since both paths already fail closed, and add tests only | (a): cheap, explicit, and closes the one real gap (a non-string shop name) |
| D4. Delivery | (a) One PR for all three items; (b) one PR per item | (a): they share files and tests |

## Owner authorisation

Approved on 2026-12-13 by the project owner, after the decisions were explained:

> Approve as recommended

  - **Scope:** plan v1 as written, with D1 (a), D2 (a), D3 (a) and D4 (a).
  - **Merge authority:** not given. Each PR, this plan's included, waits for the owner's
    instruction to merge.

## Outcome

Delivered 2026-12-13. The owner said "Merge both".

| PR | Content | Merge commit | Merged (UTC) | Exact-main CI |
|---|---|---|---|---|
| [#31](https://github.com/GBrooks1970/saleor-graphql-automation/pull/31) | This plan and its approval record | `fa75730` | 21:29:48 | CI passed |
| [#33](https://github.com/GBrooks1970/saleor-graphql-automation/pull/33) | Negative controls and fixes | `61fc0cb` | 21:30:01 | CI run 49166399502 passed: Verify (typecheck, unit, contract, smoke, BDD) and Publish living documentation |

  - **Must-fail:** 8 new behavioural tests failed against the unchanged checks (4 smoke safety, 4 schema
    contract). The shape guard tests could not load until the module existed, so the `hooks.ts` gap was
    also shown directly: `123`, `{}` and `" "` were each accepted as a healthy shop name.
  - **After the fix:** `npm run verify` exit 0 on Node 24.22.3. Unit 77/77 (18 suites, was 56/14),
    contract 38/38 (7 suites, was 35/6), smoke safety 9 scenarios with 3 `@smoke` and 0 violations,
    `check:reports` smoke=3, api=9.
  - **Records:** [implementation log](../implementation-logs/2026-12-13_sgr-maint-03-05-negative-controls.md),
    [walkthrough](../walkthroughs/2026-12-13_sgr-maint-03-05-negative-controls.md), ADR-011, backlog v15.
  - **Deviations:** the implementation branch was stacked on the plan branch, so #33 carried the plan
    commits until #31 merged. SGR-MAINT-04 proved smaller than its backlog entry: both paths already failed
    closed on most bad shapes, and the one real gap was a truthy but wrong shop name.
