import { expect, test } from '@playwright/test';

test('home page shows that the API and the database work', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Календарь звонков' })).toBeVisible();
  await expect(page.getByText('Всё работает')).toBeVisible();
});

test('unknown client route opens the 404 page directly', async ({ page }) => {
  await page.goto('/unknown/page');

  await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible();
  await page.getByRole('link', { name: 'На главную' }).click();
  await expect(page.getByRole('heading', { name: 'Календарь звонков' })).toBeVisible();
});
