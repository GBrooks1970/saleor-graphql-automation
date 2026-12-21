import { Task, type Actor } from '@serenity-js/core';
import { CallGraphQL } from '../abilities/CallGraphQL.js';
import { requireTransportSuccess } from '../errors/index.js';
import { TOKEN_REFRESH_MUTATION } from '../operations/index.js';
import { TokenRefreshPayload } from '../questions/TheToken.js';

export class RefreshToken extends Task {
  static using(refreshToken: string): RefreshToken {
    return new RefreshToken(refreshToken);
  }

  constructor(private readonly refreshToken: string) {
    super('#actor refreshes the auth token');
  }

  async performAs(actor: Actor): Promise<void> {
    const ability = CallGraphQL.as(actor);
    const response = await ability.execute<{ tokenRefresh: TokenRefreshPayload }>(TOKEN_REFRESH_MUTATION, {
      refreshToken: this.refreshToken,
    });

    requireTransportSuccess('TokenRefresh', response);

    const token = response.data?.tokenRefresh?.token;
    if (token) {
      ability.setAuthToken(token);
    } else {
      ability.clearAuthToken();
    }
  }
}
