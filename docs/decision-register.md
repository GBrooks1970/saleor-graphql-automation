# Decision Register: saleor-graphql-automation

This register documents key architectural decisions (ADRs) governing the `saleor-graphql-automation` repository.

---

## ADR-001: GraphQL-First HTTP Client vs Saleor JS SDK
- **Status:** Accepted (2026-09-02)
- **Context:** Automation can either use Saleor's client SDK (`@saleor/auth-sdk`) or direct GraphQL POST requests via an HTTP client.
- **Decision:** Implement a lightweight, typed `CallGraphQL` Screenplay Ability using standard `fetch`.
- **Consequences:** Avoids dependency bloat and tightly couples tests directly to the GraphQL specification rather than SDK client abstractions, ensuring tests reflect raw API contracts.

---

## ADR-002: Serenity/JS + Cucumber for BDD & Reporting
- **Status:** Accepted (2026-09-02); amended (2026-12-21, `XPS-01` D4 / `SGR-MAINT-06`)
- **Context:** Need consistent portfolio alignment with BDD and Screenplay principles while keeping runtime and test dependencies free of known vulnerabilities.
- **Decision:** Standardise on Serenity/JS 3.50.x (`@serenity-js/core`, `@serenity-js/cucumber`, `@serenity-js/assertions`, `@serenity-js/console-reporter`, `@serenity-js/html-reporter`, `@serenity-js/web`) with Cucumber 13.x (`@cucumber/cucumber@13.3.0`) and TypeScript.
- **Consequences:** Provides expressive actor-based vocabulary, narrative living documentation, and structured assertion error reporting via `Ensure.that`, while removing vulnerable `glob`/`minimatch` transitive chains from Cucumber 12 and retiring Stage A's temporary `zod` override.

---

## ADR-003: Schema Contract Diffing via GraphQL Inspector
- **Status:** Accepted (2026-09-02)
- **Context:** Need contract validation to detect breaking changes in the Saleor GraphQL schema over time without relying solely on end-to-end assertions.
- **Decision:** Integrate `@graphql-inspector/core` to validate offline baseline schemas (`schema/saleor-3.23.graphql`) against runtime introspection schemas.
- **Consequences:** Provides automated drift detection in CI and gates breaking API modifications before feature tests run.

---

## ADR-004: Pinned SUT Container Stack on `E:\_DockerData`
- **Status:** Accepted (2026-09-02)
- **Context:** Saleor 3.23 requires PostgreSQL 15 and Redis/Valkey. Docker resources must respect host machine storage rules.
- **Decision:** Pin exact image digests (`saleor:3.23@sha256:ff3f5f5ebb...`, `postgres:15-alpine@sha256:fe0737ba56...`, `valkey/valkey:8.1-alpine@sha256:77643d1525...`), restrict all published host ports exclusively to loopback (`127.0.0.1`), label all credentials as development-only fixtures, and configure Docker WSL2 volumes exclusively on `E:\_DockerData` per `AGENTS.md`.
- **Consequences:** 100% deterministic test execution across local workstations and CI runners with zero storage leakage to the `C:` drive and zero exposure of development services or fixture credentials to external network interfaces.

---

## ADR-005: Read-Only Smoke Profile Separation (NFR-6)
- **Status:** Accepted (2026-09-02)
- **Context:** Automated tests running against live demo or staging environments (`demo.saleor.io`) must not alter catalogue or customer data.
- **Decision:** Establish a strict smoke profile tagging convention: `@smoke and not @mutating`, guarded by automated safety checks.
- **Consequences:** Enables non-destructive health checks against any deployed Saleor instance without state pollution.

---

## ADR-006: Direct JWT Token Authentication vs Cookies
- **Status:** Accepted (2026-09-02)
- **Context:** Saleor supports both JWT tokens in `Authorization: Bearer <token>` headers and HTTP-only session cookies.
- **Decision:** Use explicit JWT token management via `tokenCreate` and `tokenRefresh` mutations.
- **Consequences:** Eliminates cookie-jar management in test actors and matches modern headless API consumer patterns.

---

## ADR-007: Saleor 3.x Transaction Flow API
- **Status:** Accepted (2026-09-03)
- **Context:** Saleor 3.x deprecates `checkoutPaymentCreate` in favour of the modern Transaction API (`transactionCreate`).
- **Decision:** Automate payment creation and order completion exclusively using the Transaction API.
- **Consequences:** Ensures compliance with current Saleor standards and aligns test journeys with modern e-commerce checkout lifecycles.

---

