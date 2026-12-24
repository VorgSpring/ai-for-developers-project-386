import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  cancelBooking,
  createBooking,
  getTakenIntervals,
  getUpcomingBookings,
} from '../src/bookings.ts';
import { createEmbeddedDatabase } from '../src/db/embedded.ts';
import { createEventType } from '../src/eventTypes.ts';

const NOW = new Date('2026-03-27T12:00:00Z');
const SLOT = {
  startsAt: new Date('2026-03-30T09:00:00.000Z'),
  endsAt: new Date('2026-03-30T09:30:00.000Z'),
};
const REQUEST = { eventTypeId: 'call', guestName: 'Анна', guestEmail: 'anna@example.com' };

let embedded: Awaited<ReturnType<typeof createEmbeddedDatabase>>;

beforeAll(async () => {
  embedded = await createEmbeddedDatabase();
});

afterAll(async () => {
  await embedded.close();
});

it('books, lists, cancels and frees a slot in the embedded database', async () => {
  const { db } = embedded;

  const booking = await createBooking(db, SLOT, REQUEST, NOW);
  expect(booking?.startsAt).toBe(SLOT.startsAt.toISOString());
  expect(await createBooking(db, SLOT, REQUEST, NOW)).toBeUndefined();
  expect(await getTakenIntervals(db, NOW)).toEqual([SLOT]);
  expect(await getUpcomingBookings(db, NOW)).toEqual([
    {
      id: booking!.id,
      eventTypeName: 'Звонок',
      startsAt: SLOT.startsAt.toISOString(),
      durationMinutes: 30,
      guestName: REQUEST.guestName,
      guestEmail: REQUEST.guestEmail,
      comment: undefined,
      createdAt: NOW.toISOString(),
    },
  ]);

  expect(await cancelBooking(db, booking!.id, NOW)).toBe(true);
  expect(await getUpcomingBookings(db, NOW)).toEqual([]);
  expect(await createBooking(db, SLOT, REQUEST, NOW)).toBeDefined();
});

it('rejects overlapping bookings of different event types in the embedded database', async () => {
  const { db } = embedded;
  await createEventType(
    db,
    { id: 'long', name: 'Долгая', description: 'Час.', durationMinutes: 60 },
    NOW,
  );
  const at = (start: string, end: string) => ({
    startsAt: new Date(`2026-03-31T${start}:00Z`),
    endsAt: new Date(`2026-03-31T${end}:00Z`),
  });

  const long = { ...REQUEST, eventTypeId: 'long' };
  expect(await createBooking(db, at('07:00', '08:00'), long, NOW)).toBeDefined();
  expect(await createBooking(db, at('07:30', '08:00'), REQUEST, NOW)).toBeUndefined();
  expect(await createBooking(db, at('08:00', '08:30'), REQUEST, NOW)).toBeDefined();
});
