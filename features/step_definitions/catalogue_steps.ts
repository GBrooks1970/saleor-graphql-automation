import { Given, When, Then } from '@cucumber/cucumber';
import { Ensure, equals, isGreaterThan, isLessThan, isPresent, not } from '@serenity-js/assertions';
import { actorCalled } from '@serenity-js/core';
import { QueryShopInfo } from '../../src/screenplay/tasks/QueryShopInfo.js';
import { BrowseCatalogue } from '../../src/screenplay/tasks/BrowseCatalogue.js';
import { TheShopInfo } from '../../src/screenplay/questions/TheShopInfo.js';
import { TheProducts } from '../../src/screenplay/questions/TheProducts.js';

Given('the guest actor is browsing the storefront', function () {
  actorCalled('Guest');
});

When('they query the shop information', async function () {
  await actorCalled('Guest').attemptsTo(QueryShopInfo.toVerifyHealth());
});

Then('the shop name should be {string}', async function (expectedName: string) {
  await actorCalled('Guest').attemptsTo(Ensure.that(TheShopInfo.name(), equals(expectedName)));
});

When('they browse the catalogue in channel {string}', async function (channel: string) {
  await actorCalled('Guest').attemptsTo(BrowseCatalogue.inChannel(channel, 10));
});

Then('at least {int} product should be available in the catalogue', async function (minCount: number) {
  await actorCalled('Guest').attemptsTo(
    Ensure.that(TheProducts.totalCount(), not(isLessThan(minCount)))
  );
});

Then('all returned products should have valid pricing', async function () {
  const edges = await actorCalled('Guest').answer(TheProducts.edges());
  await actorCalled('Guest').attemptsTo(
    Ensure.that(edges.length, isGreaterThan(0)),
    ...edges.map((edge) =>
      Ensure.that(edge.node.pricing?.priceRange?.start?.gross?.amount ?? 0, isGreaterThan(0))
    )
  );
});

When('they query the first {int} products in channel {string}', async function (first: number, channel: string) {
  await actorCalled('Guest').attemptsTo(BrowseCatalogue.inChannel(channel, first));
});

Then('exactly {int} products should be returned', async function (expectedCount: number) {
  const edges = await actorCalled('Guest').answer(TheProducts.edges());
  await actorCalled('Guest').attemptsTo(Ensure.that(edges.length, equals(expectedCount)));
});

Then('page info should indicate whether more products exist', async function () {
  const pageInfo = await actorCalled('Guest').answer(TheProducts.pageInfo());
  await actorCalled('Guest').attemptsTo(
    Ensure.that(pageInfo, isPresent()),
    Ensure.that(typeof pageInfo?.hasNextPage, equals('boolean'))
  );
});
