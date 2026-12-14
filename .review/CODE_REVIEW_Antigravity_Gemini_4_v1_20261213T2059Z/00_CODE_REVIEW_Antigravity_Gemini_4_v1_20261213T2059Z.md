# Code Review: Saleor GraphQL Automation

**Reviewer:** AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:59Z
**Scope:** Full repository review at `main` commit `da033db0104e12cee58086646965c336c9601794` (115 tracked files; 54 TypeScript files totalling 5,931 lines; 2 `.mjs` scripts; 4 Gherkin feature files; Docker Compose SUT stack; 2 GitHub Actions workflows; canonical backlog v13).
**Validation Posture:** Lightweight Docker-free verification executed locally on Windows 11 with Node `v24.18.0` and npm `11.16.0` (`npm run verify`, `npm run check:schema`, `tsx`-loaded Cucumber dry-runs, `docker compose config --quiet`, and `npm audit --package-lock-only --ignore-scripts`). Live Docker Saleor container boot and live E2E runs were intentionally skipped per review constraints.

## Table of Contents

1. [Executive Summary](01_EXECUTIVE_SUMMARY.md) - Overall design and code quality judgement, main highlights, pedagogical value, validation outcomes, and backlog alignment summary.
2. [Risks and Issues](02_RISKS_AND_ISSUES.md) - Eight prioritised findings (R-01 to R-08, ordered HIGH to LOW) with repository-relative line references, empirical probes, impact, backlog cross-checks, and remediation strategies.
3. [Project Review - Saleor GraphQL Automation](03_PROJECT_REVIEWS/PROJECT_001_SALEOR_GRAPHQL_AUTOMATION.md) - Single-repository review covering architecture, maintainability, test coverage, deferred/unauthorised items, runtime isolation, auth/data assumptions, CI, and documentation.
4. [Cross-Cutting Analysis](04_CROSS_PROJECT_ANALYSIS.md) - Cross-cutting intra-repository evaluation across all nine template dimensions (tool/code agnosticism, single source of truth, contract compliance, Screenplay parity, script wrappers, documentation alignment, logging, and coverage metrics).
5. [Recommendations](05_RECOMMENDATIONS.md) - Prioritised refactors, immediate next steps, future portfolio ideas, and five recorded owner decisions from this unattended review.
6. [Architecture Assessment](06_ARCHITECTURE_ASSESSMENT.md) - Evaluation against the Test Pyramid, SOLID, KISS, YAGNI, GraphQL/SDL contract discipline (adapted from REST + OpenAPI), ISTQB test design techniques, and pedagogical commenting.
7. [Migration Plans](07_MIGRATION_PLANS.md) - Concrete phased plans for consolidating feature/operation contracts, strengthening local Docker Compose workflows, and tightening GitHub Actions CI/monitoring gates.
8. [Annex: Dependency, Security, Licence, and Validation Evidence](ANNEX/DEPENDENCY_SECURITY_LICENCE_AND_VALIDATION.md) - Complete command-by-command validation log, dependency/audit/licence pass, secret-hygiene check, and live GitHub state observed at review time.

## Structure Summary

This is a single-repository portfolio review following the shared portfolio code-review template customisation rules. `03_PROJECT_REVIEWS/` holds only `PROJECT_001_SALEOR_GRAPHQL_AUTOMATION.md`, `04_CROSS_PROJECT_ANALYSIS.md` examines cross-cutting alignment across the test harness, embedded mock SUT, schema scripts, Docker stack, GitHub Actions workflows, and documentation, and `ANNEX/` isolates detailed audit tables and validation output without cluttering the narrative sections. All findings are cross-checked against [docs/backlog.md](../../docs/backlog.md) (v13, 2026-12-13) and the earlier Codex v1 review (`2026-09-10T18:05Z`, at `d76e094`) to separate resolved historical work from live defects.

## Key Findings

