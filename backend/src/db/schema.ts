import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const eventTypes = pgTable('event_types', {
  id: text().primaryKey(),
  name: text().notNull(),
  description: text().notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

// The constraint "bookings_no_overlap" prevents overlapping bookings. Drizzle cannot describe it,
// so it exists only in the migration 0003_booking_event_types.sql.
export const bookings = pgTable('bookings', {
  id: uuid().primaryKey().defaultRandom(),
  eventTypeId: text('event_type_id')
    .notNull()
    .references(() => eventTypes.id),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  guestName: text('guest_name').notNull(),
  guestEmail: text('guest_email').notNull(),
  comment: text(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
});
