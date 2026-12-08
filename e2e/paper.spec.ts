/** The whole flow on an Android-sized screen. SHOTS=1 also writes screenshots and a PDF. */
import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

async function newPaper(page: Page, grade: string) {
  await page.goto('/');
  await button(page, 'नयाँ प्रश्नपत्र').click();
  await box(page, 'विद्यालयको नाम').fill('श्री जनज्योति माध्यमिक विद्यालय');
  await box(page, 'ठेगाना (ऐच्छिक)').fill('पोखरा, कास्की');
  await button(page, 'सुरक्षित गर्नुहोस्').click();
  await page.getByRole('radio', { name: grade, exact: true }).click();
  await button(page, 'सुरक्षित गर्नुहोस्').click();
  await button(page, 'प्रथम त्रैमासिक परीक्षा').click();
}

async function addQuestion(page: Page, template: RegExp) {
  await button(page, /प्रश्न नम्बर .+ थप्नुहोस्/).click();
  await page.getByRole('radio', { name: template }).click();
  await button(page, /लेख्नुहोस्$/).click();
}

const done = (page: Page) => button(page, 'भयो').first().click();

test('build a paper, keep it through reloads and offline, and print it', async ({ page, context }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));

  await page.goto('/');
  await expect(page.getByText('अहिलेसम्म कुनै प्रश्नपत्र छैन')).toBeVisible();
  await shot(page, '01-home-empty');

  await newPaper(page, '९');
  await expect(box(page, 'सामान्य निर्देशन')).toHaveValue(/सिर्जनात्मक/);
  await shot(page, '02-details');
  await button(page, 'प्रश्न थप्न सुरु गर्नुहोस्').click();
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ० / ७५');

  // अनुच्छेद
  await button(page, /प्रश्न नम्बर १ थप्नुहोस्/).click();
  await shot(page, '03-picker');
  await button(page, /लेख्नुहोस्$/).click();
  await box(page, 'अनुच्छेद').fill('शिक्षा मानिसको तेस्रो आँखा हो। यसले अन्धकार हटाउँछ र उज्यालोतर्फ डोर्‍याउँछ। राष्ट्रको विकासका लागि शिक्षित जनशक्ति आवश्यक हुन्छ। ज्ञान, विज्ञान र प्रविधिको क्षेत्रमा क्रान्ति ल्याउन गुणस्तरीय शिक्षा चाहिन्छ।');
  await box(page, 'उपप्रश्न क').fill('तेस्रो आँखा भनेर केलाई भनिएको छ?');
  await box(page, 'उपप्रश्न ख').fill('राष्ट्रको विकासका लागि के आवश्यक छ?');
  await shot(page, '04-editor');
  await done(page);
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: २ / ७५');

  // जोडा मिलाउनुहोस्, typed in Roman letters
  await addQuestion(page, /जोडा/);
  await box(page, 'समूह क क').pressSequentially('nepal ');
  await expect(box(page, 'समूह क क')).toHaveValue('नेपाल ');
  await box(page, 'समूह ख क').pressSequentially('deSh');
  await expect(page.getByRole('listbox', { name: 'शब्द सुझाव' })).toBeVisible();
  await shot(page, '05-suggestions');
  await box(page, 'समूह क ख').fill('सूर्य');
  await expect(box(page, 'समूह ख क')).not.toHaveValue('deSh'); // converted on leaving the field
  await box(page, 'समूह ख ख').fill('घाम');
  await done(page);

  // रेखाङ्कन by tapping words, and अथवा
  await addQuestion(page, /पहिचान/);
  await box(page, 'अनुच्छेद वा वाक्यहरू').fill('सानो बालक बिस्तारै विद्यालय जान्छ।');
  await button(page, 'सानो').click();
  await button(page, 'बिस्तारै').click();
  await button(page, '“अथवा” विकल्प थप्नुहोस्').click();
  await page.getByRole('radio', { name: 'लामो उत्तर' }).click();
  await box(page, 'प्रश्न').fill('पदवर्ग भनेको के हो? उदाहरणसहित लेख्नुहोस्।');
  await page.getByRole('radio', { name: 'क', exact: true }).click();
  await done(page);

  // खाली ठाउँ: autosaved even if the app is closed without pressing anything
  await addQuestion(page, /खाली ठाउँ/);
  await box(page, 'वाक्य क').fill('म बिहान');
  await button(page, '▁▁ खाली ठाउँ').first().click();
  await expect(box(page, 'वाक्य क')).toHaveValue('म बिहान ▁▁▁ ');
  await page.waitForTimeout(800);
  await page.reload();
  await expect(box(page, 'वाक्य क')).toHaveValue('म बिहान ▁▁▁ ');
  await done(page);

  await expect(page.locator('article')).toHaveCount(4);
  await expect(page.getByTestId('marks')).toHaveText('अङ्क: ७ / ७५');
  await shot(page, '06-builder');

  // reorder with the buttons, then by dragging
  const kinds = () => page.locator('article').evaluateAll((els) => els.map((e) => e.querySelector('span + span')?.textContent?.replace(' · ', '')));
  const before = await kinds();
  await button(page, 'तल सार्नुहोस्').first().click();
  await expect.poll(kinds).toEqual([before[1], before[0], before[2], before[3]]);
  await page.evaluate(() => window.scrollTo(0, 0));
  const grip = (await button(page, /प्रश्न १ तानेर/).boundingBox())!;
  const second = (await page.locator('article').nth(1).boundingBox())!;
  await page.mouse.move(grip.x + 10, grip.y + 10);
  await page.mouse.down();
  await page.mouse.move(grip.x + 10, second.y + second.height * 0.8, { steps: 8 });
  await page.mouse.up();
  await expect.poll(kinds).toEqual(before);

  // preview and PDF
  await button(page, 'पूर्वावलोकन').click();
  const sheet = page.locator('.a4');
  await expect(sheet).toContainText('श्री जनज्योति माध्यमिक विद्यालय');
  await expect(sheet).toContainText('पूर्णाङ्क: ७५');
  await expect(sheet).toContainText('२ × १ = २');
  await expect(sheet).toContainText('अथवा');
  await expect(sheet.locator('u')).toHaveText(['सानो', 'बिस्तारै']);
  await shot(page, '07-preview');
  // in print the sheet must be full size: no phone zoom, and as wide as the printable page (180mm)
  const phone = page.viewportSize()!;
  await page.setViewportSize({ width: 680, height: 1000 });
  await page.emulateMedia({ media: 'print' });
  expect(await sheet.evaluate((el) => getComputedStyle(el).zoom)).toBe('1');
  expect((await sheet.boundingBox())!.width).toBeCloseTo(680, 0);
  if (SHOTS) await page.pdf({ path: `${SHOTS}/paper.pdf`, preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize(phone);
  await button(page, 'अन्तिम बनाउनुहोस्').click();

  // offline: the installed app still opens with everything in it
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('हालै बनाइएका प्रश्नपत्र')).toBeVisible();
  await expect(page.getByText('अन्तिम', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.fonts.check('16px Mukta', 'क'))).toBe(true);
  await shot(page, '08-home');
  await context.setOffline(false);
  expect(problems).toEqual([]);
});

