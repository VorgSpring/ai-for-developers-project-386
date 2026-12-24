import { zSession, type Session, type SignInRequest } from '@app/shared';
import * as sdk from '@app/shared/sdk';
import './client.ts';
import { assertOk, getResponse } from './response.ts';
import { REQUEST_TIMEOUT_MS } from './timeout.ts';

export const sessionQueryKey = ['session'];

/** The server refused to sign the owner in. */
export class SignInRefusedError extends Error {
  readonly reason: 'wrongPassword' | 'tooManyAttempts';

  constructor(reason: SignInRefusedError['reason']) {
    super(`Sign-in refused: ${reason}`);
    this.reason = reason;
  }
}

export async function fetchSession(): Promise<Session> {
  const result = await sdk.getSession({ signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assertOk(getResponse(result));
  return zSession.parse(result.data);
}

export async function signIn(body: SignInRequest): Promise<void> {
  const response = getResponse(
    await sdk.signIn({ body, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
  );
  if (response.status === 401) throw new SignInRefusedError('wrongPassword');
  if (response.status === 429) throw new SignInRefusedError('tooManyAttempts');
  assertOk(response);
}

export async function signOut(): Promise<void> {
  assertOk(getResponse(await sdk.signOut({ signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })));
}
