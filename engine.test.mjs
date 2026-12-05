import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('./rooms.js');
await import('./engine.js');
assert.equal(window.VesperGame, window.MossGame);

const frame = 1 / 60;
function tick(game, input = {}) {
  game.step(frame, input);
}

// Isolate two casts so the control and the interruption receive the same starting charge.
function checkResonance() {
  const game = new MossGame();
  game.start();
  game.enterRoom('kiln', 1898, 240);
  const p = game.player;
  p.hp = 3;
  p.resonance = 6;
  tick(game, { mendPressed: true });
  assert.ok(p.mendTimer > 0);
  for (let i = 0; i < 55; i++) tick(game);
  assert.equal(p.hp, 2, 'the lunge should interrupt Mend before it finishes');
  assert.equal(p.mendTimer, 0);
  assert.equal(p.resonance, 6, 'an interrupted Mend preserves the charge');
  game.enterRoom('ward', 650, 245);
  tick(game, { mendPressed: true });
  for (let i = 0; i < 54; i++) tick(game);
  assert.equal(p.hp, 4);
  assert.equal(p.resonance, 3);
  const foe = game.rooms.kiln.enemies[0];
  game.enterRoom('kiln', foe.x - 30, foe.y);
  tick(game, { pulsePressed: true });
  assert.equal(foe.hp, 1, 'Pulse should deal two damage');
  assert.equal(p.resonance, 0, 'offense and healing spend the same meter');
  tick(game, { pulsePressed: true });
  assert.equal(foe.hp, 1);
}
checkResonance();

function checkEchoPins() {
  const g = new MossGame();
  g.start();
  function interactAt(room, id) {
    const o = g.rooms[room].objects.find((o) => o.id === id);
    g.enterRoom(room, o.x, o.y);
    tick(g, { interactPressed: true });
    assert.ok(g.dialogue);
    tick(g, { interactPressed: true });
  }
  function fire() {
    tick(g, { toolPressed: true });
    for (let i = 0; i < 42; i++) tick(g);
  }
  fire();
  assert.equal(g.events.includes('tool'), false);
  interactAt('wires', 'lioTally');
  assert.ok(g.tallyFound && !g.wishStarted);
  assert.notEqual(g.nearby?.id, 'lioTally');
  interactAt('ward', 'orris');
  assert.ok(g.wishStarted && g.toolUnlocked);
  assert.equal(g.toolCharges, 3);
  const foe = g.rooms.kiln.enemies[0];
  g.enterRoom('kiln', foe.x - 76, foe.y);
  fire();
  assert.equal(foe.hp, 2, 'a pin should hit its target once without melee');
  assert.equal(g.pins.length, 0);
  interactAt('ward', 'orris');
  assert.equal(g.toolCharges, 2, 'repeating the reward conversation cannot refill stock');
  fire();
  fire();
  fire();
  assert.equal(g.toolCharges, 0);
  assert.equal(g.events.filter((e) => e === 'tool').length, 3);
  assert.equal(g.events.filter((e) => e === 'pinHit').length, 1);
  assert.equal(g.events.filter((e) => e === 'toolUnlock').length, 1);
  interactAt('belfry', 'rest');
  assert.equal(g.toolCharges, 3);
  fire();
  assert.equal(g.toolCharges, 2);
  g.retry();
  assert.equal(g.toolCharges, 3);
  assert.ok(g.tallyFound && g.toolUnlocked);
}
checkEchoPins();

