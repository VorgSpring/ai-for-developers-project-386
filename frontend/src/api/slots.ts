import { zSlotList, type SlotList } from '@app/shared';
import { REQUEST_TIMEOUT_MS } from './timeout.ts';

export const slotsQueryKey = ['slots'];

export async function fetchSlots(): Promise<SlotList> {
  const response = await fetch('/api/slots', { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`Unexpected response status: ${response.status}`);
  }
  return zSlotList.parse(await response.json());
}
