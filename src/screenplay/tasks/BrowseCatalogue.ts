import { Task, type Actor } from '@serenity-js/core';
import { CallGraphQL } from '../abilities/CallGraphQL.js';
import { requireOperationPayload } from '../errors/index.js';
import { GET_PRODUCTS_QUERY } from '../operations/index.js';
import { ProductConnection } from '../questions/TheProducts.js';

export class BrowseCatalogue extends Task {
  static inChannel(channel: string = 'default-channel', first: number = 10, after?: string): BrowseCatalogue {
    return new BrowseCatalogue(channel, first, after);
  }

  constructor(
    private readonly channel: string,
    private readonly first: number,
    private readonly after?: string
  ) {
    super(`#actor browses catalogue in channel ${channel}`);
  }

  async performAs(actor: Actor): Promise<void> {
    const ability = CallGraphQL.as(actor);
    const response = await ability.execute<{ products: ProductConnection }>(GET_PRODUCTS_QUERY, {
      channel: this.channel,
      first: this.first,
      after: this.after,
    });

    requireOperationPayload('GetProducts', response, response.data?.products);
  }
}
