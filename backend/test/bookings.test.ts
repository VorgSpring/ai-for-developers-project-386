import { zBookingConfirmation, zSlotList } from '@app/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createDatabase } from '../src/db/client.ts';
import { bookings } from '../src/db/schema.ts';
import { getTestDatabaseUrl } from './database-url.ts';

const { db, pool } = createDatabase(getTestDatabaseUrl());
const app = createApp({
  db,
  now: () => new Date('2026-03-27T12:00:00Z'),
  ownerPassword: 'secret',
});

const validBooking = {
  startsAt: '2026-03-28T06:00:00.000Z',
  guestName: 'Анна Петрова',
  guestEmail: 'anna@example.com',
  comment: 'Обсудить проект',
};

const book = (changes: object = {}) =>
  request(app)
    .post('/api/bookings')
    .send({ ...validBooking, ...changes });

async function getTakenSlots() {
  const response = await request(app).get('/api/slots');
  return zSlotList
    .parse(response.body)
    .slots.filter(({ status }) => status === 'taken')
    .map(({ startsAt }) => startsAt);
}

beforeEach(async () => {
  await db.delete(bookings);
});

afterAll(async () => {
  await db.delete(bookings);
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
      error: 'Slot is taken',
    });
    expect(await getTakenSlots()).toEqual([validBooking.startsAt]);
  });

  it('keeps guest data out of the slot list', async () => {
    await book();

    const { text } = await request(app).get('/api/slots');

    expect(text).toContain('"taken"');
    for (const value of ['Анна', 'anna@example.com', 'Обсудить']) {
      expect(text).not.toContain(value);
    }
  });
});
