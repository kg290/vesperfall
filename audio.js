// Four locations share a pentatonic palette, with a different register, pace and instrument in each.
const places = {
  valley: { root: 50, phrase: [62, 69, null, 66, 64, null, 69, 66], beat: 0.98, sound: 'wind' },
  grove: { root: 47, phrase: [66, null, 69, 71, 64, 66, null, 62], beat: 1.14, sound: 'string' },
  workshop: { root: 54, phrase: [66, 73, null, 69, 71, null, 66, 64], beat: 0.82, sound: 'bell' },
  market: { root: 57, phrase: [69, 71, 76, null, 73, 69, null, 64], beat: 0.74, sound: 'string' },
};
const keepsakeNotes = [69, 64, 71, 74];

export function createSoundscape() {
  let context,
    master,
    timer,
    enabled = false,
    disposed = false;
  let scene = 'valley',
    beat = 0,
    generation = 0;
  const voices = new Set();

  function oscillator(frequency, at, duration, volume, type, attack) {
    const source = context.createOscillator(),
      envelope = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(frequency, at);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(envelope).connect(master);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      envelope.disconnect();
    };
    source.start(at);
    source.stop(at + duration + 0.02);
  }

  function note(midi, at, sound, length, volume) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const wind = sound === 'wind',
      bell = sound === 'bell';
    oscillator(hz, at, length, volume, wind || bell ? 'sine' : 'triangle', wind ? 0.16 : 0.015);
    oscillator(
      hz * (bell ? 2.01 : 2),
      at,
      length * (wind ? 0.87 : 0.4),
      volume * (bell ? 0.27 : 0.12),
      'sine',
      wind ? 0.19 : 0.009,
    );
  }

  function cancelBeat() {
    window.clearTimeout(timer);
    timer = undefined;
  }

  function quiet() {
    generation++;
    cancelBeat();
    for (const voice of voices) {
      voice.stop();
      voice.onended();
      voice.onended = null;
    }
    voices.clear();
  }

  function playable() {
    return enabled && !disposed && !document.hidden && context && context.state !== 'closed';
  }

  function playBeat() {
    cancelBeat();
    if (!playable() || context.state !== 'running') return;
    const place = places[scene],
      i = beat % place.phrase.length,
      at = context.currentTime + 0.025;
    const pitch = place.phrase[i];
    if (pitch !== null) note(pitch, at, place.sound, scene === 'market' ? 0.87 : 1.42, 0.065);
    if (i === 0 || i === 4) note(place.root + (i === 4 ? 7 : 0), at, 'wind', 2.15, 0.032);
    beat++;
    const spacing = place.beat * (scene === 'market' ? (i % 2 ? 0.85 : 1.15) : 1);
    timer = window.setTimeout(playBeat, spacing * 1000);
  }

  function wake() {
    if (!playable()) return;
    const ticket = ++generation;
    // Queue resume even if a just-requested suspend has not changed state yet.
    context
      .resume()
      .then(() => {
        if (ticket === generation && playable() && timer === undefined) playBeat();
      })
      .catch(() => {});
  }

  function sleep() {
    quiet();
    if (context && context.state !== 'closed') context.suspend().catch(() => {});
  }

  function travel(id) {
    if (disposed || !Object.hasOwn(places, id) || scene === id) return;
    scene = id;
    beat = 0;
    if (playable() && context.state === 'running') playBeat();
  }

  function visibility() {
    if (document.hidden) sleep();
    else if (enabled) wake();
  }
  document.addEventListener('visibilitychange', visibility);

  return {
    start(id = scene) {
      if (disposed) return false;
      if (enabled) {
        travel(id);
        return true;
      }
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      try {
        if (!context) {
          context = new Audio();
          master = context.createGain();
          master.gain.value = 0.64;
          master.connect(context.destination);
        }
      } catch {
        return false;
      }
      if (Object.hasOwn(places, id)) scene = id;
      enabled = true;
      beat = 0;
      wake();
      return true;
    },
    stop() {
      enabled = false;
      sleep();
    },
    travel,
    flute(index) {
      const pitch = [67, 71, 74][index];
      if (playable() && pitch) note(pitch, context.currentTime + 0.015, 'wind', 0.82, 0.26);
    },
    chime(index) {
      if (!playable() || !Number.isInteger(index) || index < 0 || index >= keepsakeNotes.length) return;
      note(keepsakeNotes[index], context.currentTime + 0.015, 'bell', 1.1, 0.14);
    },
    melody() {
      if (!playable()) return;
      quiet();
      const at = context.currentTime + 0.02;
      const offsets = [0, 0.48, 0.8, 1.46];
      keepsakeNotes.forEach((pitch, i) => note(pitch, at + offsets[i], 'bell', i === 3 ? 2.2 : 1.16, 0.15));
      note(50, at + offsets[3], 'wind', 2.25, 0.055);
      cancelBeat();
      timer = window.setTimeout(playBeat, 3700);
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      enabled = false;
      quiet();
      document.removeEventListener('visibilitychange', visibility);
      master?.disconnect();
      if (context && context.state !== 'closed') context.close().catch(() => {});
    },
  };
}
