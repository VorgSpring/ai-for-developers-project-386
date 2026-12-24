import { zSlotList, type SlotList } from '@app/shared';
import * as sdk from '@app/shared/sdk';
import './client.ts';
import { assertOk, getResponse } from './response.ts';
import { REQUEST_TIMEOUT_MS } from './timeout.ts';

/** The slots of every event type: a booking of one can take the slots of another. */
export const slotsQueryKey = ['slots'];

export async function fetchSlots(eventTypeId: string): Promise<SlotList> {
  const result = await sdk.listSlots({
    query: { eventTypeId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  assertOk(getResponse(result));
  return zSlotList.parse(result.data);
}
