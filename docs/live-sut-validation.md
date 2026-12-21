# Live Saleor SUT Validation

This procedure produces the live-SUT evidence required for mutating checkout journeys. Without an explicit `SALEOR_GRAPHQL_URL`, the ordinary `npm run verify` gate always uses the embedded test SUT; it must not be represented as live Saleor evidence.

## Safety and prerequisites

- Confirm Docker Desktop stores its images, containers and volumes under the approved host data drive per workspace `AGENTS.md` (`D:\_DockerData` on `DESKTOP-5DD0NB0`, or `E:\_DockerData` on other hosts); do not continue if it is configured to use `C:`.
- **Operational Performance Thresholds:**
  - **Clean Bootstrap & Seeding (Cold Setup):** Applies 1,439 Django schema migrations and runs `populatedb --createsuperuser`. Empirically measured: **15 to 21 minutes** (recorded Phase 0 baseline: 21m). Preserve the seeded volume (`docker_saleor-db`) for routine testing.
  - **Warm Service Readiness:** Routine container start (`npm run sut:up && npm run sut:wait`) against a previously seeded volume. Empirically measured: **~14.6 seconds** (GraphQL `{ shop { name } }` health probe).
- The seed command creates `admin@example.com` with password `admin`. Override these defaults with `SALEOR_ADMIN_EMAIL` and `SALEOR_ADMIN_PASSWORD` where the fixture differs.
- The checkout and fulfilment scenarios are mutating. Run them only against the local pinned SUT or an environment explicitly approved for test data.
- **Delivered vs Roadmap Journey Scope:**
  - **Delivered (Phase 2):**
    - Single-line variant checkout with address assignments, delivery method selection, staff `transactionCreate`, and `checkoutComplete` producing a confirmed order (`features/checkout_stateful.feature`, tag `@checkout`; live pinned-Docker acceptance closed `2026-09-10`).
    - Staff order fulfilment locating the placed order, verifying unallocated warehouse stock, and executing `orderFulfill` (`features/order_fulfilment.feature`, tag `@fulfilment`; deterministic embedded-mock verified and hardened under `SGR-MAINT-06`).
  - **Target Roadmap / Authorised Follow-Ups:** Separate live pinned-Docker acceptance for `SGR-P2-02` staff order fulfilment (kept outside deterministic PRs per ADR-009 and owner decision `Q6(a)`), multi-line cart checkouts, and multi-factor authentication (MFA).

## Clean bootstrap

From the repository root:

```powershell
docker compose -f docker/docker-compose.yml up -d db cache
npm run sut:migrate
npm run sut:seed
npm run sut:up
npm run sut:wait
```

Do not use `docker compose down -v` unless destroying the seeded database volume is intentional. A normal `npm run sut:down` preserves it.

## Warm service start

For routine local validation when seeded volumes exist:

```powershell
npm run sut:up
npm run sut:wait
```

## Checkout acceptance run

PowerShell:

```powershell
$env:SALEOR_GRAPHQL_URL = 'http://localhost:8000/graphql/'
$env:SALEOR_ADMIN_EMAIL = 'admin@example.com'
$env:SALEOR_ADMIN_PASSWORD = 'admin'
npm run test:checkout      # strictly @checkout (checkout_stateful.feature)
npm run test:fulfilment    # strictly @fulfilment (order_fulfilment.feature; separate authorised live acceptance)
npm run test:mutating      # all @mutating journeys (@checkout + @fulfilment)
```

An explicitly configured but unhealthy endpoint fails the run; it never falls back to the embedded SUT. `docker/docker-compose.yml` defines container `healthcheck:` probes for `db`, `cache`, and `api` with `condition: service_healthy` dependencies while keeping exact sha256 digests and loopback bindings unchanged. Record the returned order number, order status, payment status and charge status in the implementation evidence.

## Pinned SUT Image Manifest & Refresh Policy

All container services in `docker/docker-compose.yml` are strictly pinned to immutable sha256 digests to guarantee reproducibility across workstations and CI runners.

### Image Manifest

| Service | Repository | Tag | sha256 Digest | Role |
|---|---|---|---|---|
| `api` | `ghcr.io/saleor/saleor` | `3.23` | `sha256:ff3f5f5ebb0f40c36c8fa4cdd647be33f9db2762afc889d6c27704fc61813141` | Django Core GraphQL API |
| `worker` | `ghcr.io/saleor/saleor` | `3.23` | `sha256:ff3f5f5ebb0f40c36c8fa4cdd647be33f9db2762afc889d6c27704fc61813141` | Celery background task worker |
| `db` | `postgres` | `15-alpine` | `sha256:fe0737ba566a2c5b2a28f34433c0a423261900ec17b9bf7ad115e1aae7e57f1b` | Relational PostgreSQL data store |
| `cache` | `valkey/valkey` | `8.1-alpine` | `sha256:77643d152547b446fc15cbafaff22004545663fcd40c6b28038ad283837baa75` | Redis/Valkey cache & Celery broker |

### Image Refresh & Maintenance Procedure

When refreshing or upgrading container dependencies:
1. **Verify Storage Location:** Ensure Docker Desktop WSL2 data disk is located on the host's approved Docker data drive per workspace `AGENTS.md` (`D:\_DockerData` on `DESKTOP-5DD0NB0`, or `E:\_DockerData` on other hosts; never `C:`).
2. **Inspect New Image Digest:** Pull the desired target tag and extract its exact immutable repo digest:
   ```powershell
   docker pull valkey/valkey:8.1-alpine
   docker image inspect valkey/valkey:8.1-alpine --format "{{json .RepoDigests}}"
   ```
3. **Update Compose Definition:** Update `docker/docker-compose.yml` with the full `image: <repository>:<tag>@sha256:<digest>` specification.
4. **Validate Configuration:** Run `docker compose -f docker/docker-compose.yml config` to ensure the YAML parses cleanly and prints the pinned digest.
5. **Run Verification:** Execute warm start (`npm run sut:up && npm run sut:wait`), run live checkout (`npm run test:checkout`), and diff the schema (`npm run check:schema:live`).
6. **Synchronise Documentation:** Update the image manifest in this document, `docs/decision-register.md` (ADR-004), and `README.md`.

## Local Service Exposure & Fixture-Secret Scope

### Loopback-Only Interface Binding (R-04)

All published ports in `docker/docker-compose.yml` are bound exclusively to the host loopback interface (`127.0.0.1`):
- **Saleor Core API:** `127.0.0.1:8000:8000` (GraphQL endpoint reachable only from `localhost` / `127.0.0.1`)
- **PostgreSQL Database:** `127.0.0.1:5432:5432` (Direct database assertions or developer GUI inspection from host)
- **Valkey Cache & Broker:** `127.0.0.1:6379:6379` (Local cache inspection)

This strictly isolates development services from public network interfaces (`0.0.0.0`), preventing unauthorized inbound access across local area networks (LAN) or virtual interfaces.

### Fixture-Secret Scoping & Non-Production Boundaries

All credentials, tokens, and encryption keys in this repository:
- `admin@example.com` / `admin` (Saleor Superuser fixture)
- `saleor` / `saleor` (PostgreSQL primary fixture)
- `saleor_read` / `saleor_read` (PostgreSQL assertion fixture)
- `SECRET_KEY=secret_saleor_graphql_automation_key_323_ci` (Django secret key fixture)

are **ephemeral, non-production test fixtures** scoped strictly to local Docker Compose stacks, embedded mocks, and CI workflows. They **MUST NEVER** be deployed to, copied into, or used within staging, pre-production, or production environments.
