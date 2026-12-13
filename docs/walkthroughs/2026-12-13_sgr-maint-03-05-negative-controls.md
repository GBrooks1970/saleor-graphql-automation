# Walkthrough — SGR-MAINT-03 to 05: Negative Controls for the Smoke-Safety and Schema Contract Checks

Addresses SGR-MAINT-03, SGR-MAINT-04 and SGR-MAINT-05 in `saleor-graphql-automation` ([plan v1](../implementation-plans/2026-12-13_sgr-maint-03-05-negative-controls.md), approved 2026-12-13 with D1 to D4 as recommended).

---

## 1. Executive Summary

- **Objective:** prove that the smoke-safety and schema contract checks fail on missing, empty or malformed input, and close the gaps that let them pass. These are the project's P-15 candidates.
- **Branch:** `fix/sgr-maint-03-05-negative-controls`, stacked on `docs/sgr-maint-03-05-plan` (PR #31), from `main` `da033db`.
- **Must-fail:** 8 new behavioural tests failed against the unchanged checks (4 smoke safety, 4 schema contract), and the new shape guards did not exist.
- **Verification gate (`npm run verify`):** exit 0. Unit 77/77 (18 suites, was 56/14), contract 38/38 (7 suites, was 35/6), smoke safety 9 scenarios (3 `@smoke`, 0 violations), `check:reports` smoke=3, api=9.

---

## 2. Key Changes Implemented

### 2.1 Smoke safety fails closed on empty input (SGR-MAINT-03)

A missing or empty features folder, a `.feature` file with no Feature, zero scenarios and zero `@smoke` scenarios are now violations. Before, each of these exited 0.

### 2.2 Schema contract baseline fails closed (SGR-MAINT-05)

A missing, empty or malformed baseline exits 1 with a `FAIL-CLOSED` message instead of crashing on an unhandled rejection. Offline mode says it is a baseline parse check, not a drift check ([ADR-011](../decision-register.md)).

### 2.3 Response shape guards (SGR-MAINT-04)

`hasShopName()` and `isIntrospectionData()` in `src/support/graphql-shapes.ts` replace two casts. Before, the start-up readiness check accepted `123`, `{}` or `" "` as a shop name.

---

## 3. Verification & Validation Evidence

| Check | Before the fix | After the fix |
|---|---|---|
| `tests/unit/smoke-safety.spec.ts` | 13 pass, 4 fail | 17/17 |
| `tests/contract/schema-contract.spec.ts` | 13 pass, 4 fail | 17/17 |
| `tests/unit/graphql-shapes.spec.ts` | `ERR_MODULE_NOT_FOUND` | 16/16 |
| `npm run verify` | exit 0 (56 unit, 35 contract) | exit 0 (77 unit, 38 contract) |

Full commands, failure messages and the `hooks.ts` probe are in the [implementation log](../implementation-logs/2026-12-13_sgr-maint-03-05-negative-controls.md).

---

## 4. Out of Scope

`scripts/monitor-schema.ts`, `scripts/wait-for-sut.ts`, the features, the baseline schema, dependencies and CI workflows are unchanged.
