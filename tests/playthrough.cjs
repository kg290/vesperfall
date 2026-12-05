// Serve the site and run: node tests/playthrough.cjs http://127.0.0.1:4175
// Set ARTIFACT_DIR to choose where browser screenshots are saved.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const url = new URL(process.argv[2] || 'http://127.0.0.1:4175');
url.searchParams.set('quality', 'low');
const screenshots = process.env.ARTIFACT_DIR || path.join(os.tmpdir(), 'merevale-playthrough');
const held = new Set();

async function pressButton(page, selector) {
  const button = page.locator(selector);
  await button.waitFor({ state: 'visible' });
  await button.focus();
  await page.keyboard.press('Enter');
}
async function saveView(page, name) {
  await page.screenshot({ path: path.join(screenshots, name + '.png'), timeout: 45000 });
}
async function inputs(page, keys = []) {
  for (const key of [...held]) {
    if (!keys.includes(key)) {
      await page.keyboard.up(key);
      held.delete(key);
    }
  }
  for (const key of keys) {
    if (!held.has(key)) {
      await page.keyboard.down(key);
      held.add(key);
    }
  }
}
const position = (page) =>
  page.locator('#mini-player').evaluate((el) => ({
    x: Number(el.dataset.x),
    z: Number(el.dataset.z),
  }));
// Steer from the minimap coordinates the player can see. Never write the player,
// quest, renderer or clock. Separate targets keep the route on mapped trails.
async function walk(page, paths) {
  try {
    for (const [x, z, tolerance = 1.05] of paths) {
      const started = Date.now();
      let last = await position(page),
        lastMovement = started;
      while (true) {
        const p = await position(page),
          dx = x - p.x,
          dz = z - p.z;
        const distance = Math.hypot(dx, dz);
        if (distance <= tolerance) break;
        if (Math.hypot(p.x - last.x, p.z - last.z) > 0.17) {
          lastMovement = Date.now();
          last = p;
        }
        assert.ok(
          Date.now() - lastMovement < 12000 && Date.now() - started < 90000,
          'walk blocked at ' + JSON.stringify(p) + ' toward ' + [x, z].join(','),
        );
        const keys = [];
        if (distance > 2.5) keys.push('Shift');
        if (Math.abs(dx) > Math.max(0.4, 0.38 * Math.abs(dz))) keys.push(dx > 0 ? 'd' : 'a');
        if (Math.abs(dz) > Math.max(0.4, 0.38 * Math.abs(dx))) keys.push(dz > 0 ? 's' : 'w');
        await inputs(page, keys);
        await page.waitForTimeout(75);
      }
    }
  } finally {
    await inputs(page);
  }
}
async function useSite(page, id) {
  const prompt = page.locator('#interact[data-site="' + id + '"]');
  await prompt.waitFor({ state: 'visible', timeout: 5500 });
  await page.keyboard.press('e');
  await page.locator('#panel[open]').waitFor();
  console.log('Reached ' + id + ' near ' + JSON.stringify(await position(page)));
}
async function close(page) {
  await page.keyboard.press('Escape');
  await page.locator('#panel').waitFor({ state: 'hidden' });
}

