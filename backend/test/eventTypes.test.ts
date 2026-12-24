import { zEventTypeList } from '@app/shared';
import { ne } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createDatabase } from '../src/db/client.ts';
import { eventTypes } from '../src/db/schema.ts';
import { getTestDatabaseUrl } from './database-url.ts';

const { db, pool } = createDatabase(getTestDatabaseUrl());
const app = createApp({ db, now: () => new Date('2026-03-27T12:00:00Z'), ownerPassword: 'secret' });

// Created by the migration.
const CALL = {
  id: 'call',
  name: 'Звонок',
  description: 'Разговор с владельцем календаря.',
  durationMinutes: 30,
};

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
    const consultation = {
      id: 'consultation',
      name: 'Консультация',
      description: 'Подробный разбор вопроса.',
      durationMinutes: 60,
    };
    await db.insert(eventTypes).values({ ...consultation, createdAt: new Date('2100-01-01') });

    expect(await getEventTypes()).toEqual([CALL, consultation]);
  });
});
