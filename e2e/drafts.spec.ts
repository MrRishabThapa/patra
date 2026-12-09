/** Scan sets, check them, mix a draft and make a paper: on a phone-sized screen, offline included. */
import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import QRCode from 'qrcode';
import { FakeSupabase } from './fake-supabase';

// a small, common Android width: five tabs have to fit
test.use({ baseURL: 'http://localhost:4175', viewport: { width: 360, height: 780 } });

const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

// a 1×1 PNG: the app only needs a real picture to shrink
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photo = { name: 'page.png', mimeType: 'image/png', buffer: PNG };

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const exact = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const DEV = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

/** What the AI "reads" from set n: six numbered questions whose marks differ from set to set. */
function answer(n: number): string {
  const marks = [2, 2, 4, 4, 4 + n, 4 + 2 * n];
  const questions = marks.map((m, i) =>
    i === 0
      ? { no: 1, group: 'क', type: 'matching', instruction: 'जोडा मिलाउनुहोस् :', marks: m, left: [`सेट ${n} शब्द एक`, 'दुई'], right: ['अर्थ १', 'अर्थ २'] }
      : { no: i + 1, group: i < 3 ? 'क' : 'ख', type: 'long', instruction: 'उत्तर लेख्नुहोस् :', marks: m, text: `सेट ${n} को प्रश्न ${i + 1}` },
  );
  // messy on purpose: prose and a code fence around the JSON
  const body = 'यहाँ उत्तर छ:\n```json\n' + JSON.stringify({ questions }) + '\n```';
  const half = Math.floor(body.length / 2);
  return [body.slice(0, half), body.slice(half)].map((piece) => `data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`).join('') + 'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
}

async function signIn(page: Page) {
  await page.goto('/');
  await page.locator('input[type=email]').fill('teacher@example.com');
  await page.locator('input[type=password]').fill('browser-test-password');
  await button(page, 'लगइन गर्नुहोस्').click();
  await expect(page.getByText('हालै बनाइएका प्रश्नपत्र')).toBeVisible();
}

const marks = async (page: Page) => (await page.getByTestId('marks').innerText()).trim();
const stored = (page: Page, store: string) =>
  page.evaluate(
    (name) =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('patra');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const count = open.result.transaction(name).objectStore(name).count();
          count.onsuccess = () => resolve(count.result);
        };
      }),
    store,
  );

