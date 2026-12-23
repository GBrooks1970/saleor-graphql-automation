---
version: 1
created: 2026-12-21T22:58Z
updated: 2026-12-21T22:58Z
project: saleor-graphql-automation
type: policy
language: en-GB
---

# Dependency Audit Policy: saleor-graphql-automation

This policy governs dependency vulnerability scanning, fail-closed CI gating, weekly scheduled monitoring, scoped npm overrides, and documented exceptions under portfolio umbrella plan `XPS-01` (Decisions D4 and D6) and project plan `SGR-MAINT-06`.

## 1. Fail-closed audit thresholds

Every pull request, `main` push, and weekly scheduled audit evaluates `package-lock.json` offline against npm advisories using `--package-lock-only` (preventing lifecycle script execution during scanning):

  - **Production dependency graph (`--omit=dev`):** **0 vulnerabilities permitted across all severities** (`info`, `low`, `moderate`, `high`, `critical`). Any non-zero production finding fails CI immediately.
  - **Full dependency graph (production + devDependencies):** **0 `high` or `critical` vulnerabilities permitted**. `moderate` and `low` dev-only vulnerabilities are tracked, reported in the workflow summary, and remediated promptly; passing `--strict-all` to `scripts/check-dependency-audit.ts` fails on any `moderate` finding as well.
  - **Local and PR gate command:** `npm run audit:ci` executes:
    ```
    npm audit --package-lock-only --omit=dev && npm audit --package-lock-only --audit-level=high
    ```

## 2. Fail-closed evidence validation (`scripts/check-dependency-audit.ts`)

Scheduled and pull-request runs of `.github/workflows/dependency-audit.yml` capture raw JSON audit reports (`target/audit/audit-prod.json` and `target/audit/audit-full.json`) and validate them with `scripts/check-dependency-audit.ts`.

The validator fails closed (exit code `1`) on any of the following conditions:

  - Missing, unreadable, or empty report file.
  - Invalid JSON or non-object root payload.
  - Missing or non-numeric `metadata.vulnerabilities` counts (`info`, `low`, `moderate`, `high`, `critical`).
  - Any vulnerability (`> 0`) in the production report.
  - Any `high` or `critical` vulnerability (`> 0`) in the full report (or any `moderate` vulnerability when `--strict-all` is enabled).

The script also writes a Markdown summary (`target/audit/summary.md`) appended to `$GITHUB_STEP_SUMMARY`. Generated artefacts in `target/audit/` are retained for 7 days (`if: always()`, `if-no-files-found: error`) and ignored by Git.

## 3. Weekly scheduled workflow

`.github/workflows/dependency-audit.yml` runs on three triggers:

  - **Schedule:** Mondays at `06:00 UTC` (`cron: '0 6 * * 1'`).
  - **Manual dispatch:** `workflow_dispatch`.
  - **Pull requests:** path-filtered on `.github/workflows/dependency-audit.yml`, `package.json`, `package-lock.json`, `docs/dependency-audit-policy.md`, and `scripts/check-dependency-audit.ts`.

Workflow hardening invariants:

  - `permissions: { contents: read }` only.
  - `concurrency: { group: dependency-audit-${{ github.ref }}, cancel-in-progress: false }`.
  - `timeout-minutes: 10`.
  - Every third-party Action pinned to a verified 40-character commit SHA with `persist-credentials: false`.

## 4. Scoped npm overrides and removal triggers

Scoped `overrides` in `package.json` are permitted only as bounded, owner-approved mitigations when an upstream direct dependency exact-pins a vulnerable transitive patch and a compatible patch exists on the same major/minor line.

| Override path | Pinned version | Advisory mitigated | Status | Removal trigger |
|---|---|---|---|---|
| `overrides["@serenity-js/html-reporter"].zod` | `4.6.6` (retired) | `GHSA-mrhx-c7xc-m3w5` (HIGH) | **Retired (2026-12-21, `SGR-MAINT-06`)** | Met natively by upgrading `@serenity-js/html-reporter` to `3.50.0` (declares `zod: "4.6.7"`). |
| `overrides["@cucumber/cucumber"].semver` | `7.8.6` | `GHSA-rfgr-cjwv-66j6` (MODERATE, ReDoS in `semver` `7.0.0 - 7.8.5`) | **Active (approved 2026-12-21, `SGR-MAINT-06` Q2(a))** | Delete this override as soon as an upstream `@cucumber/cucumber` release declares `semver >= 7.8.6` natively. |

## 5. Exception schema

No unapproved vulnerability exceptions are allowed. If a future dev-only `moderate` or `low` advisory has no safe upstream fix and cannot be cleared by a compatible patch override, an exception requires explicit owner approval recorded with all six fields below:

| Field | Requirement |
|---|---|
| `advisory` | Exact GHSA or CVE identifier and severity. |
| `packagePath` | Dependency path from `npm explain <pkg>`. |
| `owner` | Named approving owner (`Gary Brooks`). |
| `reason` | Concrete technical justification why the advisory is not exploitable or why no safe upgrade exists. |
| `expiry` | ISO-8601 review date (`YYYY-MM-DD`, maximum 90 days). |
| `trackingLink` | Backlog item ID (`docs/backlog.md`) or implementation plan link. |

## 6. Current verified baseline (`SGR-MAINT-06`, 2026-12-21)

  - **Direct framework alignment:** `@cucumber/cucumber@13.3.0`, `@serenity-js/*@3.50.0`, `portfolio-kanban-generator@1.2.1` (exact pin in `devDependencies`, zero transitive dependencies, replacing `npx --yes`).
  - **Retired transitive chains:** `glob@13.0.6` and `minimatch@10.2.6` removed completely by Cucumber 13; `overrides["@serenity-js/html-reporter"].zod` deleted.
  - **Target audit counts:** `0` vulnerabilities on `--omit=dev`; `0` vulnerabilities across all severities on the full lockfile.
