import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { actorCalled } from '@serenity-js/core';
import { CallGraphQL } from '../../src/screenplay/abilities/CallGraphQL.js';
import { GraphQLNetworkError } from '../../src/screenplay/errors/index.js';
import { RefreshToken } from '../../src/screenplay/tasks/RefreshToken.js';

describe('RefreshToken Task hygiene (R-07)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('clears stale auth token BEFORE dispatching tokenRefresh even when transport fails', async () => {
    let authHeaderSeen: string | undefined;
    globalThis.fetch = async (_input, init) => {
      const headers = init?.headers as Record<string, string>;
      authHeaderSeen = headers?.['Authorization'] ?? headers?.['authorization'];
      throw new Error('ECONNRESET during token refresh');
    };

    const ability = CallGraphQL.using('http://test-server/graphql');
    ability.setAuthToken('stale-expired-access-token');

    const actor = actorCalled('RefreshTransportFailActor').whoCan(ability);

    await assert.rejects(
      () => actor.attemptsTo(RefreshToken.using('valid-refresh-token')),
      (err: unknown) => err instanceof GraphQLNetworkError
    );

    assert.equal(authHeaderSeen, undefined, 'Stale Authorization header must not be sent on tokenRefresh');
    assert.equal(
      ability.getAuthToken(),
      undefined,
      'Stale auth token must remain cleared even when tokenRefresh fails at transport layer'
    );
  });
});
