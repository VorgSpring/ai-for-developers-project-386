# Slots are computed, not stored

There is no slots table. Slots are derived from the working hours, the booking window and the duration of the chosen event type, and the database stores only bookings with their start and end instants. Storing slots would need a job that creates new rows every day as the window moves, only to hold data that a fixed schedule already determines.

## Consequences

- Double booking is prevented by a constraint on the bookings that are not cancelled (ADR-0003), not by locking a slot row. A cancelled slot can therefore be booked again.
- If the owner ever needs to edit the schedule or block single slots, this decision has to be reopened.
