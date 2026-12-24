import {
  zBookingConfirmation,
  type BookingConfirmation,
  type CreateBookingRequest,
} from '@app/shared';

const TIMEOUT_MS = 15_000;

/** The server answered that the slot cannot be booked. */
export class SlotUnavailableError extends Error {
  readonly reason: 'taken' | 'outsideWindow';

  constructor(reason: SlotUnavailableError['reason']) {
    super(`Slot is unavailable: ${reason}`);
    this.reason = reason;
  }
}

export async function createBooking(request: CreateBookingRequest): Promise<BookingConfirmation> {
  const response = await fetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 409) throw new SlotUnavailableError('taken');
  // The form checks the guest data against the same contract, so only the slot can be wrong.
  if (response.status === 400) throw new SlotUnavailableError('outsideWindow');
  if (!response.ok) {
    throw new Error(`Unexpected response status: ${response.status}`);
  }
  return zBookingConfirmation.parse(await response.json());
}
