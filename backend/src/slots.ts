export const SCHEDULE = {
  ownerTimeZone: 'Europe/Moscow',
  workingHours: { start: '09:00', end: '18:00' },
  bookingWindowDays: 14,
};

export interface Interval {
  startsAt: Date;
  endsAt: Date;
}

/** Slots of the given duration in the booking window, in chronological order. */
export function getBookingWindowSlots(now: Date, durationMinutes: number): Interval[] {
  const { ownerTimeZone, workingHours, bookingWindowDays } = SCHEDULE;
  const today = Temporal.Instant.fromEpochMilliseconds(now.getTime())
    .toZonedDateTimeISO(ownerTimeZone)
    .toPlainDate();

  const slots: Interval[] = [];
  for (let offset = 1; offset <= bookingWindowDays; offset += 1) {
    const day = today.add({ days: offset });
    const toEpoch = (plainTime: string) =>
      day.toZonedDateTime({ timeZone: ownerTimeZone, plainTime }).epochMilliseconds;

    const durationMs = durationMinutes * 60_000;
    const end = toEpoch(workingHours.end);
    for (let start = toEpoch(workingHours.start); start + durationMs <= end; start += durationMs) {
      slots.push({ startsAt: new Date(start), endsAt: new Date(start + durationMs) });
    }
  }
  return slots;
}

export function findBookingWindowSlot(
  startsAt: Date,
  now: Date,
  durationMinutes: number,
): Interval | undefined {
  return getBookingWindowSlots(now, durationMinutes).find(
    (slot) => slot.startsAt.getTime() === startsAt.getTime(),
  );
}

/** Intervals that only touch, such as 10:00-11:00 and 11:00-11:30, do not overlap. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}