function walksBothOrders(order) {
  const g = new MossGame(),
    events = new Set(),
    bossAttacks = new Set(),
    directions = new Set();
  assert.equal(g.mode, 'title');
  g.start();
  assert.equal(g.prompt, 'Speak with Iona');
  g.pause();
  const paused = g.time;
  tick(g, { right: true });
  assert.equal(g.time, paused);
  g.resume();

  function frameInput(input) {
    tick(g, input);
    for (const event of g.events.splice(0)) {
      events.add(event);
      if (event === 'hit') directions.add(g.player.attackDir);
    }
    if (g.guardian.state === 'windup') bossAttacks.add(g.guardian.attack);
  }

  function walk(x, y, combat = true) {
    for (let t = 0; t < 2500; t++) {
      const p = g.player;
      if (g.mode !== 'playing') throw Error('Fell in ' + g.room + ' at ' + Math.round(p.x));
      if (Math.abs(p.x - x) < 5 && Math.abs(p.y - y) < 2 && p.grounded) return;
      let dx = x - p.x,
        jump = false,
        attack = false,
        up = false,
        down = false;
      let direction = Math.abs(dx) > 3 ? Math.sign(dx) : 0;
      const foe =
        combat &&
        g.enemies.find(
          (e) =>
            e.hp &&
            (e.kind !== 'guardian' || g.bossActive) &&
            Math.abs(e.x - p.x) < 120 &&
            (e.kind === 'flier'
              ? p.y - e.y > -10 && p.y - e.y < 90
              : Math.abs(e.y - p.y) < 9 || (e.kind === 'guardian' && g.bossActive)),
        );
      if (foe) {
        dx = foe.x - p.x;
        const above = p.y - foe.y;
        up = above > 16;
        down = above < -24;
        direction = Math.abs(dx) > (up ? 12 : 30) || p.face * dx < 0 ? Math.sign(dx) : 0;
        const avoid = foe.state === 'windup' && foe.timer < 0.16;
        jump = p.grounded && (avoid || (up && above > 55 && Math.abs(dx) < 23));
        attack = !p.attackCooldown && Math.abs(dx) < (up ? 23 : 45);
      } else if (p.grounded) {
        const support = g.platforms.find((s) => s.y === p.y && p.x + 5 >= s.x && p.x - 5 <= s.x + s.w);
        const ledge = g.platforms.find((s) => s.y === y && x >= s.x && x <= s.x + s.w);
        const underLedge = y < p.y - 5 && ledge && p.x > ledge.x + 3 && p.x < ledge.x + ledge.w - 3;
        const edge = support && (direction > 0 ? support.x + support.w - p.x : p.x - support.x);
        jump = underLedge || !!(support && direction && edge < 8 && support.kind === 'ground');
      }
      const mend = !foe && !p.mendTimer && p.grounded && p.hp <= 3 && p.resonance >= 3;
      if (mend || p.mendTimer) direction = 0;
      frameInput({
        left: direction < 0,
        right: direction > 0,
        up,
        down,
        jump: jump || p.vy < 0,
        jumpPressed: jump && !p.mendTimer,
        attackPressed: attack,
        mendPressed: mend,
      });
    }
    const p = g.player;
    throw Error(
      'Stalled in ' +
        g.room +
        ' at ' +
        [p.x, p.y].map(Math.round) +
        ' seeking ' +
        [x, y] +
        ' enemies ' +
        JSON.stringify(
          g.enemies
            .filter((e) => e.hp && Math.abs(e.x - p.x) < 140)
            .map((e) => [e.kind, e.x, e.y, e.hp, e.state]),
        ),
    );
  }

  function use(id, expected) {
    const obj = g.objects.find((o) => o.id === id);
    assert.ok(obj, id + ' should exist in ' + g.room);
    walk(obj.x, obj.y);
    assert.equal(g.nearby?.id, id);
    frameInput({ interactPressed: true });
    if (g.dialogue) {
      assert.ok(g.dialogue.text);
      const paused = g.time;
      tick(g, { right: true });
      assert.equal(g.time, paused, 'conversations freeze combat');
      frameInput({ interactPressed: true });
    }
    if (expected) assert.equal(g.room, expected);
  }

  use('iona');
  assert.ok(g.spokeToIona);
  if (order === 'choir') {
    use('orris');
    assert.ok(g.wishStarted && !g.tallyFound);
  }
  use('belfryDoor', 'ward');
  assert.equal(g.belfryOpen, false);
  use('foundryLift', 'ward');
  function cinder() {
    use('kilnDoor', 'kiln');
    use('foundryDoor', 'foundry');
    use('cinder');
    assert.ok(g.tones.cinder);
    use('foundryLift', 'ward');
  }
  function choir() {
    const ascend = () => {
      for (const p of g.platforms.filter((p) => p.kind === 'branch' && !p.optional)) walk(p.x + 26, p.y);
    };
    ascend();
    use('wiresDoor', 'wires');
    use('inscription');
    assert.ok(g.loreFound);
    if (order === 'choir') use('lioTally');
    ascend();
    use('loftDoor', 'loft');
    for (const p of g.platforms.filter((p) => p.kind === 'branch' && p.x >= 1740)) walk(p.x + 26, p.y);
    use('choir');
    assert.ok(g.tones.choir);
    use('loftHoist', 'ward');
  }
  if (order === 'cinder') {
    cinder();
    choir();
  } else {
    choir();
    cinder();
  }
  if (order === 'choir') {
    use('orris');
    assert.equal(g.toolCharges, 3);
  } else assert.ok(!g.wishStarted && !g.tallyFound && !g.toolUnlocked);
  use('belfryDoor', 'ward');
  use('iona');
  assert.ok(g.belfryOpen);
  use('belfryDoor', 'belfry');
  use('rest');
  assert.ok(g.checkpointActive);
  for (let i = 0; g.mode !== 'dead' && i < 4000; i++) frameInput({ right: !g.bossActive });
  assert.equal(g.mode, 'dead');
  g.retry();
  assert.equal(g.room, 'belfry');
  assert.equal(g.player.x, g.checkpointX);
  assert.equal(g.player.hp, 5);
  assert.equal(g.guardian.hp, g.guardian.maxHp);
  use('shelterDoor', 'shelter');
  use('finalBell');
  assert.equal(g.mode, 'won');
  assert.ok(g.guardian.hp === 0);
  assert.deepEqual(bossAttacks, new Set(['charge', 'roots']));
  for (const event of ['hurt', 'hit', 'tone', 'room', 'unlock', 'checkpoint', 'death', 'win'])
    assert.ok(events.has(event), event);
  assert.deepEqual(directions, new Set(['up', 'side', 'down']));
  assert.ok(events.has('bounce'), 'the downward slash should rebound off an enemy');
  return Math.round(g.time);
}

for (const first of ['cinder', 'choir']) {
  console.log(
    first +
      ' first: both tones, inscription, lifts, Iona, checkpoint retry and ending in ' +
      walksBothOrders(first) +
      ' seconds of active play.',
  );
}