test('CDC pattern, dark theme and the other tabs', async ({ page }) => {
  await newPaper(page, '९');
  await button(page, 'CDC ढाँचाबाट सुरु गर्नुहोस्').click();
  await expect(page.locator('article')).toHaveCount(21);
  await expect(page.getByRole('heading', { name: /समूह ‘ग’/ })).toBeVisible();

  // removing a typed row can be undone
  await button(page, 'प्रश्न १ · जोडा मिलाउनुहोस्').click();
  await box(page, 'समूह क क').fill('हिमाल');
  await button(page, '(क) हटाउनुहोस्').click();
  await expect(box(page, 'समूह क क')).toHaveValue('');
  await button(page, 'फिर्ता ल्याउनुहोस्').click();
  await expect(box(page, 'समूह क क')).toHaveValue('हिमाल');
  await done(page);

  // Android back from the builder goes home, not back into the new-paper steps
  await page.goBack();
  await expect(page.getByText('हालै बनाइएका प्रश्नपत्र')).toBeVisible();

  await page.locator('nav').getByRole('button', { name: 'सेटिङ' }).click();
  await page.getByRole('radio', { name: 'अँध्यारो' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await box(page, 'तपाईंको नाम').fill('सीता');
  await shot(page, '09-settings-dark');
  await button(page, 'अद्यावधिक विवरण').click();
  await expect(page.getByRole('heading', { name: /पहिलो संस्करण/ })).toBeVisible();
  await page.goBack();
  await button(page, 'गृहपृष्ठ').click();
  await expect(page.getByRole('heading', { name: /सीता जी/ })).toBeVisible();
  await shot(page, '10-home-dark');

  await page.locator('nav').getByRole('button', { name: 'विद्यालय' }).click();
  await button(page, /विद्यालय हटाउनुहोस्$/).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'हटाउनुहोस्' }).click();
  await expect(page.getByText('हटाउन मिलेन')).toBeVisible();
  await shot(page, '11-schools-dark');
});

