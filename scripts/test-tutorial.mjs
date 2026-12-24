import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { lessons } from '../tutorial/content.mjs';
const lessonCount = lessons.length;
const listingCount = lessons.reduce((count, lesson) => count + lesson.files.length, 4);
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
  assert.equal(await page.locator('article[data-lesson]').count(), lessonCount);
  assert.equal(await page.locator('.source').count(), listingCount);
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
  assert.equal(await page.locator('article[data-lesson]:visible').count(), lessonCount);
  await page.locator('#clear-progress').click();
  await page.locator('[data-complete=models]').check();
  assert.equal(await page.locator('#progress-text').innerText(), `1 of ${lessonCount} marked complete`);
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
  const evidence = JSON.parse(await page.locator('#refinement-evidence').textContent());
  if (process.argv.includes('--require-evidence')) assert.equal(evidence.available, true, 'full validation requires actual candidate evidence');
  if (evidence.available) {
    assert.equal(await page.locator('#conformance-case option').count(), 5);
    for (const id of ['map', 'events', 'reference']) {
      await page.locator('#conformance-case').selectOption(id);
      await page.locator('#conformance-run').click();
      assert.match(await page.locator('#conformance-result').innerText(), /^This recorded trace conforms/);
    }
    await page.locator('#conformance-case').selectOption('replay');
    await page.locator('#conformance-step').click();
    await page.locator('#conformance-step').click();
    assert.match(await page.locator('#conformance-result').innerText(), /no mismatch in this prefix/);
    await page.locator('#conformance-step').click();
    assert.match(await page.locator('#conformance-result').innerText(), /Nonconforming observed trace at event 2/);
    await page.locator('#conformance-case').selectOption('delayed');
    for (let i = 0; i < 3; i++) await page.locator('#conformance-step').click();
    assert.match(await page.locator('#conformance-result').innerText(), /no mismatch in this prefix/);
    await page.locator('#conformance-step').click();
    assert.match(await page.locator('#conformance-result').innerText(), /Nonconforming observed trace at event 3/);
    await page.locator('#conformance-run').click();
    assert.match(await page.locator('#conformance-result').innerText(), /Nonconforming/);
    await page.locator('#conformance-reset').click();
    assert.equal(await page.locator('#conformance-events tr').count(), 0);
  } else {
    assert.equal(await page.locator('#conformance-run').isDisabled(), true);
    assert.match(await page.locator('#conformance-meta').innerText(), /No conformance evidence embedded/);
    assert.match(await page.locator('#conformance-result').innerText(), /no recorded candidate verdict is asserted/);
  }
  const polyglot = JSON.parse(await page.locator('#polyglot-recorded-evidence').textContent());
  if (process.argv.includes('--require-polyglot-evidence')) {
    assert.equal(polyglot.available, true, 'experiment validation requires actual polyglot evidence');
    assert.ok(polyglot.extra?.['kani-good'] && polyglot.extra?.['jml-good'] && polyglot.extra?.fscheck, 'supplementary evidence missing');
  }
  if (polyglot.available) {
    const stored = JSON.parse(await readFile('artifacts/polyglot/results.json', 'utf8'));
    assert.deepEqual(polyglot.results, stored, 'embedded results differ from recorded run');
    if (polyglot.extra) assert.deepEqual(polyglot.extra, JSON.parse(await readFile('artifacts/polyglot/extra/results.json', 'utf8')));
    assert.equal(await page.locator('[data-polyglot-language]').count(), 4);
    for (const name of ['typescript', 'rust', 'fsharp', 'java']) {
      const row = await page.locator(`[data-polyglot-language="${name}"]`).innerText();
      assert.match(row, /PASS.*14,425/);
      assert.match(row, /PASS.*29,544/);
      if (name !== 'typescript') assert.match(row, /REJECTED in all 3 campaigns/);
    }
    assert.deepEqual(JSON.parse(await page.locator('#polyglot-failure').textContent()), polyglot.failure);
    assert.match(polyglot.failure.diagnostic, /invalid-transition/);
    const extraCount = Object.values(polyglot.extra ?? {}).filter(value => value && typeof value === 'object' && 'exit' in value).length;
    assert.equal(await page.locator('#polyglot-extra-results tbody tr').count(), extraCount);
  } else {
    assert.match(await page.locator('#polyglot-meta').innerText(), /No polyglot evidence embedded/);
    assert.equal(await page.locator('#polyglot-results').count(), 0);
  }
  for (const guard of await page.locator('[data-guard-source]').all()) {
    const path = await guard.getAttribute('data-guard-source');
    assert.ok((await readFile(path, 'utf8')).includes((await guard.textContent()).trim()), `stale guard excerpt: ${path}`);
  }
  await page.locator('#polyglot-evidence').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/tutorial-polyglot.png' });
  await page.locator('#clear-progress').click();
  await page.locator('#overview').scrollIntoViewIfNeeded();
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/tutorial-desktop.png' });
  if (evidence.available) {
    await page.locator('#conformance-case').selectOption('replay');
    await page.locator('#conformance-run').click();
  }
  await page.locator('#conformance-explorer').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/tutorial-conformance.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#overview').scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile page has unintended horizontal overflow');
  await page.screenshot({ path: 'artifacts/tutorial-mobile.png' });
  assert.deepEqual(errors, [], 'browser runtime errors');
  assert.deepEqual(requests, [], 'tutorial attempted network access');
  console.log(`PASS offline file:// tutorial: ${lessonCount} lessons, ${listingCount} exact source listings, ${lessonCount} quizzes, checklist, search, domain playground, race replay, conformance evidence ${evidence.available ? 'present and checked' : 'explicitly absent'}, polyglot evidence ${polyglot.available ? 'present and checked' : 'explicitly absent'}, mobile layout; no runtime errors or network requests.`);
} finally { await browser.close(); }
