import type { BookingConfirmation, CreateBookingRequest } from '@app/shared';
import { and, gte, isNull } from 'drizzle-orm';
import type { Database } from './db/client.ts';
import { bookings } from './db/schema.ts';

/** Start times, in epoch milliseconds, of the slots taken since the given moment. */
export async function getTakenStartTimes(db: Database, since: Date): Promise<Set<number>> {
  const rows = await db
    .select({ startsAt: bookings.startsAt })
    .from(bookings)
    .where(and(isNull(bookings.cancelledAt), gte(bookings.startsAt, since)));
  return new Set(rows.map(({ startsAt }) => startsAt.getTime()));
}

/** Returns `undefined` when the slot is already taken. */
export async function createBooking(
  db: Database,
  { startsAt, guestName, guestEmail, comment }: CreateBookingRequest,
  createdAt: Date,
): Promise<BookingConfirmation | undefined> {
  // The unique index decides which of the simultaneous bookings wins.
  const [booking] = await db
    .insert(bookings)
    .values({ startsAt: new Date(startsAt), guestName, guestEmail, comment, createdAt })
    .onConflictDoNothing()
    .returning({ id: bookings.id, startsAt: bookings.startsAt });
  return booking && { id: booking.id, startsAt: booking.startsAt.toISOString() };
}
