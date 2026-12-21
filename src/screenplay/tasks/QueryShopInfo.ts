import { Task, type Actor } from '@serenity-js/core';
import { CallGraphQL } from '../abilities/CallGraphQL.js';
import { requireOperationPayload } from '../errors/index.js';
import { GET_SHOP_INFO_QUERY } from '../operations/index.js';
import { ShopData } from '../questions/TheShopInfo.js';

export class QueryShopInfo extends Task {
  static toVerifyHealth(): QueryShopInfo {
    return new QueryShopInfo();
  }

  constructor() {
    super('#actor queries shop details');
  }

  async performAs(actor: Actor): Promise<void> {
    const ability = CallGraphQL.as(actor);
    const response = await ability.execute<{ shop: ShopData }>(GET_SHOP_INFO_QUERY);
    requireOperationPayload('GetShopInfo', response, response.data?.shop);
  }
}
