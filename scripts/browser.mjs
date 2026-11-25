import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = process.env.GAME_URL || 'http://127.0.0.1:4301/';
const out = fileURLToPath(new URL('../artifacts/', import.meta.url));
const errors = [];
const checks = [];
let failure;

const browser = await chromium.launch({ channel: 'chrome', headless: true });

const check = (name, value) => {
  assert.ok(value, name);
  checks.push(name);
  console.log('PASS', name);
};

async function open(width, height, touch) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(`${width} pageerror ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`${width} console ${message.text()}`);
  });
  page.on('requestfailed', request => {
    errors.push(`${width} requestfailed ${request.url()} ${request.failure()?.errorText}`);
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${width} HTTP ${response.status()} ${response.url()}`);
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  return { context, page };
}

const tap = async (page, selector, touch) => {
  const locator = page.locator(selector).first();
  if (touch) await locator.tap();
  else await locator.click();
};

const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function waitForPhase(page, phase) {
  await page.waitForFunction(expected => document.querySelector('#game')?.dataset.phase === expected, phase, { timeout: 12000 });
}

async function playRounds(page, touch, rounds) {
  const width = page.viewportSize()?.width || 0;
  for (let index = 0; index < rounds; index += 1) {
    await waitForPhase(page, 'input');
    const sequence = String(await page.locator('#game').getAttribute('data-sequence')).split('').map(Number);
    check(`${width}px: round ${index + 1} exposes ${sequence.length} pads`, sequence.length === index + 1);
    for (const tone of sequence) await tap(page, `[data-tone="${tone}"]`, touch);
    if (index < rounds - 1) await waitForPhase(page, 'playing');
  }
}

try {
  await mkdir(out, { recursive: true });

  for (const [width, height, touch] of [[1440, 960, false], [390, 844, true], [360, 780, true]]) {
    const label = `${width}${touch ? '-touch' : '-desktop'}`;
    const { context, page } = await open(width, height, touch);

    check(`${label}: title and four tone pads render`, await page.locator('h1').textContent().then(text => text.includes('留在耳朵里')) && await page.locator('[data-tone]').count() === 4);
    check(`${label}: pads start locked until the game begins`, await page.locator('[data-tone]:disabled').count() === 4);
    check(`${label}: character asset and companion card load`, await page.evaluate(async () => {
      const image = new Image();
      image.src = './characters/classic.webp';
      await image.decode().catch(() => {});
      return image.naturalWidth > 0 && Boolean(document.querySelector('#companion'));
    }));
    check(`${label}: no horizontal overflow at start`, await noOverflow(page));
    await page.screenshot({ path: `${out}/${label}-start.png`, fullPage: true, animations: 'disabled' });

    await tap(page, '#start', touch);
    check(`${label}: start enters audio playback`, await page.locator('#game').getAttribute('data-phase').then(phase => phase === 'playing' || phase === 'input'));
    await waitForPhase(page, 'input');
    check(`${label}: one replay dot appears for round one`, await page.locator('.sequence-dot').count() === 1);

    await playRounds(page, touch, 3);
    await waitForPhase(page, 'clear');
    check(`${label}: three completed rounds set the best round`, await page.locator('#best').textContent().then(text => text.trim() === '3'));
    check(`${label}: clear state changes the bear mood`, await page.locator('#companion').getAttribute('data-mood').then(mood => mood === 'happy'));

    await tap(page, '#restart', touch);
    check(`${label}: restart returns to the ready state`, await page.locator('#game').getAttribute('data-phase').then(phase => phase === 'idle') && await page.locator('#start').isVisible());

    await tap(page, '#start', touch);
    await waitForPhase(page, 'input');
    const firstTone = Number(String(await page.locator('#game').getAttribute('data-sequence'))[0]);
    await tap(page, `[data-tone="${(firstTone + 1) % 4}"]`, touch);
    await waitForPhase(page, 'error');
    check(`${label}: a wrong pad shows the retry path`, await page.locator('#retry').isVisible() && await page.locator('#mistakes').textContent().then(text => text.trim() === '1'));
    check(`${label}: error changes the bear mood`, await page.locator('#companion').getAttribute('data-mood').then(mood => mood === 'wobble'));
    await tap(page, '#retry', touch);
    await waitForPhase(page, 'input');
    check(`${label}: retry replays the same round`, await page.locator('#game').getAttribute('data-sequence').then(sequence => sequence.length === 1));

    const retryTone = Number(String(await page.locator('#game').getAttribute('data-sequence'))[0]);
    await tap(page, `[data-tone="${retryTone}"]`, touch);
    await waitForPhase(page, 'clear');
    check(`${label}: retry can complete the round`, await page.locator('#game').getAttribute('data-best').then(best => Number(best) >= 1));
    check(`${label}: no horizontal overflow during play`, await noOverflow(page));
    await page.screenshot({ path: `${out}/${label}-play.png`, fullPage: true, animations: 'disabled' });

    await page.reload({ waitUntil: 'networkidle' });
    check(`${label}: best round persists after reload`, await page.locator('#best').textContent().then(text => Number(text) >= 3));
    await context.close();
  }

  const { context, page } = await open(1440, 960, false);
  await page.keyboard.press('Tab');
  check('desktop: keyboard focus is visible on the first control', await page.evaluate(() => {
    const active = document.activeElement;
    return active?.classList.contains('brand') && getComputedStyle(active).outlineStyle !== 'none';
  }));
  await page.locator('#start').focus();
  await page.keyboard.press('Enter');
  await waitForPhase(page, 'input');
  const keyboardSequence = String(await page.locator('#game').getAttribute('data-sequence')).split('').map(Number);
  for (const tone of keyboardSequence) await page.keyboard.press(String(tone + 1));
  await waitForPhase(page, 'clear');
  check('desktop: keyboard 1 to 4 plays and clears a round', await page.locator('#best').textContent().then(text => Number(text) >= 1));
  await page.locator('#sound').click();
  check('desktop: sound toggle exposes its pressed state', await page.locator('#sound').getAttribute('aria-pressed').then(value => value === 'false'));
  await context.close();

  const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const reducedPage = await reduced.newPage();
  await reducedPage.goto(base, { waitUntil: 'networkidle' });
  check('reduced motion: animation is effectively disabled', await reducedPage.evaluate(() => {
    const bear = getComputedStyle(document.querySelector('.bear-photo'));
    return parseFloat(bear.transitionDuration) < 0.01;
  }));
  await reduced.close();

  check('no page, console, resource or failed-request errors', errors.length === 0);
} catch (error) {
  failure = error;
  console.error(error);
} finally {
  await writeFile(
    `${out}/browser-results.json`,
    JSON.stringify({ base, checks: checks.length, passed: checks, errors, failure: failure?.message || null }, null, 2),
  );
  await browser.close();
}

if (failure) throw failure;
console.log(`Completed ${checks.length} checks.`);
