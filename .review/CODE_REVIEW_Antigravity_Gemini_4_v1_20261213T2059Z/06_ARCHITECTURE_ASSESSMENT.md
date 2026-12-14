# Architecture Assessment

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Migration Plans ->](07_MIGRATION_PLANS.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)

## 1. Test Pyramid

- **Alignment:** The repository achieves a well-proportioned, fast deterministic pyramid rather than an inverted E2E ice-cream cone:
  - **Base (Unit + Compile-Time Type Checks):** 56 unit tests across 14 suites (`CallGraphQL`, typed error taxonomy, mock checkout/fulfilment, report integrity, scenario-state isolation, smoke safety) plus compile-time negative boundary checks in [screenplay-boundaries.ts](../../tests/types/screenplay-boundaries.ts).
  - **Middle (Contract Layer):** 35 contract tests across 6 suites verifying checkout/fulfilment GraphQL documents against the pinned 1,482-type Saleor 3.23 schema, bidirectional breaking-change detection, ADR-010 directive classification, and upstream monitor fault modes.
  - **Top (Executable BDD Journeys):** 9 stateful API scenarios (including 3 read-only `@smoke` scenarios) executing against an in-process deterministic mock in ~5 s real time, with separate pinned-Docker live acceptance kept outside PR CI (ADR-009).
- **Gaps:**
  - The contract layer excludes the 5 Phase-1 GraphQL documents embedded inside Task files (`R-03`) and does not check `MOCK_SCHEMA_SDL` against `schema/saleor-3.23.graphql` (`R-07`).
  - The BDD layer has only one negative scenario (invalid credentials), leaving checkout/fulfilment failure paths verified only at the mock-unit level rather than through Screenplay Tasks (`R-02`).

## 2. SOLID Principles

- **Single Responsibility Principle (SRP):**
  - *Strengths:* Screenplay Tasks ([src/screenplay/tasks/](../../src/screenplay/tasks/)) and Questions ([src/screenplay/questions/](../../src/screenplay/questions/)) each do one clear business job (30-121 lines per file), and [GraphQLOperationError.ts](../../src/screenplay/errors/GraphQLOperationError.ts) isolates error taxonomy and payload promotion cleanly.
  - *Gap:* [src/mock/server.ts](../../src/mock/server.ts) (917 lines) combines GraphQL SDL, domain fixtures, mutable state stores, resolvers, auth header parsing, and HTTP server lifecycle in a single module; splitting it into `schema.ts`, `fixtures.ts`, `resolvers.ts`, and `server.ts` will improve readability and testability.
- **Open/Closed Principle (OCP):**
  - *Strengths:* Adding new Screenplay Tasks or Questions requires no edits to `CallGraphQL` or `GraphQLOperationError`; adding new GraphQL documents to `CHECKOUT_OPERATIONS` automatically enrols them in [checkout-operations.spec.ts](../../tests/contract/checkout-operations.spec.ts).
  - *Gap:* [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts) (`KNOWN_STEP_OPERATIONS`, lines 37-81) requires editing a central static regex table whenever a new Gherkin step is introduced, and silently defaults to safe if omitted (`R-01`).
- **Liskov Substitution Principle (LSP):**
  - *Strengths:* All custom errors (`GraphQLTimeoutError`, `GraphQLNetworkError`, `GraphQLHttpError`, `GraphQLInvalidJsonError`, `GraphQLSyntaxError`, `GraphQLDomainError`) extend `GraphQLOperationError` with `Object.setPrototypeOf(this, new.target.prototype)` so `instanceof` checks work reliably across ESM/TypeScript transpilation.
  - *Gap:* `GraphQLLatencyError` ([GraphQLOperationError.ts](../../src/screenplay/errors/GraphQLOperationError.ts) line 122) extends `Error` directly rather than `GraphQLOperationError` (acceptable because latency breach is an SLA violation rather than a transport/operation failure, though callers catching `GraphQLOperationError` will not catch it). More importantly, the embedded mock server is not fully substitutable for live Saleor 3.23 on `order(id:)` permissions, warehouse stock checks, channel filtering, and multi-line checkout (`R-02`, `R-07`).