test('scan three sets, mix a 20-mark test, pick by hand, and make a paper, even offline', async ({ page, context }) => {
  test.setTimeout(240_000);
  const server = new FakeSupabase();
  await server.attach(context);
  const asked: { auth: string | null; pages: number }[] = [];
  let reads = 0;
  await context.route('**/api/extract', async (route: Route) => {
    const body = route.request().postDataJSON() as { pages: { kind: string; data: string }[] };
    asked.push({ auth: route.request().headers()['authorization'] ?? null, pages: body.pages.length });
    expect(body.pages.every((p) => p.kind === 'image' && p.data.startsWith('data:image/jpeg;base64,'))).toBe(true);
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body: answer(++reads) });
  });
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));

  await signIn(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();

  /* a draft for class 9 */
  await expect(page.getByRole('navigation').getByRole('button')).toHaveCount(5);
  await page.getByRole('navigation').getByRole('button', { name: 'ड्राफ्ट' }).click();
  await expect(page.getByText('अहिलेसम्म कुनै ड्राफ्ट छैन')).toBeVisible();
  await shot(page, 'd1-tab-empty');
  await button(page, 'नयाँ ड्राफ्ट').click();
  await box(page, 'विद्यालयको नाम').fill('श्री जनज्योति माध्यमिक विद्यालय');
  await button(page, 'सुरक्षित गर्नुहोस्').click();
  await page.getByRole('radio', { name: '९', exact: true }).click();
  await button(page, 'सुरक्षित गर्नुहोस्').click();

  /* set 1: two pages, read, corrected, approved */
  await button(page, 'पहिलो सेट थप्नुहोस्').click();
  await expect(page.getByRole('heading', { name: 'सेट १' })).toBeVisible();
  await page.getByTestId('gallery-input').setInputFiles([photo, photo]);
  await expect(page.getByText('पाना २', { exact: true })).toBeVisible();
  await shot(page, 'd2-pages');
  await button(page, 'प्रश्न निकाल्नुहोस्').click();
  await expect(button(page, /जाँच भयो/)).toBeVisible();
  expect(asked).toHaveLength(1);
  expect(asked[0]).toMatchObject({ pages: 2 });
  expect(asked[0].auth).toMatch(/^Bearer ey/);
  await expect(page.locator('article')).toHaveCount(6);
  await expect(page.getByText('सेट १ को प्रश्न ४')).toBeVisible();
  await shot(page, 'd3-review');

  // the AI misread a word: she corrects question 4, with the page at hand
  await button(page, 'प्रश्न ४ सम्पादन गर्नुहोस्').click();
  await button(page, 'पाना हेर्नुहोस्').click();
  await expect(page.getByRole('img', { name: 'पाना १' })).toBeVisible();
  await box(page, 'प्रश्न').fill('सेट १ को सुधारिएको प्रश्न ४');
  await button(page, 'भयो').first().click();
  await expect(page.getByText('सेट १ को सुधारिएको प्रश्न ४')).toBeVisible();
  expect(await stored(page, 'set_pages')).toBe(2);
  await button(page, /जाँच भयो/).click();

  /* sets 2 and 3 */
  for (const n of [2, 3]) {
    await button(page, 'अर्को सेट थप्नुहोस्').click();
    await expect(page.getByRole('heading', { name: `सेट ${DEV[n]}` })).toBeVisible();
    await page.getByTestId('gallery-input').setInputFiles(photo);
    await button(page, 'प्रश्न निकाल्नुहोस्').click();
    await button(page, /जाँच भयो/).click();
  }
  await expect(page.getByText('प्रश्न बैंकमा १८ प्रश्न')).toBeVisible();
  await shot(page, 'd4-sets');
  expect(await stored(page, 'set_pages')).toBe(0); // photos are deleted once she approves
  await expect.poll(() => server.rows('bank_questions').filter((q) => q.approved).length, { timeout: 30_000 }).toBe(18);

  /* a 20-mark monthly test, at random */
  await button(page, 'ड्राफ्ट बनाउनुहोस्').click();
  await page.getByRole('radio', { name: 'मासिक / छोटो परीक्षा' }).click();
  await expect(page.getByRole('spinbutton', { name: 'जम्मा अङ्क' }).or(page.getByLabel('जम्मा अङ्क'))).toHaveValue('२०');
  await exact(page, 'मिलाउनुहोस्').click();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: २० / २०');
  const first = await page.getByTestId('picked').first().innerText();
  expect(first).toContain('प्रश्न १');
  await shot(page, 'd5-random');

  // lock one question, then reshuffle: it stays, the total stays
  const keep = (await page.getByTestId('picked').nth(1).innerText()).match(/सेट [०-९] (?:को प्रश्न [०-९]|शब्द एक)/)?.[0];
  expect(keep).toBeTruthy();
  await button(page, 'प्रश्न २ लक गर्नुहोस्').click();
  await expect(button(page, 'प्रश्न २ लक गर्नुहोस्')).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < 4; i++) {
    await exact(page, 'फेरि मिलाउनुहोस्').click();
    await expect(page.getByTestId('marks')).toHaveText('अङ्क: २० / २०');
    await expect(page.getByTestId('picked').filter({ hasText: keep! })).toHaveCount(1);
  }

  /* by hand */
  await page.getByRole('radio', { name: /आफैँ छान्नुहोस्/ }).click();
  await exact(page, 'सबै छान्नुहोस्').click();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ७८ / २०'); // 23 + 26 + 29
  await shot(page, 'd6-manual');
  await page.getByRole('radio', { name: 'सेट २', exact: true }).click();
  await exact(page, 'सबै हटाउनुहोस्').click(); // clears only what this filter shows
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ५२ / २०');
  await page.getByRole('radio', { name: 'सबै सेट' }).click();
  await exact(page, 'सबै छान्नुहोस्').click(); // not all are on now, so this selects the rest
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ७८ / २०');
  await exact(page, 'सबै हटाउनुहोस्').click();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ० / २०');
  const rows = page.locator('label', { hasText: 'सेट १ ·' });
  // the tick follows once the choice is saved, so click and then wait for it
  await rows.nth(0).getByRole('checkbox').click(); // question 1, 2 marks
  await expect(rows.nth(0).getByRole('checkbox')).toBeChecked();
  await rows.nth(2).getByRole('checkbox').click(); // question 3, 4 marks
  await expect(rows.nth(2).getByRole('checkbox')).toBeChecked();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ६ / २०');

  /* offline: the bank, mixing and making the paper all still work */
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  server.reachable = false;
  await page.reload();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ६ / २०');
  await page.getByRole('radio', { name: /अनियमित/ }).click();
  await exact(page, 'फेरि मिलाउनुहोस्').click();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: २० / २०');

  // scanning offline says so, and keeps the pages for later
  await page.goBack();
  await button(page, 'अर्को सेट थप्नुहोस्').click();
  await expect(page.getByText('स्क्यान गर्न इन्टरनेट चाहिन्छ')).toBeVisible();
  await page.getByTestId('gallery-input').setInputFiles(photo);
  await button(page, 'पछि पढ्नका लागि राख्नुहोस्').click();
  await page.goBack();
  await expect(page.getByText('पढ्न बाँकी', { exact: true })).toBeVisible();
  expect(reads).toBe(3);

  // internet returns: it offers to read it
  server.reachable = true;
  await context.setOffline(false);
  await button(page, 'अहिले पढ्नुहोस्').click();
  await expect(page.getByText('जाँच गर्नुहोस्', { exact: true })).toBeVisible();
  expect(reads).toBe(4);

  /* make the paper from the mix */
  await button(page, 'ड्राफ्ट बनाउनुहोस्').click();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: २० / २०');
  const count = await page.getByTestId('picked').count();
  await button(page, 'प्रश्नपत्र बनाउनुहोस्').click();
  await expect(page.getByRole('heading', { name: 'श्री जनज्योति माध्यमिक विद्यालय' })).toBeVisible();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: २० / २०');
  await expect(page.locator('article')).toHaveCount(count);

  expect(problems).toEqual([]);
});

