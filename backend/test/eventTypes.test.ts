import { zEventTypeList } from '@app/shared';
import { ne } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createDatabase } from '../src/db/client.ts';
import { eventTypes } from '../src/db/schema.ts';
import { getTestDatabaseUrl } from './database-url.ts';

const { db, pool } = createDatabase(getTestDatabaseUrl());
const app = createApp({ db, now: () => new Date('2026-03-27T12:00:00Z'), ownerPassword: 'secret' });
const owner = request.agent(app);

// Created by the migration.
const CALL = {
  id: 'call',
  name: 'Звонок',
  description: 'Разговор с владельцем календаря.',
  durationMinutes: 30,
};

const consultation = {
  id: 'consultation-60',
  name: 'Консультация',
  description: 'Подробный разбор вопроса.',
  durationMinutes: 60,
};

beforeAll(() => owner.post('/api/session').send({ password: 'secret' }));
afterEach(() => db.delete(eventTypes).where(ne(eventTypes.id, CALL.id)));
afterAll(() => pool.end());

async function getEventTypes() {
  const response = await request(app).get('/api/event-types');
  expect(response.status).toBe(200);
  return zEventTypeList.parse(response.body).eventTypes;
}

describe('GET /api/event-types', () => {
  it('offers a 30-minute call from the start', async () => {
    expect(await getEventTypes()).toEqual([CALL]);
  });

  it('lists the oldest event type first', async () => {
    await db.insert(eventTypes).values({ ...consultation, createdAt: new Date('2100-01-01') });

    expect(await getEventTypes()).toEqual([CALL, consultation]);
  });
});

describe('POST /api/event-types', () => {
  const create = (changes: object = {}, agent: Pick<typeof owner, 'post'> = owner) =>
    agent.post('/api/event-types').send({ ...consultation, ...changes });

  it('creates an event type that guests can see', async () => {
    const response = await create();

    expect(response.status).toBe(201);
    expect(response.body).toEqual(consultation);
    expect(await getEventTypes()).toContainEqual(consultation);
  });

  it('answers 401 and creates nothing unless the owner is signed in', async () => {
    const response = await create({}, request(app));

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'Sign in required' });
    expect(await getEventTypes()).toEqual([CALL]);
  });

  it('answers 409 and keeps the existing event type when the id is taken', async () => {
    const response = await create({ id: CALL.id });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'Event type id is taken' });
    expect(await getEventTypes()).toEqual([CALL]);
  });

  it.each([
    [
      'the longest fields',
      { id: 'a'.repeat(50), name: 'я'.repeat(100), description: 'я'.repeat(500) },
    ],
    ['the shortest duration', { durationMinutes: 15 }],
    ['the longest duration', { durationMinutes: 240 }],
  ])('accepts %s', async (_case, changes) => {
    expect((await create(changes)).status).toBe(201);
  });

  it.each([
    ['no id', { id: undefined }],
    ['an empty id', { id: '' }],
    ['an id with capital letters', { id: 'Call' }],
    ['an id with Cyrillic letters', { id: 'звонок' }],
    ['an id with a space', { id: 'long call' }],
    ['an id that ends with a hyphen', { id: 'call-' }],
    ['an id of 51 characters', { id: 'a'.repeat(51) }],
    ['a blank name', { name: '  ' }],
    ['a name of 101 characters', { name: 'я'.repeat(101) }],
    ['a name with a NUL character', { name: 'a\u0000' }],
    ['a blank description', { description: '  ' }],
    ['a description of 501 characters', { description: 'я'.repeat(501) }],
    ['no duration', { durationMinutes: undefined }],
    ['a zero duration', { durationMinutes: 0 }],
    ['a duration that is not a multiple of 15', { durationMinutes: 40 }],
    ['a duration over 4 hours', { durationMinutes: 255 }],
    ['a duration in a string', { durationMinutes: '60' }],
  ])('rejects %s', async (_case, changes) => {
    const response = await create(changes);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Bad request' });
    expect(await getEventTypes()).toEqual([CALL]);
  });
});
