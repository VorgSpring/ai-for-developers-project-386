import { zBookingConfirmation, zSlotList, zUpcomingBookingList } from '@app/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createDatabase } from '../src/db/client.ts';
import { bookings, eventTypes } from '../src/db/schema.ts';
import { getTestDatabaseUrl } from './database-url.ts';

const { db, pool } = createDatabase(getTestDatabaseUrl());
const START = '2026-03-27T12:00:00.000Z';
let currentTime = START;
const app = createApp({ db, now: () => new Date(currentTime), ownerPassword: 'secret' });
const owner = request.agent(app);

const HOUR_TYPE = 'consultation';

const validBooking = {
  eventTypeId: 'call',
  startsAt: '2026-03-28T06:00:00.000Z',
  guestName: 'Анна Петрова',
  guestEmail: 'anna@example.com',
  comment: 'Обсудить проект',
};

const book = (changes: object = {}) =>
  request(app)
    .post('/api/bookings')
    .send({ ...validBooking, ...changes });

async function getTakenSlots(eventTypeId = validBooking.eventTypeId) {
  const response = await request(app).get('/api/slots').query({ eventTypeId });
  return zSlotList
    .parse(response.body)
    .slots.filter(({ status }) => status === 'taken')
    .map(({ startsAt }) => startsAt);
}

async function getUpcomingBookings() {
  const response = await owner.get('/api/bookings');
  expect(response.status).toBe(200);
  return zUpcomingBookingList.parse(response.body).bookings;
}

const getUpcomingStarts = async () => (await getUpcomingBookings()).map(({ startsAt }) => startsAt);

beforeAll(() =>
  db.insert(eventTypes).values({
    id: HOUR_TYPE,
    name: 'Консультация',
    description: 'Подробный разбор вопроса.',
    durationMinutes: 60,
    createdAt: new Date(START),
  }),
);

beforeEach(async () => {
  currentTime = START;
  await db.delete(bookings);
  await owner.post('/api/session').send({ password: 'secret' });
});

afterAll(async () => {
  await db.delete(bookings);
  await db.delete(eventTypes).where(eq(eventTypes.id, HOUR_TYPE));
  await pool.end();
});

