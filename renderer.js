(() => {
  'use strict';
  const W = 640,
    H = 300,
    SCALE = 2,
    ink = '#19181e',
    gold = '#e8bd7c';
  const themes = {
    ward: {
      scene: 'ward',
      haze: '#aa734b',
      deep: '#443a37',
      stone: '#6e5750',
      rim: '#ad8162',
      cap: '#a98c72',
      trim: '#b18c6d',
      light: '#ffc786',
    },
    kiln: {
      scene: 'kiln',
      haze: '#966346',
      deep: '#3f3131',
      stone: '#755348',
      rim: '#b07756',
      cap: '#ae866a',
      trim: '#a37352',
      light: '#ffae6b',
    },
    foundry: {
      scene: 'foundry',
      haze: '#955947',
      deep: '#352f32',
      stone: '#655052',
      rim: '#ac7860',
      cap: '#a67d69',
      trim: '#a57458',
      light: '#ffb36c',
    },
    wires: {
      scene: 'wires',
      haze: '#57747a',
      deep: '#26373d',
      stone: '#4c6163',
      rim: '#8a9790',
      cap: '#a0a69a',
      trim: '#8f8b73',
      light: '#dbc496',
    },
    loft: {
      scene: 'loft',
      haze: '#486a73',
      deep: '#293b43',
      stone: '#4c6368',
      rim: '#829287',
      cap: '#a1a99c',
      trim: '#9a9278',
      light: '#eed6a5',
    },
    belfry: {
      scene: 'belfry',
      haze: '#696879',
      deep: '#332f41',
      stone: '#58546a',
      rim: '#93848a',
      cap: '#b0a497',
      trim: '#a18c7a',
      light: '#f0c89c',
    },
    shelter: {
      scene: 'shelter',
      haze: '#9b765a',
      deep: '#383d3b',
      stone: '#5c625e',
      rim: '#9d9279',
      cap: '#b4a591',
      trim: '#a6947c',
      light: '#ffdc9b',
    },
  };
  const mod = (n, m) => ((n % m) + m) % m;
  const limit = (n, min, max) => Math.max(min, Math.min(max, n));
  const cache = new Map();
  function form(c, shape, fill, edge = ink, weight = 1) {
    let path = cache.get(shape);
    if (!path) {
      path = new Path2D(shape);
      cache.set(shape, path);
    }
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (edge && weight) {
      c.lineWidth = weight;
      c.strokeStyle = edge;
      c.stroke(path);
    }
  }
  function oval(c, x, y, rx, ry, fill, edge = null, weight = 1) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (edge) {
      c.lineWidth = weight;
      c.strokeStyle = edge;
      c.stroke();
    }
  }
  function line(c, x1, y1, x2, y2, color, width = 1) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function canvas(w, h, scale = SCALE) {
    const image = document.createElement('canvas');
    image.width = w * scale;
    image.height = h * scale;
    const c = image.getContext('2d');
    c.scale(scale, scale);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    return { image, c };
  }
  function glow(c, x, y, r, inner) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function platformArt(palette) {
    const w = 240,
      h = 100,
      { image, c } = canvas(w, h),
      rng = seeded(86);
    c.fillStyle = palette.deep;
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < 7; row++) {
      const y = 12 + row * 14;
      for (let x = row % 2 ? -17 : -2; x < w; x += 33) {
        const offset = rng() * 2 - 1;
        c.fillStyle = palette.stone;
        c.strokeStyle = palette.deep;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x + 2, y + 1);
        c.lineTo(x + 29, y + offset);
        c.quadraticCurveTo(x + 32, y + 1, x + 32, y + 4);
        c.lineTo(x + 31, y + 11);
        c.quadraticCurveTo(x + 30, y + 13, x + 27, y + 13);
        c.lineTo(x + 4, y + 13);
        c.quadraticCurveTo(x, y + 12, x + 1, y + 9);
        c.closePath();
        c.fill();
        c.stroke();
        line(c, x + 3, y + 2, x + 14 + rng() * 10, y + 1.5, palette.rim, 0.55);
        if (rng() > 0.56) {
          line(c, x + 18, y + 2, x + 14, y + 6, palette.deep, 0.6);
          line(c, x + 14, y + 6, x + 16, y + 9, palette.deep, 0.5);
        }
      }
    }
    const dim = c.createLinearGradient(0, 9, 0, 95);
    dim.addColorStop(0, 'rgba(19,19,26,.08)');
    dim.addColorStop(1, 'rgba(18,18,26,.9)');
    c.fillStyle = dim;
    c.fillRect(0, 0, w, h);
    for (let panel = 0; panel < 2; panel++) {
      c.save();
      c.translate(panel * 120, 0);
      form(
        c,
        'M8 99 L8 66 Q7 43 22 30 Q36 17 59 17 Q82 17 97 30 Q113 43 112 66 L112 99 Z',
        'rgba(20,18,25,.28)',
        'rgba(188,152,120,.35)',
        1.15,
      );
      form(
        c,
        'M13 98 L13 63 Q12 45 26 32 Q39 21 59 20 Q82 20 94 33 Q108 47 107 63 L107 98',
        null,
        palette.deep,
        2,
      );
      form(
        c,
        'M1 14 Q19 14 27 20 Q24 25 18 25 Q13 25 13 22 Q13 19 17 20 M119 14 Q102 14 93 20 Q96 25 102 25 Q107 25 107 22 Q107 19 103 20',
        null,
        palette.trim,
        0.85,
      );
      form(
        c,
        'M51 14 Q56 16 60 23 Q64 17 69 14 Q62 14 60 19 Q57 15 51 14 Z',
        palette.trim,
        palette.deep,
        0.7,
      );
      c.restore();
    }
    for (let i = 0; i < 520; i++) {
      const x = rng() * w,
        y = 10 + rng() * (h - 10);
      c.fillStyle = i % 3 ? 'rgba(209,181,151,.09)' : 'rgba(21,19,25,.15)';
      c.fillRect(x, y, 0.3 + rng() * 1.3, 0.5 + rng() * 0.8);
    }
    for (let x = 0; x < w; x += 48) {
      c.fillStyle = palette.cap;
      c.fillRect(x, 1, 48, 6);
      line(c, x + 0.5, 1, x + 0.5, 7, palette.deep, 1);
      line(c, x + 2, 2, x + 41, 2, 'rgba(255,228,185,.45)', 0.7);
      for (let n = 0; n < 8; n++)
        line(c, x + rng() * 42, 3 + rng() * 2, x + 4 + rng() * 38, 4 + rng() * 2, 'rgba(40,31,35,.12)', 0.4);
      c.fillStyle = palette.rim;
      c.fillRect(x, 7, 48, 3);
      line(c, x, 9.5, x + 48, 9.5, ink, 1.3);
      line(c, x, 0.7, x + 48, 0.7, '#272226', 1.5);
    }
    return image;
  }
  function bridgeArt(p) {
    const { image, c } = canvas(96, 28);
    const industrial = p.scene === 'kiln' || p.scene === 'foundry';
    if (industrial) {
      form(c, 'M0 4 L96 4 L96 9 L91 11 L74 11 L60 18 L48 13 L35 18 L22 11 L5 11 L0 9 Z', p.stone, ink, 1.25);
      form(c, 'M0 10 L14 17 L26 11 L36 17 L48 12 L60 17 L73 10 L84 16 L96 10 M0 18 L96 18', null, p.deep, 3);
      form(c, 'M0 9 L14 16 L26 10 L36 16 L48 11 L60 16 L73 9 L84 15 L96 9 M0 17 L96 17', null, p.trim, 0.8);
      for (const x of [3, 25, 48, 71, 93]) {
        oval(c, x, 8.5, 1.65, 1.65, '#967759', ink, 0.6);
        line(c, x - 0.75, 8.2, x + 0.55, 8.2, '#d5b78a', 0.6);
      }
    } else {
      form(
        c,
        'M0 4 L96 4 L96 10 Q80 11 74 21 Q71 26 67 26 Q64 26 61 21 Q55 12 48 12 Q38 12 33 20 Q30 26 26 26 Q23 26 21 22 Q15 11 0 10 Z',
        p.stone,
        ink,
        1.5,
      );
      form(
        c,
        'M0 8 Q18 10 24 20 Q26 24 29 20 Q35 10 48 9 Q60 10 65 20 Q68 24 71 20 Q81 8 96 8',
        null,
        p.trim,
        1,
      );
      for (const x of [15, 37, 58, 80]) oval(c, x, 8, 1.3, 1.3, p.trim, ink, 0.6);
      if (p.scene === 'loft' || p.scene === 'wires') {
        for (const x of [26, 67]) {
          c.save();
          c.translate(x, 0);
          form(c, 'M-5 8 Q-1 10 0 15 Q1 10 5 8 M-3 12 Q-1 15 0 18 Q1 15 3 12', null, '#c1b691', 0.67);
          form(c, 'M0 17.5 Q3 19.4 0 22 Q-2.8 19.4 0 17.5 Z', '#8bbbb4', ink, 0.5);
          c.restore();
        }
      }
    }
    c.fillStyle = p.cap;
    c.fillRect(0, 1, 96, 4);
    if (industrial) {
      for (let x = 2; x < 96; x += 8) line(c, x, 4.2, x + 2.6, 2, '#795f52', 0.75);
    }
    line(c, 0, 1, 96, 1, ink, 1.3);
    line(c, 1, 2, 94, 2, 'rgba(255,228,183,.5)', 0.65);
    return image;
  }
  function backgroundFallback(c, theme) {
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#21232a');
    sky.addColorStop(0.72, theme.haze);
    sky.addColorStop(1, theme.deep);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) {
      const x = i * 51 - 13,
        top = 62 + mod(i * 37, 92);
      c.save();
      c.translate(x, top);
      c.scale(1, 1.1);
      form(c, 'M-4 178 L-4 24 Q-4 10 9 6 L16 -4 L23 6 Q36 11 36 26 L36 178 Z', theme.deep, null);
      form(c, 'M7 57 L7 31 Q7 20 14 17 Q21 18 21 28 L21 57 Z', theme.haze, null);
      c.restore();
    }
  }
  function lantern(c, x, y, t, scale = 1) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.rotate(Math.sin(t * 0.85 + x * 0.013) * 0.045);
    line(c, 0, -28, 0, -9, '#352e30', 1.1);
    glow(c, 0, 1, 25, 'rgba(252,170,86,.34)');
    form(c, 'M-6 -6 Q-2 -8 0 -12 Q2 -8 6 -6 L5 -4 L-5 -4 Z', '#87684f', ink, 0.9);
    form(c, 'M-5 -5 Q-6 1 -3 6 Q0 9 3 6 Q6 1 5 -5 Z', '#e7ab69', ink, 1.1);
    form(c, 'M-3 -4 Q-4 1 -.8 5 Q2 4 3 -3 Z', '#ffe1a3', null);
    form(c, 'M-5 -4 Q-2 0 -2 6 M5 -4 Q2 0 2 6 M-4 5 Q0 8 4 5 M0 7 L0 10', null, '#624b3b', 0.9);
    c.restore();
  }
  function pennant(c, x, y, t, color) {
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(t * 0.9 + x) * 0.034);
    line(c, -7, -0.5, -7, -30, '#4a3e3e', 0.8);
    line(c, 8, -0.5, 8, -30, '#4a3e3e', 0.8);
    form(
      c,
      'M-8 0 L9 0 Q8 8 10 14 Q12 21 7 32 L2 27 L-4 35 Q-3 24 -6 20 Q-9 14 -8 0 Z',
      color,
      '#322829',
      0.85,
    );
    form(c, 'M-5 2 Q-5 14 -2 18 M6 2 Q5 13 8 20 M-3 20 Q-1 24 -2 29', null, 'rgba(252,213,162,.27)', 0.65);
    form(c, 'M0 8 Q3 11 5 15 Q3 17 2 20 Q1 17 -.8 16 Q-2 13 0 8 Z', null, '#b69b72', 0.7);
    line(c, -10, -0.5, 11, -0.5, '#80694e', 1.5);
    c.restore();
  }
  function door(c, o, t, p) {
    c.save();
    c.translate(o.x, o.y);
    const locked = o.locked;
    const lift = /lift|hoist/i.test(o.id);
    if (lift) {
      line(c, -18, -54, -18, -83, p.deep, 2);
      line(c, 17, -53, 17, -79, p.deep, 2);
      form(c, 'M-22 0 L-21 -43 Q-21 -57 -12 -62 L12 -62 Q22 -58 21 -43 L22 0', null, p.trim, 2.2);
      for (const dx of [-15, 15]) {
        oval(c, dx, -58, 4.7, 4.7, p.stone, ink, 1);
        oval(c, dx, -58, 1.55, 1.55, gold, ink, 0.7);
      }
    }
    glow(c, 0, -22, 27, locked ? 'rgba(151,93,94,.17)' : 'rgba(229,172,96,.26)');
    form(c, 'M-19 1 L-19 -29 Q-19 -46 -.5 -55 Q18 -47 18 -30 L18 1 Z', p.deep, ink, 1.65);
    form(c, 'M-15 0 L-15 -29 Q-15 -43 0 -51 Q15 -42 15 -29 L15 0', null, p.rim, 1.5);
    form(c, 'M-12 0 L-12 -28 Q-12 -39 0 -46 Q12 -39 12 -28 L12 0 Z', locked ? '#3c3740' : '#24242c', ink, 1);
    if (locked) {
      form(c, 'M-10 -36 L10 -12 M-10 -13 L10 -36', null, '#a67d64', 1.2);
      form(c, 'M0 -28 L3 -24 L0 -20 L-3 -24 Z', '#cc947b', ink, 0.65);
    } else {
      form(c, 'M-10 0 L-10 -28 Q-10 -37 0 -43 Q10 -37 10 -27', null, p.trim, 0.8);
      form(c, 'M-7 -3 L-7 -24 Q-6 -34 -.5 -38', null, 'rgba(237,198,143,.35)', 0.8);
    }
    form(c, 'M-21 -1 L-16 -4 L16 -4 L21 -1 Z', p.cap, ink, 0.9);
    form(c, 'M-17 -28 Q-14 -30 -15 -34 M17 -28 Q13 -30 15 -34', null, gold, 0.8);
    form(c, 'M-2 -50 L0 -55 L2 -50 L0 -47 Z', locked ? '#a47d75' : gold, ink, 0.65);
    if (lift) form(c, 'M-6 -15 L0 -21 L6 -15 M-6 -23 L0 -29 L6 -23', null, locked ? '#756757' : gold, 0.85);
    c.restore();
  }
  function rest(c, x, y, lit, t) {
    c.save();
    c.translate(x, y);
    form(c, 'M-20 -1 Q-18 -5 -19 -12 Q-20 -19 -22 -22 M5 -1 Q3 -6 5 -13 L9 -20', null, '#393d3d', 2.5);
    form(c, 'M-22 -11 Q-7 -10 8 -12 L7 -9 Q-7 -7 -22 -9 Z', '#b5885e', ink, 1.1);
    form(
      c,
      'M-20 -20 Q-21 -24 -17 -24 Q-13 -24 -15 -20 Q-9 -16 2 -18 Q7 -20 6 -24 Q10 -24 9 -19 L6 -15 Q-7 -13 -18 -16 Z',
      '#7b6b59',
      ink,
      1,
    );
    c.translate(17, 0);
    glow(c, 0, -18, 26, lit ? 'rgba(249,194,119,.38)' : 'rgba(237,169,98,.20)');
    form(c, 'M-13 0 L-10 -3 L-8 -6 L8 -6 L11 -3 L14 0 Z', '#716254', ink, 1.15);
    form(c, 'M-7 -6 Q-4 -12 -5 -20 Q-6 -27 -.5 -32 Q6 -27 5 -21 Q4 -12 7 -6 Z', '#61716d', ink, 1.3);
    form(
      c,
      'M-4 -22 Q-5 -29 -.5 -32 Q4 -29 4 -23 Q4 -18 0 -16 Q-4 -18 -4 -22 Z',
      lit ? '#ffd787' : '#ac9d83',
      ink,
      0.8,
    );
    form(c, 'M-4 -24 Q0 -22 4 -24 M0 -17 L0 -10', null, '#725f49', 0.9);
    form(
      c,
      'M-8 -20 Q-12 -22 -11 -27 Q-8 -25 -6 -22 M6 -22 Q10 -25 11 -28 Q12 -23 8 -20',
      null,
      '#b99c70',
      1.1,
    );
    c.restore();
  }
  function chime(c, o, t) {
    const choir = o.tone === 'choir',
      color = choir ? '#96d3d3' : '#f6a577';
    c.save();
    c.translate(o.x, o.y - 18 + Math.sin(t * 3) * 1.7);
    glow(c, 0, 0, 23, choir ? 'rgba(139,214,215,.4)' : 'rgba(255,164,102,.4)');
    c.rotate(Math.sin(t * 2) * 0.1);
    form(
      c,
      'M-8 -3 Q-4 -6 -.4 -13 Q.5 -7 6 -6 Q9 -4 8 -1 Q3 2 .4 10 Q-2 4 -6 2 Q-9 1 -8 -3 Z',
      color,
      ink,
      1.2,
    );
    form(c, 'M-.4 -9 Q1 -4 4 -2 Q1 0 .2 5 Q-1 .7 -4 -1 Q-2 -3 -.4 -9 Z', '#fff2c9', null);
    form(c, 'M-11 -1 Q-14 -7 -8 -13 M10 3 Q13 9 6 13', null, color, 1);
    c.restore();
  }
  function tally(c, o, t) {
    c.save();
    c.translate(o.x, o.y - 17 + Math.sin(t * 2.7) * 1.2);
    c.rotate(-0.18 + Math.sin(t * 1.5) * 0.09);
    glow(c, 0, 0, 16, 'rgba(239,187,99,.45)');
    form(c, 'M-2 -6 Q-5 -9 -3 -12 Q-.5 -14 1 -12 Q3 -10 1 -7', null, '#dcc397', 1.05);
    form(c, 'M-4 -7 L3 -7 L6 -4 L6 5 L3 7 L-4 7 L-6 5 L-6 -4 Z', '#bd8d4e', ink, 1.1);
    form(c, 'M-4 -4 L-3 -5 L3 -5 L4 -4 L4 4 L2.5 5 L-3 5 L-4 4 Z', null, '#f0cd8b', 0.8);
    form(c, 'M-1.7 -2 L-1.7 2.7 L1.8 2.7 M1.5 -2.7 L1.5 .3', null, '#645043', 0.85);
    c.restore();
  }
  function pin(c, p) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(p.dir || 1, 1);
    line(c, -22, 0, -7, 0, 'rgba(242,206,135,.4)', 1.2);
    form(c, 'M-9 -2 L-4 -1 L8 -.7 L12 0 L7 1 L-4 1 Q-6 3 -9 3 L-7 .7 Z', '#e0bc77', ink, 0.75);
    line(c, -1, -0.4, 9, -0.4, '#fff0be', 0.65);
    oval(c, -11, 0, 1.6, 3.7, null, 'rgba(249,212,148,.85)', 0.7);
    oval(c, -16, 0, 1.3, 5.5, null, 'rgba(249,212,148,.43)', 0.55);
    c.restore();
  }
  function finalBell(c, o, t) {
    c.save();
    c.translate(o.x, o.y);
    form(
      c,
      'M-27 0 Q-22 -20 -23 -43 Q-25 -58 -14 -66 Q-7 -73 0 -75 Q6 -72 14 -66 Q24 -59 23 -44 Q22 -22 27 0',
      null,
      '#332d32',
      4,
    );
    form(
      c,
      'M-26 0 Q-20 -24 -22 -43 Q-23 -56 -13 -65 Q-6 -71 0 -73 Q8 -70 14 -65 Q24 -56 22 -42 Q20 -24 26 0',
      null,
      '#b39a72',
      1.4,
    );
    line(c, 0, -73, 0, -56, '#443a34', 2);
    c.save();
    c.translate(0, -55);
    c.rotate(Math.sin(t * (o.lit ? 5 : 1.4)) * (o.lit ? 0.13 : 0.018));
    glow(c, 0, 16, 32, o.lit ? 'rgba(254,202,125,.45)' : 'rgba(243,172,92,.20)');
    form(
      c,
      'M-17 23 Q-11 16 -11 7 Q-10 -1 -4 -3 L-2 -7 L2 -7 L4 -3 Q11 0 11 9 Q11 17 18 23 Q13 27 0 27 Q-12 27 -17 23 Z',
      '#bc8e5a',
      ink,
      1.7,
    );
    form(c, 'M-7 17 Q-8 4 -2 .1 M-11 20 Q0 23 11 20 M-14 23 Q0 26 15 23', null, '#f1c888', 1.1);
    oval(c, 0, 28, 2.7, 3.8, '#ab8054', ink, 1);
    c.restore();
    c.restore();
  }
  function lectern(c, o, p) {
    c.save();
    c.translate(o.x, o.y);
    form(c, 'M-8 0 L-4 -3 L-3 -18 L2 -19 L3 -3 L8 0 Z', p.stone, ink, 1);
    form(c, 'M-10 -19 L-7 -25 L8 -25 L11 -20 L3 -18 Z', '#b29b79', ink, 1);
    form(c, 'M-6 -23 L-1 -23 M2 -23 L7 -23 M-5 -21.7 L0 -21.7', null, '#64584e', 0.65);
    c.restore();
  }
  function wave(c, w, t) {
    c.save();
    c.translate(w.x, w.y);
    c.scale(w.dir || 1, 1);
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(-j * 5, 0);
      c.scale(1, 1 - j * 0.15);
      form(c, 'M-5 0 Q-2 -4 0 -11 Q5 -12 6 -17 Q7 -10 4 -5 L6 0 Z', '#b28176', '#502f40', 0.85);
      form(c, 'M1 -3 Q1 -7 5 -11', null, '#efc18a', 1);
      c.restore();
    }
    c.restore();
  }
  function effect(c, fx, p, t) {
    const n = limit(1 - fx.life / fx.maxLife, 0, 1),
      side = fx.face || 1;
    c.save();
    c.translate(fx.x, fx.y);
    c.scale(side, 1);
    c.globalAlpha = Math.min(1, (1 - n) * 2.2);
    switch (fx.type) {
      case 'swing': {
        c.rotate(p.attackDir === 'down' ? 0.98 : p.attackDir === 'up' ? -1.23 : 0);
        c.scale(0.63 + n * 0.4, 1);
        form(
          c,
          'M-9 -16 Q8 -22 18 -12 Q32 0 25 12 Q21 20 9 23 Q25 13 24 5 Q23 -11 12 -14 Q4 -17 -9 -16 Z',
          '#f6e5bc',
          null,
        );
        form(c, 'M6 -19 Q25 -17 29 1', null, '#fff5d4', 0.8);
        break;
      }
      case 'pulse':
      case 'mend':
      case 'tone':
      case 'heal':
      case 'checkpoint':
      case 'toolUnlock':
      case 'pinHit': {
        const pulse = fx.type === 'pulse',
          r = 3 + n * (pulse ? 86 : 19);
        oval(c, 0, 0, r, r * (pulse ? 0.88 : 0.7), null, pulse ? '#b0e9e4' : '#efd49a', 1.5 - n);
        if (pulse) oval(c, 0, 0, r * 0.82, r * 0.76, null, '#e1f5df', 1.7);
        break;
      }
      case 'dash':
        for (let i = 0; i < 3; i++)
          line(c, -4 - i * 3, -5 - i * 5, -12 - n * 13 - i * 4, -4 - i * 5, '#d9b4a2', 1.2 - i * 0.2);
        break;
      case 'guard':
        form(c, 'M-5 -6 Q0 -4 5 -7 Q7 1 0 7 Q-7 3 -5 -6 Z', '#a3c7bd', '#eef1d0', 1);
        break;
      default: {
        const color = fx.type === 'hurt' ? '#e9867e' : fx.type === 'dust' ? '#af927e' : '#ffdb93';
        for (let i = 0; i < 8; i++) {
          const a = i * 2.399,
            d = 3 + n * (10 + i),
            dx = Math.cos(a),
            dy = Math.sin(a);
          line(c, dx * d, dy * d, dx * (d + 2 + (i % 3)), dy * (d + 2 + (i % 3)), color, i % 3 ? 0.9 : 1.5);
        }
      }
    }
    c.restore();
  }
  class VesperRenderer {
    constructor(element) {
      element.width = W * SCALE;
      element.height = H * SCALE;
      this.c = element.getContext('2d', { alpha: false });
      this.c.lineJoin = 'round';
      this.c.lineCap = 'round';
      this.scenes = {};
      this.tiles = {};
      for (const id of Object.keys(themes)) {
        const img = new Image();
        img.onload = () => {
          this.scenes[id] = img;
        };
        img.src = 'assets/' + id + '.webp';
      }
      for (const [id, p] of Object.entries(themes)) {
        const fallback = canvas(W, H, 1);
        backgroundFallback(fallback.c, p);
        this.tiles[id] = { ground: platformArt(p), bridge: bridgeArt(p), sky: fallback.image };
      }
    }
    background(game, id, t) {
      const c = this.c,
        p = themes[id],
        cam = game.camera || 0,
        cy = game.cameraY || 0;
      const img = this.scenes[p.scene];
      if (img) {
        const k = Math.max((W + 130) / img.width, (H + 54) / img.height),
          sw = img.width * k,
          sh = img.height * k;
        const x = -(sw - W) * limit(cam / Math.max(1, (game.roomWidth || W) - W), 0, 1);
        const y = limit(-(sh - H) * 0.61 - cy * 0.24, H - sh, 0);
        c.drawImage(img, x, y, sw, sh);
      } else c.drawImage(this.tiles[id].sky, 0, 0, W, H);
      const yShift = -cy * 0.16;
      if (id === 'wires' || id === 'belfry') {
        c.save();
        c.translate(-mod(cam * 0.2, 262), yShift);
        for (let i = 0; i < 4; i++) {
          c.save();
          c.translate(i * 262, 0);
          form(c, 'M-33 -8 Q93 72 246 0 M80 -13 Q162 54 301 -4', null, 'rgba(41,42,51,.64)', 1.15);
          c.restore();
        }
        c.restore();
      }
      for (let i = -1; i < 5; i++) {
        const n = i + Math.floor((cam * 0.35) / 232),
          x = i * 232 - mod(cam * 0.35, 232) + 54;
        const y = mod(n * 31 + 42, 51) - 4 + yShift;
        if (n % 3 === 0) pennant(c, x, y - 11, t, id === 'loft' || id === 'wires' ? '#425563' : '#743e4a');
        else {
          line(c, x, y - 28, x, -1, 'rgba(40,36,40,.74)', 1);
          lantern(c, x, y, t, 0.75 + mod(n, 3) * 0.13);
        }
      }
      for (let i = 0; i < 21; i++) {
        const x = mod(i * 97.7 + Math.sin(t * 0.34 + i) * 5 - cam * (0.1 + (i % 3) * 0.09), W),
          y = mod(245 + i * 51 - t * (1.7 + (i % 4)) - cy * 0.16, H);
        oval(
          c,
          x,
          y,
          i % 4 ? 0.65 : 1,
          i % 4 ? 0.65 : 1,
          i % 4 ? 'rgba(237,197,147,.55)' : 'rgba(255,220,155,.75)',
        );
      }
    }
    terrain(game, id) {
      const c = this.c,
        cam = game.camera || 0,
        cy = game.cameraY || 0,
        tiles = this.tiles[id];
      for (const s of game.platforms) {
        const start = Math.max(s.x, cam - 1),
          end = Math.min(s.x + s.w, cam + W + 1);
        if (end <= start || s.y > cy + H + 2) continue;
        const branch = s.kind === 'branch',
          art = branch ? tiles.bridge : tiles.ground,
          tw = art.width / SCALE,
          th = art.height / SCALE;
        if (branch && s.y + th < cy) continue;
        if (branch && (id === 'wires' || id === 'loft')) {
          for (const x of [s.x + 7, s.x + s.w - 7]) {
            if (x < cam || x > cam + W) continue;
            line(c, x, s.y, x, cy - 1, 'rgba(42,51,59,.62)', 1.15);
            oval(c, x, s.y - 2.5, 2, 2, themes[id].trim, ink, 0.65);
          }
        }
        if (!branch) {
          c.fillStyle = themes[id].deep;
          c.fillRect(start, s.y, end - start, Math.max(0, cy + H - s.y));
        }
        for (let x = start; x < end; ) {
          const sx = mod(x - s.x, tw),
            w = Math.min(tw - sx, end - x);
          c.drawImage(art, sx * SCALE, 0, w * SCALE, art.height, x, s.y, w, th);
          x += w;
        }
        if (branch) {
          for (const x of [s.x + 1, s.x + s.w - 1])
            if (x >= cam && x < cam + W) line(c, x, s.y + 1, x, s.y + 8, ink, 1.3);
        } else {
          for (const x of [s.x + 0.7, s.x + s.w - 0.7])
            if (x >= cam && x < cam + W) line(c, x, s.y + 3, x, cy + H, ink, 1.4);
        }
      }
    }
    draw(game, t = 0) {
      const c = this.c,
        id = Object.hasOwn(themes, game.room) ? game.room : 'ward',
        pal = themes[id];
      const cam = game.camera || 0,
        cy = game.cameraY || 0,
        fig = window.VesperFigures;
      c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      c.globalAlpha = 1;
      this.background(game, id, t);
      c.save();
      c.translate(-cam, -cy);
      if (id === 'ward') {
        for (const [i, s] of game.platforms.entries()) {
          if (s.kind !== 'branch' || s.x > cam + W || s.x + s.w < cam) continue;
          const x = i % 2 ? s.x + s.w - 18 : s.x + 17;
          c.save();
          c.translate(x, s.y);
          line(c, 0, 10, 0, 245 - s.y, '#524749', 6);
          line(c, -1.7, 10, -1.7, 245 - s.y, '#9c8170', 0.85);
          form(c, 'M-12 10 Q-4 15 -4 19 L-3 23 L4 23 L5 18 Q6 14 12 10 Z', '#796256', '#42383a', 0.8);
          c.restore();
        }
      }
      for (const o of game.objects || []) {
        if (o.x < cam - 50 || o.x > cam + W + 50 || o.y < cy - 5 || o.y > cy + H + 85) continue;
        if (o.kind === 'door') door(c, o, t, pal);
        if (o.kind === 'rest') rest(c, o.x, o.y, o.lit, t);
        if (o.kind === 'bell') finalBell(c, o, t);
        if (o.kind === 'lore') lectern(c, o, pal);
      }
      this.terrain(game, id);
      for (const o of game.objects || []) {
        if (o.x < cam - 48 || o.x > cam + W + 48 || o.y < cy - 4 || o.y > cy + H + 75) continue;
        if (o.kind === 'npc') fig.iona(c, o, t);
        if (o.kind === 'tender') fig.orris(c, o, t);
        if (o.kind === 'tone' && !o.lit) chime(c, o, t);
        if (o.kind === 'tally' && !o.lit) tally(c, o, t);
        if (game.nearby === o) {
          const h = { npc: 60, tender: 60, door: 63, bell: 85 }[o.kind] ?? 51;
          c.save();
          c.translate(o.x, o.y - h + Math.sin(t * 4) * 1.2);
          form(c, 'M-3.3 0 L0 -3.3 L3.3 0 L0 3.3 Z', gold, ink, 0.8);
          c.restore();
        }
      }
      for (const o of game.pickups || []) {
        if (o.taken || o.x < cam - 22 || o.x > cam + W + 22 || o.y < cy - 15 || o.y > cy + H + 20) continue;
        c.save();
        c.translate(o.x, o.y + Math.sin(t * 3) * 1.2);
        glow(c, 0, 0, 12, 'rgba(135,211,197,.33)');
        form(c, 'M-2 -8 L2 -8 L2 -5 Q6 -2 4 3 Q0 8 -4 3 Q-6 -2 -2 -5 Z', '#8ac3b7', ink, 1);
        form(c, 'M-2 -7 L2 -7 M-2 0 Q-3 2 -1 3', null, '#ede1ba', 0.9);
        c.restore();
      }
      for (const e of game.enemies || []) {
        if (e.hp <= 0 || e.x < cam - 65 || e.x > cam + W + 65 || e.y < cy - 5 || e.y > cy + H + 90) continue;
        if (e.kind === 'guardian') fig.cantor(c, e, t);
        else if (e.kind === 'flier') fig.flier(c, e, t);
        else fig.lunger(c, e, t);
      }
      for (const w of game.waves || []) wave(c, w, t);
      for (const projectile of game.pins || []) pin(c, projectile);
      if (game.player.grounded) oval(c, game.player.x, game.player.y - 0.4, 8, 1.2, 'rgba(19,18,24,.4)');
      fig.vey(c, game.player, t);
      for (const fx of game.effects || []) effect(c, fx, game.player, t);
      c.restore();
    }
  }
  window.VesperRenderer = VesperRenderer;
})();
