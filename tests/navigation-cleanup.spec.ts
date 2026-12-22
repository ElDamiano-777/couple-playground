import { expect, test, type Page } from '@playwright/test';
import { pocPassword, transport } from './helpers/sharedTransport';
import { mainNavigation } from './navigation';

test.use({ serviceWorkers: 'block', timezoneId: 'Europe/Berlin' });

async function signIn(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Heute.' })).toBeVisible();
}

for (const width of [320, 390]) {
  test(`five tabs, a central Wir and predictable return paths at ${width}px`, async ({ page, context }) => {
    await transport().attach(context);
    await page.setViewportSize({ width, height: 740 });
    await signIn(page);

    const nav = mainNavigation(page);
    await expect(nav.getByRole('button')).toHaveText(['Heute', 'Einkauf', 'Wir', 'Rezepte', 'Kalender']);
    const center = await nav.evaluate(bar => {
      const heart = bar.querySelector('.nav-us')!.getBoundingClientRect();
      const bounds = bar.getBoundingClientRect();
      return Math.abs(heart.x + heart.width / 2 - (bounds.x + bounds.width / 2));
    });
    expect(center).toBeLessThan(3);

    for (const tab of ['Einkauf', 'Wir', 'Rezepte', 'Kalender', 'Heute']) {
      const button = nav.getByRole('button', { name: tab, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('heading', { name: `${tab}.`, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }

    await nav.getByRole('button', { name: 'Einkauf', exact: true }).click();
    await page.getByRole('button', { name: 'Angebote', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Angebote.', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '← Einkauf', exact: true }).click();

    await nav.getByRole('button', { name: 'Wir', exact: true }).click();
    for (const label of ['Erinnerungen', 'Love Notes', 'Wunschlisten', 'Ausflugsideen', 'Familie', 'Orte', 'Gemeinsame Ausgaben']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Familie', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Kinder', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Haustiere', exact: true }).click();
    await expect(nav.getByRole('button', { name: 'Wir', exact: true })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('button', { name: '← Familie', exact: true }).click();
    await page.getByRole('button', { name: '← Wir', exact: true }).click();

    await page.getByRole('button', { name: 'Profil öffnen', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Profil.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Benachrichtigungen' })).toBeVisible();
    await page.getByRole('button', { name: 'Persönliche Notizen', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Thoughts for later.' })).toBeVisible();
    await page.getByRole('button', { name: '← Profil', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Profil.' })).toBeVisible();
  });
}

test('Today opens the matching agenda item, completes a task and leads to the dinner and shopping list', async ({ page, context }) => {
  const server = transport();
  server.seedTask('Heute fällig', '2026-11-23', 'normal');
  server.seedTask('Morgen fällig', '2026-11-24', 'normal');
  server.seedMeal('2026-11-23', 'Dinner', 'Abendessen im Plan');
  server.seedShopping('Äpfel', '');
  await server.attach(context);
  const event = (id: string, title: string, start: string, end: string) => ({
    id, title, start: { dateTime: start }, end: { dateTime: end }, calendar: 'Testkalender', color: '#8040be', own: true,
  });
  const fixtures = [
    event('second', 'Später Termin', '2026-11-23T16:00:00Z', '2026-11-23T17:00:00Z'),
    event('overnight', 'Termin über Mitternacht', '2026-11-22T21:59:00Z', '2026-11-23T10:00:00Z'),
    event('tomorrow', 'Termin morgen', '2026-11-24T17:00:00Z', '2026-11-24T18:00:00Z'),
    event('first', 'Früher Termin', '2026-11-23T14:00:00Z', '2026-11-23T15:00:00Z'),
  ];
  const requests: { action: string; timeMin?: string; timeMax?: string }[] = [];
  await context.route('**/functions/v1/calendar-google', route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    if (body.action !== 'events') return route.fulfill({ json: { connected: true, calendars: [] } });
    return route.fulfill({ json: { events: fixtures } });
  });

  await page.clock.setFixedTime(new Date('2026-11-23T09:00:00Z'));
  await page.goto('./');
  expect(requests).toHaveLength(0);
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

  const today = page.locator('.today-dashboard');
  const appointments = today.getByRole('region', { name: 'Termine' });
  await expect(appointments.locator('li strong')).toHaveText(['Termin über Mitternacht', 'Früher Termin', 'Später Termin']);
  expect(requests.map(request => request.action)).toEqual(['events']);
  expect(Date.parse(requests[0].timeMax!) - Date.parse(requests[0].timeMin!)).toBe(86_400_000);
  await expect(today.getByText('Morgen fällig')).toHaveCount(0);
  await today.getByRole('checkbox', { name: 'Heute fällig abhaken' }).check();
  await expect(today.getByText('Heute fällig', { exact: true })).toHaveCount(0);

  await appointments.getByRole('button', { name: /Früher Termin/ }).click();
  await expect(page.getByRole('button', { name: 'Agenda', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.agenda-event-highlighted')).toContainText('Früher Termin');
  await page.getByRole('button', { name: 'Monat', exact: true }).click();
  await expect(page.locator('.month-grid')).toBeVisible();
  await page.getByRole('button', { name: 'Aufgaben', exact: true }).click();
  await expect(page.getByText('Morgen fällig', { exact: true })).toBeVisible();

  await mainNavigation(page).getByRole('button', { name: 'Heute', exact: true }).click();
  await today.getByRole('button', { name: /Abendessen im Plan/ }).click();
  await expect(page.getByRole('heading', { name: 'Abendessen im Plan' })).toBeVisible();
  await mainNavigation(page).getByRole('button', { name: 'Heute', exact: true }).click();
  await today.getByRole('button', { name: /Einkaufsliste.*1 Artikel/ }).click();
  await expect(page.getByRole('button', { name: /Äpfel/ })).toBeVisible();
});

test('Rezepte opens the collection, searches it and gives meal planning and discovery their own routes', async ({ page, context }) => {
  const server = transport();
  server.seedRecipe('Knuspriges Blech', 'Kartoffeln, Paprika');
  server.seedRecipe('Suppe', 'Tomaten');
  await server.attach(context);
  await signIn(page);
  const recipes = mainNavigation(page).getByRole('button', { name: 'Rezepte', exact: true });
  await recipes.click();
  const search = page.getByRole('searchbox', { name: 'Rezepte suchen' });
  await search.fill('kartoffeln');
  await expect(page.locator('.recipe-card strong')).toHaveText(['Knuspriges Blech']);
  await page.getByRole('button', { name: 'Essensplan', exact: true }).click();
  await expect(page.getByRole('button', { name: '← Rezepte', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '← Rezepte', exact: true }).click();
  await page.getByRole('button', { name: 'Entdecken', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Entdecken.' })).toBeVisible();
  await expect(recipes).toHaveAttribute('aria-current', 'page');
  await recipes.click();
  await page.getByText('Rezept hinzufügen', { exact: true }).click();
  await page.getByRole('button', { name: 'Manuell hinzufügen' }).click();
  await expect(page.getByLabel('Recipe name')).toBeVisible();
});
