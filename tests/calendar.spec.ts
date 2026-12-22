import { expect, test } from '@playwright/test';
import { mainNavigation } from './navigation';
import { pocPassword, transport } from './helpers/sharedTransport';

test.use({ serviceWorkers: 'block' });

test('calendar shows month and agenda views with private-by-default calendar controls on iPhone', async ({ page, context }) => {
  const server = transport();
  await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-12T10:00:00Z'));
  await page.goto('./');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await mainNavigation(page).getByRole('button', { name: 'Kalender', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kalender.' })).toBeVisible();
  await expect(page.getByText('Synthetic dinner', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Agenda', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Monat', exact: true }).click();
  await expect(page.getByText('Synthetic dinner', { exact: true })).toBeVisible();
  await page.getByText('Google Kalender verwalten', { exact: true }).click();
  await expect(page.getByText('Only you see them by default. Share only calendars your partner may see.')).toBeVisible();
  const share = page.getByLabel('Share');
  await expect(share).not.toBeChecked();
  await share.click();
  await expect(share).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('calendar explains an unavailable connection service', async ({ page, context }) => {
  const server = transport(); await server.attach(context);
  await context.route('**/functions/v1/calendar-google', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Google Calendar is not configured yet.' }) }));
  await page.goto('./');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await mainNavigation(page).getByRole('button', { name: 'Kalender', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Google Calendar is not configured yet.');
  await page.getByRole('button', { name: 'Google Kalender verbinden', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Google Calendar is not configured yet.');
});
