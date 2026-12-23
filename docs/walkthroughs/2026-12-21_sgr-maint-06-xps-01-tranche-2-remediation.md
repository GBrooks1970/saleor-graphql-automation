---
version: 1
created: 2026-12-21T23:41Z
updated: 2026-12-21T23:41Z
project: saleor-graphql-automation
type: walkthrough
item: SGR-MAINT-06
language: en-GB
---

# Walkthrough: SGR-MAINT-06 - XPS-01 Tranche 2 Remediation (2026-12-21)

## Batch Summary

Delivered all five workstreams (A through E) of owner-approved implementation plan [SGR-MAINT-06 v1](../implementation-plans/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md) on branch `maint/sgr-maint-06-xps-01-tranche-2-remediation` (cut from `main@d45a438`), closing `SGR-MAINT-02` Stage B and resolving all verified residual findings (`R-01` to `R-08`) from the Antigravity Gemini 4 v1 code review.

## Scoped Commits

1. `2829fd7` - `docs(plan): record owner approval of SGR-MAINT-06 v1`
2. `c5f6082` - `docs(governance): amend ADR-002 and add dependency audit policy`
3. `075757d` - `deps(security): upgrade Cucumber 13.3.0, Serenity 3.50.0, pin kanban 1.2.1 and clear audit`
4. `2020391` - `fix(gates): harden smoke safety, schema contract, 14-op validation and audit check`
5. `363e691` - `fix(screenplay): repair fulfilment, mock fidelity, NFR-1 latency, auth refresh and assertions`
6. `0e52edd` - `ci(security): pin Actions by SHA, add weekly dependency audit, timeouts and Compose healthchecks`
7. Documentation reconciliation, backlog v17, offline Kanban board regeneration, implementation log, walkthrough and plan Outcome update.

## Empirical Verification Evidence (Node `v24.18.0`, npm `11.16.0`, Docker-free)

- **`npm ci` and `npm ls --all`:** exit `0`; 163 packages; zero peer dependency errors; `semver@7.8.6` across all paths; native `zod@4.6.7` with no override; `glob` and `minimatch` absent from lockfile.
- **`npm audit --package-lock-only --omit=dev`:** exit `0` (`0` vulnerabilities).
- **`npm audit --package-lock-only`:** exit `0` (`0` vulnerabilities across all severities).
- **`npm run audit:ci`:** exit `0`.
- **`tsx scripts/check-dependency-audit.ts --strict-all` (live lockfile JSON):** exit `0` (`prod=0, full=0`).
- **`npm run lint:kanban`:** exit `0` offline via `portfolio-kanban-generator@1.2.1` (`20 ticket(s), 20 Done`, zero `npx --yes`).
- **`npm run test:dry-run`:** exit `0` (`9 scenarios, 58 steps`).
- **`npm run test:checkout -- --dry-run --format summary`:** exit `0` (`1 scenario, 10 steps` - `checkout_stateful.feature` only).
- **`npm run test:fulfilment -- --dry-run --format summary`:** exit `0` (`1 scenario, 16 steps` - `order_fulfilment.feature` only).
- **`npm run test:mutating -- --dry-run --format summary`:** exit `0` (`2 scenarios, 26 steps`).
- **`npm run verify`:** exit `0`
  - `typecheck`: 0 errors (including `tests/types/screenplay-boundaries.ts`).
  - `test:unit`: **111/111 passing across 23 suites** (up from 79/79 across 18 suites).
  - `check:smoke-safety`: 9 scenarios, 3 `@smoke`, 0 violations (recursive, deny-by-default).
  - `test:contract`: **50/50 passing across 7 suites** (all 14 GraphQL operations validated).
  - `test:smoke`: **3/3 passing** (runtime GraphQL AST mutation guard enabled).
  - `test:api`: **9/9 passing** (active NFR-1 latency enforcement and `Ensure.that` nested Serenity activities).
  - `check:reports`: `Complete reports: smoke=3, api=9; Kanban board staged; landing page generated.`
- **`docker compose -f docker/docker-compose.yml config --quiet`:** exit `0` (Docker-free YAML validation of `db`, `cache`, and `api` healthchecks).
- **Mandatory failing negative controls (NC-1 to NC-9):** all 9 controls proved to fail/reject injected violations before/after fixes (see [implementation log](../implementation-logs/2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md)).

## Operational State and Next Actions

- PR opened targeting `main` and left **unmerged** for owner (`Gary Brooks`) merge authority.
- Plan frontmatter remains `status: in-progress` and `delivered: in-progress` until owner merge and exact-main CI + Pages verification complete.
- Separate live pinned-Docker acceptance for `SGR-P2-02` remains tracked as an authorised follow-up per ADR-009 / `Q6(a)`.
- Post-merge follow-up in `test-automation-portfolio`: refresh paired handover `v9` and sync `portfolio-prompts/registry.yml`.
