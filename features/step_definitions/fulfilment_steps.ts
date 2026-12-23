import { Given, When, Then } from '@cucumber/cucumber';
import { Ensure, equals, isGreaterThan } from '@serenity-js/assertions';
import { actorCalled } from '@serenity-js/core';
import assert from 'node:assert';
import { CallGraphQL } from '../../src/screenplay/abilities/CallGraphQL.js';
import { Authenticate } from '../../src/screenplay/tasks/Authenticate.js';
import { LocateOrder } from '../../src/screenplay/tasks/LocateOrder.js';
import { FulfillOrder } from '../../src/screenplay/tasks/FulfillOrder.js';
import { TheOrder } from '../../src/screenplay/questions/TheOrder.js';
import { TheFulfillment } from '../../src/screenplay/questions/TheFulfillment.js';

Given('a staff member is authenticated to manage orders', async function () {
  const email = process.env.SALEOR_ADMIN_EMAIL || 'admin@example.com';
  const password = process.env.SALEOR_ADMIN_PASSWORD || 'admin';
  await actorCalled('Staff').attemptsTo(Authenticate.withCredentials(email, password));

  const token = actorCalled('Staff').abilityTo(CallGraphQL).getAuthToken();
  assert.ok(token, `Staff authentication failed for ${email}`);
});

When('the staff member locates the placed order', async function () {
  await actorCalled('Staff').attemptsTo(LocateOrder.fromPlacedOrder());
});

Then('the order status should be {string}', async function (expectedStatus: string) {
  await actorCalled('Staff').attemptsTo(Ensure.that(TheOrder.status(), equals(expectedStatus)));
});

Then('the order should have {int} unfulfilled line', async function (expectedCount: number) {
  const lines = await actorCalled('Staff').answer(TheOrder.lines());
  const unfulfilledLines = lines.filter((l) => l.quantityFulfilled < l.quantity);
  await actorCalled('Staff').attemptsTo(
    Ensure.that(unfulfilledLines.length, equals(expectedCount))
  );
});

When('the staff member fulfils all order lines from available warehouse stock', async function () {
  await actorCalled('Staff').attemptsTo(FulfillOrder.allLinesFromAvailableStock());
});

Then('the order should record {int} successful fulfilment', async function (expectedCount: number) {
  await actorCalled('Staff').attemptsTo(
    Ensure.that(TheFulfillment.count(), equals(expectedCount)),
    Ensure.that(TheFulfillment.latestStatus(), equals('FULFILLED'))
  );
});

Then('all order lines should be marked as fulfilled', async function () {
  const lines = await actorCalled('Staff').answer(TheOrder.lines());
  await actorCalled('Staff').attemptsTo(
    Ensure.that(lines.length, isGreaterThan(0)),
    ...lines.map((line) => Ensure.that(line.quantityFulfilled, equals(line.quantity)))
  );
});