describe('POST /api/bookings', () => {
  it('books a slot, which becomes taken', async () => {
    const response = await book();

    expect(response.status).toBe(201);
    expect(zBookingConfirmation.parse(response.body).startsAt).toBe(validBooking.startsAt);
    expect(await getTakenSlots()).toEqual([validBooking.startsAt]);
  });

  it('accepts a booking without a comment', async () => {
    expect((await book({ comment: undefined })).status).toBe(201);
  });

  it('accepts a name of 100 characters and a comment of 500 characters', async () => {
    const response = await book({ guestName: 'я'.repeat(100), comment: 'я'.repeat(500) });

    expect(response.status).toBe(201);
  });

  it('accepts the last slot of the booking window', async () => {
    expect((await book({ startsAt: '2026-04-10T14:30:00Z' })).status).toBe(201);
  });

  it.each([
    ['no event type', { eventTypeId: undefined }],
    ['an unknown event type', { eventTypeId: 'unknown' }],
    ['an event type with a NUL character', { eventTypeId: 'call\u0000' }],
    ['no name', { guestName: undefined }],
    ['an empty name', { guestName: '' }],
    ['a blank name', { guestName: '   ' }],
    ['a name of 101 characters', { guestName: 'я'.repeat(101) }],
    ['no email', { guestEmail: undefined }],
    ['an invalid email', { guestEmail: 'anna' }],
    ['a comment of 501 characters', { comment: 'я'.repeat(501) }],
    ['a name with a NUL character', { guestName: 'Анна\u0000' }],
    ['a comment with a NUL character', { comment: 'a\u0000b' }],
    ['no start', { startsAt: undefined }],
    ['an invalid start', { startsAt: 'tomorrow' }],
    ['a slot of today', { startsAt: '2026-03-27T13:00:00Z' }],
    ['a slot of the fifteenth day', { startsAt: '2026-04-11T06:00:00Z' }],
    ['a start between slots', { startsAt: '2026-03-28T06:15:00Z' }],
    [
      'a start between the slots of a longer event type',
      { eventTypeId: HOUR_TYPE, startsAt: '2026-03-28T06:30:00Z' },
    ],
    ['a start before the working hours', { startsAt: '2026-03-28T05:30:00Z' }],
    ['a start at the end of the working hours', { startsAt: '2026-03-28T15:00:00Z' }],
  ])('rejects %s', async (_case, changes) => {
    const response = await book(changes);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Bad request' });
    expect(await getTakenSlots()).toEqual([]);
  });

  it('rejects a request without a body', async () => {
    expect((await request(app).post('/api/bookings')).status).toBe(400);
  });

  it('accepts exactly one of two simultaneous bookings of the same slot', async () => {
    const responses = await Promise.all([book(), book({ guestName: 'Борис' })]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(responses.find(({ status }) => status === 409)?.body).toEqual({
      error: 'Time overlaps another booking',
    });
    expect(await getTakenSlots()).toEqual([validBooking.startsAt]);
  });

  it('keeps guest data out of the slot list', async () => {
    await book();

    const { text } = await request(app).get('/api/slots?eventTypeId=call');

    expect(text).toContain('"taken"');
    for (const value of ['Анна', 'anna@example.com', 'Обсудить']) {
      expect(text).not.toContain(value);
    }
  });
});

describe('bookings of different event types', () => {
  // 10:00, 10:30 and 11:00 in Moscow.
  const TEN = '2026-03-28T07:00:00.000Z';
  const HALF_PAST_TEN = '2026-03-28T07:30:00.000Z';
  const ELEVEN = '2026-03-28T08:00:00.000Z';

  it('rejects 10:30-11:00 after a booking of 10:00-11:00 and accepts 11:00', async () => {
    expect((await book({ eventTypeId: HOUR_TYPE, startsAt: TEN })).status).toBe(201);

    const overlapping = await book({ startsAt: HALF_PAST_TEN });
    expect(overlapping.status).toBe(409);
    expect(overlapping.body).toEqual({ error: 'Time overlaps another booking' });

    expect((await book({ startsAt: ELEVEN })).status).toBe(201);
    expect(await getUpcomingStarts()).toEqual([TEN, ELEVEN]);
  });

  it('rejects a longer booking that covers an existing one', async () => {
    await book({ startsAt: HALF_PAST_TEN });

    expect((await book({ eventTypeId: HOUR_TYPE, startsAt: TEN })).status).toBe(409);
    expect((await book({ eventTypeId: HOUR_TYPE, startsAt: ELEVEN })).status).toBe(201);
  });

  it('shows every overlapping slot as taken', async () => {
    await book({ eventTypeId: HOUR_TYPE, startsAt: TEN });
    expect(await getTakenSlots()).toEqual([TEN, HALF_PAST_TEN]);

    await db.delete(bookings);
    await book({ startsAt: HALF_PAST_TEN });
    expect(await getTakenSlots(HOUR_TYPE)).toEqual([TEN]);
  });

  it('frees the time for every event type after a cancellation', async () => {
    const { body } = await book({ eventTypeId: HOUR_TYPE, startsAt: TEN });
    await owner.post(`/api/bookings/${body.id}/cancel`);

    expect((await book({ startsAt: HALF_PAST_TEN })).status).toBe(201);
  });

  it('accepts exactly one of two simultaneous overlapping bookings', async () => {
    // Repeated, because a race does not show up every time.
    for (let round = 0; round < 10; round += 1) {
      await db.delete(bookings);
      const responses = await Promise.all([
        book({ eventTypeId: HOUR_TYPE, startsAt: TEN }),
        book({ startsAt: HALF_PAST_TEN }),
      ]);

      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(await getUpcomingStarts()).toHaveLength(1);
    }
  });

  it('shows the owner the bookings of every event type in one list', async () => {
    await book({ startsAt: ELEVEN });
    await book({ eventTypeId: HOUR_TYPE, startsAt: TEN });

    expect(await getUpcomingBookings()).toMatchObject([
      { startsAt: TEN, eventTypeName: 'Консультация', durationMinutes: 60 },
      { startsAt: ELEVEN, eventTypeName: 'Звонок', durationMinutes: 30 },
    ]);
  });
});

describe('GET /api/bookings', () => {
  it('answers 401 unless the owner is signed in', async () => {
    await book();

    const response = await request(app).get('/api/bookings');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'Sign in required' });
  });

  it('shows the guest details, the slot and the creation time to the owner', async () => {
    const { body } = await book();
    const { startsAt, guestName, guestEmail, comment } = validBooking;

    const response = await owner.get('/api/bookings');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ownerTimeZone: 'Europe/Moscow',
      bookings: [
        {
          startsAt,
          guestName,
          guestEmail,
          comment,
          id: body.id,
          eventTypeName: 'Звонок',
          durationMinutes: 30,
          createdAt: START,
        },
      ],
    });
  });

  it('leaves out the comment when there is none', async () => {
    await book({ comment: undefined });

    expect((await getUpcomingBookings())[0]).not.toHaveProperty('comment');
  });

  it('lists the nearest booking first', async () => {
    const starts = [
      '2026-03-28T06:30:00.000Z',
      '2026-03-28T06:00:00.000Z',
      '2026-03-29T06:00:00.000Z',
    ];
    for (const startsAt of starts) await book({ startsAt });

    expect(await getUpcomingStarts()).toEqual([
      '2026-03-28T06:00:00.000Z',
      '2026-03-28T06:30:00.000Z',
      '2026-03-29T06:00:00.000Z',
    ]);
  });

  it('leaves out a booking as soon as its slot starts', async () => {
    await book();

    currentTime = '2026-03-28T05:59:59.999Z';
    expect(await getUpcomingStarts()).toEqual([validBooking.startsAt]);
    currentTime = validBooking.startsAt;
    expect(await getUpcomingStarts()).toEqual([]);
  });
});

