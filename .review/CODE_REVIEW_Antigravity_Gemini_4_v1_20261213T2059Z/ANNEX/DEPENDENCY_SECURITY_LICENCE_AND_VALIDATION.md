# Annex: Dependency, Security, Licence, and Validation Evidence

[<- Back to Index](../00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Previous: Migration Plans](../07_MIGRATION_PLANS.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)

## 1. Validation Commands Run and Skipped (2026-12-13)

All checks ran locally on Windows 11 against `main` commit `da033db0104e12cee58086646965c336c9601794` using Node `v24.18.0` and npm `11.16.0`, with `SALEOR_GRAPHQL_URL` unset.

| Command | Outcome | Observed Result |
|---|---|---|
| `npm run verify` | PASS (exit `0`, 111.6 s) | `tsc --noEmit` (0 errors); `test:unit` (56/56 pass, 14 suites); `check:smoke-safety` (9 scenarios, 3 `@smoke`, 0 violations); `test:contract` (35/35 pass, 6 suites); `test:smoke` (3/3 pass); `test:api` (9/9 pass, Order `#21` in embedded SUT); `check:reports` (`smoke=3, api=9; landing page generated`). |
| `npm run check:schema` | PASS (exit `0`) | Loaded 1,482 baseline types; baseline self-consistency check passed offline. |
| `npx cucumber-js --profile default --dry-run` | FAIL (exit `1`) | `ERR_MODULE_NOT_FOUND` resolving `prepareScenarioActors.js` imported from `features/support/hooks.ts` because `cucumber.json` requires `--import tsx` (`R-08`). |
| `npx cucumber-js --profile smoke --dry-run` | FAIL (exit `1`) | Same `ERR_MODULE_NOT_FOUND` without `--import tsx` (`R-08`). |
| `node --import tsx node_modules/@cucumber/cucumber/bin/cucumber.js --profile default --dry-run --format summary` | PASS (exit `0`) | `9 scenarios (9 skipped), 49 steps (49 skipped)`. |
| `node --import tsx node_modules/@cucumber/cucumber/bin/cucumber.js --profile smoke --dry-run --format summary` | PASS (exit `0`) | `3 scenarios (3 skipped), 11 steps (11 skipped)`. |
| `node --import tsx node_modules/@cucumber/cucumber/bin/cucumber.js --profile api --tags "@mutating" --dry-run --format summary` | PASS (exit `0`) | `2 scenarios (2 skipped), 24 steps (24 skipped)` - confirms `npm run test:checkout` selects both `checkout_stateful.feature` and `order_fulfilment.feature` (`R-06`). |
| `docker compose -f docker/docker-compose.yml config --quiet` | PASS (exit `0`) | Compose YAML parses cleanly with all sha256 digests and loopback bindings. |
| `npm audit --audit-level=high --package-lock-only --ignore-scripts` | PASS (exit `0`) | `0 critical, 0 high, 2 moderate, 0 low`. |
| `npm audit --package-lock-only --ignore-scripts` | FAIL (exit `1`) | 2 moderate vulnerabilities (`glob`, `minimatch`; 5 advisories total). |
| Read-only negative probes (inline `node --import tsx`) | OBSERVED | Confirmed: (1) `check-schema-contract.ts --endpoint` exits `0` offline (`R-03`); (2) `validateSmokeSafety` returns `0` scenarios / `0` violations for empty, missing, and nested directories (`R-01`); (3) `getActor()` throws `ConfigurationError` (`R-08`); (4) `CallGraphQL` non-numeric env vars yield `NaN` and `null` JSON classifies as `NETWORK` (`R-04`); (5) all 5 Phase-1 inline GraphQL documents validate with `[]` errors against `schema/saleor-3.23.graphql` (`R-03`). |

### Intentionally Skipped Checks

- Starting Docker Compose Saleor services (`npm run sut:up`, `npm run sut:migrate`, `npm run sut:seed`).
- Live readiness polling (`npm run sut:wait`), live schema introspection (`npm run check:schema:live`), live upstream SDL download (`npm run monitor:schema`), and live E2E execution against Saleor 3.23.
- Node 22 runtime execution (only Node `v24.18.0` is installed locally).

