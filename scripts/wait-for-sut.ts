/**
 * SUT Readiness Probe (R1-01)
 *
 * Polls the Saleor GraphQL HTTP endpoint until `{ shop { name } }` returns HTTP 200.
 * A pure TCP socket check is insufficient because Uvicorn and Django need time to initialise.
 */

import { hasShopName } from '../src/support/graphql-shapes.js';
import { parsePositiveIntEnv } from '../src/support/env.js';

const ENDPOINT = process.env.SALEOR_GRAPHQL_URL || 'http://localhost:8000/graphql/';
const TIMEOUT_MS = parsePositiveIntEnv('SUT_TIMEOUT_MS', 60000);
const PROBE_TIMEOUT_MS = Math.min(TIMEOUT_MS, 5000);
const INTERVAL_MS = 2000;

async function checkReadiness(): Promise<boolean> {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ shop { name } }' }),
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });

    if (!res.ok) {
      return false;
    }

    const body: unknown = await res.json();
    return hasShopName(body);
  } catch {
    return false;
  }
}

async function main() {
  console.log(`[wait-for-sut] Waiting for Saleor SUT at ${ENDPOINT}...`);
  const startTime = Date.now();

  while (Date.now() - startTime < TIMEOUT_MS) {
    const ready = await checkReadiness();
    if (ready) {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`[wait-for-sut] SUT is healthy and responding to GraphQL queries (${elapsed}s).`);
      process.exit(0);
    }
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
  }

  console.error(`[wait-for-sut] Timed out after ${TIMEOUT_MS / 1000}s waiting for ${ENDPOINT}.`);
  process.exit(1);
}

main();
