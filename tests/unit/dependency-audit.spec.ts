import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  evaluateDependencyAudit,
  runDependencyAuditCheck,
} from '../../scripts/check-dependency-audit.js';

function makeAuditJson(counts: {
  info?: number;
  low?: number;
  moderate?: number;
  high?: number;
  critical?: number;
}) {
  const info = counts.info ?? 0;
  const low = counts.low ?? 0;
  const moderate = counts.moderate ?? 0;
  const high = counts.high ?? 0;
  const critical = counts.critical ?? 0;
  return JSON.stringify({
    auditReportVersion: 2,
    vulnerabilities: {},
    metadata: {
      vulnerabilities: {
        info,
        low,
        moderate,
        high,
        critical,
        total: info + low + moderate + high + critical,
      },
    },
  });
}

describe('Fail-Closed Dependency Audit Validator (XPS-01 D6 / NC-9)', () => {
  const withTempDir = (fn: (dir: string) => void) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dep-audit-'));
    try {
      fn(dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };

  it('passes when production and full audit reports both report 0 vulnerabilities and writes summary', () =>
    withTempDir((dir) => {
      const prod = path.join(dir, 'audit-prod.json');
      const full = path.join(dir, 'audit-full.json');
      const summary = path.join(dir, 'summary.md');
      fs.writeFileSync(prod, makeAuditJson({}), 'utf8');
      fs.writeFileSync(full, makeAuditJson({}), 'utf8');

      const exitCode = runDependencyAuditCheck([
        '--prod-report',
        prod,
        '--full-report',
        full,
        '--summary',
        summary,
      ]);
      assert.equal(exitCode, 0);
      const md = fs.readFileSync(summary, 'utf8');
      assert.match(md, /Outcome: \*\*PASS\*\*/);
      assert.match(md, /Production \(`--omit=dev`\)/);
    }));

  it('fails closed when a report file is missing', () =>
    withTempDir((dir) => {
      const prod = path.join(dir, 'missing.json');
      const full = path.join(dir, 'audit-full.json');
      fs.writeFileSync(full, makeAuditJson({}), 'utf8');

      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 1);
    }));

  it('fails closed when a report file is empty or malformed JSON', () =>
    withTempDir((dir) => {
      const prod = path.join(dir, 'audit-prod.json');
      const full = path.join(dir, 'audit-full.json');
      fs.writeFileSync(prod, '', 'utf8');
      fs.writeFileSync(full, makeAuditJson({}), 'utf8');
      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 1);

      fs.writeFileSync(prod, '{not valid json', 'utf8');
      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 1);

      fs.writeFileSync(prod, JSON.stringify({ metadata: { vulnerabilities: { high: '0' } } }), 'utf8');
      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 1);
    }));

  it('fails closed when production report has any vulnerability (even low)', () =>
    withTempDir((dir) => {
      const prod = path.join(dir, 'audit-prod.json');
      const full = path.join(dir, 'audit-full.json');
      fs.writeFileSync(prod, makeAuditJson({ low: 1 }), 'utf8');
      fs.writeFileSync(full, makeAuditJson({ low: 1 }), 'utf8');

      const result = evaluateDependencyAudit({ prodReportPath: prod, fullReportPath: full });
      assert.equal(result.passed, false);
      assert.ok(result.failures.some((f) => f.includes('Production dependency graph')));
      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 1);
    }));

  it('fails closed when full report has a synthetic HIGH or CRITICAL dev vulnerability', () =>
    withTempDir((dir) => {
      const prod = path.join(dir, 'audit-prod.json');
      const full = path.join(dir, 'audit-full.json');
      fs.writeFileSync(prod, makeAuditJson({}), 'utf8');
      fs.writeFileSync(full, makeAuditJson({ high: 1 }), 'utf8');

      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 1);

      fs.writeFileSync(full, makeAuditJson({ critical: 1 }), 'utf8');
      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 1);
    }));

  it('enforces moderate=0 when --strict-all is passed', () =>
    withTempDir((dir) => {
      const prod = path.join(dir, 'audit-prod.json');
      const full = path.join(dir, 'audit-full.json');
      fs.writeFileSync(prod, makeAuditJson({}), 'utf8');
      fs.writeFileSync(full, makeAuditJson({ moderate: 1 }), 'utf8');

      assert.equal(runDependencyAuditCheck(['--prod-report', prod, '--full-report', full]), 0);
      assert.equal(
        runDependencyAuditCheck(['--prod-report', prod, '--full-report', full, '--strict-all']),
        1
      );
    }));

  it('fails closed when required CLI arguments are omitted or bare', () => {
    assert.equal(runDependencyAuditCheck([]), 1);
    assert.equal(runDependencyAuditCheck(['--prod-report', '--full-report', 'x.json']), 1);
  });
});