test('a PDF and a QR code become pages, and a QR that is no paper says so', async ({ page, context }) => {
  test.setTimeout(120_000);
  const server = new FakeSupabase();
  await server.attach(context);
  const pdf = readFileSync(new URL('./fixtures/two-pages.pdf', import.meta.url));
  const links: string[] = [];
  await context.route('**/api/qr-fetch', async (route: Route) => {
    const { url } = route.request().postDataJSON() as { url: string };
    links.push(url);
    if (url.endsWith('/set.pdf')) return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'x-patra-kind': 'pdf' }, body: pdf });
    if (url.endsWith('/page.png')) return route.fulfill({ status: 200, contentType: 'image/png', headers: { 'x-patra-kind': 'image' }, body: PNG });
    return route.fulfill({ status: 422, contentType: 'application/json', body: '{"error":"unusable"}' });
  });
  await signIn(page);
  await page.getByRole('navigation').getByRole('button', { name: 'ड्राफ्ट' }).click();
  await button(page, 'नयाँ ड्राफ्ट').click();
  await box(page, 'विद्यालयको नाम').fill('परीक्षण विद्यालय');
  await button(page, 'सुरक्षित गर्नुहोस्').click();
  await page.getByRole('radio', { name: '९', exact: true }).click();
  await button(page, 'सुरक्षित गर्नुहोस्').click();
  await button(page, 'पहिलो सेट थप्नुहोस्').click();

  // a PDF is drawn page by page
  await page.getByTestId('pdf-input').setInputFiles({ name: 'set.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByText('पाना २', { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('li img').first()).toBeVisible();
  const size = await page.locator('li img').first().evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);
  expect(size[1]).toBeGreaterThan(size[0]); // a portrait page, not a blank square
  expect(Math.max(...size)).toBeLessThanOrEqual(1800);

  // pages can be rotated: a quarter turn makes a portrait page landscape
  await button(page, 'घुमाउनुहोस्').first().click();
  await expect.poll(() => page.locator('li img').first().evaluate((i: HTMLImageElement) => i.naturalWidth > i.naturalHeight)).toBe(true);

  // a QR code with no camera: take a photo of it instead
  const scan = async (link: string) => {
    await button(page, 'QR स्क्यान').click();
    await expect(page.getByText('क्यामेरा खोल्न सकिएन')).toBeVisible();
    const qr = await QRCode.toBuffer(link, { width: 420, margin: 4 });
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles({ name: 'qr.png', mimeType: 'image/png', buffer: qr });
  };
  await scan('https://books.example.com/page.png');
  await expect(page.getByText('पाना ३', { exact: true })).toBeVisible();
  await scan('https://www.youtube.com/watch?v=abc');
  await expect(page.getByRole('alert')).toContainText('यो QR मा प्रश्नपत्र भेटिएन');
  await expect(page.getByText('पाना ४', { exact: true })).toHaveCount(0);
  expect(links).toEqual(['https://books.example.com/page.png', 'https://www.youtube.com/watch?v=abc']);
});
