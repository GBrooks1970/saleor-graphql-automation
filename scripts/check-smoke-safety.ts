/**
 * Smoke Safety Guard (NFR-6 & TRIAGE-01 / R-01)
 *
 * Enforces two-layer safety verification for the `@smoke` profile:
 * 1. Tag Inheritance (Layer 1): Uses the official Cucumber Gherkin AST parser and pickle
 *    compiler to ensure Feature, Rule, Scenario Outline, and Examples tags are inherited
 *    with 100% parity to Cucumber runtime execution. No @smoke scenario may inherit or bear @mutating.
 * 2. Mutation Rejection (Layer 2): Validates that steps within @smoke scenarios execute only
 *    read-only queries and never invoke side-effecting GraphQL mutations (e.g. checkout, tokenCreate).
 *
 * Guarantees that the `smoke` profile is provably read-only against staging/demo environments.
 *
 * Fails closed on empty or unparsed input (SGR-MAINT-03): a missing features folder, no
 * `.feature` files, a `.feature` file with no Feature, no scenarios at all, or no `@smoke`
 * scenarios each count as a violation. An empty profile proves nothing, so it must not pass.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Parser, AstBuilder, GherkinClassicTokenMatcher, compile } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';
import { collectFeatureFiles } from '../src/support/feature-files.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FEATURES_DIR = path.resolve(__dirname, '../features');

export interface ScenarioTagInfo {
  file: string;
  scenarioName: string;
  tags: string[];
  steps: string[];
}

export interface StepOperationMapping {
  pattern: RegExp;
  operationType: 'query' | 'mutation' | 'assertion' | 'setup';
  operationName?: string;
}

export const KNOWN_STEP_OPERATIONS: StepOperationMapping[] = [
  // Catalogue read steps (Read-only queries & assertions)
  { pattern: /^the guest actor is browsing the storefront$/, operationType: 'setup' },
  { pattern: /^they query the shop information$/, operationType: 'query', operationName: 'GetShopInfo' },
  { pattern: /^the shop name should be /, operationType: 'assertion' },
  { pattern: /^they browse the catalogue in channel /, operationType: 'query', operationName: 'GetProducts' },
  { pattern: /^at least \d+ products? should be available in the catalogue$/, operationType: 'assertion' },
  { pattern: /^all returned products should have valid pricing$/, operationType: 'assertion' },
  { pattern: /^they query the first \d+ products in channel /, operationType: 'query', operationName: 'GetProducts' },
  { pattern: /^exactly \d+ products should be returned$/, operationType: 'assertion' },
  { pattern: /^page info should indicate whether more products exist$/, operationType: 'assertion' },
  { pattern: /^they query their current user profile$/, operationType: 'query', operationName: 'CurrentUser' },

  // Auth steps (Mutations & assertions)
  { pattern: /^a customer with credentials /, operationType: 'setup' },
  { pattern: /^they authenticate with their credentials$/, operationType: 'mutation', operationName: 'tokenCreate' },
  { pattern: /^a customer authenticated with /, operationType: 'mutation', operationName: 'tokenCreate' },
  { pattern: /^an administrator can record checkout transactions$/, operationType: 'mutation', operationName: 'tokenCreate' },
  { pattern: /^they refresh their token using their refresh token$/, operationType: 'mutation', operationName: 'tokenRefresh' },
  { pattern: /^a valid JWT token should be returned$/, operationType: 'assertion' },
  { pattern: /^a refresh token should be present$/, operationType: 'assertion' },
  { pattern: /^the user profile email should be /, operationType: 'assertion' },
  { pattern: /^the authenticated user email should be /, operationType: 'assertion' },
  { pattern: /^the authentication should fail with error code /, operationType: 'assertion' },
  { pattern: /^a refreshed JWT token should be issued$/, operationType: 'assertion' },

  // Checkout steps (Mutations & queries)
  { pattern: /^the customer selects an available product variant in channel /, operationType: 'query', operationName: 'SelectCheckoutVariant' },
  { pattern: /^creates a checkout containing \d+ items?$/, operationType: 'mutation', operationName: 'checkoutCreate' },
  { pattern: /^attaches valid shipping and billing addresses$/, operationType: 'mutation', operationName: 'checkoutShippingAddressUpdate' },
  { pattern: /^selects the first available delivery method$/, operationType: 'mutation', operationName: 'checkoutDeliveryMethodUpdate' },
  { pattern: /^the administrator records the checkout total as charged$/, operationType: 'mutation', operationName: 'transactionCreate' },
  { pattern: /^the customer completes the checkout$/, operationType: 'mutation', operationName: 'checkoutComplete' },
  { pattern: /^a confirmed order should be created$/, operationType: 'assertion' },
  { pattern: /^the order should be fully charged$/, operationType: 'assertion' },

  // Fulfilment steps (Mutations, queries & assertions)
  { pattern: /^a staff member is authenticated to manage orders$/, operationType: 'mutation', operationName: 'tokenCreate' },
  { pattern: /^the staff member locates the placed order$/, operationType: 'query', operationName: 'GetOrderDetails' },
  { pattern: /^the order status should be /, operationType: 'assertion' },
  { pattern: /^the order should have \d+ unfulfilled lines?$/, operationType: 'assertion' },
  { pattern: /^the staff member fulfills all order lines from available warehouse stock$/, operationType: 'mutation', operationName: 'orderFulfill' },
  { pattern: /^the order should record \d+ successful fulfillment$/, operationType: 'assertion' },
  { pattern: /^all order lines should be marked as fulfilled$/, operationType: 'assertion' },
];

const MUTATION_HEURISTIC_PATTERN = /\b(mutation|checkout|charged?|tokenCreate|tokenRefresh)\b/i;

export type SmokeStepClassification =
  | { allowed: true; operationType: 'query' | 'assertion' | 'setup'; operationName?: string }
  | { allowed: false; kind: 'mutation'; step: string; operationName: string }
  | { allowed: false; kind: 'unmapped'; step: string; heuristicHint: boolean };

export function classifySmokeStep(stepText: string): SmokeStepClassification {
  for (const mapping of KNOWN_STEP_OPERATIONS) {
    if (mapping.pattern.test(stepText)) {
      if (mapping.operationType === 'mutation') {
        return {
          allowed: false,
          kind: 'mutation',
          step: stepText,
          operationName: mapping.operationName || 'unknown-mutation',
        };
      }
      return {
        allowed: true,
        operationType: mapping.operationType,
        operationName: mapping.operationName,
      };
    }
  }

  return {
    allowed: false,
    kind: 'unmapped',
    step: stepText,
    heuristicHint: MUTATION_HEURISTIC_PATTERN.test(stepText),
  };
}

export function findMutatingStep(stepText: string): { step: string; operationName: string } | null {
  const classification = classifySmokeStep(stepText);
  if (classification.allowed) {
    return null;
  }
  if (classification.kind === 'mutation') {
    return {
      step: classification.step,
      operationName: classification.operationName,
    };
  }
  if (classification.heuristicHint) {
    return {
      step: stepText,
      operationName: 'heuristic-mutation-detected',
    };
  }

  return null;
}

export function parseFeatureTags(content: string, filename: string): ScenarioTagInfo[] {
  const newId = IdGenerator.uuid();
  const builder = new AstBuilder(newId);
  const matcher = new GherkinClassicTokenMatcher();
  const parser = new Parser(builder, matcher);

  const doc = parser.parse(content);
  if (!doc || !doc.feature) {
    return [];
  }

  const pickles = compile(doc, filename, newId);
  return pickles.map((pickle) => ({
    file: filename,
    scenarioName: pickle.name,
    tags: pickle.tags ? pickle.tags.map((t) => t.name) : [],
    steps: pickle.steps ? pickle.steps.map((s) => s.text) : [],
  }));
}

function hasFeature(content: string, filename: string): boolean {
  const parser = new Parser(new AstBuilder(IdGenerator.uuid()), new GherkinClassicTokenMatcher());
  try {
    return Boolean(parser.parse(content)?.feature);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[check-smoke-safety] Could not parse ${filename}: ${message}`);
    return false;
  }
}

export function validateSmokeSafety(featuresDir: string = FEATURES_DIR): {
  totalScenarios: number;
  smokeScenarios: number;
  violations: string[];
} {
  if (!fs.existsSync(featuresDir)) {
    return {
      totalScenarios: 0,
      smokeScenarios: 0,
      violations: [`Input Violation: features folder not found: ${featuresDir}`],
    };
  }

  const featureFiles = collectFeatureFiles(featuresDir);
  const allScenarios: ScenarioTagInfo[] = [];
  const violations: string[] = [];

  if (featureFiles.length === 0) {
    violations.push(`Input Violation: no .feature files found in ${featuresDir}`);
  }

  for (const file of featureFiles) {
    const filePath = path.join(featuresDir, file);
    const content = fs.readFileSync(filePath, 'utf8');
    if (!hasFeature(content, file)) {
      violations.push(`Input Violation in [${file}]: no Feature could be parsed, so its scenarios cannot be checked.`);
      continue;
    }
    allScenarios.push(...parseFeatureTags(content, file));
  }

  let smokeCount = 0;

  for (const s of allScenarios) {
    const isSmoke = s.tags.includes('@smoke');
    const isMutating = s.tags.includes('@mutating');

    if (isSmoke) {
      smokeCount++;

      // Layer 1: Tag Conflict Check (including inherited tags)
      if (isMutating) {
        violations.push(
          `Tag Violation in [${s.file}] "${s.scenarioName}": tagged with both @smoke and @mutating (directly or inherited). Smoke tests must be read-only.`
        );
      }

      // Layer 2: Deny-by-default Mutation & Step Classification Inspection
      for (const step of s.steps) {
        const classification = classifySmokeStep(step);
        if (!classification.allowed) {
          if (classification.kind === 'mutation') {
            violations.push(
              `Operation Violation in [${s.file}] "${s.scenarioName}": step "${step}" executes mutation operation "${classification.operationName}". Smoke scenarios must execute read-only queries only.`
            );
          } else {
            const hint = classification.heuristicHint
              ? ' (mutation keyword heuristic also matched)'
              : '';
            violations.push(
              `Unmapped Step Violation in [${s.file}] "${s.scenarioName}": step "${step}" is not registered as read-only in KNOWN_STEP_OPERATIONS${hint}.`
            );
          }
        }
      }
    }
  }

  if (featureFiles.length > 0 && allScenarios.length === 0) {
    violations.push(`Input Violation: zero scenarios found in ${featuresDir}; nothing was checked.`);
  } else if (allScenarios.length > 0 && smokeCount === 0) {
    violations.push(`Input Violation: zero @smoke scenarios found in ${featuresDir}; an empty smoke profile proves nothing.`);
  }

  return {
    totalScenarios: allScenarios.length,
    smokeScenarios: smokeCount,
    violations,
  };
}

export function runSmokeSafetyCheck(featuresDir: string = FEATURES_DIR): number {
  console.log('[check-smoke-safety] Verifying smoke scenario safety across features/...');
  const result = validateSmokeSafety(featuresDir);

  console.log(`[check-smoke-safety] Inspected ${result.totalScenarios} scenarios (${result.smokeScenarios} @smoke).`);

  if (result.violations.length > 0) {
    console.error('[check-smoke-safety] SAFETY VIOLATIONS FOUND:');
    result.violations.forEach((v) => console.error(`  - ${v}`));
    return 1;
  }

  console.log('[check-smoke-safety] Safety check passed: zero @smoke scenarios are tagged with @mutating or execute mutations.');
  return 0;
}

function main() {
  process.exit(runSmokeSafetyCheck());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
