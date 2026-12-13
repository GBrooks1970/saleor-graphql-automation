import { describe, it } from 'node:test';
import assert from 'node:assert';
import { hasShopName, isIntrospectionData } from '../../src/support/graphql-shapes.js';

describe('GraphQL response shape guards (SGR-MAINT-04)', () => {
  describe('hasShopName', () => {
    it('accepts a non-empty string shop name', () => {
      assert.strictEqual(hasShopName({ data: { shop: { name: 'Saleor e-commerce' } } }), true);
    });

    for (const [label, value] of [
      ['null', null],
      ['an empty object', {}],
      ['a missing data field', { errors: [] }],
      ['a null shop', { data: { shop: null } }],
      ['a numeric name', { data: { shop: { name: 123 } } }],
      ['an object name', { data: { shop: { name: {} } } }],
      ['an empty name', { data: { shop: { name: '' } } }],
      ['a whitespace name', { data: { shop: { name: '   ' } } }],
    ] as const) {
      it(`rejects ${label}`, () => {
        assert.strictEqual(hasShopName(value), false);
      });
    }
  });

  describe('isIntrospectionData', () => {
    it('accepts an object __schema with a types array', () => {
      assert.strictEqual(isIntrospectionData({ __schema: { types: [] } }), true);
    });

    for (const [label, value] of [
      ['null', null],
      ['an empty object', {}],
      ['a null __schema', { __schema: null }],
      ['a string __schema', { __schema: 'schema' }],
      ['a __schema without types', { __schema: {} }],
      ['a __schema whose types is not an array', { __schema: { types: {} } }],
    ] as const) {
      it(`rejects ${label}`, () => {
        assert.strictEqual(isIntrospectionData(value), false);
      });
    }
  });
});
