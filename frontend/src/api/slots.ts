import { zSlotList, type SlotList } from '@app/shared';
import { assertOk } from './response.ts';
import { REQUEST_TIMEOUT_MS } from './timeout.ts';

/** The slots of every event type: a booking of one can take the slots of another. */
export const slotsQueryKey = ['slots'];

export async function fetchSlots(eventTypeId: string): Promise<SlotList> {
  const response = await fetch(`/api/slots?${new URLSearchParams({ eventTypeId })}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  assertOk(response);
  return zSlotList.parse(await response.json());
}
