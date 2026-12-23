# Project Contract — saleor-graphql-automation

## Gates

npm run audit:ci      # offline lockfile audit: 0 prod vulnerabilities, 0 high/critical full
npm run lint:kanban   # offline Kanban drift gate via lockfile-pinned portfolio-kanban-generator@1.2.1
npm run verify        # full deterministic gate: typecheck, unit, smoke-safety, contract, smoke, api, reports

## Working norms

- **Single Source of Truth:** BDD feature files in `features/` and GraphQL introspection schema in `schema/saleor-3.23.graphql` define contracts and business expectations.
- **Screenplay Pattern Idiom:** Scenario steps map directly to Screenplay vocabulary: Actors (`Guest`, `Customer`, `Admin`, `Staff`), Ability (`CallGraphQL`), Tasks (`QueryShopInfo`, `BrowseCatalogue`, `Authenticate`, `RefreshToken`, `QueryCurrentUser`, `SelectCheckoutVariant`, `CreateCheckout`, `SetCheckoutShippingAddress`, `SetCheckoutBillingAddress`, `SelectCheckoutDeliveryMethod`, `RecordCheckoutTransaction`, `CompleteCheckout`, `LocateOrder`, `FulfillOrder`), Questions (`TheProducts`, `TheShopInfo`, `TheToken`, `TheGraphQLError`, `TheCheckout`, `TheOrder`, `TheFulfillment`, `LastOperationLatency`), and `Ensure.that` assertions from `@serenity-js/assertions`.
- **Contract Diffing:** Schema contract diffing via `@graphql-inspector/core` must execute bidirectionally (positive verification against baseline schema, negative verification of breaking and dangerous change detection), alongside 14-operation offline validation (`ALL_GRAPHQL_OPERATIONS`).
- **Read-Only Smoke Safety:** The `@smoke` profile is strictly read-only (`@smoke and not @mutating`); guarded by recursive Gherkin AST checks, deny-by-default unmapped step rejection, and a runtime `CallGraphQL` GraphQL AST mutation guard.
- **Docker Storage Invariant:** SUT containers, images, and volumes reside on the host's approved Docker data drive per workspace `AGENTS.md` (`D:\_DockerData` on `DESKTOP-5DD0NB0`, or `E:\_DockerData` on other hosts; never `C:`).
- **AI-Agent Agnostic:** All validation, builds, and test runs execute via standard CLI commands (`npm run audit:ci`, `npm run lint:kanban`, `npm run verify`, `docker compose`).
- **House Style:** en-GB spelling across all markdown documents, code comments, and Gherkin step descriptions.
