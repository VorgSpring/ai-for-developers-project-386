import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.tsx';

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

describe('home page', () => {
  it('shows the loading state', () => {
    renderApp(() => new Promise(() => {}));

    expect(screen.getByRole('status')).toHaveTextContent('Проверяем состояние сервиса');
  });

  it('shows that everything works', async () => {
    renderApp(async () => Response.json({ status: 'ok', database: 'up' }));

    expect(await screen.findByText('Всё работает')).toBeVisible();
  });

  it('shows that the database is down', async () => {
    renderApp(async () => Response.json({ status: 'error', database: 'down' }, { status: 503 }));

    expect(await screen.findByText('База данных недоступна')).toBeVisible();
  });

  it('shows that the server does not respond', async () => {
    renderApp(async () => {
      throw new TypeError('Failed to fetch');
    });

    expect(await screen.findByText('Сервер не отвечает')).toBeVisible();
  });

  it('rejects a response that breaks the contract', async () => {
    renderApp(async () => Response.json({ status: 'unknown' }));

    expect(await screen.findByText('Сервер не отвечает')).toBeVisible();
  });
});

it('shows the 404 page for an unknown route', () => {
  renderApp(() => new Promise(() => {}), '/unknown');

  expect(screen.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible();
});
