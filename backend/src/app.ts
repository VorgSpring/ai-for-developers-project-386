import {
  zCancelBookingPath,
  zCreateBookingRequest,
  zCreateEventTypeRequest,
  zListSlotsQuery,
  type ApiError,
  type EventTypeList,
  type HealthResponse,
  type SlotList,
  type UpcomingBookingList,
} from '@app/shared';
import { sql } from 'drizzle-orm';
import express, { type Express } from 'express';
import {
  cancelBooking,
  createBooking,
  getTakenIntervals,
  getUpcomingBookings,
} from './bookings.ts';
import type { Database } from './db/client.ts';
import { errorHandler } from './errors.ts';
import { createEventType, getEventType, getEventTypes } from './eventTypes.ts';
import { createOwnerAuth } from './ownerAuth.ts';
import { findBookingWindowSlot, getBookingWindowSlots, overlaps, SCHEDULE } from './slots.ts';

interface AppOptions {
  db: Database;
  now: () => Date;
  /** Without a password nobody can sign in as the owner. */
  ownerPassword?: string;
  staticDir?: string;
}

export function createApp({ db, now, ownerPassword, staticDir }: AppOptions): Express {
  const app = express();
  app.disable('x-powered-by');

  const api = express.Router();
  api.use(express.json());

  api.get('/health', async (_req, res) => {
    let body: HealthResponse;
    try {
      await db.execute(sql`select 1`);
      body = { status: 'ok', database: 'up' };
    } catch {
      body = { status: 'error', database: 'down' };
    }
    res.status(body.status === 'ok' ? 200 : 503).json(body);
  });

  const { sessionRoutes, requireOwner } = createOwnerAuth({ password: ownerPassword, now });
  api.use('/session', sessionRoutes);

  api.get('/event-types', async (_req, res) => {
    const body: EventTypeList = { eventTypes: await getEventTypes(db) };
    res.json(body);
  });

  api.post('/event-types', requireOwner, async (req, res) => {
    const request = zCreateEventTypeRequest.safeParse(req.body);
    if (!request.success) {
      const body: ApiError = { error: 'Bad request' };
      res.status(400).json(body);
      return;
    }

    const eventType = await createEventType(db, request.data, now());
    if (!eventType) {
      const body: ApiError = { error: 'Event type id is taken' };
      res.status(409).json(body);
      return;
    }
    res.status(201).json(eventType);
  });

  api.get('/slots', async (req, res) => {
    const query = zListSlotsQuery.safeParse(req.query);
    const eventType = query.success && (await getEventType(db, query.data.eventTypeId));
    if (!eventType) {
      const body: ApiError = { error: 'Event type not found' };
      res.status(404).json(body);
      return;
    }

    const currentTime = now();
    const taken = await getTakenIntervals(db, currentTime);
    const body: SlotList = {
      ownerTimeZone: SCHEDULE.ownerTimeZone,
      slotDurationMinutes: eventType.durationMinutes,
      slots: getBookingWindowSlots(currentTime, eventType.durationMinutes).map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        status: taken.some((interval) => overlaps(interval, slot)) ? 'taken' : 'free',
      })),
    };
    res.json(body);
  });

  api.post('/bookings', async (req, res) => {
    const currentTime = now();
    const request = zCreateBookingRequest.safeParse(req.body);
    const eventType = request.success && (await getEventType(db, request.data.eventTypeId));
    const slot =
      eventType &&
      findBookingWindowSlot(
        new Date(request.data.startsAt),
        currentTime,
        eventType.durationMinutes,
      );
    if (!request.success || !slot) {
      const body: ApiError = { error: 'Bad request' };
      res.status(400).json(body);
      return;
    }

    const booking = await createBooking(db, slot, request.data, currentTime);
    if (!booking) {
      const body: ApiError = { error: 'Time overlaps another booking' };
      res.status(409).json(body);
      return;
    }
    res.status(201).json(booking);
  });

  api.get('/bookings', requireOwner, async (_req, res) => {
    const body: UpcomingBookingList = {
      ownerTimeZone: SCHEDULE.ownerTimeZone,
      bookings: await getUpcomingBookings(db, now()),
    };
    res.json(body);
  });

  api.post('/bookings/:id/cancel', requireOwner, async (req, res) => {
    const path = zCancelBookingPath.safeParse(req.params);
    if (!path.success || !(await cancelBooking(db, path.data.id, now()))) {
      const body: ApiError = { error: 'Booking not found' };
      res.status(404).json(body);
      return;
    }
    res.status(204).end();
  });

  api.use((_req, res) => {
    const body: ApiError = { error: 'Not found' };
    res.status(404).json(body);
  });

  app.use('/api', api);

  if (staticDir) {
    app.use(express.static(staticDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile('index.html', { root: staticDir });
    });
  }

  app.use(errorHandler);

  return app;
}
