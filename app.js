import { freshQuest, sites, destinations, objective } from './quest.js';
import { createSoundscape } from './audio.js';
import { openAdventure } from './adventure.js';

const $ = (selector) => document.querySelector(selector);
const game = $('#game'),
  panel = $('#panel'),
  content = $('#content'),
  canvas = $('#world');
const icon = (id) => '<svg aria-hidden="true"><use href="#icon-' + id + '"/></svg>';
const progress = freshQuest(),
  saveKey = 'merevale-adventure-v1';
let saved = false;
try {
  const data = JSON.parse(localStorage.getItem(saveKey));
  if (data?.keeper === true) {
    progress.keeper = saved = true;
    progress.mill = data.mill === true;
    progress.shrine = data.shrine === true;
    progress.finished = progress.mill && progress.shrine && data.finished === true;
  }
} catch {
  /* A new adventure also works without browser storage. */
}
const audio = createSoundscape();
let world,
  started = false,
  requestedStart = false,
  failed = false,
  enabledSound = false,
  soundDecided = false,
  hearts = 4;
let reducedDetail = new URLSearchParams(location.search).get('quality') === 'low';
let frame = { position: { x: 0, y: 0, z: 18 }, heading: 0, stamina: 1, near: null, place: 'Merevale Field' };
let toastTimer,
  lastPlace = '',
  positionOfValve = 0,
  played = [],
  shrineActive = false;
const pitches = ['Low', 'Middle', 'High'],
  windPhrase = [0, 2, 1],
  valveDirections = ['West', 'North', 'East'];
const keycap = (value) => '<kbd>' + value + '</kbd>';
const primary = (id, label) => '<button class="primary" id="' + id + '">' + label + '</button>';
const body = (value) => '<p class="body">' + value + '</p>';

function paintHearts() {
  const el = $('#hearts');
  el.innerHTML = Array.from(
    { length: 4 },
    (_, i) =>
      '<svg aria-hidden="true" class="' + (i < hearts ? '' : 'lost') + '"><use href="#icon-heart"/></svg>',
  ).join('');
  el.setAttribute('aria-label', hearts + ' of 4 hearts');
}
function notify(text) {
  $('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    $('#toast').textContent = '';
  }, 3000);
}
function mapPoint(p) {
  const clamp = (n) => Math.max(6, Math.min(94, n));
  // The illustrated banks widen through the center and compress the distant hills.
  const lateral =
    Math.sign(p.x) * (Math.min(28, Math.abs(p.x)) * 1.14 + Math.max(0, Math.abs(p.x) - 28) * 0.38);
  return 'left:' + clamp(49 + lateral) + '%;top:' + clamp(68 + p.z * 0.83) + '%';
}
function mapPins() {
  $('#mini-pins').innerHTML = destinations(progress)
    .map((id) => '<i class="site-pin" style="' + mapPoint(sites[id]) + '"></i>')
    .join('');
  $('#goal span').textContent = objective(progress);
}
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(progress));
  } catch {
    /* Session progress stays in memory. */
  }
  mapPins();
}
function active() {
  world?.setActive(started && !panel.open && !document.hidden);
}
function heading(type, title, html, view = 'menu') {
  panel.dataset.view = view;
  content.innerHTML = '<p class="eyebrow">' + type + '</p><h2 id="panel-title">' + title + '</h2>' + html;
  if (!panel.open) panel.showModal();
  active();
  (content.querySelector('button') || $('#close')).focus({ preventScroll: true });
}
function closePanel() {
  if (!panel.open) return;
  world?.focusSite(null);
  delete panel.dataset.site;
  if (panel.dataset.view === 'ending') {
    world.showArrival(false);
    game.classList.remove('arrival');
  }
  panel.close();
  active();
  if (started) canvas.focus({ preventScroll: true });
}
panel.addEventListener('cancel', (event) => {
  event.preventDefault();
  closePanel();
});
$('#close').onclick = closePanel;
function on(id, handler) {
  document.getElementById(id).onclick = handler;
}