## ADR-008: Shared Typed Scenario Notes for Cross-Actor Checkout State
- **Status:** Accepted (2026-09-08)
- **Context:** The Customer owns the checkout lifecycle while the Admin actor supplies the staff-authorised `transactionCreate` operation. Checkout IDs, selected delivery data, totals, transaction evidence, and the resulting order must cross that actor boundary without being added to the transport-focused `CallGraphQL` Ability or leaked through global state.
- **Decision:** Give Customer and Admin a shared, scenario-scoped typed Serenity/JS `Notepad`, recreated in the Cucumber `Before` hook. Tasks record only domain state in the notepad; `CallGraphQL` remains responsible for transport and actor-specific authentication.
- **Consequences:** Stateful Screenplay Tasks remain composable, scenario isolation is explicit, and cross-actor collaboration does not couple checkout state to HTTP mechanics.

---

## ADR-009: Separate Deterministic and Live-SUT Checkout Evidence
- **Status:** Accepted (2026-09-08)
- **Context:** CI needs a fast, deterministic checkout path, but an embedded mock alone cannot prove that mutation documents and workflow assumptions still match Saleor 3.23. Silent fallback from an explicitly configured live endpoint could mislabel mock evidence as live evidence.
- **Decision:** Keep the embedded stateful SUT in `npm run verify`, validate every checkout document against the pinned schema, and require a separately identified live Docker run for SGR-P2-01 acceptance. If `SALEOR_GRAPHQL_URL` is explicitly supplied but unhealthy, the Cucumber hook fails closed.
- **Consequences:** CI remains fast while live compatibility claims stay evidence-based. Operators must bootstrap the pinned SUT and provide Admin credentials before recording live acceptance.

---

## ADR-010: Classification and Handling of Built-in GraphQL Directive Differences in Schema Contract Diffing
- **Status:** Accepted (2026-09-13)
- **Context:** `scripts/check-schema-contract.ts` diffs target schemas against the baseline snapshot `schema/saleor-3.23.graphql` via `@graphql-inspector/core`. Client-side `graphql-js`'s `buildSchema` automatically introduces modern specification directives (`@specifiedBy`, `@oneOf`, and extended `@deprecated` locations), whereas Saleor 3.23's Python backend (`graphql-core`) exposes earlier standard directives (`@include`, `@skip`, and `@deprecated` on `FIELD_DEFINITION | ENUM_VALUE`). Inspector reports missing directives as breaking changes, causing 5 false breaking differences against the pinned Saleor SUT. Furthermore, an unreachable endpoint previously fell back silently to offline self-comparison, presenting a false-green result.
- **Decision:**
  1. **Fail-Closed Live Evaluation:** When live comparison is explicitly requested (`--live`, `--endpoint`, or `SALEOR_GRAPHQL_URL`), failure to reach or parse the target schema fails closed with non-zero exit (code 1), eliminating false greens.
  2. **Specification Directive Classification:** Differentiate built-in GraphQL specification directive variance from domain contract breaks. Removals or location changes on built-in directives (`specifiedBy`, `oneOf`, `deprecated`, `include`, `skip`) are classified as `directiveSpecDifferences` and reported for audit transparency.
  3. **Strict Domain Directive Protection:** Application/domain directives (`@doc`, `@webhookEventsInfo`, etc.) and all domain types, fields, arguments, inputs, and enums remain strictly enforced as `domainBreaking` changes if removed or incompatibly altered.
  4. **Dedicated Live Command:** Introduce `npm run check:schema:live` distinct from the offline, deterministic PR verification gate (`npm run verify` / `npm run test:contract`).
- **Consequences:** Eliminates false-positive breaking failures when validating the pinned Saleor SUT while preventing real domain schema regressions. Prohibits silent fallback, ensuring truthful contract verification in CI/CD and drift detection workflows.

## ADR-011: Offline Schema Check Is a Baseline Parse Check, Not a Drift Check
- **Status:** Accepted (2026-12-13), owner decision D2 of the [SGR-MAINT-03 to 05 plan](implementation-plans/2026-12-13_sgr-maint-03-05-negative-controls.md).
- **Context:** With no live endpoint, `scripts/check-schema-contract.ts` diffs the baseline snapshot `schema/saleor-3.23.graphql` with itself. That diff is always empty, so the offline result can never report drift; it shows only that the baseline loads. Its output and README row read as a contract result, which overstated what a green run proves. Drift is detected elsewhere: `npm run check:schema:live` against a running Saleor, and the daily schema monitor (SGR-P3-02) against the published schema.
- **Decision:**
  1. Keep the offline mode in `verify` as a **baseline parse check**, and say so in its output, its contract test and the README: "baseline parse check (not a drift check)".
  2. Fail closed (exit 1, `FAIL-CLOSED` message) when the baseline is missing, empty or not valid SDL, with a negative-control test for each case.
  3. Do not add a second recorded schema for offline comparison: it would be a second large snapshot to maintain, and would duplicate the monitor.
- **Consequences:** A green offline run is described truthfully. Drift detection depends on the live check and the monitor, as before; their fail-closed behaviour is unchanged (ADR-010).