- **Interface Segregation Principle (ISP):**
  - *Strengths:* `Guest` receives only `CallGraphQL` in [prepareScenarioActors.ts](../../src/screenplay/actors/prepareScenarioActors.ts) (line 8), whereas `Customer`, `Admin`, and `Staff` additionally receive `TakeNotes.using(sharedCheckoutNotes)` (lines 10-15) - anonymous browsing actors are not forced to carry checkout state.
  - *Gap:* `CheckoutNotes` ([CheckoutNotes.ts](../../src/screenplay/checkout/CheckoutNotes.ts) lines 82-89) mixes checkout state (`variant`, `checkout`, `transaction`) and fulfilment state (`orderDetail`, `fulfillment`) in one interface, and `TheToken` ([TheToken.ts](../../src/screenplay/questions/TheToken.ts)) mixes `tokenCreate`, `tokenRefresh`, and `me` response inspection in one class. Both remain small enough today, so splitting is optional unless journeys grow significantly.
- **Dependency Inversion Principle (DIP):**
  - *Strengths:* Tasks depend on the `CallGraphQL` Ability abstraction and `CheckoutNotes` helpers rather than importing `fetch` or `src/mock/server.ts` directly; `hooks.ts` injects the resolved endpoint (`SALEOR_GRAPHQL_URL` or ephemeral mock URL) at composition time.
  - *Gap:* [FulfillOrder.ts](../../src/screenplay/tasks/FulfillOrder.ts) (line 60) hardcodes a concrete database warehouse Global ID (`V2FyZWhvdXNlOjQwOGFmNzU2LTBhMGYtNDc0OS05NjhjLWQyY2I1YWQyZTA1ZA==`), coupling high-level Screenplay orchestration directly to one seeded fixture (`R-02`).

## 3. KISS (Keep It Simple, Stupid)

- **Alignment:** Choosing plain `fetch` over Saleor SDKs (ADR-001), native `node:test` over an extra unit test runner (Jest/Vitest), and Serenity's native `@serenity-js/html-reporter` over a Java/Maven BDD CLI keeps the toolchain remarkably lean and fast.
- **Gaps:** [run-cucumber.mjs](../../scripts/run-cucumber.mjs) plus `hooks.ts` suite validation (`['default', 'smoke', 'api', 'checkout']`) duplicates the allowed suite list in two files; [src/screenplay/checkout/GraphQLOperation.ts](../../src/screenplay/checkout/GraphQLOperation.ts) is purely a 16-line re-export shim for `src/screenplay/errors/index.ts`; and [src/screenplay/actors/index.ts](../../src/screenplay/actors/index.ts) retains obsolete unused actor helpers alongside `prepareScenarioActors.ts` (`R-08`).

## 4. YAGNI (You Aren't Gonna Need It)

- **Alignment:** The team showed strong YAGNI restraint in `SGR-P3-02` (using native GitHub Actions workflow failure alerts instead of building custom Slack/SMTP integrations) and `SGR-MAINT-02` Stage A (a surgical parent-scoped `zod` override instead of a speculative framework-wide rewrite).
- **Gaps:** Several constructs were built ahead of active usage and remain unexercised in the BDD suite: `LastOperationLatency` and `CallGraphQL.assertLatencyWithin()` (`R-04`), `@serenity-js/assertions` in `devDependencies` (`R-08`), `SaleorActors` and `getActor` (`R-08`), `LocateOrder.byId()` ([LocateOrder.ts](../../src/screenplay/tasks/LocateOrder.ts) line 55, unused), and `TheCheckout.selectedVariant()` / `TheCheckout.total()` / `TheOrder.isPaid()` / `TheOrder.detail()` / `TheOrder.fulfillments()` / `TheProducts.names()`. Removing broken dead exports (`getActor`) and either wiring or explicitly documenting helper methods will keep the public surface crisp.

## 5. REST + OpenAPI (Adapted: GraphQL SDL + Introspection Contracts)

- **N/A for REST/OpenAPI endpoints - Saleor 3.23 is a pure GraphQL API (`/graphql/`).** Evaluating the equivalent GraphQL contract standards instead:
- **Committed SDL baseline:** [schema/saleor-3.23.graphql](../../schema/saleor-3.23.graphql) (1,482 types) serves as the reviewed GraphQL contract equivalent of a pinned OpenAPI specification.
- **Automated diffing & upstream drift monitoring:** `@graphql-inspector/core` (`4.2.2`) runs bidirectional breaking-change proofs in [schema-contract.spec.ts](../../tests/contract/schema-contract.spec.ts) and daily upstream SDL comparison in [monitor-schema.ts](../../scripts/monitor-schema.ts), with well-documented ADR-010 classification of built-in specification directives vs custom Saleor directives (`@doc`, `@webhookEventsInfo`).
- **Contract gaps to close:** Separate `CriticalityLevel.Dangerous` from `nonBreaking`, fail closed on bare `--endpoint`, add runtime shape checks for JSON introspection responses (`SGR-MAINT-04`), validate all 14 client GraphQL documents (not just 9), and guard `MOCK_SCHEMA_SDL` against enum/type drift (`R-03`, `R-07`).