function help() {
  const rows = [
    ['Walk', 'W A S D / arrows'],
    ['Sprint', 'Hold Shift'],
    ['Look around', 'Drag or Q / Z'],
    ['Camera distance', 'Scroll'],
    ['Recenter camera', 'R'],
    ['Jump / roll', 'X / Space'],
    ['Talk or use', 'E'],
    ['Ocarina / map', 'O / M'],
    ['Pause', 'Esc'],
  ];
  heading(
    'Traveler’s guide',
    'Controls',
    '<dl class="keylist">' +
      rows.map(([name, keys]) => '<div><dt>' + name + '</dt><dd>' + keys + '</dd></div>').join('') +
      '</dl>' +
      body(
        'On touchscreens, drag the left stick to move. Drag the scenery to look around and tap a nearby action to use it.',
      ),
  );
}
function map() {
  const pending = destinations(progress);
  const landmarks = {
    ...sites,
    ridge: { x: -46, z: -34, title: 'Ashfall Ridge' },
    market: { x: 38, z: -34, title: 'Ochre Market' },
    ranch: { x: 40, z: 15, title: 'Sunmead Ranch' },
  };
  const labels = Object.entries(landmarks)
    .map(
      ([id, p]) =>
        '<span class="map-label ' +
        (pending.includes(id) ? 'active' : '') +
        '" style="' +
        mapPoint(p) +
        '">' +
        p.title +
        '</span>',
    )
    .join('');
  heading(
    'Field map',
    'The Merevale Valley',
    '<div class="map-sheet">' +
      labels +
      '<i class="player-pin" style="' +
      mapPoint(frame.position) +
      ';--bearing:' +
      frame.heading +
      'rad"></i></div>' +
      body(objective(progress)),
    'map',
  );
}
function musicPlace() {
  return (
    { 'Whispering Grove': 'grove', Millbrook: 'workshop', 'Ochre Market': 'market', 'Ashfall Ridge': 'market' }[
      frame.place
    ] || 'valley'
  );
}
function sound(toggle = true) {
  if (toggle) {
    if (enabledSound) {
      audio.stop();
      enabledSound = false;
    } else enabledSound = audio.start(musicPlace());
  }
  const b = $('#sound'),
    label = enabledSound ? 'Mute sound' : 'Turn sound on';
  b.innerHTML = icon(enabledSound ? 'sound' : 'mute');
  b.setAttribute('aria-label', label);
  b.title = label;
  b.setAttribute('aria-pressed', String(enabledSound));
}
function pause() {
  if (!started) return;
  heading(
    'Adventure menu',
    'Paused',
    body(objective(progress)) +
      '<div class="menu-buttons">' +
      primary('resume', 'Resume adventure') +
      '<button class="secondary" id="show-map">World map</button><button class="secondary" id="show-help">Controls</button><button class="secondary" id="detail">Graphics · ' +
      (reducedDetail ? 'Low' : 'Full') +
      '</button><button class="secondary" id="new-game">Start over</button></div>',
  );
  on('resume', closePanel);
  on('show-map', map);
  on('show-help', help);
  on('detail', () => {
    reducedDetail = !reducedDetail;
    world.quality(reducedDetail ? 'low' : 'auto');
    $('#detail').textContent = 'Graphics · ' + (reducedDetail ? 'Low' : 'Full');
  });
  on('new-game', () => {
    heading(
      'New adventure',
      'Begin again?',
      body('Your two echoes and the ferry will return to their starting places.') +
        primary('reset', 'Begin again') +
        ' <button class="secondary" id="back">Keep exploring</button>',
    );
    on('reset', restart);
    on('back', closePanel);
  });
}
function restart() {
  Object.assign(progress, freshQuest());
  save();
  world.reset();
  hearts = 4;
  paintHearts();
  lastPlace = '';
  closePanel();
  notify('A new morning in Merevale.');
}
function updateFrame(state) {
  frame = state;
  const pin = $('#mini-player');
  pin.style.cssText = mapPoint(state.position) + ';--bearing:' + state.heading + 'rad';
  pin.dataset.x = state.position.x.toFixed(2);
  pin.dataset.z = state.position.z.toFixed(2);
  pin.dataset.y = state.position.y.toFixed(2);
  $('#stamina').style.transform = 'scaleX(' + state.stamina + ')';
  $('.energy').setAttribute('aria-valuenow', Math.round(state.stamina * 100));
  $('#prompt-area').hidden = !started || !state.near;
  $('#interact').dataset.site = state.near || '';
  if (state.near) $('#interact span').textContent = sites[state.near].action + ' · ' + sites[state.near].title;
  if (started && state.place !== lastPlace) {
    lastPlace = state.place;
    $('#map-name').textContent = lastPlace;
    $('#location span').textContent = lastPlace;
    const tag = $('#location');
    tag.hidden = false;
    tag.getAnimations().forEach((a) => {
      a.cancel();
      a.play();
    });
    audio.travel(musicPlace());
  }
}
function heat() {
  if (!started || panel.open) return;
  --hearts;
  if (!hearts) {
    world.hero.respawn({ x: 0, z: 18 });
    hearts = 4;
    notify('Your fairy carried you back to the meadow.');
  } else notify('Hot rock! Step away from the molten spring.');
  paintHearts();
}
function begin() {
  if (!soundDecided) {
    soundDecided = true;
    sound();
  }
  if (!world) {
    if (failed) {
      location.reload();
      return;
    }
    requestedStart = true;
    $('#loading').textContent = 'Preparing your traveler…';
    return;
  }
  started = true;
  game.dataset.mode = 'play';
  $('#intro').hidden = true;
  $('#goal').hidden = false;
  $('#pause').hidden = false;
  $('#touchpad').hidden = !matchMedia('(pointer: coarse)').matches;
  canvas.focus();
  active();
  updateFrame(frame);
  mapPins();
}
function keeper() {
  if (progress.keeper) {
    heading(
      'Ferry keeper',
      'Orin',
      body(
        progress.finished
          ? '“Look to the river. There’s the sail, safe home at last.”'
          : progress.mill && progress.shrine
            ? '“Both voices! Take the bridge to the bell at the northern gate.”'
            : '“By the wheel, follow the east channel. In the grove, listen for the order of the three notes.”',
      ) + primary('next', 'Farewell'),
      'talk',
    );
    on('next', closePanel);
    return;
  }
  heading(
    'Ferry keeper',
    'Orin',
    body(
      '“See the white bank of mist? My daughter steers the last ferry through it by the sound of the north bell. This morning its bronze made no sound.”',
    ) + primary('next', 'Listen'),
    'talk',
  );
  on('next', () => {
    heading(
      'Ferry keeper',
      'Orin',
      body(
        '“The valley gave that bell two voices. Let water through the mill east of here. West, beyond the trees, play the tune on the old stones. When both answer, ring the bell across the bridge.”',
      ) + primary('next', 'I’ll bring her home'),
      'talk',
    );
    on('next', () => {
      progress.keeper = true;
      save();
      closePanel();
      notify('Two echoes to find. The fairy knows the way.');
    });
  });
}
function simpleMessage(type, title, line) {
  heading(type, title, body(line) + primary('next', 'Return'), 'talk');
  on('next', closePanel);
}
function claim(id) {
  progress[id] = true;
  save();
  audio.chime(id === 'mill' ? 1 : 2);
  const isWater = id === 'mill';
  heading(
    isWater ? 'Water echo' : 'Wind echo',
    isWater ? 'The wheel sings' : 'The grove answers',
    body(
      isWater
        ? 'Water spills into the east channel. The old wheel turns and sends a deep note upstream.'
        : 'The stones answer in harmony. A thread of birdsong lifts from the leaves toward the north bell.',
    ) +
      body(objective(progress)) +
      primary('next', 'Continue'),
    'talk',
  );
  on('next', closePanel);
}
function mill() {
  if (!progress.keeper || progress.mill) {
    simpleMessage(
      'Millbrook',
      'The Old Watermill',
      progress.mill
        ? 'The waterwheel keeps time with the river.'
        : 'A keeper’s seal holds the sluice. Someone beside the south road may know why.',
    );
    return;
  }
  positionOfValve = 0;
  heading(
    'Water echo',
    'The mill sluice',
    body(
      'Two channels are dry. A wet line on the stone leads east, toward the wheel. Turn the brass pointer to feed that channel.',
    ) +
      '<div class="valve" aria-hidden="true"></div><div class="row"><button class="secondary" id="mill-left">Turn left</button><output id="reading"></output><button class="secondary" id="mill-right">Turn right</button></div>' +
      primary('mill-release', 'Open sluice') +
      '<p class="statusline" id="feedback" aria-live="polite"></p>',
  );
  function turn(step) {
    positionOfValve = (positionOfValve + step + 3) % 3;
    $('#reading').textContent = valveDirections[positionOfValve];
    $('.valve').style.setProperty('--turn', (positionOfValve - 1) * 90 + 'deg');
  }
  turn(0);
  on('mill-left', () => turn(-1));
  on('mill-right', () => turn(1));
  on('mill-release', () => {
    if (positionOfValve === 2) claim('mill');
    else $('#feedback').textContent = 'The water runs past the idle wheel. Try the east channel.';
  });
}
function ocarina(atShrine = false) {
  played = [];
  shrineActive = Boolean(atShrine && progress.keeper && !progress.shrine);
  if (shrineActive) {
    world.focusSite('shrine');
    panel.dataset.site = 'shrine';
  }
  const tones = pitches
    .map((n, i) => '<button class="tone" data-note="' + i + '">' + n + keycap(i + 1) + '</button>')
    .join('');
  const text = shrineActive
    ? 'The lowest stone is carved with a root, the highest with a bird, the middle with a branch. A line of silver joins them in that order.'
    : 'Blow across the mouthpiece. Each fingering carries a different distance in the valley.';
  heading(
    shrineActive ? 'Wind echo' : 'Traveling instrument',
    shrineActive ? 'The singing stones' : 'Clay ocarina',
    body(text) +
      (shrineActive ? '<div class="sequence">Root → Bird → Branch</div>' : '') +
      '<div class="note-row">' +
      tones +
      '</div><p class="statusline" id="feedback" aria-live="polite"></p>',
    'instrument',
  );
  content.querySelectorAll('[data-note]').forEach(
    (b) =>
      (b.onclick = () => {
        const n = Number(b.dataset.note);
        if (!soundDecided) {
          soundDecided = true;
          sound();
        }
        audio.flute(n);
        if (shrineActive) world.soundStone(n);
        b.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 250 });
        if (!shrineActive) {
          $('#feedback').textContent = pitches[n];
          return;
        }
        played.push(n);
        if (n !== windPhrase[played.length - 1]) {
          played = [];
          $('#feedback').textContent = 'The echo fades. Begin again with the lowest stone.';
          return;
        }
        if (played.length === 3) {
          shrineActive = false;
          claim('shrine');
          return;
        }
        $('#feedback').textContent = played.map((i) => pitches[i]).join(' · ');
      }),
  );
}
function interact() {
  if (!started || panel.open || !frame.near) return;
  world.focusSite(frame.near);
  panel.dataset.site = frame.near;
  switch (frame.near) {
    case 'keeper':
      keeper();
      break;
    case 'mill':
      mill();
      break;
    case 'shrine':
      if (!progress.keeper || progress.shrine)
        simpleMessage(
          'Whispering Grove',
          'The singing stones',
          progress.shrine
            ? 'A thread of music still trembles in the canopy.'
            : 'Three worn stones surround an empty carving of a bell. Ask the keeper about it.',
        );
      else ocarina(true);
      break;
    case 'bell':
      if (!progress.mill || !progress.shrine) {
        simpleMessage(
          'North Belfry',
          'The silent bell',
          'You pull the rope. The clapper meets the bronze with a dull thud. ' + objective(progress),
        );
        return;
      }
      if (!progress.finished) {
        progress.finished = true;
        save();
        audio.melody();
      }
      world.showArrival(true);
      game.classList.add('arrival');
      heading(
        'Journey complete',
        'The ferry comes home',
        body(
          'Two notes carry across the water. A white sail rounds the bend. There, tied to the mast, is Orin’s red scarf. His daughter has found her way home.',
        ) +
          '<button class="primary" data-action="explore">Explore the valley</button> <button class="secondary" id="again">Play again</button>',
        'ending',
      );
      $('[data-action=explore]').onclick = closePanel;
      on('again', restart);
      break;
  }
}

