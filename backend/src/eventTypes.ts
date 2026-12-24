import type { CreateEventTypeRequest, EventType } from '@app/shared';
import { asc, eq } from 'drizzle-orm';
import type { Database } from './db/client.ts';
import { eventTypes } from './db/schema.ts';

const eventTypeFields = {
  id: eventTypes.id,
  name: eventTypes.name,
  description: eventTypes.description,
  durationMinutes: eventTypes.durationMinutes,
};

/** Every event type, the oldest first. */
export async function getEventTypes(db: Database): Promise<EventType[]> {
  return db
    .select(eventTypeFields)
    .from(eventTypes)
    .orderBy(asc(eventTypes.createdAt), asc(eventTypes.id));
}

export async function getEventType(db: Database, id: string): Promise<EventType | undefined> {
  const [eventType] = await db
    .select(eventTypeFields)
    .from(eventTypes)
    .where(eq(eventTypes.id, id));
  return eventType;
}

/** Returns `undefined` when the id is already used. */
export async function createEventType(
  db: Database,
  { id, name, description, durationMinutes }: CreateEventTypeRequest,
  createdAt: Date,
): Promise<EventType | undefined> {
  const [eventType] = await db
    .insert(eventTypes)
    .values({ id, name, description, durationMinutes, createdAt })
    .onConflictDoNothing()
    .returning(eventTypeFields);
  return eventType;
}
