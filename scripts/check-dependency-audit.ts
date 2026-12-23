/**
 * Fail-Closed Dependency Audit Evidence Validator (XPS-01 D6 / SGR-MAINT-06)
 *
 * Strictly validates JSON outputs captured from:
 *   - `npm audit --package-lock-only --omit=dev --ignore-scripts --json`
 *   - `npm audit --package-lock-only --ignore-scripts --json`
 *
 * Fails closed (exit 1) when either report is missing, empty, invalid JSON,
 * missing numeric `metadata.vulnerabilities` counts, reports any production
 * vulnerability (> 0 across all severities), or reports any high/critical
 * vulnerability in the full graph (or moderate when `--strict-all` is passed).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface AuditVulnerabilityCounts {
  info: number;
  low: number;
  moderate: number;
  high: number;
  critical: number;
  total: number;
}

export interface DependencyAuditOptions {
  prodReportPath: string;
  fullReportPath: string;
  summaryPath?: string;
  strictAll?: boolean;
}

export interface DependencyAuditResult {
  passed: boolean;
  prod: AuditVulnerabilityCounts | null;
  full: AuditVulnerabilityCounts | null;
  failures: string[];
  summaryMarkdown: string;
}

const SEVERITY_KEYS = ['info', 'low', 'moderate', 'high', 'critical'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireNonNegativeInt(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`Expected non-negative integer for ${label}, received ${JSON.stringify(value)}`);
  }
  return value;
}

export function parseAuditReport(filePath: string, label: string): AuditVulnerabilityCounts {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`${label} report not found: ${filePath || '(missing path)'}`);
  }

  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) {
    throw new Error(`${label} report is empty: ${filePath}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`${label} report contains invalid JSON (${filePath}): ${message}`);
  }

  if (!isRecord(parsed)) {
    throw new Error(`${label} report root must be a JSON object (${filePath})`);
  }

  if (!isRecord(parsed.metadata) || !isRecord(parsed.metadata.vulnerabilities)) {
    throw new Error(`${label} report is missing metadata.vulnerabilities (${filePath})`);
  }

  const vulns = parsed.metadata.vulnerabilities;
  const counts: Record<(typeof SEVERITY_KEYS)[number], number> = {
    info: 0,
    low: 0,
    moderate: 0,
    high: 0,
    critical: 0,
  };

  for (const key of SEVERITY_KEYS) {
    counts[key] = requireNonNegativeInt(vulns[key], `${label}.metadata.vulnerabilities.${key}`);
  }

  const computedTotal = counts.info + counts.low + counts.moderate + counts.high + counts.critical;
  if (vulns.total !== undefined) {
    const declaredTotal = requireNonNegativeInt(vulns.total, `${label}.metadata.vulnerabilities.total`);
    if (declaredTotal !== computedTotal) {
      throw new Error(
        `${label} report metadata.vulnerabilities.total (${declaredTotal}) does not match sum of severities (${computedTotal})`
      );
    }
  }

  return {
    ...counts,
    total: computedTotal,
  };
}

export function formatAuditSummary(
  prod: AuditVulnerabilityCounts | null,
  full: AuditVulnerabilityCounts | null,
  failures: string[],
  strictAll: boolean
): string {
  const verdict = failures.length === 0 ? 'PASS' : 'FAIL';
  const lines = [
    '# Dependency Audit Summary',
    '',
    `- Outcome: **${verdict}**`,
    `- Mode: \`0\` production vulnerabilities; \`0\` high/critical full-graph vulnerabilities${strictAll ? ' (`--strict-all`: `0` moderate full-graph vulnerabilities)' : ''}`,
    '',
    '| Scope | Info | Low | Moderate | High | Critical | Total |',
    '|---|---:|---:|---:|---:|---:|---:|',
  ];

  const row = (name: string, c: AuditVulnerabilityCounts | null) =>
    c
      ? `| ${name} | ${c.info} | ${c.low} | ${c.moderate} | ${c.high} | ${c.critical} | ${c.total} |`
      : `| ${name} | n/a | n/a | n/a | n/a | n/a | n/a |`;

  lines.push(row('Production (`--omit=dev`)', prod));
  lines.push(row('Full lockfile', full));
  lines.push('');

  if (failures.length > 0) {
    lines.push('## Failures', '');
    for (const failure of failures) {
      lines.push(`- ${failure}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function evaluateDependencyAudit(options: DependencyAuditOptions): DependencyAuditResult {
  const strictAll = Boolean(options.strictAll);
  const failures: string[] = [];
  let prod: AuditVulnerabilityCounts | null = null;
  let full: AuditVulnerabilityCounts | null = null;

  try {
    prod = parseAuditReport(options.prodReportPath, 'Production audit');
  } catch (err: unknown) {
    failures.push(`FAIL-CLOSED: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    full = parseAuditReport(options.fullReportPath, 'Full audit');
  } catch (err: unknown) {
    failures.push(`FAIL-CLOSED: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (prod && prod.total > 0) {
    failures.push(
      `Production dependency graph reported ${prod.total} vulnerability(ies) (critical=${prod.critical}, high=${prod.high}, moderate=${prod.moderate}, low=${prod.low}, info=${prod.info}); policy requires 0.`
    );
  }

  if (full) {
    if (full.critical > 0 || full.high > 0) {
      failures.push(
        `Full dependency graph reported ${full.critical} critical and ${full.high} high vulnerability(ies); policy requires 0 high/critical.`
      );
    }
    if (strictAll && full.moderate > 0) {
      failures.push(
        `Full dependency graph reported ${full.moderate} moderate vulnerability(ies) under --strict-all mode.`
      );
    }
  }

  const summaryMarkdown = formatAuditSummary(prod, full, failures, strictAll);
  if (options.summaryPath) {
    fs.mkdirSync(path.dirname(options.summaryPath), { recursive: true });
    fs.writeFileSync(options.summaryPath, summaryMarkdown, 'utf8');
  }

  return {
    passed: failures.length === 0,
    prod,
    full,
    failures,
    summaryMarkdown,
  };
}

function readFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) {
    return undefined;
  }
  const next = args[idx + 1]?.trim();
  if (!next || next.startsWith('--')) {
    return '';
  }
  return next;
}

export function runDependencyAuditCheck(args: string[] = process.argv.slice(2)): number {
  const prodReportPath = readFlagValue(args, '--prod-report');
  const fullReportPath = readFlagValue(args, '--full-report');
  const summaryPath = readFlagValue(args, '--summary');
  const strictAll = args.includes('--strict-all');

  if (!prodReportPath || !fullReportPath) {
    console.error(
      '[check-dependency-audit] FAIL-CLOSED: both --prod-report <path> and --full-report <path> are required.'
    );
    return 1;
  }

  if (args.includes('--summary') && !summaryPath) {
    console.error('[check-dependency-audit] FAIL-CLOSED: --summary requires a file path.');
    return 1;
  }

  const result = evaluateDependencyAudit({
    prodReportPath,
    fullReportPath,
    summaryPath: summaryPath || undefined,
    strictAll,
  });

  if (!result.passed) {
    console.error('[check-dependency-audit] AUDIT GATE FAILED:');
    for (const failure of result.failures) {
      console.error(`  - ${failure}`);
    }
    return 1;
  }

  console.log(
    `[check-dependency-audit] Audit gate passed: prod=${result.prod?.total ?? 0}, full=${result.full?.total ?? 0} (high=${result.full?.high ?? 0}, critical=${result.full?.critical ?? 0}).`
  );
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(runDependencyAuditCheck());
}
