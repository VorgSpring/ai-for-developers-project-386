import {
  zBookingConfirmation,
  zUpcomingBookingList,
  type BookingConfirmation,
  type CreateBookingRequest,
  type UpcomingBookingList,
} from '@app/shared';
import * as sdk from '@app/shared/sdk';
import './client.ts';
import { assertOk, assertSignedIn, getResponse } from './response.ts';
import { REQUEST_TIMEOUT_MS } from './timeout.ts';

export const upcomingBookingsQueryKey = ['upcomingBookings'];

/** The server answered that the slot cannot be booked. */
export class SlotUnavailableError extends Error {
  readonly reason: 'taken' | 'outsideWindow';

  constructor(reason: SlotUnavailableError['reason']) {
    super(`Slot is unavailable: ${reason}`);
    this.reason = reason;
  }
}

/** The booking has already been cancelled, or its slot has started. */
export class NotUpcomingError extends Error {}

export async function createBooking(body: CreateBookingRequest): Promise<BookingConfirmation> {
  const result = await sdk.createBooking({ body, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  const response = getResponse(result);
  if (response.status === 409) throw new SlotUnavailableError('taken');
  // The form checks the guest data against the same contract, so only the slot can be wrong.
  if (response.status === 400) throw new SlotUnavailableError('outsideWindow');
  assertOk(response);
  return zBookingConfirmation.parse(result.data);
}

export async function fetchUpcomingBookings(): Promise<UpcomingBookingList> {
  const result = await sdk.listUpcomingBookings({
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const response = getResponse(result);
  assertSignedIn(response);
  assertOk(response);
  return zUpcomingBookingList.parse(result.data);
}

export async function cancelBooking(id: string): Promise<void> {
  const response = getResponse(
    await sdk.cancelBooking({ path: { id }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
  );
  assertSignedIn(response);
  if (response.status === 404) throw new NotUpcomingError('The booking is not upcoming');
  assertOk(response);
}
