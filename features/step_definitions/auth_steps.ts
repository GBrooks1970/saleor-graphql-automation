import { Given, When, Then } from '@cucumber/cucumber';
import { Ensure, equals, isGreaterThan, isPresent, isTrue, not } from '@serenity-js/assertions';
import { actorCalled } from '@serenity-js/core';
import assert from 'node:assert';
import { Authenticate } from '../../src/screenplay/tasks/Authenticate.js';
import { RefreshToken } from '../../src/screenplay/tasks/RefreshToken.js';
import { QueryCurrentUser } from '../../src/screenplay/tasks/QueryCurrentUser.js';
import { TheToken } from '../../src/screenplay/questions/TheToken.js';
import { TheGraphQLError } from '../../src/screenplay/questions/TheGraphQLError.js';
import { type SaleorWorld } from '../support/SaleorWorld.js';

Given('a customer with credentials {string} and {string}', function (this: SaleorWorld, email: string, password: string) {
  this.credentials = { email, password };
});

When('they authenticate with their credentials', async function (this: SaleorWorld) {
  const { email, password } = this.requireCredentials();
  await actorCalled('Customer').attemptsTo(Authenticate.withCredentials(email, password));
});

Then('a valid JWT token should be returned', async function () {
  const token = await actorCalled('Customer').answer(TheToken.value());
  await actorCalled('Customer').attemptsTo(
    Ensure.that(token, isPresent()),
    Ensure.that(token?.length ?? 0, isGreaterThan(10))
  );
});

Then('a refresh token should be present', async function (this: SaleorWorld) {
  const refreshToken = await actorCalled('Customer').answer(TheToken.refreshToken());
  await actorCalled('Customer').attemptsTo(Ensure.that(refreshToken, isPresent()));
  this.savedRefreshToken = refreshToken;
});

Then('the user profile email should be {string}', async function (expectedEmail: string) {
  const user = await actorCalled('Customer').answer(TheToken.user());
  await actorCalled('Customer').attemptsTo(Ensure.that(user?.email, equals(expectedEmail)));
});

Given('a customer authenticated with {string} and {string}', async function (this: SaleorWorld, email: string, password: string) {
  await actorCalled('Customer').attemptsTo(Authenticate.withCredentials(email, password));
  this.savedRefreshToken = await actorCalled('Customer').answer(TheToken.refreshToken());
});

When('they query their current user profile', async function () {
  await actorCalled('Customer').attemptsTo(QueryCurrentUser.profile());
});

Then('the authenticated user email should be {string}', async function (expectedEmail: string) {
  const user = await actorCalled('Customer').answer(TheToken.user());
  await actorCalled('Customer').attemptsTo(Ensure.that(user?.email, equals(expectedEmail)));
});

Then('the authentication should fail with error code {string}', async function (expectedCode: string) {
  const errors = await actorCalled('Customer').answer(TheToken.errors());
  const graphQLErrorCode = await actorCalled('Customer').answer(TheGraphQLError.code());

  const matched = errors.some((e) => e.code === expectedCode) || graphQLErrorCode === expectedCode;
  await actorCalled('Customer').attemptsTo(Ensure.that(matched, isTrue()));
});

When('they refresh their token using their refresh token', async function (this: SaleorWorld) {
  const token = this.savedRefreshToken;
  assert.ok(token, 'Saved refresh token must be present');
  this.previousAccessToken = await actorCalled('Customer').answer(TheToken.value());
  await actorCalled('Customer').attemptsTo(RefreshToken.using(token));
});

Then('a refreshed JWT token should be issued', async function (this: SaleorWorld) {
  const token = await actorCalled('Customer').answer(TheToken.value());
  const errors = await actorCalled('Customer').answer(TheToken.errors());
  await actorCalled('Customer').attemptsTo(
    Ensure.that(token, isPresent()),
    Ensure.that(token, not(equals(this.previousAccessToken))),
    Ensure.that(errors.length, equals(0))
  );
});