describe('POST /api/bookings/{id}/cancel', () => {
  const cancel = (id: string, agent: Pick<typeof owner, 'post'> = owner) =>
    agent.post(`/api/bookings/${id}/cancel`);

  it('answers 401 and keeps the booking unless the owner is signed in', async () => {
    const { body } = await book();

    const response = await cancel(body.id, request(app));

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'Sign in required' });
    expect(await getUpcomingStarts()).toEqual([validBooking.startsAt]);
  });

  it('removes only the cancelled booking from the list and frees its slot', async () => {
    const other = '2026-03-28T06:30:00.000Z';
    const { body } = await book();
    await book({ startsAt: other });

    expect((await cancel(body.id)).status).toBe(204);

    expect(await getUpcomingStarts()).toEqual([other]);
    expect(await getTakenSlots()).toEqual([other]);
  });

  it('lets another guest book the slot of a cancelled booking', async () => {
    const { body } = await book();
    await cancel(body.id);

    expect((await book({ guestName: 'Борис' })).status).toBe(201);

    expect((await getUpcomingBookings()).map(({ guestName }) => guestName)).toEqual(['Борис']);
  });

  // No route shows cancelled bookings, so this is the only test that reads the table.
  it('keeps the cancelled booking in the database', async () => {
    const { body } = await book();
    currentTime = '2026-03-27T13:00:00.000Z';
    await cancel(body.id);

    expect(await db.select().from(bookings)).toMatchObject([
      { id: body.id, guestName: validBooking.guestName, cancelledAt: new Date(currentTime) },
    ]);
  });

  it.each([
    ['an unknown id', '3f0c7a52-8f3e-4c5e-9d43-0a4f0f6f1b11'],
    ['an id that is not a UUID', 'unknown'],
  ])('answers 404 for %s', async (_case, id) => {
    const response = await cancel(id);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Booking not found' });
  });

  it('answers 404 for a booking that is no longer upcoming', async () => {
    const cancelled = await book();
    await cancel(cancelled.body.id);
    expect((await cancel(cancelled.body.id)).status).toBe(404);

    const started = await book();
    currentTime = validBooking.startsAt;
    expect((await cancel(started.body.id)).status).toBe(404);
  });
});
