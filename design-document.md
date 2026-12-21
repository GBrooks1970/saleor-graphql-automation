# Design Document: Saleor GraphQL Automation (P-12)

**Status:** Approved & Active (Phases 1 to 3 Delivered; Hardened under SGR-MAINT-06)
**Author:** Gary Brooks  
**Date:** 2026-09-04 (updated 2026-12-21)  
**Version:** 1.1  
**Target SUT:** Saleor Core 3.23 (BSD-3-Clause)  
**Execution Framework:** Serenity/JS 3.50.x + Cucumber 13.x + TypeScript + GraphQL Inspector  

---

## 1. Executive Summary

This repository delivers the fourteenth portfolio project (`P-12`), establishing an enterprise-grade GraphQL automation suite for modern headless e-commerce. Built against a containerised Saleor 3.23 SUT, the framework demonstrates:
- **Contract Testing:** Automated schema introspection snapshotting, 14-operation offline validation (`ALL_GRAPHQL_OPERATIONS`), and bidirectional breaking/dangerous-change diff gating via `@graphql-inspector/core`, with fail-closed live checking and ADR-010 specification directive classification.
- **Screenplay Pattern:** Modular, business-readable Actor-Task-Question interactions (`Guest`, `Customer`, `Admin`, `Staff`) using `@serenity-js/core`, `@serenity-js/assertions` (`Ensure.that`), and a custom, typed `CallGraphQL` Ability.
- **Stateful BDD Journeys:** End-to-end e-commerce workflows covering catalogue browsing, password JWT authentication with token refresh, stateful single-line checkout with transaction payments, and staff order fulfilment (`features/order_fulfilment.feature`, with separate live pinned-Docker acceptance tracked as an authorised follow-up per ADR-009). Future roadmap enhancements include multi-line cart checkout and multi-factor authentication (MFA).
- **Read-only Smoke Profile:** NFR-6 compliant `@smoke and not @mutating` test lane safe for executing against demo and production environments, guarded by recursive AST tag inheritance, deny-by-default step classification (`KNOWN_STEP_OPERATIONS`), and a runtime `CallGraphQL` GraphQL AST mutation guard.
- **Reproducible SUT Orchestration & Supply-Chain Hygiene:** Docker Compose environment pinned to immutable image digests with service healthchecks (`db`, `cache`, `api`) and host-aware Docker storage rules (`D:\_DockerData` on `DESKTOP-5DD0NB0`, `E:\_DockerData` on other hosts, never `C:` per workspace `AGENTS.md`), plus SHA-pinned CI workflows and weekly lockfile dependency auditing (`.github/workflows/dependency-audit.yml`).

---

## 2. Requirements Baseline

### Functional Requirements (FR)
- **FR-1: Catalogue Browsing & Querying (Read-Only) [Delivered — Phase 1]**
  - Anonymous customer can query product collections, filter by channel (`default-channel`), retrieve pricing details, and paginate forward across product edges.
- **FR-2: Stateful Checkout Lifecycle (Mutations) [Delivered — Phase 2]**
  - Customer discovers available product variant, creates checkout, attaches line, assigns billing and delivery addresses, selects shipping method, creates payment transaction, and triggers `checkoutComplete` producing a confirmed Order.
- **FR-3: Authentication & Authorisation Lifecycle [Delivered — Phase 1]**
  - Public customer logs in via password `tokenCreate`, receives RS256 JWT and refresh token, executes authenticated queries, refreshes tokens via `tokenRefresh`, and verifies rejection of invalid credentials. (Note: Multi-factor authentication is a planned future roadmap capability).
- **FR-4: Schema Contract & Breaking Change Diffing [Delivered — Phase 1 & TRIAGE-02]**
  - Offline baseline schema (`schema/saleor-3.23.graphql`) validated offline and compared against active runtime schema via `check:schema:live`. Diff gate detects breaking changes with fail-closed probing and ADR-010 specification directive classification.
- **FR-5: Staff Order Fulfilment & Lifecycle Transitions [Delivered — Phase 2 (SGR-P2-02); Hardened in SGR-MAINT-06]**
  - Staff user locates confirmed orders, validates available unallocated warehouse stock without hardcoded IDs, issues `orderFulfill`, verifies real fulfilment records, and transitions order status to `FULFILLED` (`features/order_fulfilment.feature`). Deterministic embedded-mock evidence is verified in `npm run verify`; separate live pinned-Docker acceptance remains tracked as an authorised follow-up per ADR-009.
