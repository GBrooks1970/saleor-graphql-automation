import { Task, type Actor } from '@serenity-js/core';
import { CallGraphQL } from '../abilities/CallGraphQL.js';
import { requireOperationPayload } from '../errors/index.js';
import { GET_CURRENT_USER_QUERY } from '../operations/index.js';
import { UserSummary } from '../questions/TheToken.js';

export class QueryCurrentUser extends Task {
  static profile(): QueryCurrentUser {
    return new QueryCurrentUser();
  }

  constructor() {
    super('#actor queries current user profile');
  }

  async performAs(actor: Actor): Promise<void> {
    const ability = CallGraphQL.as(actor);
    const response = await ability.execute<{ me: UserSummary }>(GET_CURRENT_USER_QUERY);
    requireOperationPayload('GetCurrentUser', response, response.data?.me);
  }
}
