---
version: 1
created: 2026-12-08T19:48Z
updated: 2026-12-08T20:08Z
project: saleor-graphql-automation
type: implementation-plan
item: LIFECYCLE-P7-B1
status: implemented
approved: "2026-12-08"
approved-by: project owner
merge-authority: owner
delivered: "2026-12-08"
delivered-by: project owner
pull-request: https://github.com/GBrooks1970/saleor-graphql-automation/pull/27
merge-commit: 61e4282a9ac7dd25248270d3739f59e3faa8b9b6
language: en-GB
---

# Saleor development workflow

This local edition records the project scope of the design approved on 8 December
2026. The creation timestamp records when this edition was written.

## Goal and evidence

A contributor or agent working from one checkout should find the current item,
the applicable decision and checks, and know when to stop. At `10319df` the
[contract](../project-contract.md), [backlog](../backlog.md) and plan index exist.
The template uses free text for milestones. A local route keeps the workflow usable
when external guidance is unavailable.

Keep feature scenarios and the pinned schema authoritative. Link them, the decision
register and the separate live validation procedure. Keep the smoke profile read-only.
Leave dependency remediation, live checkout, database seeding and schema monitoring
outside this change.

## Design and order

1. Save this edition, link it from the [index](_index.md) and commit the approval
   record before editing the workflow. Keep earlier entries.
2. Add **Development Workflow** to the [README](../../README.md). Link authoritative
   records and checks. Explain exemptions, revisions, resumption, separate merge
   authority and handover. Reference the contract to reduce duplicated instructions.
3. Adapt the [plan template](../templates/implementation-plan.template.md). Separate
   milestone states from decision and delivery evidence. Include risks, negative
   checks and rollback. Leave runtime behaviour, specifications, pins and CI unchanged.

## Verification

Use a clean checkout to check every new local link, including case. Rehearse an
indexed proposal and a replacement in a disposable copy. Missing or superseded
authority must stop implementation, including resumed or delegated work. Remove
the workflow heading and break the index path separately. Each defect must fail
the navigation check and each repair must pass. Check metadata, privacy and the diff.

With Node 24 and no target override, run `npm ci` and `npm run verify`. Confirm
the embedded service, type and unit checks, smoke safety, schema compatibility and
breaking-change controls, API scenarios and report validation. Check the PR and
main runs and applicable Pages publication. Do not contact an external shop.

## Delivery and rollback

Use `codex/lifecycle-p7-b1` and a draft PR. Record the tested revisions, failures,
skips and outstanding decisions. The owner decides each merge separately. Verify
the resulting main revision before marking delivery. If guidance proves unsafe,
withdraw the change or revert the README and template through review. Preserve
decisions, record the reason and repeat navigation and project checks.

## Owner authorisation

The project owner approved version 1 for this documentation scope on 8 December
2026. The maintainer holds the original decision. Request the exact authority
when needed. A local summary cannot grant permission for a different change.

## Outcome

### 8 December 2026

The local approval record is in `9fe20c7`. The README and template now
describe the workflow. Delivery remains open.

With the endpoint unset, the locked install and verification passed on Node 24.
Both profiles started and closed a local service. All 56 unit and 35 contract
tests passed, including both schema controls. Smoke safety passed and the
report check confirmed 3 smoke and 9 API scenarios. Live work was excluded.
Review PR checks, obtain the owner merge decision and verify main and Pages.

### Verified delivery on 8 December 2026

The owner confirmed integration. [#27](https://github.com/GBrooks1970/saleor-graphql-automation/pull/27)
merged at 20:04:20 UTC. The main tree at `61e4282` matches reviewed head `253171d`.
The [main workflow](https://github.com/GBrooks1970/saleor-graphql-automation/actions/runs/48149481217)
passed. An isolated export of the merged tree resolved all 17 new link
occurrences with exact case. Both navigation defects failed as expected,
both repairs passed and the proposal and replacement rehearsal passed.

The embedded service ran both profiles. All 56 unit tests and 35 contract
tests passed, including both schema controls. Smoke safety and report checks
passed. Pages deployed the verified reports. The [published landing page](https://gbrooks1970.github.io/saleor-graphql-automation/)
reported nine API and three smoke scenarios. Both report links returned HTTP
200. No live target, seed or monitor change was required.

The install reported two moderate advisories. Dependencies stayed unchanged.
The documentation scope is complete.
