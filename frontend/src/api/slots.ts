import { zSlotList, type SlotList } from '@app/shared';

export const slotsQueryKey = ['slots'];

export async function fetchSlots(): Promise<SlotList> {
  const response = await fetch('/api/slots');
  if (!response.ok) {
    throw new Error(`Unexpected response status: ${response.status}`);
  }
  return zSlotList.parse(await response.json());
}
