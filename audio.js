(() => {
  'use strict';
  const phrases = {
    ward: [293.66, 440, 392, 349.23, 329.63, 0, 293.66, 0],
    kiln: [146.83, 0, 220, 155.56, 0, 196, 0, 174.61],
    foundry: [130.81, 196, 0, 207.65, 146.83, 0, 155.56, 0],
    wires: [392, 0, 523.25, 440, 0, 349.23, 0, 293.66],
    loft: [523.25, 0, 493.88, 392, 440, 349.23, 0, 0],
    belfry: [146.83, 155.56, 220, 0, 146.83, 233.08, 0, 196],
    shelter: [349.23, 440, 523.25, 587.33, 523.25, 440, 349.23, 0],
  };
  const accents = {
    jump: [280, 400, 0.085],
    dash: [660, 92, 0.12],
    swing: [460, 90, 0.08],
    hit: [215, 49, 0.13],
    guard: [655, 255, 0.15],
    hurt: [190, 62, 0.21],
    fall: [250, 61, 0.25],
    land: [72, 34, 0.065],
    tool: [880, 420, 0.12],
    pinHit: [1150, 690, 0.18],
    enemyDeath: [260, 61, 0.24],
    pulse: [540, 110, 0.36],
    bounce: [277, 554, 0.14],
  };
  const bells = {
    wish: [392, 440],
    tally: [440, 523],
    toolUnlock: [330, 440, 660],
    mend: [349, 440, 523],
    heal: [392, 494],
    checkpoint: [294, 440, 587],
    tone: [349, 523, 698],
    unlock: [294, 392, 494, 587],
    win: [294, 349, 440, 523, 698],
    death: [294, 233, 147],
    boss: [147, 139],
    talk: [392],
    room: [220],
    start: [294, 440],
    rest: [294, 392, 523],
  };

  window.VesperAudio = class VesperAudio {
    constructor() {
      this.enabled = true;
      try {
        this.enabled = localStorage.getItem('vesperfall-sound') !== 'off';
      } catch {}
      this.next = 0;
      this.beat = 0;
    }
    unlock() {
      if (!this.enabled) return;
      try {
        if (!this.context) {
          const Audio = window.AudioContext || window.webkitAudioContext;
          if (!Audio) return;
          this.context = new Audio();
          this.master = this.context.createGain();
          this.master.gain.value = 0.75;
          this.master.connect(this.context.destination);
        }
        if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      } catch {}
    }
    toggle() {
      this.enabled = !this.enabled;
      try {
        localStorage.setItem('vesperfall-sound', this.enabled ? 'on' : 'off');
      } catch {}
      if (this.enabled) this.unlock();
      else if (this.context) this.context.suspend().catch(() => {});
    }
    voice(frequency, endFrequency, length, volume, shape, delay = 0) {
      if (!this.enabled || this.context?.state !== 'running') return;
      const c = this.context,
        start = c.currentTime + delay;
      const osc = c.createOscillator(),
        gain = c.createGain();
      osc.type = shape;
      osc.frequency.setValueAtTime(frequency, start);
      osc.frequency.exponentialRampToValueAtTime(endFrequency, start + length);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + length + 0.01);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }
    bell(note, volume, length, delay = 0) {
      this.voice(note, note * 0.999, length, volume, 'sine', delay);
      this.voice(note * 2.71, note * 2.7, length * 0.42, volume * 0.21, 'sine', delay);
    }
    event(name) {
      const a = accents[name];
      if (a) this.voice(...a, name === 'hit' ? 0.095 : 0.061, 'triangle');
      if (bells[name])
        bells[name].forEach((n, i) => this.bell(n, name === 'talk' ? 0.026 : 0.075, 0.68, i * 0.12));
    }
    music(game) {
      if (!this.enabled || this.context?.state !== 'running' || game.mode !== 'playing') return;
      const now = this.context.currentTime;
      if (this.room !== game.room) {
        this.room = game.room;
        this.beat = 0;
        this.next = now + 0.4;
      }
      if (now < this.next) return;
      const phrase = phrases[this.room] || phrases.ward;
      const note = phrase[this.beat % phrase.length];
      if (note) this.bell(note, game.dialogue ? 0.01 : 0.018, 1.35);
      if (this.beat % 4 === 0) this.voice(phrase[0] / 2, phrase[0] / 2, 2.35, 0.021, 'sine');
      this.beat++;
      this.next = now + (game.bossActive ? 0.56 : 1.23);
    }
  };
})();
