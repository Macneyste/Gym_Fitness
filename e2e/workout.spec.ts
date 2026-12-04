import { expect, test, type Page } from '@playwright/test';

const password = 'a-long-test-password';

async function registerAndOnboard(page: Page, email: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await page.goto('/register');
  await page.getByLabel('Name').fill('Tester');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Set up your plan' })).toBeVisible();
  await page.getByLabel('I am 18 or older').check();
  await page.getByLabel('Dumbbells').check();
  await page.getByLabel('Bench').check();
  // Make today a training day regardless of when the test runs.
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const today = new Date().getDay();
  for (const [i, name] of days.entries()) await page.getByLabel(name).setChecked([today, (today + 2) % 7].includes(i));
  await page.getByRole('button', { name: 'Preview plan' }).click();
  await page.getByRole('button', { name: 'Save this plan' }).click();
}

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

async function logSet(page: Page, set: number, weight: string, reps: string) {
  const first = page.locator('section', { has: page.getByRole('button', { name: /Skip exercise/ }) }).first();
  await first.getByLabel(new RegExp(`Set ${set}: Weight`)).fill(weight);
  await first.getByLabel(new RegExp(`Set ${set}: Reps`)).fill(reps);
  await first.getByRole('button', { name: new RegExp(`^Complete: .*Set ${set}$`) }).click();
}

test('register, plan, train through refresh and network loss, then see progress', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await registerAndOnboard(page, 'flow@example.test');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByTestId('sync-status')).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/session-mobile.png' });

  await logSet(page, 1, '10', '12');
  const synced = page.getByTestId('sync-status');
  await expect(synced).toHaveAttribute('data-status', 'synced');
  await expect(page.getByRole('timer')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /^Undo: .*Set 1$/ }).first()).toBeVisible();
  await expect(page.getByRole('timer')).toBeVisible();

  await context.setOffline(true);
  await logSet(page, 2, '10', '11');
  await expect(synced).toHaveAttribute('data-status', 'pending');
  await context.setOffline(false);
  await expect(synced).toHaveAttribute('data-status', 'synced', { timeout: 20_000 });
  await page.reload();
  await expect(page.getByRole('button', { name: /^Undo: .*Set 2$/ }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('heading', { name: 'Summary: Completed' })).toBeVisible();
  await expect(synced).toHaveAttribute('data-status', 'synced');
  await expect(page.getByText(/Completed sets: 2 \//)).toBeVisible();

  await page.getByRole('link', { name: 'Progress' }).last().click();
  await expect(page.getByTestId('total-completed')).toHaveText('1');
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/progress-mobile.png', fullPage: true });

  // Exactly one session exists: offline retries did not duplicate anything.
  const history = await (await page.request.get('/api/v1/workout-sessions')).json();
  expect(history.items).toHaveLength(1);
  expect(history.items[0].completedSets).toBe(2);
  expect(errors).toEqual([]);
});

test('discard, logout and private data isolation', async ({ page }) => {
  await registerAndOnboard(page, 'second@example.test');
  await expect(page.getByText('No workouts recorded yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: 'Discard workout' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();

  await page.getByRole('link', { name: 'Profile' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  const remaining = await page.evaluate(
    () => new Promise<number>((resolve) => {
      const open = indexedDB.open('gymhage');
      open.onsuccess = () => {
        const count = open.result.transaction('drafts').objectStore('drafts').count();
        count.onsuccess = () => resolve(count.result);
      };
    }),
  );
  expect(remaining).toBe(0);
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('desktop layout and keyboard access', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'so');
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/landing-desktop.png' });
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toBeVisible();
});
