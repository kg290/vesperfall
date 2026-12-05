(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const game = (window.vesperfall = window.mosswake = new window.VesperGame());
  const canvas = $('#world'),
    stage = $('#stage'),
    frame = $('#game'),
    guide = $('#guide');
  const renderer = new window.VesperRenderer(canvas),
    audio = new window.VesperAudio();
  const actions = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    Space: 'jump',
    ShiftLeft: 'dash',
    ShiftRight: 'dash',
    KeyJ: 'attack',
    KeyX: 'attack',
    KeyQ: 'mend',
    KeyK: 'pulse',
    KeyF: 'tool',
    KeyE: 'interact',
  };
  const held = new Set(),
    pressed = new Set(),
    pointers = new Map();
  const techniques = [
    [['A', 'D'], 'Move', 'The arrow keys also move Vey.'],
    [['Space'], 'Jump', 'Tap for a short hop. Hold for the highest arc.'],
    [['Shift'], 'Dash', 'Slip through an incoming hit. You have one dash in the air.'],
    [['J'], 'Slash', 'Face a target and strike. Each clean blade hit earns resonance.'],
    [['↑', 'J'], 'Upstroke', 'Hold up as you strike to catch a diving enemy. W also aims up.'],
    [
      ['↓', 'J'],
      'Dive slash',
      'In midair, aim down and strike. Contact vaults you back into the air. S also aims down.',
    ],
    [['Q'], 'Mend', 'Spend three resonance to recover two health. Take cover while the note gathers.'],
    [['K'], 'Pulse', 'Spend three resonance to send a damaging ring through nearby foes.'],
    [
      ['F'],
      'Echo Pin',
      'Help Orris in the ward to earn three ringing pins. Rest at the vigil bench to replenish them.',
    ],
    [['E'], 'Interact', 'Speak, inspect, take a tone or pass through the nearest doorway.'],
    [['M'], 'City map', 'See the districts, your location and restored lifts.'],
    [['Tab'], 'Journal', 'Read your current wish and the tones you carry.'],
    [['Esc'], 'Pause', 'Resume when you are ready.'],
  ];
  const districts = {
    ward: [
      'Ashbell Ward',
      'The bellkeepers built their homes within earshot of the great tower. Tonight, windows glow along the market street, but nobody calls from them. Iona keeps watch where the western works meet the upper galleries.',
    ],
    foundry: [
      'Cinder Foundry',
      'Follow the charcoal canal west through Kiln Walk. Somewhere beyond the hollow casting moulds, a single tone still rings true. The old freight lift once carried finished bells straight back to the ward.',
    ],
    loft: [
      'Choir Loft',
      'The choir wrote its music on hanging wire. Climb above the ward, follow the counterweights and listen for the high tone in the loft. The old hoist still hangs from its gallery.',
    ],
  };
  const nodes = {
    ward: [226, 160, 'Ashbell Ward'],
    kiln: [103, 158, 'Kiln Walk'],
    foundry: [61, 90, 'Cinder Foundry'],
    wires: [345, 133, 'Bellwire Rise'],
    loft: [399, 54, 'Choir Loft'],
    belfry: [227, 90, 'Still Belfry'],
    shelter: [227, 30, 'Lantern Refuge'],
  };
  const links = [
    ['ward', 'kiln'],
    ['kiln', 'foundry'],
    ['ward', 'wires'],
    ['wires', 'loft'],
    ['ward', 'belfry'],
    ['belfry', 'shelter'],
  ];
  const visited = new Set(['ward']);
  let lastFrame,
    mode,
    prevHp = -1,
    prevRes = -1,
    noticeUntil = 0,
    resumeAfterGuide = false,
    activePanel = '';
  const setText = (el, s) => {
    if (el.textContent !== s) el.textContent = s;
  };
  const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function mapView() {
    const lines = links
      .map(([a, b]) => {
        const [x, y] = nodes[a],
          [xx, yy] = nodes[b];
        const locked = (b === 'belfry' && !game.belfryOpen) || (b === 'shelter' && game.guardian.hp > 0);
        return (
          '<path d="M' +
          x +
          ' ' +
          y +
          ' L' +
          xx +
          ' ' +
          yy +
          '" stroke="' +
          (locked ? '#63525c' : '#a68b6d') +
          '" stroke-width="2" ' +
          (locked ? 'stroke-dasharray="4 4"' : '') +
          '/>'
        );
      })
      .join('');
    const lifts =
      (game.tones.cinder ? '<path d="M61 90 Q110 41 226 160"/>' : '') +
      (game.tones.choir ? '<path d="M399 54 Q394 200 226 160"/>' : '');
    const points = Object.entries(nodes)
      .map(([k, [x, y, name]]) => {
        const current = game.room === k,
          known = visited.has(k);
        const fill = current ? '#f5d197' : known ? '#bb956b' : '#73686d';
        return (
          '<g><circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (current ? 8 : 5) +
          '" fill="' +
          fill +
          '" stroke="#211c23" stroke-width="2"/><text x="' +
          x +
          '" y="' +
          (y + 21) +
          '" text-anchor="middle" fill="' +
          (known ? '#f5e2c9' : '#b4a7a1') +
          '" stroke="#211c23" stroke-width="3" paint-order="stroke" font-size="12">' +
          name +
          '</text></g>'
        );
      })
      .join('');
    $('#city-map').innerHTML =
      '<svg viewBox="0 0 460 201" aria-label="City routes. Kiln Walk leads west to Cinder Foundry. Bellwire Rise climbs to Choir Loft. The Still Belfry connects to Lantern Refuge." role="img"><g fill="none">' +
      lines +
      '</g><g stroke="#d0a866" stroke-width="1.5" stroke-dasharray="3 4" fill="none">' +
      lifts +
      '</g>' +
      points +
      '</svg>';
    $('#map-location').textContent =
      'You are in ' +
      game.area +
      '. ' +
      (game.tones.cinder || game.tones.choir
        ? 'Dotted gold routes are restored lifts.'
        : 'The great bell stands above the ward.');
  }
  $('#panel-technique .techniques').innerHTML = techniques
    .map(
      ([keys, title, desc]) =>
        '<div><div>' +
        keys.map((k) => '<kbd>' + k + '</kbd>').join('') +
        '</div><span><strong>' +
        title +
        '</strong> · ' +
        desc +
        '</span></div>',
    )
    .join('');
  function openPanel(name, district) {
    if (!guide.open) {
      resumeAfterGuide = game.mode === 'playing';
      if (resumeAfterGuide) {
        game.pause();
        resetInput();
        sync();
      }
    }
    activePanel = name;
    guide.querySelectorAll('[id^="panel-"]').forEach((el) => (el.hidden = el.id !== 'panel-' + name));
    $('#guide-heading').textContent = {
      map: 'City map',
      journal: 'Traveler’s journal',
      technique: 'Combat & controls',
      district: districts[district]?.[0],
    }[name];
    if (name === 'map') mapView();
    if (name === 'journal') {
      setText($('#objective'), game.objective || 'Find Iona, the bellkeeper, in Ashbell Ward.');
      for (const [tone, label] of [
        ['cinder', 'Cinder'],
        ['choir', 'Choir'],
      ]) {
        const el = $('#' + tone + '-status');
        el.textContent = (game.tones[tone] ? '◆ ' : '◇ ') + label + ' Tone';
        el.classList.toggle('obtained', game.tones[tone]);
      }
      $('#side-wish').hidden = !(game.wishStarted || game.tallyFound);
      setText(
        $('#side-wish p'),
        game.toolUnlocked
          ? 'Lio’s tally is home. Orris gave you his Echo Pins.'
          : game.tallyFound
            ? 'Bring Lio’s brass tally to Orris in Ashbell Ward.'
            : 'Look for Lio’s tally on a low maintenance platform in Bellwire Rise.',
      );
      $('#inscription').hidden = !game.loreFound;
      $('#inscription').textContent =
        'Keeper’s inscription · The warning bell once called the ward to shelter.';
    }
    if (name === 'district') {
      $('#district-art').src = 'assets/' + district + '.webp';
      $('#district-description').textContent = districts[district][1];
    }
    if (!guide.open) guide.showModal();
  }
  document.querySelectorAll('[data-panel]').forEach((b) => (b.onclick = () => openPanel(b.dataset.panel)));
  document
    .querySelectorAll('[data-district]')
    .forEach((b) => (b.onclick = () => openPanel('district', b.dataset.district)));
  $('#close-guide').onclick = () => guide.close();
  guide.onclick = (e) => {
    if (e.target === guide) {
      const r = guide.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        guide.close();
    }
  };
  guide.onclose = () => {
    activePanel = '';
    if (resumeAfterGuide) {
      game.resume();
      resetInput();
      lastFrame = undefined;
      sync();
      canvas.focus({ preventScroll: true });
    }
    resumeAfterGuide = false;
  };
  function soundUI() {
    $('#sound use').setAttribute('href', audio.enabled ? '#i-volume' : '#i-muted');
    $('#sound span').textContent = audio.enabled ? 'Sound on' : 'Sound off';
    $('#sound').setAttribute('aria-label', audio.enabled ? 'Mute sound' : 'Enable sound');
    $('#sound').setAttribute('aria-pressed', String(audio.enabled));
  }
  $('#sound').onclick = () => {
    audio.toggle();
    soundUI();
  };
  soundUI();
  function fullscreenUI() {
    const on = !!document.fullscreenElement || frame.classList.contains('expanded');
    $('#exit-fullscreen').hidden = !on;
    $('#fullscreen').setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
  }
  async function fullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (frame.classList.contains('expanded')) frame.classList.remove('expanded');
    else {
      try {
        await frame.requestFullscreen();
      } catch {
        frame.classList.add('expanded');
      }
    }
    fullscreenUI();
  }
  $('#fullscreen').onclick = $('#exit-fullscreen').onclick = fullscreen;
  document.addEventListener('fullscreenchange', fullscreenUI);
  function resetInput() {
    held.clear();
    pressed.clear();
    pointers.clear();
    document.querySelectorAll('.touch-pad .active').forEach((b) => b.classList.remove('active'));
  }
  function focusPlay() {
    resetInput();
    audio.unlock();
    lastFrame = undefined;
    noticeUntil = 0;
    $('#notice').textContent = '';
    sync();
    canvas.focus({ preventScroll: true });
  }
  $('#play').onclick = $('#again').onclick = () => {
    game.start();
    visited.clear();
    visited.add(game.room);
    focusPlay();
    audio.event('start');
  };
  $('#retry').onclick = () => {
    game.retry();
    focusPlay();
    audio.event('rest');
  };
  $('#resume').onclick = () => {
    game.resume();
    focusPlay();
  };
  function togglePause() {
    if (game.mode === 'playing') {
      game.pause();
      resetInput();
      sync();
    } else if (game.mode === 'paused') {
      game.resume();
      focusPlay();
    }
  }
  $('#pause').onclick = togglePause;
  window.addEventListener('blur', () => {
    if (game.mode === 'playing') togglePause();
    else resetInput();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === 'playing') togglePause();
  });
  function keyDown(code) {
    if (!held.has(code)) pressed.add(actions[code]);
    held.add(code);
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (guide.open) {
      if (
        !e.repeat &&
        ((e.code === 'KeyM' && activePanel === 'map') ||
          (e.code === 'Tab' && activePanel === 'journal' && !e.shiftKey && e.target === guide))
      ) {
        e.preventDefault();
        guide.close();
      }
      return;
    }
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      if (frame.classList.contains('expanded') && e.code === 'Escape') {
        frame.classList.remove('expanded');
        fullscreenUI();
      }
      togglePause();
      return;
    }
    if (game.mode !== 'playing') return;
    if (e.code === 'KeyM' || (e.code === 'Tab' && document.activeElement === canvas && !e.shiftKey)) {
      e.preventDefault();
      if (!e.repeat) openPanel(e.code === 'KeyM' ? 'map' : 'journal');
      return;
    }
    if (!actions[e.code]) return;
    if (e.code === 'Space' && e.target.closest?.('a,button')) return;
    e.preventDefault();
    keyDown(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  document.querySelectorAll('[data-key]').forEach((button) => {
    button.addEventListener('pointerdown', (e) => {
      if (game.mode !== 'playing') return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, button.dataset.key);
      keyDown(button.dataset.key);
      button.classList.add('active');
    });
    button.addEventListener('lostpointercapture', (e) => {
      const key = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (![...pointers.values()].includes(key)) {
        held.delete(key);
        button.classList.remove('active');
      }
    });
  });
  $('#interact').onclick = $('#advance').onclick = () => {
    if (game.mode === 'playing') pressed.add('interact');
    canvas.focus({ preventScroll: true });
  };
  const health = $('#health'),
    res = $('#resonance');
  health.innerHTML = Array.from(
    { length: 5 },
    () => '<svg aria-hidden="true" viewBox="0 0 20 24"><use href="#i-seal"/></svg>',
  ).join('');
  res.innerHTML = '<i></i>'.repeat(6);
  function sync() {
    if (mode !== game.mode) {
      mode = game.mode;
      stage.dataset.mode = mode;
      const playing = mode === 'playing',
        title = mode === 'title';
      $('#cover').hidden = !title;
      $('#hud').hidden = !playing;
      $('#overlay').hidden = playing || title;
      $('#touch-pad').hidden = !playing;
      $('.place').hidden = title;
      $('#resume').hidden = mode !== 'paused';
      $('#retry').hidden = mode !== 'dead';
      $('#again').hidden = mode !== 'won';
      $('#status').textContent = {
        title: 'Chapter ready',
        playing: 'Exploring',
        paused: 'Paused',
        dead: 'Fallen',
        won: 'Bell restored',
      }[mode];
      if (!playing && !title) {
        resetInput();
        $('#state-title').textContent = {
          paused: 'Journey paused',
          dead: 'A voice falls silent',
          won: 'The ward sings again',
        }[mode];
        $('#state-copy').textContent =
          mode === 'paused'
            ? game.objective
            : mode === 'won'
              ? 'Iona answers in her own voice. Beyond the refuge door, the town answers back.'
              : game.checkpointActive
                ? 'The vigil bench holds your place outside the Cantor’s hall.'
                : 'The lamps of Ashbell Ward will guide you back.';
        $('#retry').textContent = game.checkpointActive ? 'Retry from checkpoint' : 'Retry from the ward';
        ({ paused: $('#resume'), dead: $('#retry'), won: $('#again') })[mode].focus({ preventScroll: true });
      }
    }
    if (mode === 'title') return;
    const p = game.player;
    if (p.hp !== prevHp) {
      prevHp = p.hp;
      health.setAttribute('aria-label', p.hp + ' of 5 health');
      [...health.children].forEach((el, i) => el.classList.toggle('empty', i >= p.hp));
    }
    if (p.resonance !== prevRes) {
      prevRes = p.resonance;
      res.setAttribute('aria-valuenow', String(p.resonance));
      [...res.children].forEach((el, i) => el.classList.toggle('filled', i < p.resonance));
    }
    $('#pin-stock').hidden = !game.toolUnlocked;
    $('[data-key="KeyF"]').hidden = !game.toolUnlocked;
    if (game.toolUnlocked) setText($('#pin-stock'), 'Pins ' + game.toolCharges + '/3');
    if (mode === 'playing') setText($('#status'), game.objective);
    setText($('#place-name'), game.area);
    setText($('#time'), clock(game.time));
    $('#boss-hud').hidden = !game.bossActive;
    if (game.bossActive) $('#boss-health').value = game.guardian.hp / game.guardian.maxHp;
    $('#interact').hidden = !!game.dialogue || !game.prompt;
    if (game.prompt) setText($('#interact span'), game.prompt);
    $('#dialogue').hidden = !game.dialogue;
    if (game.dialogue) {
      setText($('#speaker'), game.dialogue.speaker);
      setText($('#speech'), game.dialogue.text);
    }
  }
  const notices = {
    heal: 'Health restored',
    checkpoint: 'Vigil bench lit',
    mend: 'Gathering resonance',
    wish: 'Request entered in your journal',
    tally: 'Lio’s tally recovered',
    toolUnlock: 'Echo Pin acquired · F to throw',
  };
  function update(now) {
    const dt = lastFrame === undefined ? 0 : Math.max(0, (now - lastFrame) / 1000);
    lastFrame = now;
    if (game.mode === 'playing') {
      const input = {};
      for (const key of held) input[actions[key]] = true;
      for (const action of pressed) input[action + 'Pressed'] = true;
      pressed.clear();
      if (!game.dialogue) {
        const p = game.player;
        let hint = '';
        if (input.mendPressed && p.hp >= 5) hint = 'Health is full';
        else if ((input.mendPressed || input.pulsePressed) && p.resonance < 3)
          hint = 'Strike an enemy to build 3 resonance';
        else if (input.toolPressed && game.toolUnlocked && !game.toolCharges)
          hint = 'Restore Echo Pins at the vigil bench';
        if (hint) {
          setText($('#notice'), hint);
          noticeUntil = game.time + 1.6;
        }
      }
      game.step(dt, input);
      for (const ev of game.events.splice(0)) {
        audio.event(ev);
        let message = notices[ev];
        if (ev === 'room') {
          visited.add(game.room);
          message = game.area;
        }
        if (ev === 'tone')
          message = game.room === 'foundry' ? 'Cinder Tone recovered' : 'Choir Tone recovered';
        if (ev === 'unlock' && game.belfryOpen) message = 'Still Belfry unsealed';
        if (message) {
          $('#notice').textContent = message;
          noticeUntil = game.time + 2;
        }
      }
      if (noticeUntil && game.time > noticeUntil) {
        $('#notice').textContent = '';
        noticeUntil = 0;
      }
      renderer.draw(game, game.time);
      audio.music(game);
      sync();
    }
    requestAnimationFrame(update);
  }
  sync();
  requestAnimationFrame(update);
})();
