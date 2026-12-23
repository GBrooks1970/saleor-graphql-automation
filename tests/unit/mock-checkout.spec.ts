import { after, before, describe, it } from 'node:test';
import assert from 'node:assert';
import { startMockServer } from '../../src/mock/server.js';
import {
  COMPLETE_CHECKOUT_MUTATION,
  CREATE_CHECKOUT_MUTATION,
  CREATE_CHECKOUT_TRANSACTION_MUTATION,
  GET_CURRENT_USER_QUERY,
  GET_ORDER_DETAILS_QUERY,
  GET_PRODUCTS_QUERY,
  TOKEN_REFRESH_MUTATION,
  UPDATE_CHECKOUT_BILLING_ADDRESS_MUTATION,
  UPDATE_CHECKOUT_DELIVERY_METHOD_MUTATION,
  UPDATE_CHECKOUT_SHIPPING_ADDRESS_MUTATION,
} from '../../src/screenplay/operations/index.js';

describe('Stateful checkout mock', () => {
  let server: Awaited<ReturnType<typeof startMockServer>>;

  before(async () => {
    server = await startMockServer(0);
  });

  after(async () => {
    await server.close();
  });

  const execute = async (query: string, variables: Record<string, unknown> = {}, token?: string) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(server.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
    });
    return response.json() as Promise<any>;
  };

  it('returns the Saleor billing-address error before checkout completion', async () => {
    const created = await execute(CREATE_CHECKOUT_MUTATION, {
      input: {
        channel: 'default-channel',
        email: 'checkout@example.test',
        lines: [{ variantId: 'UHJvZHVjdFZhcmlhbnQ6Mzg0', quantity: 1 }],
      },
    });
    const checkoutId = created.data.checkoutCreate.checkout.id;

    await execute(UPDATE_CHECKOUT_SHIPPING_ADDRESS_MUTATION, {
      id: checkoutId,
      address: {
        firstName: 'Portfolio',
        lastName: 'Customer',
        streetAddress1: '1 Test Street',
        city: 'London',
        postalCode: 'SW1A 1AA',
        country: 'GB',
      },
    });

    const completed = await execute(COMPLETE_CHECKOUT_MUTATION, { id: checkoutId });
    assert.strictEqual(completed.data.checkoutComplete.order, null);
    assert.strictEqual(completed.data.checkoutComplete.errors[0].code, 'BILLING_ADDRESS_NOT_SET');
  });

  it('stores real selected product/variant and keeps delivery method updates idempotent (R-07)', async () => {
    const created = await execute(CREATE_CHECKOUT_MUTATION, {
      input: {
        channel: 'default-channel',
        email: 'tee@example.test',
        lines: [{ variantId: 'UHJvZHVjdFZhcmlhbnQ6Mzg1', quantity: 2 }],
      },
    });
    const checkoutId = created.data.checkoutCreate.checkout.id;
    assert.strictEqual(created.data.checkoutCreate.checkout.totalPrice.gross.amount, 36);

    const address = {
      firstName: 'Portfolio',
      lastName: 'Customer',
      streetAddress1: '1 Test Street',
      city: 'London',
      postalCode: 'SW1A 1AA',
      country: 'GB',
    };
    await execute(UPDATE_CHECKOUT_SHIPPING_ADDRESS_MUTATION, { id: checkoutId, address });
    await execute(UPDATE_CHECKOUT_BILLING_ADDRESS_MUTATION, { id: checkoutId, address });

    const firstDelivery = await execute(UPDATE_CHECKOUT_DELIVERY_METHOD_MUTATION, {
      id: checkoutId,
      deliveryMethodId: 'U2hpcHBpbmdNZXRob2Q6Mw==',
    });
    const secondDelivery = await execute(UPDATE_CHECKOUT_DELIVERY_METHOD_MUTATION, {
      id: checkoutId,
      deliveryMethodId: 'U2hpcHBpbmdNZXRob2Q6Mw==',
    });
    assert.strictEqual(firstDelivery.data.checkoutDeliveryMethodUpdate.checkout.totalPrice.gross.amount, 63.19);
    assert.strictEqual(
      secondDelivery.data.checkoutDeliveryMethodUpdate.checkout.totalPrice.gross.amount,
      63.19,
      'Repeated delivery method selection must not double-charge shipping'
    );

    await execute(
      CREATE_CHECKOUT_TRANSACTION_MUTATION,
      {
        id: checkoutId,
        transaction: {
          name: 'Manual Payment',
          pspReference: 'psp-tee-1',
          availableActions: ['CHARGE'],
          amountCharged: { amount: 63.19, currency: 'USD' },
        },
      },
      'mock-jwt-token-admin-ey99999'
    );

    const completed = await execute(COMPLETE_CHECKOUT_MUTATION, { id: checkoutId });
    const orderId = completed.data.checkoutComplete.order.id;
    const details = await execute(GET_ORDER_DETAILS_QUERY, { id: orderId }, 'mock-jwt-token-admin-ey99999');
    assert.strictEqual(details.data.order.lines[0].productName, 'Monospace Tee');
    assert.strictEqual(details.data.order.lines[0].variantName, 'Medium');
    assert.strictEqual(details.data.order.lines[0].quantity, 2);
  });

  it('returns empty products for an unknown channel and preserves admin role on tokenRefresh (R-07)', async () => {
    const emptyCatalogue = await execute(GET_PRODUCTS_QUERY, { first: 5, channel: 'unknown-channel' });
    assert.strictEqual(emptyCatalogue.data.products.totalCount, 0);
    assert.strictEqual(emptyCatalogue.data.products.edges.length, 0);

    const refreshed = await execute(TOKEN_REFRESH_MUTATION, {
      refreshToken: 'mock-refresh-token-admin-8888',
    });
    const newToken = refreshed.data.tokenRefresh.token as string;
    assert.ok(newToken);

    const me = await execute(GET_CURRENT_USER_QUERY, {}, newToken);
    assert.strictEqual(me.data.me.isStaff, true, 'Refreshed admin token must preserve staff privileges');
    assert.strictEqual(me.data.me.email, 'admin@example.com');
  });

  it('rejects HTTP payloads exceeding 1 MiB with HTTP 413 (R-07)', async () => {
    const hugeBody = JSON.stringify({ query: '{ shop { name } }', padding: 'x'.repeat(1024 * 1024 + 128) });
    const response = await fetch(server.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: hugeBody,
    });
    assert.strictEqual(response.status, 413);
  });
});
