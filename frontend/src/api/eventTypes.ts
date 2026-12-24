import { zEventTypeList, type EventTypeList } from '@app/shared';
import { listEventTypes } from '@app/shared/sdk';
import './client.ts';
import { assertOk } from './response.ts';
import { REQUEST_TIMEOUT_MS } from './timeout.ts';

export const eventTypesQueryKey = ['eventTypes'];

export async function fetchEventTypes(): Promise<EventTypeList> {
  const { data, error, response } = await listEventTypes({
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response) throw error;
  assertOk(response);
  return zEventTypeList.parse(data);
}