## 2. Dependency, Audit, and Lockfile Pass

- **Lockfile state:** [package-lock.json](../../../package-lock.json) is committed, uses lockfile v3, and tracks 212 total packages (6 prod, 207 dev, 28 optional; overlapping counts per npm audit metadata). Last dependency update was commit `10319df` (`2026-11-03`, `SGR-MAINT-02` Stage A).
- **Direct dependency freshness (`npm outdated` on 2026-12-13):**

| Package | Section | Declared | Locked | Latest | Notes |
|---|---|---|---|---|---|
| `@graphql-inspector/core` | dependencies | `^4.2.1` | `4.2.2` | `9.1.0` | 5 major versions behind; clean in `npm audit`. |
| `graphql` | dependencies | `^16.10.0` | `16.14.2` | `17.1.0` | Minor `16.15.0` wanted; major `17.1.0` available. |
| `@cucumber/cucumber` | devDependencies | `^12.9.0` | `12.9.0` | `13.3.0` | Brings vulnerable `glob@13.0.6` / `minimatch@10.2.6`; `13.3.0` removes them (`SGR-MAINT-02` Stage B). |
| `@serenity-js/core`, `cucumber`, `console-reporter`, `assertions` | devDependencies | `^3.44.1` | `3.46.0` | `3.49.1` | `@serenity-js/assertions` has 0 imports (`R-08`). |
| `@serenity-js/html-reporter`, `web` | devDependencies | `3.46.0` | `3.46.0` | `3.49.1` | `@serenity-js/web` is a declared `peerDependency` of `html-reporter`. `html-reporter@3.49.1` now natively depends on `zod: "4.6.6"` (meeting Stage A override removal trigger). |
| `@types/node` | devDependencies | `^22.13.0` | `22.20.1` | `26.6.12` | Matches lower `engines.node` floor (`^22.22.2 || ^24.15.0`). |
| `tsx` | devDependencies | `^4.23.1` | `4.23.13` | `4.23.16` | Minor patch lag only. |
| `typescript` | devDependencies | `^5.7.3` | `5.9.3` | `7.0.2` | Current on 5.x line. |
| `zod` (override under `html-reporter`) | overrides | `4.6.6` | `4.6.6` | - | Active scoped override in [package.json](../../../package.json) lines 48-52; removable upon upgrading `html-reporter` to `3.49.1`. |

- **Empirical `npm audit` findings (2026-12-13, lockfile-only, scripts ignored):**
  - `node_modules/glob` (`13.0.6`, affected `<=14.0.5`, **moderate**, devDependency via `@cucumber/cucumber@12.9.0`):
    - `GHSA-3g3m-2fjr-6pw4` (CWE-400): AbortSignal cancellation bypass allows post-timeout filesystem traversal (`>=9.0.0 <13.0.7`).
    - `GHSA-qxr8-q827-836c` (CWE-400/405/770): `ignore` patterns lack `braceExpandMax` limit (`>=13.0.5 <=14.0.5`).
    - `GHSA-c6wh-w8c3-cv3g` (CWE-20/693): Absolute `ignore` pattern silently bypassed when `root`/`cwd` path contains braces (`<=14.0.5`).
  - `node_modules/minimatch` (`10.2.6`, affected `7.0.0 - 11.0.7`, **moderate**, devDependency via `glob`):
    - `GHSA-g3hv-75wg-m249` (CWE-405): Potential denial of service via globparts amplification (`>=7.0.0 <11.0.1`).
    - `GHSA-c859-jr93-m5j4` (CWE-116, CVSS 5.4): `minimatch.escape()` output mismatch (`>=7.4.0 <=11.0.7`).

## 3. Security, Secrets, and Injection Surface Pass

