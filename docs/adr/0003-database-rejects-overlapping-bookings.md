# The database rejects overlapping bookings

Event types have different durations, so two bookings can overlap without starting at the same time. The unique index on the start instant no longer prevents double booking. Each booking now stores its end, and an exclusion constraint on the range from start to end rejects any overlap between bookings that are not cancelled. The end is not part of the range: after 10:00-11:00 the next call can start at 11:00.

The server turns a violation into `409`. It checks nothing beforehand, so of two simultaneous requests exactly one succeeds.

## Considered Options

- **Check in the code before inserting**: rejected, because two simultaneous requests can both pass the check.
- **Lock the day or the whole table**: works, but every place that writes bookings has to remember the lock.

## Consequences

- Drizzle cannot describe exclusion constraints. `bookings_no_overlap` lives only in `backend/drizzle/0003_booking_event_types.sql` and must be changed with a custom migration.
- The end is stored with the booking, so it does not depend on later changes to the event type.
