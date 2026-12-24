import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { never, renderApp } from './helpers.tsx';

const PASSWORD = 'correct horse';

type Respond = () => Response | Promise<Response>;

const noResponse: Respond = () => Promise.reject(new TypeError('Failed to fetch'));
const serverError: Respond = () =>
  Response.json({ error: 'Internal server error' }, { status: 500 });

/** `failures` replace the normal answers to the given methods until they are deleted. */
function createServer({ signedIn = false, failures = {} as Record<string, Respond> } = {}) {
  const passwords: unknown[] = [];
  const fetchMock: typeof fetch = async (input, init) => {
    expect(input).toBe('/api/session');
    const method = init?.method ?? 'GET';
    if (method === 'POST') passwords.push(JSON.parse(String(init?.body)).password);
    const failure = failures[method];
    if (failure) return failure();

    if (method === 'GET') return Response.json({ signedIn });
    if (method === 'POST' && passwords.at(-1) !== PASSWORD) {
      return Response.json({ error: 'Wrong password' }, { status: 401 });
    }
    signedIn = method === 'POST';
    return new Response(null, { status: 204 });
  };
  return { fetchMock, passwords, failures };
}

const findPassword = () => screen.findByLabelText(/Пароль/);
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Войти' }));
const findSignOut = () => screen.findByRole('button', { name: 'Выйти' });

async function signIn(password: string) {
  await userEvent.type(await findPassword(), password);
  await submit();
}

describe('upcoming bookings page', () => {
  it('shows the loading state', () => {
    renderApp(never, '/events');

    expect(screen.getByRole('heading', { level: 1, name: 'Предстоящие события' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Проверяем вход');
  });

  it('asks for the password and lets the owner in', async () => {
    renderApp(createServer().fetchMock, '/events');

    expect(await findPassword()).toHaveAttribute('type', 'password');
    expect(screen.queryByRole('button', { name: 'Выйти' })).not.toBeInTheDocument();
    await signIn(PASSWORD);

    expect(await findSignOut()).toBeVisible();
    expect(screen.queryByLabelText(/Пароль/)).not.toBeInTheDocument();
  });

  it('does not ask the signed-in owner for the password', async () => {
    renderApp(createServer({ signedIn: true }).fetchMock, '/events');

    expect(await findSignOut()).toBeVisible();
    expect(screen.queryByLabelText(/Пароль/)).not.toBeInTheDocument();
  });

  it('signs the owner out', async () => {
    renderApp(createServer({ signedIn: true }).fetchMock, '/events');

    await userEvent.click(await findSignOut());

    expect(await findPassword()).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Выйти' })).not.toBeInTheDocument();
  });

  it('says that the password is wrong and lets the owner try again', async () => {
    renderApp(createServer().fetchMock, '/events');
    await signIn('wrong');

    await expect
      .poll(() => screen.getByLabelText(/Пароль/))
      .toHaveAccessibleDescription('Неверный пароль');
    await userEvent.clear(await findPassword());
    await signIn(PASSWORD);

    expect(await findSignOut()).toBeVisible();
  });

  it('asks to enter the password and sends nothing when it is empty', async () => {
    const { fetchMock, passwords } = createServer();
    renderApp(fetchMock, '/events');
    await findPassword();
    await submit();

    expect(await findPassword()).toHaveAccessibleDescription('Введите пароль');
    expect(passwords).toEqual([]);
  });

  it.each<[string, Respond, string]>([
    [
      'there were too many attempts',
      () => Response.json({ error: 'Too many failed attempts' }, { status: 429 }),
      'Слишком много попыток',
    ],
    ['the server does not respond', noResponse, 'Не удалось войти'],
    ['the server fails', serverError, 'Не удалось войти'],
  ])('explains why sign-in failed when %s', async (_case, respond, message) => {
    renderApp(createServer({ failures: { POST: respond } }).fetchMock, '/events');
    await signIn(PASSWORD);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(await findPassword()).toHaveValue(PASSWORD);
  });

  it.each<[string, Respond]>([
    ['does not respond', noResponse],
    ['fails', serverError],
    ['breaks the contract', () => Response.json({})],
  ])('shows an error when the server %s and checks the session on retry', async (_case, fail) => {
    const { fetchMock, failures } = createServer({ failures: { GET: fail } });
    renderApp(fetchMock, '/events');

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось проверить вход');
    delete failures.GET;
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(await findPassword()).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that the owner is still signed in when sign-out fails', async () => {
    renderApp(
      createServer({ signedIn: true, failures: { DELETE: noResponse } }).fetchMock,
      '/events',
    );
    await userEvent.click(await findSignOut());

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось выйти');
    expect(await findSignOut()).toBeEnabled();
  });
});
