import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
let executablePath = process.env.CHROME_PATH;
if (!executablePath && !existsSync(chromium.executablePath())) {
  for (const command of ['google-chrome', 'chromium', 'chromium-browser']) {
    try { executablePath = execFileSync('which', [command], { encoding: 'utf8' }).trim(); break; } catch { /* Try next. */ }
  }
}
const browser = await chromium.launch({ executablePath });
const errors = [], requests = [];
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  await context.setOffline(true);
  await context.route(/^https?:/, route => { requests.push(route.request().url()); return route.abort(); });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('artifacts/tutorial.html')).href);
  assert.equal(await page.title(), 'Beyond Code Generation · A verification field guide');
  assert.equal(await page.locator('article[data-lesson]').count(), 8);
  assert.equal(await page.locator('.source').count(), 29);
  assert.equal(await page.locator('script[src], link[rel=stylesheet], img, audio, video, iframe').count(), 0);
  const ids = await page.locator('[id]').evaluateAll(nodes => nodes.map(n => n.id));
  assert.equal(new Set(ids).size, ids.length, 'duplicate HTML IDs');
  for (const source of await page.locator('.source').all()) {
    const path = (await source.locator('summary').textContent()).split(' · ')[0];
    assert.equal(await source.locator('code').textContent(), await readFile(path, 'utf8'), `stale embedded code: ${path}`);
  }
  await page.locator('#lesson-search').fill('this-query-matches-no-lesson-489');
  assert.equal(await page.locator('article[data-lesson]:visible').count(), 0);
  await page.locator('#lesson-search').fill('');
  assert.equal(await page.locator('article[data-lesson]:visible').count(), 8);
  await page.locator('#clear-progress').click();
  await page.locator('[data-complete=models]').check();
  assert.equal(await page.locator('#progress-text').innerText(), '1 of 8 marked complete');
  await page.reload();
  assert.equal(await page.locator('[data-complete=models]').isChecked(), true);
  for (const button of await page.locator('[data-quiz]').all()) {
    const quiz = button.locator('..');
    await button.click();
    assert.match(await quiz.locator('.feedback').innerText(), /Choose an answer/);
    const correct = await button.getAttribute('data-correct');
    await quiz.locator(`input[value="${correct}"]`).check();
    await button.click();
    assert.match(await quiz.locator('.feedback').innerText(), /^Correct\./);
  }
  const apply = () => page.locator('#reservation-form button[type=submit]').click();
  const snapshot = async () => JSON.parse(await page.locator('#play-state').innerText());
  const result = () => page.locator('#play-result').innerText();
  await apply(); assert.equal(await result(), '{"status":"held"}');
  await apply(); assert.equal((await snapshot()).receipts.length, 1);
  await page.locator('#play-quantity').fill('2');
  await apply(); assert.match(await result(), /key conflict/);
  await page.locator('#play-quantity').fill('1');
  await page.locator('#play-kind').selectOption('cancel');
  await page.locator('#play-key').fill('request-2');
  await apply(); assert.equal(await result(), '{"status":"cancelled"}');
  await page.locator('#play-kind').selectOption('reserve');
  await page.locator('#play-key').fill('request-1');
  await apply(); assert.equal(await result(), '{"status":"held"}');
  assert.equal((await snapshot()).reservations[0].status, 'cancelled');
  await page.locator('#play-kind').selectOption('confirm');
  await page.locator('#play-key').fill('request-3');
  await apply(); assert.equal(await result(), '{"status":"invalid-transition"}');
  await page.locator('#play-capacity').fill('1');
  await page.locator('#play-reset').click();
  await page.locator('#play-kind').selectOption('reserve');
  await page.locator('#play-quantity').fill('2');
  await page.locator('#play-defect').check();
  await apply(); assert.match(await result(), /capacity exceeded/);
  assert.equal((await snapshot()).receipts.length, 0);
  await page.locator('#play-defect').uncheck();
  await apply(); assert.equal(await result(), '{"status":"sold-out"}');
  await page.locator('#race-run').click();
  assert.equal(await page.locator('#race-events tr').count(), 4);
  assert.match(await page.locator('#race-result').innerText(), /Oversell detected/);
  await page.locator('#race-policy').selectOption('good');
  await page.locator('#race-step').click();
  assert.equal(await page.locator('#race-events tr').count(), 1);
  await page.locator('#race-run').click();
  assert.match(await page.locator('#race-result').innerText(), /Safe in this replay/);
  await page.locator('#race-reset').click();
  assert.equal(await page.locator('#race-events tr').count(), 0);
  await page.locator('#clear-progress').click();
  await page.locator('#overview').scrollIntoViewIfNeeded();
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/tutorial-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#overview').scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile page has unintended horizontal overflow');
  await page.screenshot({ path: 'artifacts/tutorial-mobile.png' });
  assert.deepEqual(errors, [], 'browser runtime errors');
  assert.deepEqual(requests, [], 'tutorial attempted network access');
  console.log('PASS offline file:// tutorial: 8 lessons, 29 exact source listings, 8 quizzes, persisted checklist, search, real-domain playground, race replay, mobile layout; no runtime errors or network requests.');
} finally { await browser.close(); }
