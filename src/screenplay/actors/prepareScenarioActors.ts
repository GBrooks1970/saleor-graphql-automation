import { actorCalled, Notepad, TakeNotes } from '@serenity-js/core';
import { CallGraphQL } from '../abilities/CallGraphQL.js';
import { type CheckoutNotes } from '../checkout/CheckoutNotes.js';

/** Replace actor state per scenario while sharing checkout notes within it. */
export function prepareScenarioActors(
  endpoint: string,
  options?: { readOnly?: boolean }
): void {
  const readOnly = options?.readOnly ?? process.env.SERENITY_REPORT_SUITE === 'smoke';
  const sharedCheckoutNotes = Notepad.empty<CheckoutNotes>();
  actorCalled('Guest').whoCan(CallGraphQL.using(endpoint, {}, { readOnly }));

  for (const name of ['Customer', 'Admin', 'Staff']) {
    actorCalled(name).whoCan(
      CallGraphQL.using(endpoint, {}, { readOnly }),
      TakeNotes.using(sharedCheckoutNotes)
    );
  }
}
