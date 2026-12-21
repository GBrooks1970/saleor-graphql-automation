import { Task, type Actor } from '@serenity-js/core';
import { CallGraphQL } from '../abilities/CallGraphQL.js';
import { requireTransportSuccess } from '../errors/index.js';
import { TOKEN_CREATE_MUTATION } from '../operations/index.js';
import { TokenCreatePayload } from '../questions/TheToken.js';

export class Authenticate extends Task {
  static withCredentials(email: string, password: string): Authenticate {
    return new Authenticate(email, password);
  }

  constructor(
    private readonly email: string,
    private readonly password: string
  ) {
    super(`#actor authenticates as ${email}`);
  }

  async performAs(actor: Actor): Promise<void> {
    const ability = CallGraphQL.as(actor);
    ability.clearAuthToken();

    const response = await ability.execute<{ tokenCreate: TokenCreatePayload }>(TOKEN_CREATE_MUTATION, {
      email: this.email,
      password: this.password,
    });

    requireTransportSuccess('TokenCreate', response);

    const token = response.data?.tokenCreate?.token;
    if (token) {
      ability.setAuthToken(token);
    }
  }
}