- **FR-6: Fault Tolerance & Typed Error Handling [Delivered — SGR-P2-03]**
  - Queries/mutations validate typed GraphQL errors (`AccountError`, `CheckoutError`, `OrderError`) and assert code/field-level diagnostic accuracy. Comprehensive unified typed error handling across all tasks implemented via `GraphQLOperationError` hierarchy and `requireOperationPayload` / `requireTransportSuccess`.

### Non-Functional Requirements (NFR)
- **NFR-1: Latency Tracking & SLA Telemetry [Delivered — SGR-P2-03; Active Enforcement in SGR-MAINT-06]:** Each GraphQL operation records execution latency in `CallGraphQL`. Active SLA threshold enforcement (`assertResponseLatency` invoked inside `requireTransportSuccess()` across all 14 Screenplay Tasks, plus `assertLatencyWithin` and `LastOperationLatency`, configurable via positive-integer-validated `SALEOR_GRAPHQL_MAX_LATENCY_MS`, default 2,000 ms) fails immediately when latency exceeds budget.
- **NFR-2: Error Categorisation & Assertions [Delivered — SGR-P2-03; Hardened in SGR-MAINT-06]:** Framework differentiates between HTTP-level transport errors, timeout aborts (`AbortSignal.timeout`), invalid/non-object JSON payloads, top-level GraphQL syntax/validation errors, and domain-level mutation errors via a unified typed error hierarchy (`GraphQLTimeoutError`, `GraphQLNetworkError`, `GraphQLHttpError`, `GraphQLInvalidJsonError`, `GraphQLSyntaxError`, `GraphQLDomainError`).
- **NFR-3: Test Independence & Data Isolation [Delivered]:** Scenarios manage their own state; UUID generation and scenario-scoped Serenity notes ensure isolation without cross-test state leakage.
- **NFR-4: Docker SUT Determinism & Operational Readiness [Delivered]:**
  - **NFR-4a: Warm Service Readiness:** Docker container stack returns healthy GraphQL probe within 30 seconds (empirically measured: ~14.6 seconds via `npm run sut:wait`).
  - **NFR-4b: Clean Bootstrap & Seeding:** Initial database migration (1,439 schema migrations) and deterministic sample data generation (`populatedb --createsuperuser`) completes within 25 minutes (empirically measured: ~15 to 21 minutes).
- **NFR-5: CI Execution Speed [Delivered]:** Full local and CI verification gate completes within 5 minutes (empirically measured: ~13 to 20 seconds).
- **NFR-6: Demo/Staging Safe Execution [Delivered — TRIAGE-01; Hardened in SGR-MAINT-03 & SGR-MAINT-06]:** Smoke profile (`@smoke and not @mutating`) guaranteed side-effect free; protected by recursive Gherkin AST tag inheritance, deny-by-default unmapped step rejection, and a runtime GraphQL AST mutation guard inside `CallGraphQL` when running the `smoke` suite.

---

## 3. Architecture & Screenplay Design

### 3.1 Screenplay Layering
- **Actor:** Represents the persona interacting with the system (`Guest`, `Customer`, `Admin`, `Staff`), prepared per scenario by `prepareScenarioActors` with isolated `CallGraphQL` abilities and shared scenario-scoped `CheckoutNotes`.
- **Ability (`CallGraphQL`):** Encapsulates HTTP client interactions with Saleor's GraphQL endpoint (`/graphql/`), including endpoint resolution, case-insensitive header management, JWT bearer auth injection, strict positive-integer timeout/latency configuration, runtime read-only mutation blocking in smoke runs, and structured error extraction.
- **Tasks:** Business-level interactions composed of centralised contract-validated queries and mutations (`QueryShopInfo`, `BrowseCatalogue`, `Authenticate`, `RefreshToken`, `QueryCurrentUser`, `SelectCheckoutVariant`, `CreateCheckout`, `SetCheckoutShippingAddress`, `SetCheckoutBillingAddress`, `SelectCheckoutDeliveryMethod`, `RecordCheckoutTransaction`, `CompleteCheckout`, `LocateOrder`, `FulfillOrder`).
- **Questions & Assertions:** State queries interrogating the system or previous responses (`TheProducts`, `TheShopInfo`, `TheToken`, `TheGraphQLError`, `TheCheckout`, `TheOrder`, `TheFulfillment`, `LastOperationLatency`), asserted through `Ensure.that` from `@serenity-js/assertions` so Serenity living documentation records nested assertion activities.

