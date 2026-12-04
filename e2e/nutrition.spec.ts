import { expect, test } from '@playwright/test';

test('set a target, log a meal, log weight and check in', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const noOverflow = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await page.goto('/register');
  await page.getByLabel('Name').fill('Eater');
  await page.getByLabel('Email').fill('meals@example.test');
  await page.getByLabel('Password').fill('a-long-test-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Set up your plan' })).toBeVisible();

  await page.getByRole('link', { name: 'Meals' }).click();
  await page.getByLabel('Age', { exact: true }).fill('30');
  await page.getByLabel('Height (cm)').fill('175');
  await page.getByLabel('Body weight (kg)').fill('70');
  await page.getByLabel('Male', { exact: true }).check();
  await page.getByLabel('Moderate').check();
  await page.getByRole('button', { name: 'Calculate a target' }).click();
  await expect(page.getByRole('heading', { name: 'Daily target (estimate)' })).toBeVisible();

  await page.getByLabel('Food or recipe').selectOption('food:banana');
  await page.getByLabel('Grams').fill('200');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('200 g · 178 kcal')).toBeVisible();
  await expect(page.getByText('Days logged: 1 / 7')).toBeVisible();

  await page.getByLabel('Milk', { exact: true }).check();
  await expect(page.getByRole('link', { name: /Oat porridge/ })).toHaveCount(0);
  await noOverflow();
  await page.screenshot({ path: 'test-results/meals-mobile.png' });
  await page.getByRole('link', { name: /Bean stew/ }).click();
  await expect(page.getByRole('heading', { name: 'Ingredients' })).toBeVisible();
  await noOverflow();

  await page.getByRole('link', { name: 'Progress' }).click();
  await page.getByLabel(/Body weight \(kg\)/).fill('70.4');
  await page.getByRole('button', { name: 'Save' }).first().click();
  await expect(page.getByText(/: 70\.4 kg/)).toBeVisible();
  await expect(page.getByText('A trend needs at least 8 weigh-ins over 2 weeks.')).toBeVisible();
  for (const group of ['Adherence', 'Energy', 'Hunger', 'Recovery', 'Training difficulty']) {
    await page.getByRole('group', { name: group }).getByLabel('3').check();
  }
  await page.getByRole('button', { name: 'Save' }).last().click();
  await expect(page.getByText('✓ Updated.')).toBeVisible();
  await noOverflow();
  expect(errors).toEqual([]);
});
