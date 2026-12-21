import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { actorCalled, Notepad, TakeNotes } from '@serenity-js/core';
import { CallGraphQL } from '../../src/screenplay/abilities/CallGraphQL.js';
import {
  checkoutNotepadFor,
  type CheckoutNotes,
  type OrderDetail,
} from '../../src/screenplay/checkout/CheckoutNotes.js';
import { FulfillOrder } from '../../src/screenplay/tasks/FulfillOrder.js';

function createStaffActorWithOrder(orderDetail: OrderDetail) {
  const notepad = Notepad.empty<CheckoutNotes>();
  notepad.set('order', {
    id: orderDetail.id,
    number: orderDetail.number,
    status: orderDetail.status,
    paymentStatus: orderDetail.paymentStatus,
    chargeStatus: orderDetail.chargeStatus,
    total: orderDetail.total,
  });
  notepad.set('orderDetail', orderDetail);

  const ability = CallGraphQL.using('http://test-server/graphql');
  ability.setAuthToken('mock-jwt-token-admin-ey99999');
  return actorCalled(`FulfillTestStaff-${Math.random().toString(36).slice(2)}`).whoCan(
    ability,
    TakeNotes.using(notepad)
  );
}

describe('FulfillOrder Task hardening (R-02 / NC-7)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('throws when no warehouse holds sufficient available stock (never falling back to hardcoded warehouse ID)', async () => {
    let fetchCalled = false;
    globalThis.fetch = async () => {
      fetchCalled = true;
      throw new Error('fetch should not be called');
    };

    const orderDetail: OrderDetail = {
      id: 'T3JkZXI6MQ==',
      number: '101',
      status: 'UNFULFILLED',
      paymentStatus: 'FULLY_CHARGED',
      chargeStatus: 'FULL',
      isPaid: true,
      total: { amount: 20, currency: 'USD' },
      fulfillments: [],
      lines: [
        {
          id: 'T3JkZXJMaW5lOjE=',
          productName: 'Apple Juice',
          variantName: '500 ml',
          quantity: 1,
          quantityFulfilled: 0,
          variant: {
            id: 'UHJvZHVjdFZhcmlhbnQ6Mzg0',
            stocks: [
              {
                id: 'U3RvY2s6MQ==',
                quantity: 1,
                quantityAllocated: 1,
                warehouse: { id: 'V2FyZWhvdXNlOjE=', name: 'Default Warehouse' },
              },
            ],
          },
        },
      ],
    };

    const staff = createStaffActorWithOrder(orderDetail);
    await assert.rejects(
      () => staff.attemptsTo(FulfillOrder.allLinesFromAvailableStock()),
      /sufficient available stock/i
    );
    assert.equal(fetchCalled, false, 'Must fail before dispatching orderFulfill when stock is insufficient');
  });

  it('throws when orderFulfill returns empty fulfillments array (never fabricating synthetic FULFILLED record)', async () => {
    globalThis.fetch = async () =>
      ({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({
          data: {
            orderFulfill: {
              order: {
                id: 'T3JkZXI6Mg==',
                number: '102',
                status: 'UNFULFILLED',
                paymentStatus: 'FULLY_CHARGED',
                chargeStatus: 'FULL',
                isPaid: true,
                fulfillments: [],
                lines: [{ id: 'T3JkZXJMaW5lOjI=', quantity: 1, quantityFulfilled: 0 }],
              },
              errors: [],
            },
          },
        }),
      }) as Response;

    const orderDetail: OrderDetail = {
      id: 'T3JkZXI6Mg==',
      number: '102',
      status: 'UNFULFILLED',
      paymentStatus: 'FULLY_CHARGED',
      chargeStatus: 'FULL',
      isPaid: true,
      total: { amount: 20, currency: 'USD' },
      fulfillments: [],
      lines: [
        {
          id: 'T3JkZXJMaW5lOjI=',
          productName: 'Apple Juice',
          variantName: '500 ml',
          quantity: 1,
          quantityFulfilled: 0,
          variant: {
            id: 'UHJvZHVjdFZhcmlhbnQ6Mzg0',
            stocks: [
              {
                id: 'U3RvY2s6MQ==',
                quantity: 10,
                quantityAllocated: 0,
                warehouse: { id: 'V2FyZWhvdXNlOjE=', name: 'Default Warehouse' },
              },
            ],
          },
        },
      ],
    };

    const staff = createStaffActorWithOrder(orderDetail);
    await assert.rejects(
      () => staff.attemptsTo(FulfillOrder.allLinesFromAvailableStock()),
      /no fulfilment|no fulfillment/i
    );
  });

  it('skips already-fulfilled lines and selects fulfillments.at(-1) as latest fulfilment record', async () => {
    let capturedInputLines: Array<{ orderLineId: string; stocks: Array<{ warehouse: string; quantity: number }> }> = [];

    globalThis.fetch = async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as {
        variables: { input: { lines: typeof capturedInputLines } };
      };
      capturedInputLines = body.variables.input.lines;

      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: async () => ({
          data: {
            orderFulfill: {
              order: {
                id: 'T3JkZXI6Mw==',
                number: '103',
                status: 'FULFILLED',
                paymentStatus: 'FULLY_CHARGED',
                chargeStatus: 'FULL',
                isPaid: true,
                fulfillments: [
                  { id: 'RnVsZmlsbG1lbnQ6MQ==', status: 'FULFILLED', lines: [] },
                  { id: 'RnVsZmlsbG1lbnQ6Mg==', status: 'FULFILLED', lines: [] },
                ],
                lines: [
                  { id: 'line-done', quantity: 1, quantityFulfilled: 1 },
                  { id: 'line-open', quantity: 2, quantityFulfilled: 2 },
                ],
              },
              errors: [],
            },
          },
        }),
      } as Response;
    };

    const orderDetail: OrderDetail = {
      id: 'T3JkZXI6Mw==',
      number: '103',
      status: 'PARTIALLY_FULFILLED',
      paymentStatus: 'FULLY_CHARGED',
      chargeStatus: 'FULL',
      isPaid: true,
      total: { amount: 50, currency: 'USD' },
      fulfillments: [{ id: 'RnVsZmlsbG1lbnQ6MQ==', status: 'FULFILLED', lines: [] }],
      lines: [
        {
          id: 'line-done',
          productName: 'Already Done',
          variantName: 'S',
          quantity: 1,
          quantityFulfilled: 1,
          variant: {
            id: 'var-1',
            stocks: [
              {
                id: 'st-1',
                quantity: 10,
                quantityAllocated: 0,
                warehouse: { id: 'wh-1', name: 'Default Warehouse' },
              },
            ],
          },
        },
        {
          id: 'line-open',
          productName: 'Still Open',
          variantName: 'M',
          quantity: 2,
          quantityFulfilled: 0,
          variant: {
            id: 'var-2',
            stocks: [
              {
                id: 'st-2',
                quantity: 1,
                quantityAllocated: 0,
                warehouse: { id: 'wh-short', name: 'Default Warehouse' },
              },
              {
                id: 'st-3',
                quantity: 5,
                quantityAllocated: 2,
                warehouse: { id: 'wh-backup', name: 'Backup Warehouse' },
              },
            ],
          },
        },
      ],
    };

    const staff = createStaffActorWithOrder(orderDetail);
    await staff.attemptsTo(FulfillOrder.allLinesFromAvailableStock());

    assert.equal(capturedInputLines.length, 1, 'Already-fulfilled line must not be sent to orderFulfill');
    assert.equal(capturedInputLines[0]?.orderLineId, 'line-open');
    assert.equal(capturedInputLines[0]?.stocks[0]?.warehouse, 'wh-backup');
    assert.equal(capturedInputLines[0]?.stocks[0]?.quantity, 2);

    const latest = checkoutNotepadFor(staff).get('fulfillment');
    assert.equal(latest?.id, 'RnVsZmlsbG1lbnQ6Mg==', 'Must store fulfillments.at(-1), not index 0');
  });

  it('throws when all order lines are already fulfilled', async () => {
    const orderDetail: OrderDetail = {
      id: 'T3JkZXI6NA==',
      number: '104',
      status: 'FULFILLED',
      paymentStatus: 'FULLY_CHARGED',
      chargeStatus: 'FULL',
      isPaid: true,
      total: { amount: 20, currency: 'USD' },
      fulfillments: [{ id: 'f-1', status: 'FULFILLED', lines: [] }],
      lines: [
        {
          id: 'line-done',
          productName: 'Already Done',
          variantName: 'S',
          quantity: 1,
          quantityFulfilled: 1,
          variant: { id: 'v-1', stocks: [] },
        },
      ],
    };

    const staff = createStaffActorWithOrder(orderDetail);
    await assert.rejects(
      () => staff.attemptsTo(FulfillOrder.allLinesFromAvailableStock()),
      /already fulfilled|no unfulfilled/i
    );
  });
});