- **Committed secrets check:** No production secrets, API tokens, or private keys were found in tracked files. Development-only test fixtures are explicitly labelled as non-production across [docker/backend.env](../../../docker/backend.env) (lines 1-13: `SECRET_KEY=secret_saleor_graphql_automation_key_323_ci`, `DATABASE_URL=postgres://saleor:saleor@db:5432/saleor`), [docker/docker-compose.yml](../../../docker/docker-compose.yml) (lines 37-40: `saleor`/`saleor`), [docker/replica_user.sql](../../../docker/replica_user.sql) (lines 1-11: `saleor_read`/`saleor_read`), and step/mock fixtures (`admin@example.com`/`admin`, `customer@example.com`/`validPass123`).
- **Network exposure:** All published Docker host ports in [docker/docker-compose.yml](../../../docker/docker-compose.yml) (lines 6, 34, 49) bind exclusively to `127.0.0.1`. The embedded mock server in [server.ts](../../../src/mock/server.ts) (line 908) binds exclusively to `127.0.0.1` on an ephemeral port.
- **Injection & untrusted-input surfaces:**
  - [check-reports.ts](../../../scripts/check-reports.ts) (lines 34-36, 59-61) parses `data.js` strictly via `JSON.parse` (no `eval`/VM execution, verified by negative test in `reports.spec.ts` line 52) and HTML-escapes `GITHUB_SHA` before writing `index.html`.
  - [monitor-schema.ts](../../../scripts/monitor-schema.ts) (lines 34-47, 96-108) enforces `http:`/`https:` schemes, rejects embedded credentials/queries/fragments, escapes Markdown metacharacters in `summary.md`, and caps decoded SDL streams at 10 MiB.
  - [run-cucumber.mjs](../../../scripts/run-cucumber.mjs) (lines 9-17) and [clean-reports.mjs](../../../scripts/clean-reports.mjs) (lines 6-9) validate suite allowlists and directory containment before `rmSync`, and invoke Cucumber via `spawnSync` with an argument array (no shell interpolation).
  - [server.ts](../../../src/mock/server.ts) (lines 884-888) accumulates request body chunks without a byte cap (low risk because it binds strictly to loopback during local tests).
  - Both GitHub Actions workflows ([ci.yml](../../../.github/workflows/ci.yml) and [schema-monitor.yml](../../../.github/workflows/schema-monitor.yml)) default to `permissions: { contents: read }`, scoping `pages: write` and `id-token: write` strictly to `deploy-pages` on `main` pushes.

## 4. Licence Pass

- **Repository licence:** Declared consistently as `MIT` in [LICENSE](../../../LICENSE) (lines 1-21, Copyright (c) 2026 Gary Brooks), [package.json](../../../package.json) (line 5), and [README.md](../../../README.md) (line 5 badge).
- **SUT licence:** Saleor 3.23 is referenced accurately as `BSD-3-Clause` in [design-document.md](../../../design-document.md) (line 7) and portfolio `registry.yml`; no Saleor application source code is vendored into this repository (only the GraphQL SDL baseline and container digest reference).

## 5. Observed GitHub State (Read-Only, 2026-12-13)

- **Default branch head:** `da033db0104e12cee58086646965c336c9601794` (`Merge pull request #30 from GBrooks1970/docs/p15-batch2-candidates`).
- **Open PRs observed:** PR #31 (`Propose negative controls for SGR-MAINT-03 to 05 (plan v1)` on branch `docs/sgr-maint-03-05-plan`, opened `2026-12-13T14:36:59Z`, CI run `49122519581` passed). Not merged on `main`, so findings in this review reflect `main` at `da033db`.
- **Recent `main` CI & monitor runs observed via `gh run list`:**
  - `CI` on `main` (`da033db`): run `49120018223` (`2026-12-13T14:13:10Z`) - `success`.
  - `Upstream schema monitor` (`schedule` on `main` `c6805d0`): run `49038177164` (`2026-12-12T23:06:27Z`) - `success`.

---

[<- Previous: Migration Plans](../07_MIGRATION_PLANS.md) | [Back to Index](../00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md)
