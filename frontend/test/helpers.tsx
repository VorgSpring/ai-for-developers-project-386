import type { EventType, SlotList } from '@app/shared';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, vi } from 'vitest';
import { App } from '../src/App.tsx';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

// 14 days from 28 March to 10 April 2026, 09:00-18:00 in Moscow (UTC+3).
export function createSlotList(taken: string[] = []): SlotList {
  const firstSlot = Date.parse('2026-03-28T06:00:00Z');
  const slots = Array.from({ length: 14 * 18 }, (_, index) => {
    const day = Math.floor(index / 18);
    const startsAt = new Date(
      firstSlot + day * DAY_MS + (index % 18) * (HOUR_MS / 2),
    ).toISOString();
    return { startsAt, status: taken.includes(startsAt) ? 'taken' : 'free' } as const;
  });
  return { ownerTimeZone: 'Europe/Moscow', slotDurationMinutes: 30, slots };
}

export const callType: EventType = {
  id: 'call',
  name: 'Звонок',
  description: 'Разговор с владельцем календаря.',
  durationMinutes: 30,
};

const respondWithCallType = async () => Response.json({ eventTypes: [callType] });

export function renderApp(
  fetchMock: typeof fetch,
  path = '/',
  respondWithEventTypes: () => Promise<Response> = respondWithCallType,
) {
  const fetchFromServer: typeof fetch = (input, init) =>
    input instanceof Request && new URL(input.url).pathname === '/api/event-types'
      ? respondWithEventTypes()
      : fetchMock(input, init);
  vi.stubGlobal('fetch', fetchFromServer);
  render(
    <MantineProvider env="test">
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>,
  );
}

export async function chooseEventType(name = /^Звонок/) {
  await userEvent.click(await screen.findByRole('button', { name }));
}

export async function renderBooking(slotList = createSlotList()) {
  renderApp(async (input) => {
    expect(input).toBe('/api/slots');
    return Response.json(slotList);
  }, '/book');
  await chooseEventType();
  await screen.findByRole('region', { name: 'Календарь' });
}

export const never: typeof fetch = () => new Promise(() => {});
export const region = (name: string) => within(screen.getByRole('region', { name }));
export const day = (name: RegExp) => region('Календарь').getByRole('button', { name });
export const slot = (name: RegExp) => region('Статус слотов').getByRole('button', { name });