on('start', begin);
on('controls', help);
on('minimap', map);
on('goal', map);
on('interact', interact);
on('pause', pause);
on('instrument', () => ocarina(started && frame.near === 'shrine'));
on('sound', () => {
  soundDecided = true;
  sound();
  if (started) canvas.focus({ preventScroll: true });
});
on('fullscreen', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notify('Fullscreen is unavailable in this window.');
  }
  if (started) canvas.focus({ preventScroll: true });
});
on('jump', () => world?.hero.jump());
on('roll', () => world?.hero.roll());
const stick = $('#stick');
let stickPointer = null;
function moveStick(event) {
  const r = stick.getBoundingClientRect(),
    dx = (event.clientX - r.left - r.width / 2) / (r.width / 2),
    dy = (event.clientY - r.top - r.height / 2) / (r.height / 2),
    len = Math.max(1, Math.hypot(dx, dy));
  world?.hero.setStick(dx / len, dy / len);
  stick.firstElementChild.style.transform = 'translate(' + (dx / len) * 22 + 'px,' + (dy / len) * 22 + 'px)';
}
stick.onpointerdown = (e) => {
  if (stickPointer !== null) return;
  stickPointer = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  moveStick(e);
};
stick.onpointermove = (e) => {
  if (e.pointerId === stickPointer) moveStick(e);
};
stick.onlostpointercapture = () => {
  stickPointer = null;
  world?.hero.setStick(0, 0);
  stick.firstElementChild.style.transform = '';
};
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (panel.open) {
    if (panel.dataset.view === 'instrument' && ['1', '2', '3'].includes(e.key)) {
      e.preventDefault();
      content.querySelector('[data-note="' + (Number(e.key) - 1) + '"]')?.click();
    }
    return;
  }
  if (!started) return;
  const action = {
    KeyE: interact,
    KeyM: map,
    KeyO: () => ocarina(frame.near === 'shrine'),
    Escape: pause,
    KeyR: () => world.hero.recenter(),
  }[e.code];
  if (action) {
    e.preventDefault();
    action();
  }
});
document.addEventListener('visibilitychange', active);
if (saved) $('#start span').textContent = progress.finished ? 'Revisit the valley' : 'Continue adventure';
sound(false);
paintHearts();
mapPins();
openAdventure(canvas, progress, updateFrame, heat)
  .then((result) => {
    world = result;
    if (reducedDetail) world.quality('low');
    game.classList.add('ready');
    $('#loading').textContent = '';
    if (requestedStart) begin();
  })
  .catch((error) => {
    failed = true;
    $('#loading').textContent = 'The 3D world could not open. Check that WebGL is enabled, then retry.';
    $('#start span').textContent = 'Retry loading';
    console.error(error);
  });