- **HIGH - R-01 (Smoke-safety blind spots):** [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) (lines 83-105, 132-143) scans only top-level `.feature` files (missing subdirectories that Cucumber loads via `features/**/*.feature`), exits `0` when `features/` is missing or empty (matching unauthorised candidate `SGR-MAINT-03`), and defaults to allowing unmapped steps unless a narrow keyword regex matches.
- **HIGH - R-02 (Fulfilment task and mock fidelity defects - contradicts `docs/backlog.md` SGR-P2-02):** [FulfillOrder.ts](../../src/screenplay/tasks/FulfillOrder.ts) (lines 56-62, 89-93) ignores available stock counts, falls back to a hardcoded Saleor warehouse ID, selects `[0]` instead of the latest fulfilment, and fabricates a synthetic `'FULFILLED'` record when `fulfillments` is empty. Meanwhile [server.ts](../../src/mock/server.ts) (lines 575, 831-857) omits staff auth on `order(id:)` and omits warehouse/stock validation in `orderFulfill`, contradicting `SGR-P2-02` AC #5 marked Done in [backlog.md](../../docs/backlog.md) (line 84).
- **HIGH - R-03 (Schema contract bypass, `Dangerous` conflation, and incomplete operation coverage):** [check-schema-contract.ts](../../scripts/check-schema-contract.ts) (lines 88, 111-121, 138-153) silently falls back to offline self-comparison and exits `0` when `--endpoint` is passed without a URL value (empirically reproduced), lumps `CriticalityLevel.Dangerous` into `nonBreaking`, lacks runtime JSON shape guards (`SGR-MAINT-04`) and bad-baseline negative tests (`SGR-MAINT-05`), and [checkout-operations.spec.ts](../../tests/contract/checkout-operations.spec.ts) omits the five Phase-1 GraphQL documents embedded inside task classes.
- **MEDIUM - R-04 (Unwired NFR-1 latency enforcement and silent `NaN` env handling - contradicts `docs/backlog.md` SGR-P2-03 & `design-document.md`):** `assertLatencyWithin()` and `LastOperationLatency` have zero callers outside unit tests despite [design-document.md](../../design-document.md) (line 40) claiming active enforcement; non-numeric `SALEOR_GRAPHQL_TIMEOUT_MS` / `SALEOR_GRAPHQL_MAX_LATENCY_MS` silently disable both fetch timeouts and latency checks, and `null` JSON responses are misclassified as `NETWORK` (`status: 0`).
- **MEDIUM - R-05 (Dependency audit drift and met override-removal trigger):** Current `npm audit` (2026-12-13) reports 2 moderate packages (`glob` with 3 advisories, `minimatch` with 2 advisories; `0 HIGH`) under `@cucumber/cucumber@12.9.0` with no CI audit step, while upstream `@serenity-js/html-reporter@3.49.1` now natively declares `zod: "4.6.6"`, meeting the `SGR-MAINT-02` Stage A override-removal trigger in [backlog.md](../../docs/backlog.md) (line 160).

## Navigation Guide

1. Read [Executive Summary](01_EXECUTIVE_SUMMARY.md) for the high-level verdict, strengths, and exact validation scope.
2. Review [Risks and Issues](02_RISKS_AND_ISSUES.md) in priority order (`R-01` through `R-08`); each risk cross-references [docs/backlog.md](../../docs/backlog.md) and links directly to source lines.
3. Consult [Project Review](03_PROJECT_REVIEWS/PROJECT_001_SALEOR_GRAPHQL_AUTOMATION.md) and [Cross-Cutting Analysis](04_CROSS_PROJECT_ANALYSIS.md) for subsystem-level observations across runtime lifecycle, auth/data setup, CI, Docker, and documentation drift.
4. Use [Recommendations](05_RECOMMENDATIONS.md) and [Migration Plans](07_MIGRATION_PLANS.md) to plan triage and follow-up PRs, and inspect [Architecture Assessment](06_ARCHITECTURE_ASSESSMENT.md) and [Annex](ANNEX/DEPENDENCY_SECURITY_LICENCE_AND_VALIDATION.md) for deep technical and audit evidence.

---

[Next: Executive Summary ->](01_EXECUTIVE_SUMMARY.md)
