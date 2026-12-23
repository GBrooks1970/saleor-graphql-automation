---
version: 15
created: 2026-10-16T12:05Z
updated: 2026-12-23T10:48Z
project: saleor-graphql-automation
type: implementation-plan-index
language: en-GB
---

# Implementation plans

| Item | Plan | Status |
|---|---|---|
| SGR-MAINT-06 | [XPS-01 Tranche 2 remediation, Cucumber 13 and Serenity 3.50 alignment, fail-closed gates, functional fixes and weekly dependency audit v1](2026-12-21_sgr-maint-06-xps-01-tranche-2-remediation.md) | implemented 2026-12-23 (approved 2026-12-21 by Gary Brooks for v1 and Q1 to Q6 as recommended (a)). Merged in [#37](https://github.com/GBrooks1970/saleor-graphql-automation/pull/37) (`739ecdf`); `main` CI [`51292234503`](https://github.com/GBrooks1970/saleor-graphql-automation/actions/runs/51292234503) PASS (incl. Pages), live HTTP 200; closes SGR-MAINT-02 Stage B (`20/20 Done`, resting). |
| SGR-MAINT-03, SGR-MAINT-04, SGR-MAINT-05 | [Negative controls for the smoke-safety and schema contract checks v1](2026-12-13_sgr-maint-03-05-negative-controls.md) | implemented 2026-12-13. Approved by the project owner (D1 to D4 as recommended). Merged in [#31](https://github.com/GBrooks1970/saleor-graphql-automation/pull/31) (`fa75730`) and [#33](https://github.com/GBrooks1970/saleor-graphql-automation/pull/33) (`61fc0cb`); exact-main CI passed |
| LIFECYCLE-P7-B1 | [Development workflow v1](2026-12-08_lifecycle-p7-b1-workflow.md) | implemented. Owner approval 2026-12-08. Verified [#27](https://github.com/GBrooks1970/saleor-graphql-automation/pull/27) (`61e4282`, 2026-12-08) |
| SGR-MAINT-02 | [Dependency compatibility remediation](2026-11-03_sgr-maint-02-dependency-compatibility.md) | Stage A HIGH remediation merged in [#26](https://github.com/GBrooks1970/saleor-graphql-automation/pull/26) (`10319df`, 2026-11-04); Stage B MODERATE Cucumber 13 and Serenity 3.50 alignment delivered in SGR-MAINT-06 (retiring temporary `zod` override) |
| SGR-MAINT-01 | [Withdrawn braces advisory records](2026-11-01_withdrawn-braces-records.md) | Merged in PR #24 (`2449d7d`, 2026-11-02); exact-main CI passed |
| TRIAGE-07 | [Typed Cucumber World and Task boundaries](2026-10-15_triage-07-typed-world.md) | Merged in PR #18; exact-main CI passed |
| SGR-P3-01 | [Living documentation](2026-10-16_sgr-p3-01-living-documentation.md) | Merged in PR #19; exact-main CI and hosted acceptance passed |
| SGR-P3-02 | [Upstream schema monitor](2026-10-16_sgr-p3-02-schema-monitor.md) | Merged in PR #20; exact-main CI, manual and scheduled monitor passed; notification settings verified; actual delivery untested |
| Maintenance | [Transitive dependency patch](2026-10-18_dependency-maintenance.md) | Merged in [#21](https://github.com/GBrooks1970/saleor-graphql-automation/pull/21) (`4660ce0`, 2026-10-18); exact-main CI passed |
