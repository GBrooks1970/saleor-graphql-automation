import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { CallGraphQL } from '../../src/screenplay/abilities/CallGraphQL.js';
import {
  GraphQLLatencyError,
  GraphQLOperationError,
  requireTransportSuccess,
} from '../../src/screenplay/errors/index.js';

describe('CallGraphQL Ability (Unit Tests)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('initialises with default endpoint and headers', () => {
    const ability = CallGraphQL.using('http://test-server/graphql', { 'X-Custom-Header': 'CustomValue' });
    assert.ok(ability);
    assert.strictEqual(ability.getAuthToken(), undefined);
    assert.strictEqual(ability.getEffectiveTimeoutMs(), 15000);
    assert.strictEqual(ability.getEffectiveMaxLatencyMs(), 2000);
  });

  it('allows custom timeout and latency thresholds via constructor options', () => {
    const ability = CallGraphQL.using(
      'http://test-server/graphql',
      {},
      { timeoutMs: 5000, maxLatencyMs: 1000 }
    );
    assert.strictEqual(ability.getEffectiveTimeoutMs(), 5000);
    assert.strictEqual(ability.getEffectiveMaxLatencyMs(), 1000);

    ability.setDefaultTimeoutMs(8000);
    ability.setDefaultMaxLatencyMs(1500);
    assert.strictEqual(ability.getEffectiveTimeoutMs(), 8000);
    assert.strictEqual(ability.getEffectiveMaxLatencyMs(), 1500);
  });

  it('manages auth tokens correctly', () => {
    const ability = CallGraphQL.using('http://test-server/graphql');
    ability.setAuthToken('jwt-sample-token-xyz');
    assert.strictEqual(ability.getAuthToken(), 'jwt-sample-token-xyz');

    ability.clearAuthToken();
    assert.strictEqual(ability.getAuthToken(), undefined);
  });

  it('executes GraphQL query and captures data & latency', async () => {
    globalThis.fetch = async (input, init) => {
      const body = JSON.parse(init?.body as string);
      assert.strictEqual(body.query, '{ shop { name } }');

      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          data: {
            shop: {
              name: 'Saleor e-commerce',
            },
          },
        }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    const result = await ability.execute<{ shop: { name: string } }>('{ shop { name } }');

    assert.strictEqual(result.status, 200);
    assert.strictEqual(result.data?.shop?.name, 'Saleor e-commerce');
    assert.strictEqual(result.errors, undefined);
    assert.strictEqual(result.errorCategory, undefined);
    assert.ok(result.latencyMs >= 0);

    const last = ability.getLastResponse<{ shop: { name: string } }>();
    assert.strictEqual(last?.data?.shop?.name, 'Saleor e-commerce');
  });

  it('injects Bearer token into headers when auth token is present', async () => {
    let capturedAuthHeader: string | undefined;

    globalThis.fetch = async (input, init) => {
      const headers = init?.headers as Record<string, string>;
      capturedAuthHeader = headers?.['Authorization'];

      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({ data: { me: { id: 'usr-1' } } }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    ability.setAuthToken('valid-bearer-jwt');
    await ability.execute('{ me { id } }');

    assert.strictEqual(capturedAuthHeader, 'Bearer valid-bearer-jwt');
  });

  it('captures GraphQL errors and classifies errorCategory as GRAPHQL_ERROR', async () => {
    globalThis.fetch = async () => {
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({
          data: null,
          errors: [
            {
              message: 'Invalid credentials',
              extensions: { code: 'INVALID_CREDENTIALS' },
            },
          ],
        }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    const result = await ability.execute('mutation { tokenCreate }');

    assert.strictEqual(result.data, null);
    assert.strictEqual(result.errors?.length, 1);
    assert.strictEqual(result.errorCategory, 'GRAPHQL_ERROR');
    assert.strictEqual(ability.getLastError()?.message, 'Invalid credentials');
    assert.strictEqual(ability.getLastError()?.extensions?.code, 'INVALID_CREDENTIALS');
  });

  it('handles network transport failure gracefully and classifies as NETWORK', async () => {
    globalThis.fetch = async () => {
      throw new Error('Connection refused');
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    const result = await ability.execute('{ shop { name } }');

    assert.strictEqual(result.status, 0);
    assert.strictEqual(result.data, null);
    assert.strictEqual(result.errorCategory, 'NETWORK');
    assert.strictEqual(result.errors?.[0]?.message, 'Connection refused');
  });

  it('handles request timeout abort and classifies errorCategory as TIMEOUT', async () => {
    globalThis.fetch = async (input, init) => {
      const error = new Error('The operation was aborted due to timeout');
      error.name = 'TimeoutError';
      throw error;
    };

    const ability = CallGraphQL.using('http://test-server/graphql', {}, { timeoutMs: 250 });
    const result = await ability.execute('{ shop { name } }');

    assert.strictEqual(result.status, 0);
    assert.strictEqual(result.data, null);
    assert.strictEqual(result.errorCategory, 'TIMEOUT');
    assert.ok(result.errors?.[0]?.message.includes('timed out after 250ms'));
  });

  it('handles HTTP non-2xx status and classifies errorCategory as HTTP_ERROR', async () => {
    globalThis.fetch = async () => {
      return {
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ errors: [{ message: 'Bad Gateway' }] }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    const result = await ability.execute('{ shop { name } }');

    assert.strictEqual(result.status, 502);
    assert.strictEqual(result.errorCategory, 'HTTP_ERROR');
  });

  it('handles invalid non-JSON responses and classifies errorCategory as INVALID_JSON', async () => {
    globalThis.fetch = async () => {
      return {
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        headers: new Headers({ 'content-type': 'text/html' }),
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON at position 0');
        },
      } as unknown as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    const result = await ability.execute('{ shop { name } }');

    assert.strictEqual(result.status, 500);
    assert.strictEqual(result.errorCategory, 'INVALID_JSON');
    assert.ok(result.errors?.[0]?.message.includes('Invalid JSON response'));
  });

  it('enforces latency thresholds via assertLatencyWithin()', async () => {
    globalThis.fetch = async () => {
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({ data: { shop: { name: 'Saleor' } } }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql', {}, { maxLatencyMs: 5000 });
    await ability.execute('{ shop { name } }');

    // Should not throw when latency is well within threshold
    assert.doesNotThrow(() => {
      ability.assertLatencyWithin(5000);
    });

    // Should throw GraphQLLatencyError when threshold is exceeded (threshold: -1ms forces failure)
    assert.throws(
      () => {
        ability.assertLatencyWithin(-1, 'ShopQuery');
      },
      (err: unknown) => {
        assert.ok(err instanceof GraphQLLatencyError);
        assert.strictEqual(err.operation, 'ShopQuery');
        assert.ok(err.message.includes('ShopQuery exceeded latency threshold'));
        return true;
      }
    );
  });

  it('blocks GraphQL mutations before fetch() when readOnly smoke mode is enabled (R-01 / NC-3)', async () => {
    let fetchCalled = false;
    globalThis.fetch = async () => {
      fetchCalled = true;
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({ data: {} }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql', {}, { readOnly: true });
    assert.strictEqual(ability.isReadOnly(), true);

    await assert.rejects(
      () => ability.execute('mutation { checkoutComplete(id: "1") { confirmationNeeded } }'),
      (err: unknown) => {
        assert.ok(err instanceof GraphQLOperationError);
        assert.strictEqual(err.category, 'DOMAIN_ERROR');
        assert.match(err.message, /Blocked GraphQL mutation/);
        return true;
      }
    );
    assert.strictEqual(fetchCalled, false, 'Read-only smoke guard must block mutations before calling fetch()');

    // Also blocks unparseable GraphQL documents before fetch()
    await assert.rejects(
      () => ability.execute('mutation {{{ broken'),
      (err: unknown) => {
        assert.ok(err instanceof GraphQLOperationError);
        assert.match(err.message, /unparseable GraphQL/);
        return true;
      }
    );
    assert.strictEqual(fetchCalled, false);

    // Still allows read-only queries
    const queryResult = await ability.execute('{ shop { name } }');
    assert.strictEqual(fetchCalled, true);
    assert.strictEqual(queryResult.status, 200);
  });

  it('rejects non-numeric, zero, or negative environment timeout/latency variables instead of producing NaN (R-04 / NC-8)', () => {
    const prevTimeout = process.env.SALEOR_GRAPHQL_TIMEOUT_MS;
    const prevLatency = process.env.SALEOR_GRAPHQL_MAX_LATENCY_MS;
    try {
      process.env.SALEOR_GRAPHQL_TIMEOUT_MS = 'invalid';
      assert.throws(() => CallGraphQL.using('http://test-server/graphql'), /SALEOR_GRAPHQL_TIMEOUT_MS/);

      process.env.SALEOR_GRAPHQL_TIMEOUT_MS = '0';
      assert.throws(() => CallGraphQL.using('http://test-server/graphql'), /SALEOR_GRAPHQL_TIMEOUT_MS/);

      delete process.env.SALEOR_GRAPHQL_TIMEOUT_MS;
      process.env.SALEOR_GRAPHQL_MAX_LATENCY_MS = '-50';
      assert.throws(() => CallGraphQL.using('http://test-server/graphql'), /SALEOR_GRAPHQL_MAX_LATENCY_MS/);
    } finally {
      if (prevTimeout === undefined) delete process.env.SALEOR_GRAPHQL_TIMEOUT_MS;
      else process.env.SALEOR_GRAPHQL_TIMEOUT_MS = prevTimeout;
      if (prevLatency === undefined) delete process.env.SALEOR_GRAPHQL_MAX_LATENCY_MS;
      else process.env.SALEOR_GRAPHQL_MAX_LATENCY_MS = prevLatency;
    }
  });

  it('classifies HTTP 200 non-object JSON payloads (null, array) as INVALID_JSON preserving HTTP status (R-04 / NC-8)', async () => {
    for (const badPayload of [null, [], 'plain-string', 42]) {
      globalThis.fetch = async () =>
        ({
          ok: true,
          status: 200,
          statusText: 'OK',
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => badPayload,
        }) as Response;

      const ability = CallGraphQL.using('http://test-server/graphql');
      const result = await ability.execute('{ shop { name } }');
      assert.strictEqual(result.status, 200, 'HTTP status 200 must be preserved for non-object JSON');
      assert.strictEqual(result.errorCategory, 'INVALID_JSON', 'Non-object JSON must be classified as INVALID_JSON');
    }
  });

  it('detects existing authorization header case-insensitively before injecting Bearer token (R-04)', async () => {
    let capturedHeaders: Record<string, string> = {};
    globalThis.fetch = async (_input, init) => {
      capturedHeaders = init?.headers as Record<string, string>;
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({ data: { shop: { name: 'Saleor' } } }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    ability.setAuthToken('actor-token');
    await ability.execute('{ shop { name } }', undefined, { authorization: 'Bearer custom-override' });

    assert.strictEqual(capturedHeaders['authorization'], 'Bearer custom-override');
    assert.strictEqual(capturedHeaders['Authorization'], undefined, 'Must not inject duplicate Authorization header');
  });

  it('enforces NFR-1 maxLatencyMs actively through requireTransportSuccess (Q3(a) / R-04 / NC-8)', async () => {
    globalThis.fetch = async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({ data: { shop: { name: 'Saleor' } } }),
      } as Response;
    };

    const ability = CallGraphQL.using('http://test-server/graphql', {}, { maxLatencyMs: 5 });
    const response = await ability.execute('{ shop { name } }');
    assert.throws(
      () => requireTransportSuccess('GetShopInfo', response),
      (err: unknown) => {
        assert.ok(err instanceof GraphQLLatencyError);
        assert.strictEqual(err.operation, 'GetShopInfo');
        assert.strictEqual(err.maxLatencyMs, 5);
        return true;
      }
    );
  });
});
