import type { BookingConfirmation, CreateBookingRequest, UpcomingBooking } from '@app/shared';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import type { Database } from './db/client.ts';
import { bookings, eventTypes } from './db/schema.ts';
import type { Interval } from './slots.ts';

/** Intervals of the bookings of every event type that end after the given moment. */
export async function getTakenIntervals(db: Database, since: Date): Promise<Interval[]> {
  return db
    .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(and(isNull(bookings.cancelledAt), gt(bookings.endsAt, since)));
}

/** Returns `undefined` when the slot overlaps another booking. */
export async function createBooking(
  db: Database,
  { startsAt, endsAt }: Interval,
  { eventTypeId, guestName, guestEmail, comment }: Omit<CreateBookingRequest, 'startsAt'>,
  createdAt: Date,
): Promise<BookingConfirmation | undefined> {
  // The constraint "bookings_no_overlap" decides which of the simultaneous bookings wins.
  const [booking] = await db
    .insert(bookings)
    .values({ eventTypeId, startsAt, endsAt, guestName, guestEmail, comment, createdAt })
    .onConflictDoNothing()
    .returning({ id: bookings.id, startsAt: bookings.startsAt });
  return booking && { id: booking.id, startsAt: booking.startsAt.toISOString() };
}

const isUpcoming = (now: Date) => and(isNull(bookings.cancelledAt), gt(bookings.startsAt, now));

/** Upcoming bookings, the nearest first. */
export async function getUpcomingBookings(db: Database, now: Date): Promise<UpcomingBooking[]> {
  const rows = await db
    .select({ booking: bookings, eventTypeName: eventTypes.name })
    .from(bookings)
    .innerJoin(eventTypes, eq(bookings.eventTypeId, eventTypes.id))
    .where(isUpcoming(now))
    .orderBy(asc(bookings.startsAt));
  return rows.map(({ booking, eventTypeName }) => ({
    id: booking.id,
    eventTypeName,
    startsAt: booking.startsAt.toISOString(),
    durationMinutes: (booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000,
    guestName: booking.guestName,
    guestEmail: booking.guestEmail,
    comment: booking.comment ?? undefined,
    createdAt: booking.createdAt.toISOString(),
  }));
}

/** Returns `false` when there is no upcoming booking with this id. */
export async function cancelBooking(db: Database, id: string, now: Date): Promise<boolean> {
  const cancelled = await db
    .update(bookings)
    .set({ cancelledAt: now })
    .where(and(eq(bookings.id, id), isUpcoming(now)))
    .returning({ id: bookings.id });
  return cancelled.length > 0;
}
