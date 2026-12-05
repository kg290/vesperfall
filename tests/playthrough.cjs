// With a local static server and Playwright on NODE_PATH:
// node tests/playthrough.cjs http://127.0.0.1:4173
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function playthrough() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
    });
    // Supply frame timestamps without waiting three real minutes. The game's own
    // frame callback still handles input, simulation, collision, rendering and UI.
    await page.addInitScript(() => {
      let now = performance.now(), id = 0;
      const pending = new Map();
      window.requestAnimationFrame = cb => { pending.set(++id, cb); return id; };
      window.cancelAnimationFrame = n => pending.delete(n);
      window.advanceFrames = count => {
        while (count-- > 0) {
          now += 1000 / 60;
          const callbacks = [...pending.values()];
          pending.clear();
          for (const callback of callbacks) callback(now);
        }
      };
    });
    await page.goto(process.argv[2] || 'http://127.0.0.1:4173', { waitUntil: 'networkidle' });
    const tick = n => page.evaluate(n => window.advanceFrames(n), n);
    const click = id => page.locator('#' + id).click({ force: true });
    const read = () => page.evaluate(() => {
      const g = window.vesperfall;
      return {
        mode: g.mode, room: g.room, player: g.player, enemies: g.enemies,
        dialogue: g.dialogue, objects: g.objects, platforms: g.platforms,
        tones: g.tones, prompt: g.prompt, time: g.time, cameraY: g.cameraY,
        checkpoint: g.checkpointActive, guardian: g.guardian, belfryOpen: g.belfryOpen,
        wishStarted: g.wishStarted, tallyFound: g.tallyFound, toolUnlocked: g.toolUnlocked,
        toolCharges: g.toolCharges, pins: g.pins,
      };
    });
    const held = new Set();
    async function hold(key, active) {
      if (active === held.has(key)) return;
      if (active) {
        await page.keyboard.down(key);
        held.add(key);
      } else {
        await page.keyboard.up(key);
        held.delete(key);
      }
    }
    async function steer(direction) {
      await hold('ArrowLeft', direction < 0);
      await hold('ArrowRight', direction > 0);
    }
    async function press(key, frames = 3) {
      await page.keyboard.press(key);
      await tick(frames);
    }
    await tick(3);
    assert.equal((await read()).mode, 'title');
    await click('play');
    await tick(3);
    const start = await read();
    assert.equal(start.room, 'ward');
    assert.equal(start.player.hp, 5);
    assert.ok(await page.locator('#health').isVisible());
    await steer(1);
    await tick(9);
    assert.ok((await read()).player.x > start.player.x + 5, 'movement from hub spawn');
    await hold('Space', true);
    await tick(9);
    assert.ok((await read()).player.y < start.player.y - 10, 'jump rises above the floor');
    const beforeDash = (await read()).player.x;
    await press('Shift', 6);
    assert.ok((await read()).player.x - beforeDash > 20, 'air dash covers ground');
    await hold('Space', false);
    await steer(0);
    await tick(55);
    await press('Escape');
    assert.equal((await read()).mode, 'paused');
    const paused = (await read()).player;
    await tick(50);
    assert.deepEqual((await read()).player, paused);
    await click('resume');
    await tick(2);
    assert.equal((await read()).mode, 'playing');
    for (const [key, id] of [['m', 'panel-map'], ['Tab', 'panel-journal']]) {
      await press(key);
      assert.ok(await page.locator('#' + id).isVisible(), id + ' opens from the keyboard');
      await click('close-guide');
      await page.waitForFunction(() => window.vesperfall.mode === 'playing', undefined, { polling: 20 });
      await tick(2);
      assert.equal((await read()).mode, 'playing');
    }

    await testChapter({ page, tick, click, read, hold, steer, press });
    assert.deepEqual(errors, [], 'no page exceptions or missing assets');
  } finally {
    await browser.close();
  }
}

function platformRoute(platforms, from, goal) {
  const queue = [[from]];
  const visited = new Set([from]);
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i], here = path.at(-1);
    if (here === goal) return path;
    for (const next of platforms) {
      if (visited.has(next)) continue;
      const gap = Math.max(0, next.x - here.x - here.w, here.x - next.x - next.w);
      const rise = here.y - next.y;
      // A full jump rises about 60 pixels. A dash can extend a horizontal crossing.
      if (rise > 60 || gap > 145 - Math.max(0, rise) * 0.45) continue;
      visited.add(next);
      queue.push([...path, next]);
    }
  }
  throw Error('No platform path to ' + JSON.stringify(goal) + ' from ' + JSON.stringify(from));
}