## 6. ISTQB Strategies

- **Use Case / End-to-End Lifecycle Testing:** Well applied in [checkout_stateful.feature](../../features/checkout_stateful.feature) (6-step Transaction Flow API lifecycle) and [order_fulfilment.feature](../../features/order_fulfilment.feature) (cross-actor customer-to-staff order placement and fulfilment).
- **State Transition Testing:** Partially applied - valid transitions (`UNFULFILLED` -> `FULFILLED`, checkout creation -> address -> delivery -> transaction -> complete, login -> refresh) are exercised, and one invalid transition (completing checkout without billing address) is unit-tested in [mock-checkout.spec.ts](../../tests/unit/mock-checkout.spec.ts). Missing state transitions include completing checkout without delivery/payment, fulfilling an already-fulfilled order, and using an invalid/revoked refresh token at the BDD layer.
- **Equivalence Partitioning:** Applied cleanly in [authentication.feature](../../features/authentication.feature) (valid vs invalid credentials), [schema-monitor.spec.ts](../../tests/contract/schema-monitor.spec.ts) (compatible / additive / breaking / unavailable / configuration-error partitions), and [smoke-safety.spec.ts](../../tests/unit/smoke-safety.spec.ts) (Feature / Rule / Scenario / Scenario Outline / Examples tag inheritance partitions).
- **Boundary Value Analysis (BVA):** Applied well in [schema-monitor.spec.ts](../../tests/contract/schema-monitor.spec.ts) (line 61: `10 MiB + 1` byte SDL size ceiling, `40 ms` timeout) and [catalogue_read.feature](../../features/catalogue_read.feature) (paginating `first: 2` against 3 products), but absent for checkout quantities (`0`, negative, exceeding stock), pagination cursor boundaries (`after` last item / empty page), and latency threshold boundary values (`latency === maxLatencyMs` vs `maxLatencyMs + 1`).
- **Decision Table Testing:** Implicitly covered in [reports.spec.ts](../../tests/unit/reports.spec.ts) (matrix of outcomes: `SUCCESS`, `FAILURE`, `ERROR`, `SKIPPED`, `PENDING`, missing activities, mismatched summary totals) and [graphql-errors.spec.ts](../../tests/unit/graphql-errors.spec.ts) (matrix of transport, HTTP, invalid JSON, GraphQL, and domain errors).

## 7. Pedagogical Comments

- **Strengths:** Top-of-file architectural docblocks in [check-smoke-safety.ts](../../scripts/check-smoke-safety.ts), [check-schema-contract.ts](../../scripts/check-schema-contract.ts), and [wait-for-sut.ts](../../scripts/wait-for-sut.ts), plus concise intent comments in [check-reports.ts](../../scripts/check-reports.ts) (line 28: `Parse JSON only; never execute the generated JavaScript`, line 64: `A failed validation must never leave a previous successful landing page behind`), [monitor-schema.ts](../../scripts/monitor-schema.ts) (lines 33, 95, 123), and [docker-compose.yml](../../docker/docker-compose.yml) (lines 5, 33, 37, 48) clearly explain *why* safety invariants exist.
- **Gaps:** One misleading comment in [FulfillOrder.ts](../../src/screenplay/tasks/FulfillOrder.ts) (line 56: `// Find warehouse with available quantity or fallback to first stock warehouse`) describes stock-quantity checking that the code beneath it does not implement (`R-02`); adding concise *why* comments to `CallGraphQL.execute()` error-precedence ordering (`INVALID_JSON` -> `HTTP_ERROR` -> `GRAPHQL_ERROR`) and `prepareScenarioActors.ts` actor-sharing boundaries would further aid mid-level learners.

---

[<- Previous: Recommendations](05_RECOMMENDATIONS.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2059Z.md) | [Next: Migration Plans ->](07_MIGRATION_PLANS.md)
