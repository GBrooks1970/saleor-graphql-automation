import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { buildSchema, parse, validate } from 'graphql';
import { ALL_GRAPHQL_OPERATIONS, GET_SHOP_INFO_QUERY } from '../../src/screenplay/operations/index.js';

describe('GraphQL operation contracts against pinned Saleor 3.23 schema (FR-1, FR-2, FR-3, FR-5)', () => {
  const schemaText = readFileSync(new URL('../../schema/saleor-3.23.graphql', import.meta.url), 'utf8');
  const saleorSchema = buildSchema(schemaText);

  it('registers all 14 Phase-1, checkout, and fulfilment operations centrally', () => {
    assert.strictEqual(ALL_GRAPHQL_OPERATIONS.length, 14);
  });

  for (const [name, document] of ALL_GRAPHQL_OPERATIONS) {
    it(`${name} matches the pinned Saleor 3.23 schema`, () => {
      const errors = validate(saleorSchema, parse(document));
      assert.deepStrictEqual(
        errors.map((error) => error.message),
        []
      );
    });
  }

  it('negative control (R-03 / NC-6): rejects an invalid field added to GetShopInfo', () => {
    const brokenGetShopInfo = GET_SHOP_INFO_QUERY.replace('name', 'nonexistentField');
    const errors = validate(saleorSchema, parse(brokenGetShopInfo));
    assert.ok(errors.length > 0, 'Mutated GetShopInfo must produce GraphQL validation errors');
    assert.ok(
      errors.some((e) => e.message.includes('nonexistentField')),
      `Expected nonexistentField validation error, got: ${errors.map((e) => e.message).join('; ')}`
    );
  });
});