### 3.2 Directory Structure
```
saleor-graphql-automation/
├── .github/workflows/
│   ├── ci.yml
│   ├── schema-monitor.yml
│   └── dependency-audit.yml
├── .gitignore
├── README.md
├── LICENSE
├── package.json
├── tsconfig.json
├── cucumber.json
├── design-document.md
├── saleor-graphql-automation_implementation-kanban_v1.html
├── docs/
│   ├── backlog.md
│   ├── decision-register.md
│   ├── dependency-audit-policy.md
│   ├── live-sut-validation.md
│   ├── project-contract.md
│   ├── reporting.md
│   └── schema-monitoring.md
├── docker/
│   ├── docker-compose.yml
│   ├── common.env
│   ├── backend.env
│   └── replica_user.sql
├── schema/
│   └── saleor-3.23.graphql
├── scripts/
│   ├── wait-for-sut.ts
│   ├── check-smoke-safety.ts
│   ├── check-schema-contract.ts
│   ├── check-dependency-audit.ts
│   ├── check-reports.ts
│   ├── clean-reports.mjs
│   ├── monitor-schema.ts
│   └── run-cucumber.mjs
├── src/
│   ├── mock/
│   │   └── server.ts
│   ├── support/
│   │   ├── env.ts
│   │   ├── feature-files.ts
│   │   └── graphql-shapes.ts
│   └── screenplay/
│       ├── abilities/
│       │   └── CallGraphQL.ts
│       ├── actors/
│       │   └── prepareScenarioActors.ts
│       ├── checkout/
│       ├── errors/
│       ├── operations/
│       │   └── index.ts
│       ├── questions/
│       └── tasks/
├── features/
│   ├── catalogue_read.feature
│   ├── authentication.feature
│   ├── checkout_stateful.feature
│   ├── order_fulfilment.feature
│   ├── support/
│   └── step_definitions/
└── tests/
    ├── unit/
    ├── contract/
    └── types/
```

---

## 4. Phase Delivery Roadmap

- **Phase 0:** Feasibility Probe (Completed 2026-09-03, GO verdict).
- **Phase 1:** Core Foundation, Schema Diffing & Read/Auth Journeys (Completed 2026-09-05).
- **Phase 2:** Stateful Checkout, Staff Fulfilment & Advanced Error Handling (Delivered 2026-09-08 to 2026-10-07; hardened under SGR-MAINT-06).
- **Phase 3:** Serenity/JS Living Documentation, Drift Monitoring, Kanban Board & Portfolio Showcase (Delivered 2026-10-16 to 2026-12-21).


### Phase 3 reporting implementation (2026-10-16)

The native Serenity/JS HTML reporter receives Cucumber execution events and records feature narratives and Screenplay activities. Reports are isolated by suite under `target/site/serenity`, with a validated landing page linking the full API suite and its separately executed smoke subset. `npm run verify` cleans previous output and checks report coverage against compiled Gherkin before success. No Java runtime is required.

CI retains diagnostics and prepares deployment from successful main pushes using a separate Pages job with narrow permissions. SGR-P3-01 is complete through PR #19 and exact-main CI `38906680249`; the hosted site identifies merge `7524176`. See [reporting operations](docs/reporting.md) and the canonical backlog for evidence boundaries.

The SGR-P3-02 monitor downloads the official Saleor 3.23 SDL by default and retains optional explicit live introspection. It uses the existing diff engine in a separate daily/manual workflow. JSON and Markdown evidence identify source mode and URL, baseline hash, upstream SDL content hash, domain breaks and operational failures. It does not alter the baseline or affect deterministic PR verification. Operational acceptance passed in manual workflow run `39078905171` on merge `c799d07`; scheduled run `39107672846` subsequently passed on `4660ce0`, with matching retained reports. Authenticated browser inspection verified GitHub/email notifications for failed workflows only; actual failure-alert delivery remains untested. SDL results do not establish deployed API health.
