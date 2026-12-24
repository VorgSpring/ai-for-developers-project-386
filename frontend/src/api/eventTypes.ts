import {
  zEventType,
  zEventTypeList,
  type CreateEventTypeRequest,
  type EventType,
  type EventTypeList,
} from '@app/shared';
import * as sdk from '@app/shared/sdk';
import './client.ts';
import { assertOk, assertSignedIn, getResponse } from './response.ts';
import { REQUEST_TIMEOUT_MS } from './timeout.ts';

export const eventTypesQueryKey = ['eventTypes'];

/** Another event type already has this id. */
export class EventTypeIdTakenError extends Error {}

export async function fetchEventTypes(): Promise<EventTypeList> {
  const result = await sdk.listEventTypes({ signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assertOk(getResponse(result));
  return zEventTypeList.parse(result.data);
}

export async function createEventType(body: CreateEventTypeRequest): Promise<EventType> {
  const result = await sdk.createEventType({
    body,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const response = getResponse(result);
  assertSignedIn(response);
  if (response.status === 409) throw new EventTypeIdTakenError('The event type id is taken');
  assertOk(response);
  return zEventType.parse(result.data);
}
