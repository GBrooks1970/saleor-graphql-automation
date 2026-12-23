import { BeforeAll, AfterAll, Before, setDefaultTimeout, setWorldConstructor } from '@cucumber/cucumber';
import { configure } from '@serenity-js/core';
import { ConsoleReporter } from '@serenity-js/console-reporter';
import { HtmlReporter } from '@serenity-js/html-reporter';
import { prepareScenarioActors } from '../../src/screenplay/actors/prepareScenarioActors.js';
import { startMockServer } from '../../src/mock/server.js';
import { SaleorWorld } from './SaleorWorld.js';
import { hasShopName } from '../../src/support/graphql-shapes.js';
import { parsePositiveIntEnv } from '../../src/support/env.js';

setDefaultTimeout(30000);
setWorldConstructor(SaleorWorld);

let mockServerHandle: { url: string; close: () => Promise<void> } | undefined;

BeforeAll({ timeout: 30000 }, async function () {
  const suite = process.env.SERENITY_REPORT_SUITE ?? 'default';
  if (!['default', 'smoke', 'api', 'checkout', 'fulfilment', 'mutating'].includes(suite)) {
    throw new Error(`Unknown Serenity report suite: ${suite}`);
  }
  configure({
    crew: [
      ConsoleReporter.fromJSON({ theme: 'auto' }),
      HtmlReporter.fromJSON({
        outputDirectory: `target/site/serenity/${suite}`,
        specDirectory: './features',
        title: `Saleor GraphQL Automation — ${suite}`,
        projectName: 'Saleor GraphQL Automation',
        testRunId: 'current',
        moduleId: suite,
        maxHistory: 1,
      }),
    ],
  });
  const explicitTargetUrl = process.env.SALEOR_GRAPHQL_URL;

  if (!explicitTargetUrl) {
    mockServerHandle = await startMockServer(0);
    process.env.SALEOR_GRAPHQL_URL = mockServerHandle.url;
    console.log(`[Cucumber Hooks] Started local test SUT at ${mockServerHandle.url}`);
    return;
  }

  const probeTimeoutMs = parsePositiveIntEnv('SALEOR_GRAPHQL_TIMEOUT_MS', 15000);
  let liveOk = false;
  let diagnostic = 'unexpected readiness response';
  try {
    const res = await fetch(explicitTargetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ shop { name } }' }),
      signal: AbortSignal.timeout(probeTimeoutMs),
    });
    if (res.ok) {
      const json: unknown = await res.json();
      if (hasShopName(json)) {
        liveOk = true;
        console.log(`[Cucumber Hooks] Connected to live Saleor SUT at ${explicitTargetUrl}`);
      } else {
        diagnostic = 'GraphQL readiness response lacked a non-empty data.shop.name string';
      }
    } else {
      diagnostic = `HTTP ${res.status} ${res.statusText}`;
    }
  } catch (err: unknown) {
    liveOk = false;
    diagnostic = err instanceof Error ? err.message : String(err);
    console.error(`[Cucumber Hooks] Readiness probe failed for ${explicitTargetUrl}: ${diagnostic}`);
  }

  if (!liveOk) {
    throw new Error(`Explicit Saleor SUT is unavailable or unhealthy: ${explicitTargetUrl} (${diagnostic})`);
  }
});

AfterAll({ timeout: 15000 }, async function () {
  if (mockServerHandle) {
    await mockServerHandle.close();
    console.log('[Cucumber Hooks] Closed local test SUT.');
  }
});

Before(function () {
  const endpoint = process.env.SALEOR_GRAPHQL_URL || 'http://localhost:8000/graphql/';
  prepareScenarioActors(endpoint);
});
