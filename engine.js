(() => {
  'use strict';

  const TICK = 1 / 120;
  const RUN = 138;
  const GRAVITY = 875;
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const approach = (v, target, amount) => v + clamp(target - v, -amount, amount);

  function makeEnemy(kind, x, y, left, right) {
    const maxHp = kind === 'guardian' ? 10 : kind === 'flier' ? 2 : 3;
    return {
      kind,
      x,
      y,
      home: x,
      homeY: y,
      left,
      right,
      face: -1,
      hp: maxHp,
      maxHp,
      state: 'idle',
      timer: 0,
      duration: 0,
      attack: 'charge',
      attacks: 0,
      lastSwing: -1,
      flash: 0,
    };
  }

  function makePlayer(x, y) {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      hp: 5,
      face: 1,
      grounded: true,
      pose: 'idle',
      coyote: 0.1,
      jumpBuffer: 0,
      attackBuffer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashTrail: 0,
      attackTimer: 0,
      attackCooldown: 0,
      swing: 0,
      invuln: 0,
      hurtTimer: 0,
      safeX: x,
      safeY: y,
      airDash: true,
      resonance: 0,
      mendTimer: 0,
      attackDir: 'side',
    };
  }

  function enter(enemy, state, duration = 0) {
    enemy.state = state;
    enemy.timer = enemy.duration = duration;
  }

  class VesperGame {
    constructor() {
      this.start();
      this.mode = 'title';
    }

    start() {
      this.rooms = window.createVesperfallRooms(makeEnemy);
      this.guardian = this.rooms.belfry.enemies[0];
      this.tones = { cinder: false, choir: false };
      this.spokeToIona = this.loreFound = this.belfryOpen = this.shortcutUnlocked = false;
      this.wishStarted = this.tallyFound = this.toolUnlocked = false;
      this.toolCharges = this.toolCooldown = 0;
      this.pursuitX = null;
      this.checkpointX = 570;
      this.shelterX = 493;
      this.gateX = 1635;
      this.checkpointActive = this.bossActive = false;
      this.time = this.remainder = this.hitstop = 0;
      this.events = [];
      this.mode = 'playing';
      this.player = makePlayer(668, 245);
      this.enterRoom('ward', 668, 245);
    }

    enterRoom(id, x, y) {
      const next = this.rooms[id];
      if (this.room === 'belfry' && id !== 'belfry' && this.guardian.hp > 0) {
        Object.assign(this.guardian, makeEnemy('guardian', 1310, 245, 796, 1582));
      }
      this.room = id;
      this.area = next.name;
      this.roomWidth = next.width;
      this.platforms = next.platforms;
      this.enemies = next.enemies;
      this.pickups = next.pickups;
      this.objects = next.objects;
      this.lowestCameraY = Math.min(0, ...this.platforms.map((s) => s.y - 158));
      const { hp, resonance, face, swing } = this.player;
      Object.assign(this.player, makePlayer(x, y), { hp, resonance, face, swing, invuln: 0.55 });
      this.camera = clamp(x - 278, 0, Math.max(0, this.roomWidth - 640));
      this.cameraY = clamp(y - 189, this.lowestCameraY, 0);
      this.bossActive = false;
      this.dialogue = null;
      this.effects = [];
      this.waves = [];
      this.pins = [];
      this.presses = {};
      this.refreshObjects();
    }

    refreshObjects() {
      const p = this.player;
      this.nearby = null;
      for (const obj of this.objects) {
        obj.locked =
          (obj.id === 'foundryLift' && !this.tones.cinder) ||
          (obj.id === 'loftHoist' && !this.tones.choir) ||
          (this.room === 'ward' && obj.id === 'belfryDoor' && !this.belfryOpen) ||
          (obj.id === 'shelterDoor' && this.guardian.hp > 0);
        obj.lit =
          (obj.kind === 'tone' && this.tones[obj.tone]) ||
          (obj.kind === 'rest' && this.checkpointActive) ||
          (obj.kind === 'lore' && this.loreFound) ||
          (obj.kind === 'tender' && this.toolUnlocked) ||
          (obj.kind === 'tally' && this.tallyFound);
        if ((obj.kind === 'tone' || obj.kind === 'tally') && obj.lit) continue;
        if (Math.abs(p.x - obj.x) <= 36 && Math.abs(p.y - obj.y) <= 29) this.nearby = obj;
      }
      const o = this.nearby;
      this.prompt = !o
        ? ''
        : o.locked
          ? 'Inspect ' + o.label
          : {
              npc: 'Speak with ' + o.label,
              tone: 'Take the ' + o.label,
              door: 'Enter ' + o.label,
              lore: 'Read the inscription',
              rest: 'Rest at the vigil bench',
              bell: 'Ring the bell',
              tender: 'Speak with Orris',
              tally: 'Read Lio’s brass tally',
            }[o.kind];
      if (this.room === 'shelter') this.objective = 'Ring the shelter bell.';
      else if (!this.guardian.hp) this.objective = 'Enter Lantern Refuge.';
      else if (this.belfryOpen)
        this.objective = this.room === 'belfry' ? 'Silence the Hush Cantor.' : 'Enter the Still Belfry.';
      else if (!this.spokeToIona) this.objective = 'Speak with Iona in Ashbell Ward.';
      else if (this.tones.cinder && this.tones.choir) this.objective = 'Bring both tones back to Iona.';
      else if (this.tones.cinder) this.objective = 'Find the Choir Tone above Bellwire Rise.';
      else if (this.tones.choir) this.objective = 'Find the Cinder Tone in the western foundry.';
      else this.objective = 'Recover the Cinder and Choir Tones.';
    }

    say(speaker, text) {
      this.dialogue = { speaker, text };
      this.events.push('talk');
    }

    advanceDialogue() {
      if (this.dialogue) this.dialogue = null;
    }

    interact() {
      const o = this.nearby;
      if (!o || !this.player.grounded) return;
      if (o.locked) {
        const why =
          o.id === 'foundryLift'
            ? 'Its counterweight hangs still. The Cinder Tone can wake this lift.'
            : o.id === 'loftHoist'
              ? 'The hoist is silent. Its tuning fork belongs to the Choir Loft.'
              : o.id === 'shelterDoor'
                ? 'The Cantor holds the refuge in silence.'
                : 'Two sockets in the lock. Iona knows which tones belong here.';
        this.say(o.label, why);
      } else if (o.kind === 'door') {
        const dest = this.rooms[o.to].objects.find((d) => d.id === o.arrival);
        this.enterRoom(o.to, dest.x, dest.y);
        this.events.push('room');
      } else if (o.kind === 'npc') {
        this.spokeToIona = true;
        if (this.tones.cinder && this.tones.choir) {
          if (!this.belfryOpen) this.events.push('unlock');
          this.belfryOpen = true;
          this.say(
            'Iona',
            'Iona turns both tones in the lock. “The Cantor borrowed our voices to sound the fire alarm,” she writes. “The fire is over. Ring us home.”',
          );
        } else if (this.tones.cinder) {
          this.say(
            'Iona',
            'Iona touches the warm tone, then points high above the eastern rooftops. The choir still holds its breath.',
          );
        } else if (this.tones.choir) {
          this.say(
            'Iona',
            'The glass sings in Iona’s hand. She traces a westward line through the ash. One ember is missing.',
          );
        } else {
          this.say(
            'Iona',
            'The toll took our voices. Find the Cinder Tone beyond the west kilns and the Choir Tone above the eastern roofs. Bring them back to me.',
          );
        }
      } else if (o.kind === 'tender') {
        if (!this.wishStarted) this.events.push('wish');
        this.wishStarted = true;
        if (this.tallyFound && !this.toolUnlocked) {
          this.toolUnlocked = true;
          this.toolCharges = 3;
          this.events.push('toolUnlock');
          this.effect('toolUnlock', o.x, o.y - 24, 1, 0.65);
          this.say(
            'Orris',
            'Orris holds the tally to his chest. “She got them all out,” he writes. He gives you his Echo Pin case. “Three ringing pins. The vigil bench has spares.”',
          );
        } else if (this.toolUnlocked) {
          this.say(
            'Orris',
            'Orris threads the tally onto his lanyard. He folds a note for his daughter. “Lio, I kept your place.”',
          );
        } else {
          this.say(
            'Orris',
            'Orris writes in the soot. “My Lio worked the last evacuation lift. Did she reach the refuge?” He sketches her brass tally and the service landing below the bellwires.',
          );
        }
      } else if (o.kind === 'tally') {
        this.tallyFound = true;
        this.events.push('tally');
        this.say(
          'Lio’s brass tally',
          '“Kept the lift open until the last passenger boarded. Signed in safe at Lantern Refuge. Lio.” On the back: “Return to my father, Orris, Ashbell Ward.”',
        );
      } else if (o.kind === 'tone') {
        this.tones[o.tone] = true;
        this.shortcutUnlocked = true;
        this.events.push('tone', 'unlock');
        this.effect('tone', o.x, o.y - 15, 1, 0.5);
        const cinder = o.tone === 'cinder';
        this.say(
          o.label,
          cinder
            ? 'A note glows in the old casting mould. The Foundry Lift stirs beside you, ready to carry you back to Ashbell.'
            : 'A glass note trembles in the empty choir. Beside it, the Choir Hoist lowers its cage toward Ashbell Ward.',
        );
      } else if (o.kind === 'lore') {
        this.loreFound = true;
        this.say(
          'Keeper’s inscription',
          '“When the last rope burned, the Cantor bound our voices to the fire bell. Through the smoke, every family heard the way home.” The alarm still rings over cold chimneys.',
        );
      } else if (o.kind === 'rest') {
        this.rest();
        this.say(
          'Vigil bench',
          'A small wick holds through the toll. If you fall, its light will bring you back here.',
        );
      } else if (o.kind === 'bell') {
        this.mode = 'won';
        this.events.push('win');
      }
      this.refreshObjects();
    }

    rest() {
      if (!this.checkpointActive) this.events.push('checkpoint');
      this.checkpointActive = true;
      this.player.hp = 5;
      if (this.toolUnlocked) this.toolCharges = 3;
      this.effect('checkpoint', this.checkpointX, 223, 1, 0.65);
    }

    pause() {
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.presses = {};
        this.remainder = 0;
      }
    }

    resume() {
      if (this.mode === 'paused') this.mode = 'playing';
    }

    retry() {
      this.mode = 'playing';
      this.events.length = 0;
      this.remainder = this.hitstop = 0;
      this.player.hp = 5;
      this.player.resonance = 0;
      if (this.checkpointActive) {
        if (this.toolUnlocked) this.toolCharges = 3;
        if (this.guardian.hp > 0) Object.assign(this.guardian, makeEnemy('guardian', 1310, 245, 796, 1582));
        this.enterRoom('belfry', this.checkpointX, 245);
      } else this.enterRoom('ward', 668, 245);
    }

    effect(type, x, y, face, life) {
      this.effects.push({ type, x, y, face, life, maxLife: life });
    }

    step(seconds, input = {}) {
      if (this.mode !== 'playing' || !Number.isFinite(seconds) || seconds < 0) return;
      if (this.dialogue) {
        if (input.interactPressed) this.advanceDialogue();
        return;
      }
      if (input.interactPressed && this.nearby) {
        this.interact();
        return;
      }
      for (const key of [
        'jumpPressed',
        'attackPressed',
        'dashPressed',
        'mendPressed',
        'pulsePressed',
        'toolPressed',
      ]) {
        if (input[key]) this.presses[key] = true;
      }
      this.remainder += Math.min(seconds, 0.1);
      while (this.remainder + 1e-9 >= TICK && this.mode === 'playing') {
        this.remainder -= TICK;
        this.time += TICK;
        for (const fx of this.effects) fx.life -= TICK;
        this.effects = this.effects.filter((fx) => fx.life > 0);
        if (this.hitstop > 0) {
          this.hitstop -= TICK;
          continue;
        }
        this.movePlayer(input);
        this.presses = {};
        if (this.mode !== 'playing') break;
        this.updatePins();
        for (const enemy of this.enemies) {
          if (enemy.hp > 0 && Math.abs(enemy.x - this.player.x) < 530) this.updateEnemy(enemy);
        }
        if (this.mode !== 'playing') break;
        this.updateWaves();
        if (this.mode !== 'playing') break;
        this.updateJourney();
      }
    }

    movePlayer(input) {
      const p = this.player;
      for (const key of [
        'jumpBuffer',
        'attackBuffer',
        'dashTimer',
        'dashCooldown',
        'attackTimer',
        'attackCooldown',
        'invuln',
        'hurtTimer',
      ])
        p[key] = Math.max(0, p[key] - TICK);
      if (this.presses.jumpPressed) p.jumpBuffer = 0.12;
      if (this.presses.attackPressed) p.attackBuffer = 0.12;
      const axis = Number(!!input.right) - Number(!!input.left);
      this.toolCooldown = Math.max(0, this.toolCooldown - TICK);
      if (p.mendTimer > 0) {
        if (
          axis ||
          this.presses.jumpPressed ||
          this.presses.dashPressed ||
          this.presses.attackPressed ||
          this.presses.pulsePressed ||
          this.presses.toolPressed
        ) {
          p.mendTimer = 0;
        } else {
          p.mendTimer = Math.max(0, p.mendTimer - TICK);
          if (p.mendTimer === 0) {
            p.hp = Math.min(5, p.hp + 2);
            p.resonance -= 3;
            this.events.push('heal');
            this.effect('heal', p.x, p.y - 16, p.face, 0.45);
          }
        }
      }
      if (
        this.presses.mendPressed &&
        !axis &&
        !p.jumpBuffer &&
        !p.attackBuffer &&
        !this.presses.dashPressed &&
        !this.presses.pulsePressed &&
        !this.presses.toolPressed &&
        p.grounded &&
        p.hp < 5 &&
        p.resonance >= 3 &&
        !p.mendTimer &&
        !p.hurtTimer &&
        !p.attackTimer &&
        !p.dashTimer
      ) {
        p.mendTimer = 0.82;
        p.vx = 0;
        this.events.push('mend');
        this.effect('mend', p.x, p.y - 15, p.face, 0.82);
      }
      if (this.presses.pulsePressed && p.resonance >= 3 && !p.hurtTimer && !p.dashTimer && !p.mendTimer) {
        p.resonance -= 3;
        this.events.push('pulse');
        this.effect('pulse', p.x, p.y - 15, p.face, 0.33);
        for (const e of this.enemies) {
          if (e.hp && Math.hypot(e.x - p.x, e.y - 14 - (p.y - 15)) <= 88) this.damageEnemy(e, 2);
        }
      }
      if (axis && !p.dashTimer && !p.attackTimer && !p.hurtTimer) p.face = axis;
      if (
        this.presses.toolPressed &&
        this.toolCharges > 0 &&
        !this.toolCooldown &&
        !p.hurtTimer &&
        !p.dashTimer
      ) {
        this.toolCharges--;
        this.toolCooldown = 0.28;
        this.pins.push({ x: p.x + p.face * 12, y: p.y - 16, dir: p.face, life: 0.55, maxLife: 0.55 });
        this.events.push('tool');
      }
      if (this.presses.dashPressed && !p.dashCooldown && !p.hurtTimer && p.airDash) {
        p.dashTimer = 0.155;
        p.dashCooldown = 0.56;
        p.dashTrail = 0;
        p.airDash = false;
        p.attackTimer = 0;
        p.vy = 0;
        this.events.push('dash');
      }
      if (p.jumpBuffer && p.coyote > 0 && !p.dashTimer && !p.hurtTimer) {
        p.vy = -335;
        p.grounded = false;
        p.jumpBuffer = p.coyote = 0;
        this.effect('dust', p.x, p.y, -p.face, 0.18);
        this.events.push('jump');
      }
      if (p.attackBuffer && !p.attackCooldown && !p.dashTimer && !p.hurtTimer) {
        p.attackBuffer = 0;
        p.attackTimer = 0.24;
        p.attackCooldown = 0.35;
        p.attackDir = input.up ? 'up' : input.down && !p.grounded ? 'down' : 'side';
        p.swing++;
        this.events.push('swing');
        this.effect(
          'swing',
          p.x + p.face * (p.attackDir === 'up' ? 0 : 17),
          p.y + (p.attackDir === 'down' ? 6 : p.attackDir === 'up' ? -34 : -17),
          p.face,
          0.17,
        );
      }
      if (p.dashTimer) {
        p.vx = p.face * 365;
        p.vy = 0;
        p.dashTrail -= TICK;
        if (p.dashTrail <= 0) {
          this.effect('dash', p.x, p.y, p.face, 0.15);
          p.dashTrail = 0.035;
        }
      } else {
        if (!p.hurtTimer) {
          const target = axis * RUN * (p.attackTimer && p.grounded ? 0.62 : 1);
          p.vx = approach(p.vx, target, (p.grounded ? 1490 : 1070) * TICK);
        }
        const jumpGravity = p.vy < 0 && !input.jump ? 2.7 : p.vy > 0 ? 1.19 : 1;
        p.vy = Math.min(420, p.vy + GRAVITY * jumpGravity * TICK);
      }
      const oldX = p.x,
        oldY = p.y;
      p.x = clamp(p.x + p.vx * TICK, 8, this.roomWidth - 8);
      if (this.room === 'belfry' && this.guardian.hp > 0) p.x = Math.min(p.x, this.gateX - 8);
      p.y += p.vy * TICK;
      const wasGrounded = p.grounded;
      p.grounded = false;
      for (const surface of this.platforms) {
        const end = surface.x + surface.w;
        if (p.x + 5 < surface.x || p.x - 5 > end) continue;
        if (p.vy >= 0 && oldY <= surface.y + 0.1 && p.y >= surface.y) {
          p.y = surface.y;
          p.vy = 0;
          p.grounded = true;
          p.airDash = true;
          if (surface.kind === 'ground' && p.x > surface.x + 22 && p.x < end - 22) {
            p.safeX = p.x;
            p.safeY = p.y;
          }
        } else if (surface.kind === 'ground' && oldY > surface.y + 0.1) {
          if (oldX + 5 <= surface.x + 0.1) p.x = surface.x - 5.1;
          else if (oldX - 5 >= end - 0.1) p.x = end + 5.1;
        }
      }
      p.coyote = p.grounded ? 0.105 : Math.max(0, p.coyote - TICK);
      if (!wasGrounded && p.grounded) {
        this.effect('dust', p.x, p.y, p.face, 0.14);
        this.events.push('land');
      }
      if (p.y > 328) {
        this.events.push('fall');
        this.hurt(0, true);
        if (p.hp > 0) {
          p.x = p.safeX;
          p.y = p.safeY;
          p.vx = p.vy = 0;
          p.grounded = true;
          p.airDash = true;
        }
      }
      p.pose = p.hurtTimer
        ? 'hurt'
        : p.mendTimer
          ? 'mend'
          : p.dashTimer
            ? 'dash'
            : p.attackTimer
              ? 'attack'
              : !p.grounded
                ? p.vy < 0
                  ? 'rise'
                  : 'fall'
                : Math.abs(p.vx) > 8
                  ? 'run'
                  : 'idle';
    }

    hurt(dir, fall = false) {
      const p = this.player;
      if (!p.hp || (!fall && (p.invuln > 0 || p.dashTimer > 0))) return;
      p.hp--;
      p.invuln = 1.05;
      p.hurtTimer = 0.15;
      p.attackTimer = p.dashTimer = p.attackBuffer = p.mendTimer = 0;
      p.vx = 100 * dir;
      p.vy = -94;
      p.grounded = false;
      p.pose = 'hurt';
      this.events.push('hurt');
      this.effect('hurt', p.x, Math.min(260, p.y - 16), dir, 0.26);
      if (!p.hp) {
        this.mode = 'dead';
        this.events.push('death');
      }
    }

    strike(enemy) {
      const p = this.player;
      if (p.attackTimer < 0.055 || p.attackTimer > 0.191 || enemy.lastSwing === p.swing) return;
      const big = enemy.kind === 'guardian';
      const dx = (enemy.x - p.x) * p.face;
      const height = big ? 55 : enemy.kind === 'flier' ? 20 : 29;
      const top = enemy.y - height;
      let reaches = dx >= (big ? -14 : -6) && dx <= (big ? 58 : 47) && p.y - 26 <= enemy.y && p.y - 8 >= top;
      if (p.attackDir === 'up')
        reaches = Math.abs(dx) < (big ? 37 : 25) && p.y - 63 <= enemy.y && p.y - 16 >= top;
      if (p.attackDir === 'down')
        reaches = dx >= -10 && dx <= (big ? 61 : 43) && p.y - 5 <= enemy.y && p.y + 39 >= top;
      if (!reaches) return;
      enemy.lastSwing = p.swing;
      if (!this.damageEnemy(enemy, 1)) return;
      p.resonance = Math.min(6, p.resonance + 1);
      if (p.attackDir === 'down') {
        p.vy = -276;
        p.grounded = false;
        p.airDash = true;
        this.events.push('bounce');
        this.effect('bounce', p.x + p.face * 12, p.y + 4, p.face, 0.2);
      }
    }

    damageEnemy(enemy, amount, pin) {
      const p = this.player,
        big = enemy.kind === 'guardian';
      const face = pin?.dir ?? p.face;
      if (big && enemy.state !== 'recover') {
        this.effect('guard', pin?.x ?? p.x + face * 23, pin?.y ?? p.y - 18, face, 0.19);
        this.events.push('guard');
        return false;
      }
      enemy.hp = Math.max(0, enemy.hp - amount);
      enemy.flash = 0.14;
      this.hitstop = 0.035;
      this.events.push('hit');
      this.effect(pin ? 'pinHit' : 'hit', pin?.x ?? (p.x + enemy.x) / 2, pin?.y ?? p.y - 18, face, 0.24);
      if (!enemy.hp) {
        enter(enemy, 'dead');
        this.events.push('enemyDeath');
        this.effect('death', enemy.x, enemy.y - 18, p.face, 0.55);
        if (big) {
          this.bossActive = false;
          this.waves.length = 0;
        }
      } else if (!big && enemy.state !== 'lunge') {
        enemy.x = clamp(enemy.x + face * 6, enemy.left, enemy.right);
      }
      return true;
    }

    updateEnemy(e) {
      const p = this.player,
        big = e.kind === 'guardian';
      e.flash = Math.max(0, e.flash - TICK);
      this.strike(e);
      if (!e.hp) return;
      const dx = p.x - e.x;
      if (e.kind === 'flier') {
        this.updateFlier(e, dx);
        return;
      }
      if (big && !this.bossActive) {
        if (p.x < e.home - 190) return;
        this.bossActive = true;
        this.events.push('boss');
      }
      e.timer = Math.max(0, e.timer - TICK);
      if (e.state === 'windup') {
        if (!e.timer) {
          if (e.attack === 'roots') {
            enter(e, 'slam', 0.18);
            for (const dir of [-1, 1]) this.waves.push({ x: e.x + dir * 12, y: e.y, dir, life: 0.84 });
            this.effect('dust', e.x, e.y, e.face, 0.34);
          } else enter(e, 'lunge', big ? 0.37 : 0.32);
        }
      } else if (e.state === 'lunge') {
        e.x = clamp(e.x + e.face * (big ? 344 : 308) * TICK, e.left, e.right);
        if (Math.abs(p.x - e.x) < (big ? 31 : 23) && p.y > e.y - (big ? 39 : 23) && p.y - 29 < e.y) {
          this.hurt(e.face);
        }
        if (!e.timer) enter(e, 'recover', big ? 1.34 : 1.0);
      } else if (e.state === 'slam') {
        if (Math.abs(dx) < 32 && p.y > e.y - 32) this.hurt(Math.sign(dx) || e.face);
        if (!e.timer) enter(e, 'recover', 1.48);
      } else if (e.state === 'recover') {
        if (!e.timer) enter(e, 'idle');
      } else {
        const near =
          big ||
          (Math.abs(dx) < 167 && Math.abs(p.y - e.y) < 86 && p.x >= e.left - 45 && p.x <= e.right + 45);
        if (!near) {
          e.x = approach(e.x, e.home, 29 * TICK);
          enter(e, 'idle');
          return;
        }
        e.face = Math.sign(dx) || e.face;
        const roots = big && e.attacks % 2 === 1;
        if (Math.abs(dx) <= (roots ? 127 : big ? 109 : 91)) {
          e.attack = roots ? 'roots' : 'charge';
          e.attacks++;
          enter(e, 'windup', roots ? 0.96 : big ? 0.83 : 0.64);
        } else {
          enter(e, 'approach');
          e.x = clamp(e.x + e.face * (big ? 81 : 56) * TICK, e.left, e.right);
        }
      }
    }

    updateFlier(e, dx) {
      const p = this.player;
      e.timer = Math.max(0, e.timer - TICK);
      if (e.state === 'windup') {
        if (!e.timer) enter(e, 'lunge', 0.43);
      } else if (e.state === 'lunge') {
        e.x = clamp(e.x + e.diveX * TICK, e.left, e.right);
        e.y = Math.min(e.homeY + 65, e.y + e.diveY * TICK);
        if (Math.abs(p.x - e.x) < 19 && p.y - 30 < e.y && p.y > e.y - 15) this.hurt(e.face);
        if (!e.timer) enter(e, 'recover', 0.97);
      } else if (e.state === 'recover') {
        if (!e.timer) enter(e, 'rise', 0.66);
      } else if (e.state === 'rise') {
        e.y = approach(e.y, e.homeY, 120 * TICK);
        if (!e.timer) enter(e, 'idle');
      } else {
        e.y = e.homeY + 4 * Math.sin(this.time * 3 + e.home);
        if (
          Math.abs(dx) < 118 &&
          Math.abs(p.y - 15 - e.y) < 105 &&
          p.x >= e.left - 18 &&
          p.x <= e.right + 18
        ) {
          e.face = Math.sign(dx) || e.face;
          const dy = p.y - 10 - e.y,
            length = Math.max(1, Math.hypot(dx, dy));
          e.diveX = (dx / length) * 244;
          e.diveY = (dy / length) * 244;
          enter(e, 'windup', 0.61);
        } else e.x = approach(e.x, e.home, 35 * TICK);
      }
    }

    updatePins() {
      if (!this.pins.length) return;
      this.pins = this.pins.filter((pin) => {
        pin.x += pin.dir * 306 * TICK;
        pin.life -= TICK;
        if (pin.life <= 0 || pin.x < 0 || pin.x > this.roomWidth) return false;
        if (
          this.platforms.some(
            (s) => s.kind === 'ground' && pin.y >= s.y && pin.x >= s.x && pin.x <= s.x + s.w,
          )
        )
          return false;
        const foe = this.enemies.find(
          (e) =>
            e.hp &&
            Math.abs(e.x - pin.x) <= (e.kind === 'guardian' ? 21 : 12) &&
            pin.y <= e.y &&
            pin.y >= e.y - (e.kind === 'guardian' ? 55 : e.kind === 'flier' ? 20 : 29),
        );
        if (!foe) return true;
        if (this.damageEnemy(foe, 1, pin)) this.events.push('pinHit');
        return false;
      });
    }

    updateWaves() {
      const p = this.player;
      for (const wave of this.waves) {
        wave.x += wave.dir * 170 * TICK;
        wave.life -= TICK;
        if (Math.abs(p.x - wave.x) < 11 && p.y > wave.y - 15 && p.y < wave.y + 8) this.hurt(wave.dir);
      }
      this.waves = this.waves.filter((w) => w.life > 0);
    }

    updateJourney() {
      const p = this.player;
      for (const pickup of this.pickups) {
        if (
          !pickup.taken &&
          p.hp < 5 &&
          Math.abs(p.x - pickup.x) < 19 &&
          Math.abs(p.y - 15 - pickup.y) < 24
        ) {
          p.hp = Math.min(5, p.hp + 2);
          pickup.taken = true;
          this.events.push('heal');
          this.effect('heal', p.x, p.y - 18, 1, 0.42);
        }
      }
      if (this.room === 'belfry' && !this.checkpointActive && p.x >= this.checkpointX - 8) this.rest();
      this.refreshObjects();
      const target = clamp(p.x - 278, 0, Math.max(0, this.roomWidth - 640));
      this.camera += (target - this.camera) * 7 * TICK;
      const top = clamp(p.y - 189, this.lowestCameraY, 0);
      this.cameraY += (top - this.cameraY) * 8 * TICK;
    }
  }

  window.VesperGame = VesperGame;
  window.MossGame = VesperGame;
})();
