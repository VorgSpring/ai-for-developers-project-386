import type { SlotList } from '@app/shared';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.tsx';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

// 14 days from 28 March to 10 April 2026, 09:00-18:00 in Moscow (UTC+3).
function createSlotList(taken: string[] = []): SlotList {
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

function renderApp(fetchMock: typeof fetch, path = '/') {
  vi.stubGlobal('fetch', fetchMock);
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

async function renderBooking(slotList = createSlotList()) {
  renderApp(async (input) => {
    expect(input).toBe('/api/slots');
    return Response.json(slotList);
  }, '/book');
  await screen.findByRole('region', { name: 'Календарь' });
}

const never: typeof fetch = () => new Promise(() => {});
const region = (name: string) => within(screen.getByRole('region', { name }));
const day = (name: RegExp) => region('Календарь').getByRole('button', { name });
const slot = (name: RegExp) => region('Статус слотов').getByRole('button', { name });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('home page', () => {
  it('describes the service and leads to booking', async () => {
    renderApp(never);

    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1, name: 'Календарь звонков' })).toBeVisible();
    await userEvent.click(main.getByRole('link', { name: 'Записаться' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeVisible();
  });

  it('does not request anything from the API', () => {
    const fetchMock = vi.fn(never);
    renderApp(fetchMock);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('header', () => {
  it('leads to the home page and to booking', async () => {
    renderApp(never, '/unknown');
    const header = within(screen.getByRole('banner'));

    await userEvent.click(header.getByRole('link', { name: 'Записаться' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeVisible();

    await userEvent.click(header.getByRole('link', { name: 'Календарь звонков' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Календарь звонков' })).toBeVisible();
  });
});

describe('booking page', () => {
  it('shows the number of free slots on each day of the booking window', async () => {
    await renderBooking(createSlotList(['2026-03-28T06:00:00.000Z']));

    expect(region('Календарь').getByText('март 2026 г.')).toBeVisible();
    expect(day(/^28 марта/)).toHaveTextContent('17 св.');
    expect(day(/^29 марта/)).toHaveTextContent('18 св.');
  });

  it('switches months and disables the days outside the booking window', async () => {
    await renderBooking();

    expect(day(/^27 марта/)).toBeDisabled();
    expect(day(/^28 марта/)).toBeEnabled();

    await userEvent.click(day(/^Следующий месяц/));

    expect(region('Календарь').getByText('апрель 2026 г.')).toBeVisible();
    expect(day(/^10 апреля/)).toBeEnabled();
    expect(day(/^11 апреля/)).toBeDisabled();

    await userEvent.click(day(/^Предыдущий месяц/));

    expect(region('Календарь').getByText('март 2026 г.')).toBeVisible();
  });

  it('asks to select a day first', async () => {
    await renderBooking();

    expect(region('Статус слотов').getByText('Выберите дату в календаре.')).toBeVisible();
    expect(region('Информация').getByText('Дата не выбрана')).toBeVisible();
    expect(region('Информация').getByText('Время не выбрано')).toBeVisible();
    expect(slot(/Продолжить/)).toBeDisabled();
  });

  it('shows the slots of the selected day and does not let the guest select a taken one', async () => {
    await renderBooking(createSlotList(['2026-03-28T06:30:00.000Z']));

    await userEvent.click(day(/^28 марта/));

    expect(
      region('Статус слотов').getAllByRole('button', { name: /Свободно|Занято/ }),
    ).toHaveLength(18);
    expect(slot(/^09:00 - 09:30/)).toHaveTextContent('Свободно');
    expect(slot(/^09:30 - 10:00/)).toHaveTextContent('Занято');
    expect(slot(/^09:30 - 10:00/)).toBeDisabled();
    expect(slot(/^17:30 - 18:00/)).toHaveTextContent('Свободно');
    expect(slot(/Продолжить/)).toBeDisabled();
  });

  it('shows the selected day and slot and lets the guest continue', async () => {
    await renderBooking(createSlotList(['2026-03-28T06:30:00.000Z']));

    await userEvent.click(day(/^28 марта/));
    await userEvent.click(slot(/^09:00 - 09:30/));

    const information = region('Информация');
    expect(information.getByText('суббота, 28 марта')).toBeVisible();
    expect(information.getByText('09:00 - 09:30')).toBeVisible();
    expect(information.getByText('17')).toBeVisible();
    expect(information.getByText('30 мин')).toBeVisible();
    expect(slot(/^09:00 - 09:30/)).toHaveAttribute('aria-pressed', 'true');
    expect(slot(/Продолжить/)).toBeEnabled();
  });

  it('forgets the selected slot when another day is selected', async () => {
    await renderBooking();

    await userEvent.click(day(/^28 марта/));
    await userEvent.click(slot(/^09:00 - 09:30/));
    await userEvent.click(day(/^29 марта/));

    expect(region('Информация').getByText('воскресенье, 29 марта')).toBeVisible();
    expect(region('Информация').getByText('Время не выбрано')).toBeVisible();
    expect(slot(/Продолжить/)).toBeDisabled();
  });

  it.each(['Pacific/Honolulu', 'Pacific/Kiritimati'])(
    'shows owner time in a browser from %s',
    async (timeZone) => {
      vi.stubEnv('TZ', timeZone);
      expect(new Date('2026-03-28T06:00:00Z').getHours()).toBe(20);
      await renderBooking();

      expect(day(/^27 марта/)).toBeDisabled();
      await userEvent.click(day(/^28 марта/));

      expect(screen.getByText('Время московское')).toBeVisible();
      expect(region('Информация').getByText('суббота, 28 марта')).toBeVisible();
      expect(slot(/^09:00 - 09:30/)).toBeVisible();
      expect(slot(/^17:30 - 18:00/)).toBeVisible();
    },
  );

  it('returns to the home page', async () => {
    await renderBooking();

    await userEvent.click(region('Статус слотов').getByRole('link', { name: 'Назад' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Календарь звонков' })).toBeVisible();
  });

  it('shows the loading state', () => {
    renderApp(never, '/book');

    expect(screen.getByRole('status')).toHaveTextContent('Загружаем слоты');
  });

  it.each<[string, typeof fetch]>([
    [
      'does not respond',
      async () => {
        throw new TypeError('Failed to fetch');
      },
    ],
    ['fails', async () => Response.json({ error: 'Internal server error' }, { status: 500 })],
    ['breaks the contract', async () => Response.json({ slots: 'unknown' })],
  ])('shows an error when the server %s and loads the slots on retry', async (_case, failure) => {
    const fetchMock = vi
      .fn<typeof fetch>(async () => Response.json(createSlotList()))
      .mockImplementationOnce(failure);
    renderApp(fetchMock, '/book');

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить слоты');
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(await screen.findByRole('region', { name: 'Календарь' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

it('shows the 404 page for an unknown route', () => {
  renderApp(never, '/unknown');

  expect(screen.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible();
});
