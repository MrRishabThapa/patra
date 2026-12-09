/** Offline work is kept on the phone and reaches the server by itself once there is internet. */
import { expect, test, type Page } from '@playwright/test';

test.use({ baseURL: 'http://localhost:4175' });

import { FakeSupabase } from './fake-supabase';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

async function signIn(page: Page) {
  await page.goto('/');
  await page.locator('input[type=email]').fill('teacher@example.com');
  await page.locator('input[type=password]').fill('browser-test-password');
  await button(page, 'लगइन गर्नुहोस्').click();
  await expect(page.getByText('हालै बनाइएका प्रश्नपत्र')).toBeVisible();
}

test('work done offline syncs by itself, retries a bad connection and reaches a second phone', async ({ page, context, browser }) => {
  test.setTimeout(150_000);
  const server = new FakeSupabase();
  await server.attach(context);
  await signIn(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();

  // no internet: the app opens, and everything she does is kept
  server.reachable = false;
  await context.setOffline(true);
  await page.reload();
  await button(page, 'नयाँ प्रश्नपत्र').click();
  await box(page, 'विद्यालयको नाम').fill('अफलाइन विद्यालय');
  await button(page, 'सुरक्षित गर्नुहोस्').click();
  await page.getByRole('radio', { name: '८', exact: true }).click();
  await button(page, 'सुरक्षित गर्नुहोस्').click();
  await button(page, 'प्रश्न थप्न सुरु गर्नुहोस्').click();
  await button(page, /प्रश्न नम्बर १ थप्नुहोस्/).click();
  await button(page, /लेख्नुहोस्$/).click();
  await box(page, 'अनुच्छेद').fill('इन्टरनेट नहुँदा लेखिएको अनुच्छेद।');
  await button(page, 'भयो').first().click();
  await page.reload();
  await expect(page.locator('article')).toContainText('इन्टरनेट नहुँदा लेखिएको अनुच्छेद।');
  expect(server.rows('questions')).toHaveLength(0);

  // internet returns: no button to press
  server.reachable = true;
  await context.setOffline(false);
  await expect.poll(() => server.rows('questions').length).toBe(1);
  expect(server.rows('papers')).toHaveLength(1);
  expect(server.rows('schools')[0].name).toBe('अफलाइन विद्यालय');

  // the phone says it is online but the connection is bad: it keeps trying
  server.reachable = false;
  await button(page, /प्रश्न नम्बर २ थप्नुहोस्/).click();
  await button(page, /लेख्नुहोस्$/).click();
  await box(page, 'अनुच्छेद').fill('कमजोर नेटवर्कमा लेखिएको।');
  await button(page, 'भयो').first().click();
  await page.waitForTimeout(5000);
  expect(server.rows('questions')).toHaveLength(1);
  server.reachable = true;
  await expect.poll(() => server.rows('questions').length, { timeout: 45_000 }).toBe(2);

  // a new phone gets it all back
  const other = await browser.newContext();
  await server.attach(other);
  const second = await other.newPage();
  await signIn(second);
  await expect(second.getByText('अफलाइन विद्यालय', { exact: false })).toBeVisible();
  await other.close();
});