test('light mode is one tap from home, even on a dark phone', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const theme = page.locator('html');
  await expect(theme).toHaveAttribute('data-theme', 'dark');
  await button(page, 'उज्यालो थिम').click();
  await expect(theme).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(theme).toHaveAttribute('data-theme', 'light');
  await shot(page, '12-home-light');
  await button(page, 'अँध्यारो थिम').click();
  await expect(theme).toHaveAttribute('data-theme', 'dark');
});

test('every template opens and saves', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await newPaper(page, '८');
  await expect(box(page, 'समय')).toHaveValue('२ घण्टा');
  await button(page, 'प्रश्न थप्न सुरु गर्नुहोस्').click();
  await button(page, /प्रश्न नम्बर १ थप्नुहोस्/).click();
  const count = await page.getByRole('radio').count();
  expect(count).toBe(13);
  await page.goBack();
  for (let i = 0; i < count; i++) {
    await button(page, /प्रश्न नम्बर .+ थप्नुहोस्/).click();
    await page.getByRole('radio').nth(i).click();
    await button(page, /लेख्नुहोस्$/).click();
    await expect(page.getByText('निर्देशन').first()).toBeVisible();
    await done(page);
    await expect(page.locator('article')).toHaveCount(i + 1);
  }
  expect(errors).toEqual([]);
});

test('the interface switches to English, the paper stays Nepali', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.locator('nav')).toContainText('Home');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.goto('/');
  await page.getByRole('button', { name: 'New paper' }).click();
  await page.getByRole('textbox', { name: 'School name', exact: true }).fill('नमुना विद्यालय');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('radio', { name: '9', exact: true }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Start adding questions' }).click();
  await page.getByRole('button', { name: /Add question 1/ }).click();
  await page.getByRole('button', { name: /^Write/ }).click();
  await page.getByRole('textbox', { name: 'Passage', exact: true }).fill('नेपाल सुन्दर देश हो।');
  await page.getByRole('button', { name: 'Done' }).first().click();
  await page.getByRole('button', { name: 'Preview' }).click();

  const sheet = page.locator('.a4');
  await expect(sheet).toContainText('कक्षा');
  await expect(sheet).toContainText('नेपाल सुन्दर देश हो।');
  await expect(sheet).not.toContainText(/[A-Za-z]{3,}/);
  await expect(sheet).not.toContainText(/[0-9]/);

  await page.goto('/settings');
  await page.getByRole('radio', { name: 'नेपाली', exact: true }).click();
  await expect(page.locator('nav')).toContainText('गृहपृष्ठ');
});

test('a profile picture from settings shows on home and stays', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main img')).toHaveCount(0); // no logo, no picture yet
  await page.goto('/settings');
  // a wide picture, to check it is cropped square
  const photo = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 600;
    c.getContext('2d')!.fillRect(100, 100, 300, 300);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.getByTestId('avatar-input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') });
  await expect(page.getByRole('img', { name: 'प्रोफाइल फोटो' })).toBeVisible();

  await page.goto('/');
  await page.reload();
  const shown = page.getByRole('img', { name: 'प्रोफाइल फोटो' });
  await expect(shown).toBeVisible();
  expect(await shown.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([256, 256]);

  await page.goto('/settings');
  await page.getByRole('button', { name: 'फोटो हटाउनुहोस्' }).click();
  await expect(page.getByRole('img', { name: 'प्रोफाइल फोटो' })).toHaveCount(0);
});
