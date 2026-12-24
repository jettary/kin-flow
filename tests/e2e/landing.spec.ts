import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const heading = 'Yours, mine, ours.';

test('visitors get the landing page and can try the phone tabs', async ({ page }) => {
  await page.goto('/?utm_source=meta');
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  for (const link of await page.getByRole('link', { name: 'Continue with Google' }).all())
    await expect(link).toHaveAttribute('href', '/api/auth/google');
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute(
    'href',
    '/?signin=1',
  );
  await expect(page.getByRole('img', { name: /home screen, Shared tab/ })).toBeVisible();
  await page.getByRole('radio', { name: 'Shared', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('img', { name: /home screen, Mine tab/ })).toBeVisible();
  await expect(page.getByText('Only Alex sees this.')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('invitations, failed sign-ins and sessions skip the landing page', async ({
  page,
  context,
  baseURL,
}) => {
  const signIn = page.getByRole('heading', { name: 'A fresh perspective on your money.' });
  await page.goto('/?invite=abc');
  await expect(signIn).toBeVisible();
  await page.goto('/?authError=Sign-in%20failed.');
  await expect(signIn).toBeVisible();
  await expect(page.getByText('Sign-in failed.')).toBeVisible();
  await context.addCookies([{ name: 'kinflow_session', value: 'expired', url: baseURL! }]);
  await page.goto('/');
  await expect(signIn).toBeVisible();
});

test('connecting an assistant while signed out offers both sign-in options', async ({ page }) => {
  await page.route('**/api/config', (route) =>
    route.fulfill({ json: { demo: false, google: true, facebook: true, kofiUrl: null } }),
  );
  const returnTo = '/oauth/authorize?client_id=a&state=b';
  await page.goto('/?signin=1&returnTo=' + encodeURIComponent(returnTo));
  for (const provider of ['Google', 'Facebook'])
    await expect(page.getByRole('link', { name: 'Continue with ' + provider })).toHaveAttribute(
      'href',
      `/api/auth/${provider.toLowerCase()}?returnTo=${encodeURIComponent(returnTo)}`,
    );
  const { violations } = await new AxeBuilder({ page })
    .include('.signin-content')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
});

test('social app browsers are told to open a real browser', async ({ browser }) => {
  const page = await browser.newPage({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Instagram 400.0',
  });
  await page.goto('/');
  await expect(page.getByText('Open in browser')).toBeVisible();
});
