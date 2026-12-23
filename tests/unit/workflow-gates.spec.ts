import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const workflowsDir = path.join(projectRoot, '.github', 'workflows');

const SHA_PIN_PATTERN = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_./-]+)?@[0-9a-f]{40}(?:\s+#.*)?$/;

/**
 * Validates supply-chain and fail-closed hygiene invariants on a GitHub Actions workflow YAML string.
 * Returns a list of human-readable violation strings (empty when compliant).
 */
export function auditWorkflowYaml(filename: string, content: string): string[] {
  const violations: string[] = [];
  const lines = content.split(/\r?\n/);

  // 1. Disallow npx --yes / npx -y anywhere in workflow commands
  if (/\bnpx\s+(--yes|-y)\b/.test(content)) {
    violations.push(`[${filename}] Disallowed unpinned execution via "npx --yes" or "npx -y"`);
  }

  // 2. Top-level permissions with contents: read
  const topPermissionsIdx = lines.findIndex((line) => /^permissions:\s*$/.test(line));
  if (topPermissionsIdx === -1) {
    violations.push(`[${filename}] Missing top-level "permissions:" block`);
  } else {
    let hasContentsRead = false;
    for (let i = topPermissionsIdx + 1; i < lines.length; i++) {
      const line = lines[i]!;
      if (/^\S/.test(line)) break;
      if (/^\s+contents:\s*read\s*$/.test(line)) {
        hasContentsRead = true;
      }
      if (/^\s+contents:\s*write\s*$/.test(line) || /write-all/.test(line)) {
        violations.push(`[${filename}] Over-broad top-level permissions detected: ${line.trim()}`);
      }
    }
    if (!hasContentsRead) {
      violations.push(`[${filename}] Top-level permissions must declare "contents: read"`);
    }
  }

  // 3. Concurrency block must be configured
  if (!/^concurrency:\s*$/m.test(content)) {
    violations.push(`[${filename}] Missing top-level "concurrency:" block`);
  }

  // 4. Every `uses:` action reference must be pinned to a 40-char commit SHA,
  //    and every actions/checkout step must set persist-credentials: false.
  for (let i = 0; i < lines.length; i++) {
    const usesMatch = /^\s*-?\s*uses:\s*(.+?)\s*$/.exec(lines[i]!);
    if (!usesMatch) continue;
    const actionRef = usesMatch[1]!.replace(/^['"]|['"]$/g, '');
    if (actionRef.startsWith('./')) continue; // local composite actions exempt

    if (!SHA_PIN_PATTERN.test(actionRef)) {
      violations.push(`[${filename}:${i + 1}] Action is not pinned to a 40-char commit SHA: ${actionRef}`);
    }

    if (actionRef.startsWith('actions/checkout@')) {
      let hasPersistFalse = false;
      const usesIndent = lines[i]!.search(/\S/);
      for (let j = i + 1; j < lines.length; j++) {
        const nextLine = lines[j]!;
        if (nextLine.trim() === '' || nextLine.trim().startsWith('#')) continue;
        const nextIndent = nextLine.search(/\S/);
        if (nextIndent <= usesIndent && /^\s*-\s/.test(nextLine)) break;
        if (nextIndent < usesIndent) break;
        if (/^\s+persist-credentials:\s*false\s*$/.test(nextLine)) {
          hasPersistFalse = true;
          break;
        }
      }
      if (!hasPersistFalse) {
        violations.push(
          `[${filename}:${i + 1}] actions/checkout must declare "persist-credentials: false"`
        );
      }
    }
  }

  // 5. Every job under jobs: must specify timeout-minutes
  const jobsIdx = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (jobsIdx === -1) {
    violations.push(`[${filename}] Missing "jobs:" section`);
  } else {
    const jobStarts: Array<{ name: string; index: number }> = [];
    for (let i = jobsIdx + 1; i < lines.length; i++) {
      const line = lines[i]!;
      if (/^\S/.test(line)) break;
      const jobMatch = /^  ([a-zA-Z0-9_-]+):\s*$/.exec(line);
      if (jobMatch) {
        jobStarts.push({ name: jobMatch[1]!, index: i });
      }
    }
    if (jobStarts.length === 0) {
      violations.push(`[${filename}] No jobs found under "jobs:"`);
    }
    for (let j = 0; j < jobStarts.length; j++) {
      const start = jobStarts[j]!.index;
      const end = j + 1 < jobStarts.length ? jobStarts[j + 1]!.index : lines.length;
      const jobBlock = lines.slice(start, end).join('\n');
      if (!/^\s{4}timeout-minutes:\s*[1-9]\d*\s*$/m.test(jobBlock)) {
        violations.push(`[${filename}] Job "${jobStarts[j]!.name}" is missing positive "timeout-minutes"`);
      }
    }
  }

  return violations;
}

describe('CI Workflow Supply-Chain & Hygiene Gates (Theme 5 / NC-9)', () => {
  it('validates all committed GitHub Actions workflows satisfy SHA pinning, permissions, concurrency and timeouts', () => {
    const files = fs
      .readdirSync(workflowsDir)
      .filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))
      .sort();

    assert.ok(files.includes('ci.yml'), 'ci.yml must exist');
    assert.ok(files.includes('schema-monitor.yml'), 'schema-monitor.yml must exist');
    assert.ok(files.includes('dependency-audit.yml'), 'dependency-audit.yml must exist');

    for (const file of files) {
      const content = fs.readFileSync(path.join(workflowsDir, file), 'utf8');
      const violations = auditWorkflowYaml(file, content);
      assert.deepEqual(
        violations,
        [],
        `Workflow ${file} failed hygiene audit:\n${violations.join('\n')}`
      );
    }
  });

  it('verifies ci.yml runs audit:ci, lint:kanban and verify, and package.json has zero npx --yes', () => {
    const ciYaml = fs.readFileSync(path.join(workflowsDir, 'ci.yml'), 'utf8');
    assert.match(ciYaml, /npm run audit:ci/);
    assert.match(ciYaml, /npm run lint:kanban/);
    assert.match(ciYaml, /npm run verify/);

    const auditYaml = fs.readFileSync(path.join(workflowsDir, 'dependency-audit.yml'), 'utf8');
    assert.match(auditYaml, /cron:\s*'0 6 \* \* 1'/);
    assert.match(auditYaml, /workflow_dispatch:/);
    assert.match(auditYaml, /pull_request:/);
    assert.match(auditYaml, /scripts\/check-dependency-audit\.ts/);

    const pkgRaw = fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8');
    assert.doesNotMatch(pkgRaw, /\bnpx\s+(--yes|-y)\b/);
    const pkg = JSON.parse(pkgRaw) as { devDependencies?: Record<string, string> };
    assert.equal(pkg.devDependencies?.['portfolio-kanban-generator'], '1.2.1');
  });

  describe('Negative controls (NC-9): workflow hygiene violations must be rejected', () => {
    const validSample = `name: Sample
on: [push]
permissions:
  contents: read
concurrency:
  group: sample-\${{ github.ref }}
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7
        with:
          persist-credentials: false
      - run: npm run verify
`;

    it('accepts a compliant synthetic workflow (positive control)', () => {
      assert.deepEqual(auditWorkflowYaml('sample.yml', validSample), []);
    });

    it('rejects a floating @v7 action tag', () => {
      const floating = validSample.replace(
        'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7',
        'actions/checkout@v7'
      );
      const violations = auditWorkflowYaml('floating.yml', floating);
      assert.ok(violations.some((v) => v.includes('not pinned to a 40-char commit SHA')));
    });

    it('rejects npx --yes inside workflow steps', () => {
      const withNpx = validSample.replace('npm run verify', 'npx --yes some-pkg@1.0.0');
      const violations = auditWorkflowYaml('npx.yml', withNpx);
      assert.ok(violations.some((v) => v.includes('npx --yes')));
    });

    it('rejects a job missing timeout-minutes', () => {
      const noTimeout = validSample.replace('    timeout-minutes: 10\n', '');
      const violations = auditWorkflowYaml('no-timeout.yml', noTimeout);
      assert.ok(violations.some((v) => v.includes('timeout-minutes')));
    });

    it('rejects a workflow missing top-level permissions: contents: read', () => {
      const noPerms = validSample.replace('permissions:\n  contents: read\n', '');
      const violations = auditWorkflowYaml('no-perms.yml', noPerms);
      assert.ok(violations.some((v) => v.includes('permissions')));
    });

    it('rejects actions/checkout without persist-credentials: false', () => {
      const noPersist = validSample.replace('        with:\n          persist-credentials: false\n', '');
      const violations = auditWorkflowYaml('no-persist.yml', noPersist);
      assert.ok(violations.some((v) => v.includes('persist-credentials: false')));
    });
  });
});
