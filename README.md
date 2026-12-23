# Saleor GraphQL Automation (P-12)

[![CI](https://github.com/GBrooks1970/saleor-graphql-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/GBrooks1970/saleor-graphql-automation/actions/workflows/ci.yml)
[![Node.js Version](https://img.shields.io/badge/node-24.15%2B-brightgreen.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Pattern: Screenplay](https://img.shields.io/badge/pattern-Screenplay-blueviolet.svg)](https://serenity-js.org/)
[![SUT: Saleor 3.23](https://img.shields.io/badge/SUT-Saleor%203.23-teal.svg)](https://saleor.io/)

Fourteenth portfolio project (`P-12`) demonstrating enterprise-grade GraphQL automation for headless e-commerce. Built against a containerised Saleor 3.23 core instance, the repository showcases contract testing with GraphQL Inspector, stateful BDD journeys with Serenity/JS and Cucumber, and non-destructive smoke safety profiles.

---

## Development Workflow

Use the [features](features/) for behaviour and the [pinned schema](schema/saleor-3.23.graphql)
for the API contract. Check the [decision register](docs/decision-register.md).
Keep maintenance decisions separate from feature work. Preserve the read-only smoke profile.

Use the [project contract](docs/project-contract.md) for local rules and gates.
An engineer or agent starting, resuming or delegating work should answer these questions.

  - **Which item is current?** Reconcile the [backlog](docs/backlog.md), branch,
    open PRs, latest handover and [plan index](docs/implementation-plans/_index.md).
    Resolve conflicting evidence first.
  - **Does it need a design?** Plan every substantive change, including documentation
    policy and dependencies. Within existing authority, investigation, planning,
    meaning-preserving typos, factual status updates and routine records are exempt.
    Record the reason. Keep local checks and publication rules.
  - **Who approved this version?** Use the [template](docs/templates/implementation-plan.template.md).
    Save and index the design, present it in full and stop. Record explicit owner approval
    for that version. Commit the approved plan and index before implementation.
    Ask the maintainer for missing evidence. Keep confidential material private.
  - **May work continue?** Check the item, version, scope and approval commit each time.
    A worklist alone is insufficient. Stop on missing, stale or superseded authority.
    Respect blocked, deferred, rejected and cancelled decisions.
    Present material changes as a linked revision for fresh approval. Unattended
    workers must report blockers and skip dependent work.

For the [deterministic gate](.github/workflows/ci.yml), use Node 24 with
`SALEOR_GRAPHQL_URL` unset in the test process. Run `npm ci` then `npm run verify`. Confirm the embedded service,
type and unit checks, smoke safety, both schema controls, API scenarios and report
validation. Verify applicable Pages publication on main.

The [live procedure](docs/live-sut-validation.md) is separate. Check the target and
Docker storage before any live work. Obtain specific authority for live mutations,
seeding and external environments. Never run checkout as smoke.

Work on a branch. Report passed, failed, blocked and skipped checks against the
tested revision.
Open a draft PR within authority. The owner decides each merge separately. Verify the
resulting commit and CI before recording delivery. Append the actual outcome and any
differences to the plan. Reconcile the index and affected records.

For handover, cite the revision, [implementation logs](docs/implementation-logs/),
[walkthroughs](docs/walkthroughs/) and outstanding evidence. State the next permitted
action and any decision the owner still needs to make.

## Key Features

1. **Screenplay Pattern with Serenity/JS 3.50 & Cucumber 13:** Modular, user-centric actors (`Guest`, `Customer`, `Admin`, `Staff`) equipped with a typed `CallGraphQL` Ability (headers, JWT Bearer auth, strict positive-integer timeouts, active NFR-1 latency enforcement, and typed error hierarchy) and `Ensure.that` living-documentation assertions.
2. **Contract Testing & Schema Diffing:** Baseline schema snapshot (`schema/saleor-3.23.graphql`) with 14-operation offline validation (`ALL_GRAPHQL_OPERATIONS`), bidirectional breaking and `Dangerous` criticality diff testing via `@graphql-inspector/core`, and truthful, fail-closed live introspection diffing (`npm run check:schema:live`) classified under ADR-010.
3. **Stateful BDD Journeys:** Business-readable Cucumber Gherkin scenarios testing catalogue querying (`FR-1`), JWT authentication and rotation (`FR-3`), stateful single-line checkout through `transactionCreate` and `checkoutComplete` (`FR-2`, `@checkout`), and staff order fulfilment via `orderFulfill` (`FR-5`, `@fulfilment`).
4. **Read-Only Smoke Profile (NFR-6):** Demo-safe `@smoke and not @mutating` profile guaranteed to execute zero side-effect mutations, verified by recursive AST tag inheritance, deny-by-default unmapped step rejection, and a runtime GraphQL AST mutation guard in `CallGraphQL`.
5. **Deterministic Docker SUT & Supply-Chain Hygiene:** Self-contained Docker Compose stack with pinned immutable digests (`saleor:3.23@sha256:ff3f5f5ebb...`, `postgres:15-alpine@sha256:fe0737ba56...`, `valkey:8.1-alpine@sha256:77643d1525...`), container healthchecks (`db`, `cache`, `api`), loopback-only host bindings (`127.0.0.1`), host-aware Docker storage (`D:\_DockerData` on `DESKTOP-5DD0NB0`, `E:\_DockerData` on other hosts, never `C:`), SHA-pinned CI Actions, and a weekly fail-closed dependency audit workflow (`.github/workflows/dependency-audit.yml`).

---

## Project Structure

```
saleor-graphql-automation/
├── .github/workflows/
│   ├── ci.yml                   # SHA-pinned verification & Pages deployment
│   ├── schema-monitor.yml       # Daily/manual upstream schema drift monitor
│   └── dependency-audit.yml     # Weekly/PR fail-closed dependency audit
├── cucumber.json                # Cucumber profiles (default, api, smoke)
├── design-document.md           # Architecture, requirements, and design
├── docker/                      # Pinned Docker Compose stack & environment files
│   ├── docker-compose.yml
│   ├── common.env
│   ├── backend.env
│   └── replica_user.sql
├── docs/                        # Backlog, ADRs, policies, and project contract
│   ├── backlog.md
│   ├── decision-register.md
│   ├── dependency-audit-policy.md
│   ├── live-sut-validation.md
│   ├── project-contract.md
│   ├── reporting.md
│   └── schema-monitoring.md
├── features/                    # Canonical Gherkin feature files
│   ├── catalogue_read.feature   # FR-1 catalogue read journey (@smoke)
│   ├── authentication.feature   # FR-3 JWT auth lifecycle journey
│   ├── checkout_stateful.feature # FR-2 stateful checkout journey (@checkout)
│   ├── order_fulfilment.feature # FR-5 staff order fulfilment journey (@fulfilment)
│   ├── support/                 # Cucumber hooks & typed SaleorWorld
│   └── step_definitions/        # Serenity/JS step definitions (Ensure.that)
├── schema/                      # Baseline GraphQL introspection schema
│   └── saleor-3.23.graphql
├── scripts/                     # Readiness, smoke safety, schema, audit, reports
├── src/
│   ├── mock/server.ts           # Deterministic embedded stateful Saleor mock
│   ├── support/                 # Strict env parsing, recursive features, shape guards
│   └── screenplay/              # Screenplay actors, abilities, operations, tasks, questions
│       ├── abilities/CallGraphQL.ts
│       ├── actors/prepareScenarioActors.ts
│       ├── operations/index.ts  # All 14 centralised GraphQL operations
│       ├── questions/
│       └── tasks/
└── tests/                       # Unit, contract, and type-boundary tests
    ├── unit/
    ├── contract/
    └── types/
```

---

## Quick Start

### Prerequisites
- Node.js 24.15+ (CI uses Node 24) and npm; Node 22.22.2+ is also supported by the installed Cucumber 13 and Serenity/JS 3.50 packages
- Docker Desktop (WSL2 engine configured on the host's approved Docker data drive per workspace `AGENTS.md`: `D:\_DockerData` on `DESKTOP-5DD0NB0`, or `E:\_DockerData` on other hosts; never `C:`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Deterministic Gate
```bash
npm run verify
```

The gate always starts the embedded SUT unless `SALEOR_GRAPHQL_URL` is explicitly configured, so a running local Saleor instance cannot make deterministic verification environment-dependent. For the separate pinned-Docker acceptance procedure, including database migration and deterministic seeding, follow [docs/live-sut-validation.md](docs/live-sut-validation.md).

---

## Available Scripts

| Command | Description |
|:---|:---|
| `npm run typecheck` | Validates TypeScript types across the project |
| `npm run test:unit` | Executes unit tests for abilities, error parsers, and safety guards |
| `npm run test:contract` | Executes bidirectional schema diff contract tests |
| `npm run check:schema` | Baseline parse check, not a drift check (ADR-011): fails on a missing, empty or malformed baseline. Drift is detected by `check:schema:live` and `monitor:schema` |
| `npm run monitor:schema` | Downloads the official 3.23 schema by default; optional live introspection; retained drift reports |
| `npm run check:schema:live` | Diffs live Saleor introspection schema against baseline, failing closed on unreachable endpoints, bare `--endpoint`, or domain breaks (ADR-010); surfaces `Dangerous` changes separately |
| `npm run check:smoke-safety`| Asserts recursively across `features/**/*.feature` that no `@mutating` or unmapped step appears in `@smoke`; fails on missing/empty folders, unparsed files, or zero `@smoke` scenarios |
| `npm run test:smoke` | Runs read-only smoke scenarios with runtime `CallGraphQL` GraphQL AST mutation blocking |
| `npm run test:api` | Runs full BDD GraphQL journey suite (9 scenarios across catalogue, auth, checkout and fulfilment) |
| `npm run test:dry-run` | Compiles and validates all 9 Gherkin scenarios without executing hooks/steps (wraps `node --import tsx` for Windows and Linux CLI compatibility) |
| `npm run test:checkout` | Runs strictly the `@checkout` stateful checkout journey (`features/checkout_stateful.feature`) |
| `npm run test:fulfilment` | Runs strictly the `@fulfilment` staff order fulfilment journey (`features/order_fulfilment.feature`) |
| `npm run test:mutating` | Runs all `@mutating` journeys (`checkout_stateful.feature` and `order_fulfilment.feature`) |
| `npm run audit:ci` | Fail-closed offline lockfile audit (`0` production vulnerabilities; `0` high/critical full-graph vulnerabilities) |
| `npm run verify` | Clean reports, typecheck, unit, smoke-safety, contract (14 operations), smoke, API tests, and report integrity |
| `npm run check:reports` | Validate complete passing smoke/API reports, stage the Kanban board and build the documentation landing page |
| `npm run kanban:sync` | Regenerate the implementation Kanban board from `docs/backlog.md` offline via lockfile-pinned `portfolio-kanban-generator@1.2.1` |
| `npm run lint:kanban` | Fail offline when the committed Kanban board is out of step with `docs/backlog.md` (runs in CI without `npx --yes`) |
| `npm run sut:up` / `npm run sut:down` | Starts or stops the pinned Docker SUT without deleting its seeded volumes |
| `npm run sut:migrate` / `npm run sut:seed` | Applies Saleor migrations and creates the deterministic sample dataset |

> **CLI note (Windows & Linux):** Running Cucumber directly against TypeScript step definitions requires Node's `tsx` loader (`node --import tsx node_modules/@cucumber/cucumber/bin/cucumber.js --dry-run --format summary`). Prefer `npm run test:dry-run` and the other `npm run test:*` scripts, which wrap `scripts/run-cucumber.mjs` cleanly.

---

## Architecture & Design Decisions

See [design-document.md](design-document.md) and [docs/decision-register.md](docs/decision-register.md) for detailed architecture, requirements tracing, and ADRs.

## Living Documentation

`npm run verify` produces `target/site/serenity/index.html`, linking separate full API and read-only smoke reports. Open it through a local HTTP server; see [reporting instructions](docs/reporting.md) for browsing, CI artifacts and Pages setup. Reports describe the embedded mock SUT by default. [Published living documentation](https://gbrooks1970.github.io/saleor-graphql-automation/) was verified after PR #19 deployment.

The same site publishes the implementation Kanban board at [`/kanban/`](https://gbrooks1970.github.io/saleor-graphql-automation/kanban/). The board, [`saleor-graphql-automation_implementation-kanban_v1.html`](saleor-graphql-automation_implementation-kanban_v1.html), is generated from [`docs/backlog.md`](docs/backlog.md) by the shared `portfolio-kanban-generator@1.2.1` (`risk-block` dialect). After editing the backlog, run `npm run kanban:sync` and commit the board; CI runs `npm run lint:kanban` before `verify` and fails when the two disagree. `check:reports` copies the board into the site and refuses a missing or trivial board.

## Upstream Schema Monitor & Dependency Audit

The separate daily/manual schema monitor workflow downloads the official Saleor 3.23 schema by default, compares it with the reviewed baseline (separating `Domain breaking`, `Dangerous`, `Specification directive`, and `Non-breaking` changes) and retains JSON/Markdown drift reports. Live introspection is optional. See [schema monitoring](docs/schema-monitoring.md) for the 07:17 UTC schedule, source settings, notification behaviour and reviewed baseline promotion. The first scheduled run `39107672846` passed on main `4660ce0`, with matching retained reports; notification settings are verified for GitHub/email on failed workflows only, while actual failure-alert delivery remains untested.

Automated weekly lockfile scanning runs every Monday at 06:00 UTC (plus `workflow_dispatch` and path-filtered PR checks) in [`.github/workflows/dependency-audit.yml`](.github/workflows/dependency-audit.yml), validated fail-closed by `scripts/check-dependency-audit.ts` under [docs/dependency-audit-policy.md](docs/dependency-audit-policy.md).