async function main() {
  await fs.mkdir(screenshots, { recursive: true });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: process.env.SOFTWARE_GL ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [],
  });
  const page = await browser.newPage({ viewport: { width: 760, height: 470 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(18000);
  await page.addInitScript(() => {
    let last = 0;
    window.playtestActiveSeconds = 0;
    function observe(time) {
      const game = document.querySelector('#game');
      if (
        last &&
        game?.dataset.mode === 'play' &&
        !document.querySelector('#panel').open &&
        !document.hidden
      ) {
        window.playtestActiveSeconds += Math.min(0.6, (time - last) / 1000);
      }
      last = time;
      requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
  });
  const issues = [],
    files = new Set();
  page.on('pageerror', (e) => issues.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') issues.push(e.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.status() + ' ' + r.url());
    if (r.ok()) files.add(new URL(r.url()).pathname);
  });
  try {
    await page.goto(url.href, { waitUntil: 'networkidle', timeout: 90000 });
    await page.locator('#start:enabled').waitFor({ timeout: 90000 });
    await saveView(page, '01-title');
    await pressButton(page, '#start');
    await page.waitForFunction(
      () => document.querySelector('#mini-player').dataset.x !== undefined,
      undefined,
      { timeout: 90000 },
    );
    await page.locator('#intro').waitFor({ state: 'hidden' });
    const wallStart = Date.now();
    await saveView(page, '02-field');
    assert.ok(files.has('/assets/characters/traveler.glb'), 'the original traveler loads');
    assert.ok(files.has('/assets/characters/Orin.glb'), 'the original ferry keeper loads');
    assert.ok(files.has('/assets/characters/Pilot.glb'), 'the ferry pilot loads');
    assert.ok(await page.locator('canvas').evaluate((c) => c.width > 200 && c.height > 150));
    const groundY = await page.locator('#mini-player').evaluate((el) => Number(el.dataset.y));
    await page.keyboard.press('x');
    await page.waitForFunction(
      (y) =>
        Number(document.querySelector('#mini-player').dataset.y) > y + 0.14 &&
        Number(document.querySelector('[aria-label="Stamina"]').getAttribute('aria-valuenow')) < 98,
      groundY,
    );
    await page.keyboard.press('m');
    await page.locator('#panel[open]').waitFor();
    await close(page);
    await walk(page, [[4.5, 12.7, 0.5]]);
    await useSite(page, 'keeper');
    await saveView(page, '03-keeper');
    await finishRoute(page, wallStart);
    assert.deepEqual(issues, [], 'the live page has no uncaught errors or failed resources');
    console.log('PASS — public keyboard controls, terrain traversal, puzzles, ending and reload.');
    console.log('Screenshots at ' + screenshots);
  } catch (e) {
    console.error('Browser reports:', issues);
    console.error('Player:', await position(page).catch(() => null));
    console.error(
      'Screen:',
      (
        await page
          .locator('body')
          .innerText()
          .catch(() => '')
      ).slice(-1700),
    );
    await saveView(page, 'failure').catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }
}

async function advance(page) {
  let count = 0;
  while ((await page.locator('#next').isVisible()) && count++ < 8) {
    await pressButton(page, '#next');
  }
  assert.ok(count < 8, 'the conversation advances');
}
async function playMill(page) {
  await pressButton(page, '#mill-release');
  assert.match(await page.locator('#feedback').innerText(), /east channel/i);
  for (const direction of ['North', 'East']) {
    await pressButton(page, '#mill-right');
    assert.equal(await page.locator('#reading').innerText(), direction);
  }
  await pressButton(page, '#mill-release');
  assert.match(await page.locator('#panel-title').innerText(), /wheel sings/i);
}
async function playTune(page) {
  await page.keyboard.press('3');
  assert.match(await page.locator('#feedback').innerText(), /begin again/i);
  for (const key of ['1', '3', '2']) await page.keyboard.press(key);
  assert.match(await page.locator('#panel-title').innerText(), /grove answers/i);
}
async function visitRegions(page) {
  async function region(name, view) {
    await page.waitForFunction((name) => document.querySelector('#map-name').textContent === name, name);
    await saveView(page, view);
    console.log('Visited ' + name + ' near ' + JSON.stringify(await position(page)));
  }
  // From the meadow, stay south of the mill and follow the ranch fence.
  await walk(page, [
    [8, 18],
    [17, 18],
    [26, 16],
    [34.8, 15],
  ]);
  await region('Sunmead Ranch', '08-ranch');
  await walk(page, [
    [26, 16],
    [17, 18],
    [8, 18],
    [0, 17],
    [0, 9],
    [0, -6],
    [0, -25],
    [0, -31],
    [7, -33],
    [15, -33],
    [25, -31],
    [33.5, -29],
  ]);
  await region('Ochre Market', '09-market');
  await walk(page, [
    [25, -31],
    [15, -33],
    [7, -33],
    [-2, -32],
    // Cross the meadow north of the riverside outcrop before turning toward the spring.
    [-2, -40, 0.7],
    [-30, -40],
    [-38, -36],
    [-45.4, -33.4],
  ]);
  await region('Ashfall Ridge', '10-spring');
  await page.waitForFunction(
    () => document.querySelector('#hearts').getAttribute('aria-label') !== '4 of 4 hearts',
  );
  await page.waitForFunction(
    () => {
      const p = document.querySelector('#mini-player');
      return Math.abs(Number(p.dataset.x)) < 1 && Math.abs(Number(p.dataset.z) - 18) < 1;
    },
    undefined,
    { timeout: 35000 },
  );
  assert.equal(await page.locator('#hearts').getAttribute('aria-label'), '4 of 4 hearts');
  assert.match(await page.locator('#goal').innerText(), /explore Merevale/i);
  console.log('Confirmed heat damage, a fairy rescue, and preserved quest completion.');
}

async function checkSaved(page) {
  const flags = await page.evaluate(() => JSON.parse(localStorage.getItem('merevale-adventure-v1')));
  assert.deepEqual(flags, { keeper: true, mill: true, shrine: true, finished: true });
  await page.reload({ waitUntil: 'networkidle', timeout: 90000 });
  await page.getByRole('button', { name: 'Revisit the valley' }).waitFor();
  await pressButton(page, '#start');
  await page.locator('#intro').waitFor({ state: 'hidden', timeout: 90000 });
  assert.match(await page.locator('#goal').innerText(), /explore Merevale/i);
  await page.keyboard.press('Escape');
  await page.locator('#resume').waitFor();
  await pressButton(page, '#resume');
  await page.locator('#panel').waitFor({ state: 'hidden' });
  const beforeRoll = await position(page);
  await page.keyboard.press('Space');
  await page.waitForFunction((p) => {
    const spot = document.querySelector('#mini-player').dataset;
    return (
      Math.hypot(Number(spot.x) - p.x, Number(spot.z) - p.z) > 0.65 &&
      Number(document.querySelector('.energy').getAttribute('aria-valuenow')) < 98
    );
  }, beforeRoll);
}

async function finishRoute(page, wallStart) {
  await advance(page);
  await page.locator('#panel').waitFor({ state: 'hidden' });
  await walk(page, [
    [8.1, 12.7],
    [9.2, 8.8],
    [12, 8.5],
    [16.8, 3.5],
  ]);
  await useSite(page, 'mill');
  await advance(page);
  await saveView(page, '04-watermill');
  await playMill(page);
  await advance(page);
  await page.locator('#panel').waitFor({ state: 'hidden' });
  await walk(page, [
    [12, 8.5],
    [8, 6.3],
    [0, 6.3],
    [-8, 8.5],
    [-17, 5.3],
    [-23.8, 2.9],
  ]);
  await useSite(page, 'shrine');
  await advance(page);
  await saveView(page, '05-grove');
  await playTune(page);
  await advance(page);
  await page.locator('#panel').waitFor({ state: 'hidden' });
  await walk(page, [
    [-17, 5.3],
    [-8, 8.5],
    [-0.7, 8.2],
    [-0.4, 2],
    [0, -6],
    [0, -15.5, 0.58],
  ]);
  assert.match(await page.locator('#map-name').innerText(), /Kingsbridge/i);
  await saveView(page, '06-bridge');
  await walk(page, [
    [0, -25],
    [0.6, -32],
    [0, -41],
    [0, -44.8],
  ]);
  await useSite(page, 'bell');
  await advance(page);
  const ending = page.locator('[data-action="explore"]');
  await ending.waitFor();
  assert.ok(await page.locator('#game.arrival').isVisible(), 'the live ferry camera activates');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const activeSeconds = await page.evaluate(() => window.playtestActiveSeconds);
  assert.ok(
    activeSeconds > 0 && activeSeconds < 300,
    'the quest completes within five minutes of active gameplay',
  );
  console.log(
    'Ending (' +
      activeSeconds.toFixed(1) +
      's active, ' +
      ((Date.now() - wallStart) / 1000).toFixed(1) +
      's wall) — ' +
      (await page.locator('#content').innerText()).replace(/\s+/g, ' '),
  );
  await saveView(page, '07-ending');
  await pressButton(page, '[data-action="explore"]');
  await page.locator('#panel').waitFor({ state: 'hidden' });
  await checkSaved(page);
  await visitRegions(page);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