async function testChapter({ page, tick, click, read, hold, steer, press }) {
  const fought = new Set(), landed = new Set(), attackStates = new Set(), recoveries = new Set();
  let mended = false, pulsed = false, climbed = false, pinHit = false;
  const object = (s, id) => {
    const o = s.objects.find(o => o.id === id);
    assert.ok(o, id + ' exists in ' + s.room);
    return o;
  };

  async function advanceDialogue() {
    const pages = [];
    for (let i = 0; i < 12; i++) {
      const { dialogue } = await read();
      if (!dialogue) return pages;
      assert.ok(dialogue.text, 'dialogue has readable text');
      assert.ok(await page.locator('#dialogue').isVisible());
      assert.equal(await page.locator('#speech').innerText(), dialogue.text);
      pages.push(dialogue.text);
      await press('e');
    }
    throw Error('Dialogue did not close');
  }

  async function travel(id) {
    let destination = null, jumpRemaining = 0, dashInAir = false, jumpWait = false;
    for (let frames = 0; frames < 60 * 65; frames += 3) {
      const s = await read(), p = s.player, target = object(s, id);
      assert.equal(s.mode, 'playing', 'walking to ' + id + ': ' + JSON.stringify([s.room, p.x, p.y, p.hp]));
      const dx = target.x - p.x;
      if (Math.abs(dx) < 12 && Math.abs(target.y - p.y) < 12 && p.grounded) {
        await steer(0);
        await hold('Space', false);
        await hold('ArrowDown', false);
        await hold('ArrowUp', false);
        return;
      }
      if (s.cameraY < -35) climbed = true;
      const support = s.platforms.find(n => Math.abs(n.y - p.y) < 1 && p.x >= n.x - 5 && p.x <= n.x + n.w + 5);
      const targetFloor = s.platforms.find(n => Math.abs(n.y - target.y) < 8 && target.x >= n.x - 5 && target.x <= n.x + n.w + 5);
      let direction = Math.sign(dx), takeoff = false;
      if (p.grounded && support && targetFloor) {
        const path = platformRoute(s.platforms, support, targetFloor);
        if (path.length > 1) {
          const next = path[1], overlapLeft = Math.max(support.x, next.x), overlapRight = Math.min(support.x + support.w, next.x + next.w);
          let launch, land;
          if (overlapLeft < overlapRight - 8 && next.y < support.y) {
            land = Math.max(overlapLeft + 4, Math.min(p.x, overlapRight - 4));
            launch = land;
          } else {
            const sign = Math.sign(next.x + next.w / 2 - support.x - support.w / 2) || direction;
            launch = sign > 0 ? support.x + support.w - 5 : support.x + 5;
            land = sign > 0 ? Math.max(launch + 15, next.x + 10) : Math.min(launch - 15, next.x + next.w - 10);
          }
          direction = Math.abs(launch - p.x) <= 6 ? Math.sign(land - p.x) : Math.sign(launch - p.x);
          if (Math.abs(launch - p.x) <= 6) {
            destination = land;
            dashInAir = Math.abs(land - p.x) > 93;
            takeoff = true;
          }
        } else destination = null;
      } else if (destination !== null) {
        direction = Math.abs(destination - p.x) < 4 ? 0 : Math.sign(destination - p.x);
      }
      for (const e of s.enemies) {
        if (!e.hp) fought.add(e.kind);
        if (e.flash > 0 && e.lastSwing === p.swing) landed.add(p.attackDir);
      }
      const threat = s.enemies.find(e => e.kind === 'lunger' && e.hp && Math.abs(e.x - p.x) < 90 &&
        Math.abs(e.y - p.y) < 35 && support && p.x > support.x + 30 && p.x < support.x + support.w - 30);
      const pinTarget = s.enemies.find(e => e.kind === 'lunger' && e.hp && Math.abs(e.y - p.y) < 8 &&
        (e.x - p.x) * p.face > 50 && (e.x - p.x) * p.face < 100);
      if (!pinHit && s.toolCharges > 0 && pinTarget && p.grounded && !p.attackTimer && !p.hurtTimer) {
        await steer(0);
        await press('f', 2);
        const shot = await read();
        assert.equal(shot.toolCharges, s.toolCharges - 1);
        assert.ok(shot.pins.length, 'F throws a projectile');
        await tick(25);
        const hit = (await read()).enemies.find(e => e.home === pinTarget.home);
        pinHit = hit.hp < pinTarget.hp;
        continue;
      }
      const overhead = s.enemies.find(e => e.kind === 'flier' && e.hp && Math.abs(e.x - p.x) < 24 &&
        p.y - e.y > 12 && p.y - e.y < 77);
      const below = s.enemies.find(e => e.hp && !p.grounded && Math.abs(e.x - p.x) < 32 &&
        e.y - p.y > 5 && e.y - p.y < 64);
      await hold('ArrowUp', !!overhead);
      await hold('ArrowDown', !!below && !overhead);
      if ((overhead || below) && !p.attackCooldown) await page.keyboard.press('j');
      if (threat) {
        const delta = threat.x - p.x;
        direction = Math.abs(delta) > 24 || delta * p.face < 0 ? Math.sign(delta) : 0;
        takeoff = p.grounded && threat.state === 'windup' && threat.timer < 0.18 && p.hp < 5;
        if (mended && !landed.has('down') && Math.abs(delta) < 30 && !p.attackCooldown) takeoff = true;
        if (!takeoff && Math.abs(delta) < 50 && !p.attackCooldown) await page.keyboard.press('j');
      }
      if (!mended && !threat && p.grounded && p.hp < 5 && p.resonance >= 3) {
        await steer(0);
        await press('q', 60);
        mended = (await read()).player.hp > p.hp;
        continue;
      }
      if (!pulsed && mended && threat && Math.abs(threat.x - p.x) < 45 && p.resonance >= 3) {
        await press('k', 3);
        const after = await read();
        pulsed = after.player.resonance < p.resonance && after.enemies.find(e => e.home === threat.home).hp < threat.hp;
      }
      if (takeoff && !jumpWait) { jumpRemaining = 26; jumpWait = true; }
      if (!p.grounded) jumpWait = false;
      await steer(direction);
      await hold('Space', jumpRemaining > 0);
      if (dashInAir && p.vy > -30 && !p.grounded && Math.abs(destination - p.x) > 28) {
        await page.keyboard.press('Shift');
        dashInAir = false;
      }
      jumpRemaining = Math.max(0, jumpRemaining - 3);
      await tick(3);
    }
    const s = await read();
    throw Error('Could not walk to ' + id + ' in ' + s.room + ': ' + JSON.stringify([s.player.x, s.player.y]));
  }

  async function interact(id) {
    await travel(id);
    await press('e');
    return advanceDialogue();
  }

  async function door(id, nextRoom) {
    await interact(id);
    assert.equal((await read()).room, nextRoom, 'walk through ' + id);
  }

  async function tone(which) {
    if (which === 'cinder') {
      await door('kilnDoor', 'kiln');
      await door('foundryDoor', 'foundry');
      assert.ok(object(await read(), 'foundryLift').locked, 'return lift is initially locked');
      await interact('cinder');
      assert.ok((await read()).tones.cinder);
      await door('foundryLift', 'ward');
    } else {
      await door('wiresDoor', 'wires');
      if ((await read()).tones.cinder) {
        assert.ok((await interact('inscription')).length, 'found the optional keeper inscription');
        assert.ok((await interact('lioTally')).length, 'picked up the brass tally');
        assert.ok((await read()).tallyFound);
        await door('wardDoor', 'ward');
        assert.ok((await interact('orris')).length, 'Orris responds to the returned tally');
        const reward = await read();
        assert.ok(reward.toolUnlocked);
        assert.equal(reward.toolCharges, 3);
        assert.equal(await page.locator('#pin-stock').innerText(), 'Pins 3/3');
        await door('wiresDoor', 'wires');
      }
      await door('loftDoor', 'loft');
      assert.ok(object(await read(), 'loftHoist').locked, 'return hoist is initially locked');
      await interact('choir');
      assert.ok((await read()).tones.choir);
      await door('loftHoist', 'ward');
    }
    console.log('Returned to Ashbell Ward with the ' + which + ' tone.');
  }

  await hold('ArrowUp', true);
  await press('j');
  assert.equal((await read()).player.attackDir, 'up');
  await hold('ArrowUp', false);
  await tick(24);
  await hold('Space', true);
  await tick(8);
  await hold('ArrowDown', true);
  await press('j');
  assert.equal((await read()).player.attackDir, 'down');
  await hold('ArrowDown', false);
  await hold('Space', false);
  await tick(45);
  assert.ok((await interact('iona')).length, 'Iona introduces the quest');
  assert.ok((await interact('orris')).length, 'Orris gives the optional wish');
  assert.ok((await read()).wishStarted && !(await read()).toolUnlocked);
  await interact('belfryDoor');
  assert.equal((await read()).room, 'ward', 'the locked belfry refuses entry');
  await tone('cinder');
  assert.ok(object(await read(), 'belfryDoor').locked, 'one tone does not open the bell gate');
  await tone('choir');
  assert.ok(climbed, 'upper choir route scrolled vertically');
  await interact('iona');
  assert.ok((await read()).belfryOpen, 'returning both tones opens the belfry');
  await door('belfryDoor', 'belfry');
  assert.ok(pinHit, 'the earned Echo Pin damaged an enemy');
  for (let i = 0; i < 3 && (await read()).toolCharges > 0; i++) await press('f', 40);
  assert.equal((await read()).toolCharges, 0, 'all remaining pins were spent');
  await tick(90);
  await press('f', 3);
  assert.equal((await read()).pins.length, 0, 'empty stock cannot throw a pin');
  assert.equal(await page.locator('#pin-stock').innerText(), 'Pins 0/3');
  await interact('rest');
  assert.ok((await read()).checkpoint, 'resting activates the checkpoint');
  assert.equal((await read()).toolCharges, 3, 'the bench fully replenishes Echo Pins');
  assert.equal(await page.locator('#pin-stock').innerText(), 'Pins 3/3');
  console.log('Returned the tally to Orris, hit a foe with an Echo Pin, emptied stock and refilled all three at the bench.');

  async function fightBoss(retaliate) {
    let jumpTicks = 0;
    for (let i = 0; i < 60 * 60; i += 3) {
      const s = await read(), p = s.player, boss = s.guardian;
      if (!boss.hp || s.mode === 'dead') {
        await steer(0); await hold('Space', false);
        return;
      }
      const delta = boss.x - p.x;
      if (boss.state === 'windup') attackStates.add(boss.attack);
      if (boss.state === 'recover') recoveries.add(boss.attack);
      await steer(Math.abs(delta) > 24 || p.face * delta < 0 ? Math.sign(delta) : 0);
      if (retaliate) {
        if (boss.state === 'windup' && boss.timer < 0.17 && p.grounded && !jumpTicks) jumpTicks = 24;
        await hold('Space', jumpTicks > 0);
        if (boss.state === 'recover' && Math.abs(delta) < 60 && !p.attackCooldown) await page.keyboard.press('j');
      }
      await tick(3);
      jumpTicks = Math.max(0, jumpTicks - 3);
    }
    throw Error('Boss encounter did not end');
  }
  await fightBoss(false);
  assert.equal((await read()).mode, 'dead');
  await click('retry');
  await tick(4);
  const spawned = await read();
  assert.equal(spawned.room, 'belfry');
  assert.ok(Math.abs(spawned.player.x - object(spawned, 'rest').x) < 20, 'retry at the bench');
  assert.equal(spawned.player.hp, 5);
  assert.ok(spawned.toolUnlocked && spawned.toolCharges === 3);
  assert.ok(spawned.tones.cinder && spawned.tones.choir && spawned.belfryOpen);
  await fightBoss(true);
  assert.equal((await read()).guardian.hp, 0);
  assert.equal(attackStates.size, 2);
  assert.deepEqual(recoveries, attackStates);
  await door('shelterDoor', 'shelter');
  await interact('finalBell');
  const ending = await read();
  assert.equal(ending.mode, 'won');
  assert.ok(await page.locator('#again').isVisible(), 'ending offers replay');
  assert.ok(fought.has('lunger'), 'defeated a regular enemy');
  assert.ok(mended && pulsed, 'earned resonance and spent it to mend and attack');
  assert.deepEqual(landed, new Set(['side', 'up', 'down']), 'all three strike directions connected');
  console.log('Landed side, upward and downward strikes. Defeated enemy types:', [...fought].join(', '));
  console.log('Both tones, checkpoint defeat/retry, both boss attacks and bell ending passed in',
    ending.time.toFixed(1), 'game seconds.');
  await click('again');
  await tick(4);
  assert.equal((await read()).room, 'ward');
  assert.ok(!(await read()).tones.cinder && !(await read()).tones.choir, 'replay clears quest progress');
  await interact('iona');
  await tone('choir');
  assert.ok(!(await read()).belfryOpen);
  await tone('cinder');
  await interact('iona');
  assert.ok((await read()).belfryOpen, 'the reverse order also unlocks the belfry');
  assert.ok(!(await read()).wishStarted && !(await read()).toolUnlocked, 'optional quest can be skipped');
  await door('belfryDoor', 'belfry');
  await interact('rest');
  await fightBoss(true);
  await door('shelterDoor', 'shelter');
  await interact('finalBell');
  assert.equal((await read()).mode, 'won', 'the ending is reachable with the optional quest untouched');
  console.log('Reverse branch order reached the ending without accepting the optional quest.');
}

playthrough().catch(error => { console.error(error); process.exitCode = 1; });
