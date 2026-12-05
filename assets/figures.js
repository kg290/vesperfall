(() => {
  'use strict';
  const ink = '#18171e',
    bone = '#f0e6c8',
    gold = '#dba565',
    wine = '#a73b4c';
  const paths = new Map();
  function shade(c, x, y, width, colors) {
    const gradient = c.createLinearGradient(x, y, x + width, y + width * 0.38);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(0.44, colors[1]);
    gradient.addColorStop(1, colors[2]);
    return gradient;
  }
  function paint(c, outline, fill, stroke = ink, weight = 1.1) {
    let path = paths.get(outline);
    if (!path) {
      path = new Path2D(outline);
      paths.set(outline, path);
    }
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (stroke && weight) {
      c.strokeStyle = stroke;
      c.lineWidth = weight;
      c.stroke(path);
    }
  }
  function ring(c, x, y, rx, ry, fill, stroke = ink, width = 1) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function limb(c, x, y, kx, ky, ex, ey, color, width = 2.3) {
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(kx, ky, ex, ey);
    c.lineWidth = width + 1.8;
    c.strokeStyle = ink;
    c.stroke();
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function blade(c) {
    paint(c, 'M0 0 Q6 -1 13 -7 Q19 -12 20 -18 Q21 -10 16 -4 Q9 2 2 3 Z', '#ded9bd', ink, 1.1);
    paint(c, 'M3 1 Q13 -3 18 -12', null, '#fff7d3', 0.75);
    paint(c, 'M-2 2 L1 -1 M-3 4 L0 1', null, gold, 2);
  }
  function vey(c, p, t) {
    const move = p.pose === 'run',
      dash = p.pose === 'dash',
      air = !p.grounded,
      slash = p.pose === 'attack';
    const down = slash && p.attackDir === 'down',
      up = slash && p.attackDir === 'up',
      mend = p.pose === 'mend';
    const stride = move ? Math.sin(t * 22) : 0,
      flutter = Math.sin(t * (move || air ? 13 : 5));
    c.save();
    c.translate(p.x, p.y);
    c.scale(p.face || 1, 1);
    if (p.invuln > 0 && p.hurtTimer <= 0 && Math.floor(p.invuln * 14) % 2) c.globalAlpha = 0.62;
    const boot = (x, y, angle) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      paint(c, 'M-1.5 -3 Q.5 -3 1.7 -1 L3.8 0 Q2.4 1.7 -.8 1.1 L-2 .3 Z', '#665344', ink, 0.8);
      paint(c, 'M-.9 -1.5 L1.5 -1.3', null, gold, 0.5);
      c.restore();
    };
    const fx = air ? 6 : 3 + stride * 5,
      fy = air ? -5 : Math.min(-0.6, -0.6 - stride * 2.5);
    const bx = air ? -8 : -3 - stride * 5,
      by = air ? -10 : Math.min(-0.7, -0.7 + stride * 2.5);
    limb(c, -2, -11, -4 + (dash ? -3 : 0), air ? -4 : -6, bx, by, '#394147', 1.8);
    boot(bx, by, air ? 0.55 : 0);
    limb(c, 2, -12, air ? 8 : 3, -10, fx, fy, '#525956', 2);
    boot(fx, fy, air ? -0.42 : 0);
    c.translate(
      dash ? 5 : move ? 1 : 0,
      (dash ? 3 : 0) - (move ? Math.abs(stride) * 0.9 : Math.sin(t * 3) * 0.35),
    );
    const tail = dash ? -1.05 : air ? -0.71 : move ? -0.46 : 0;
    c.save();
    c.translate(-2, -23);
    c.rotate(tail + flutter * 0.09);
    paint(
      c,
      'M1 0 C-5 3 -6 11 -13 13 Q-17 15 -21 19 Q-15 16 -10 17 Q-6 18 -4 15 L-7 20 Q-.5 17 3 6 Z',
      '#762d40',
    );
    paint(c, 'M0 2 Q-5 14 -13 16 Q-16 16 -19 18', null, '#ce9a67', 0.56);
    c.restore();
    paint(c, 'M-2 -25 Q4 -25 5 -19 L5 -11 L1 -9 L-5 -11 L-5 -17 Z', '#35403e');
    paint(c, 'M-5 -13 Q0 -12 5 -15 L6 -12 Q0 -10 -5 -11 Z', '#725447', ink, 0.8);
    ring(c, 1, -12, 1.7, 1.5, '#d4a76b', ink, 0.65);
    c.save();
    c.translate(0, -23);
    c.rotate(tail * 0.63 + flutter * 0.06);
    paint(
      c,
      'M-3 -1 Q.4 -2 4 1 Q5 5 6 10 L4 9 L4 13 Q1 10 .4 6 Q-2 12 -7 16 L-6 11 Q-9 13 -12 14 Q-6 8 -5 2 Z',
      wine,
    );
    paint(c, 'M-3 2 Q-4 8 -8 12 M1 3 Q2 6 3 8', null, '#df776e', 0.75);
    c.restore();
    c.save();
    c.translate(air ? 1 : 0, mend ? 2 : 0);
    c.rotate(dash ? 0.16 : mend ? 0.14 : move ? 0.055 : 0);
    paint(c, 'M-4 -33 Q-9 -39 -15 -39 M0 -34 Q0 -41 -2 -43', null, ink, 1.2);
    paint(
      c,
      'M-11 -39 Q-15 -42 -19 -39 Q-15 -40 -12 -37 Z M-1 -40 Q-6 -42 -6 -46 Q-2 -45 -1 -40 Z',
      '#9f4250',
      ink,
      0.7,
    );
    paint(
      c,
      'M-12 -39 Q-1 -40 5 -33 Q10 -28 11 -21.5 Q4 -21 -3 -23 Q-8 -24 -11 -31 L-12 -35 L-6 -32 Q-9 -35 -12 -39 Z',
      shade(c, -12, -36, 24, ['#c4ac9b', '#fbefd7', '#e1cbb5']),
      ink,
      1.4,
    );
    paint(c, 'M-9 -38 Q-3 -38 2 -34 Q7 -30 9 -25', null, '#fff9df', 0.9);
    paint(c, 'M-10 -32 Q-7 -26 1 -23 L-3 -23.6 Q-8 -25 -10 -32 Z', '#c5b8a1', null);
    paint(c, 'M-2.4 -30 Q3.8 -30 6.1 -24.6 Q1.3 -25.1 -1.7 -28.6 Z', ink, null);
    paint(c, 'M8 -29 Q10 -26.8 10.2 -24 Q8.7 -25.4 8 -29 Z', ink, null);
    paint(c, 'M-8 -32 Q-5 -29 -4 -28 M-6.5 -35 Q-.8 -33 3 -30.6', null, '#bcae96', 0.6);
    c.restore();
    paint(c, 'M-6 -24 Q0 -21.5 6 -25 L6 -22.4 Q2 -18.6 -5 -20.5 Z', '#9d3748', ink, 0.9);
    ring(c, 2, -21.4, 1.4, 1.1, gold, ink, 0.45);
    const hand = slash
      ? { x: 10, y: down ? -13 : up ? -25 : -20 }
      : mend
        ? { x: 3, y: -20 }
        : { x: 6, y: -16 };
    limb(c, 3, -20, 4, -16, hand.x, hand.y, '#665948', 1.8);
    c.save();
    c.translate(hand.x, hand.y);
    const swing = Math.max(0, Math.min(1, 1 - (p.attackTimer || 0) / 0.24));
    c.rotate(slash ? (down ? 1.35 : up ? -1.17 : -1.05 + swing * 2.3) : mend ? -1.8 : 3.45);
    blade(c);
    c.restore();
    ring(c, hand.x, hand.y, 1.65, 1.45, '#b58a62', ink, 0.65);
    c.restore();
  }
  function iona(c, o, t) {
    c.save();
    c.translate(o.x, o.y);
    paint(c, 'M-12 -.7 Q-11 -5 -8 -6 L-5 -2 L-5 0 Z M3 0 Q4 -5 8 -5 L11 -.5 Z', '#55463d');
    const nod = Math.sin(t * 2.3) * 0.7;
    c.translate(0, nod);
    paint(
      c,
      'M-5 -31 Q-13 -26 -15 -17 Q-16 -11 -19 -5 Q-17 -2 -12 -3 Q-5 1 6 -2 Q12 -2 15 -6 Q11 -10 12 -17 Q11 -26 4 -30 Z',
      shade(c, -18, -20, 34, ['#354952', '#627978', '#394e52']),
      ink,
      1.6,
    );
    paint(
      c,
      'M-7 -27 Q-17 -22 -14 -11 Q-8 -11 1 -14 Q0 -7 4 -4 L9 -8 Q7 -13 10 -16 Q15 -20 9 -27 Z',
      shade(c, -14, -24, 28, ['#86654e', '#c29768', '#946c54']),
      ink,
      1.2,
    );
    paint(c, 'M-13 -15 Q-6 -16 -1 -19 M4 -7 Q6 -10 6 -13', null, '#e0b880', 1);
    paint(c, 'M-15 -11 Q-11 -12 -7 -12 L-9 -8 L-10 -10 L-13 -8 L-12 -11 Z', '#8f6c53', ink, 0.55);
    paint(c, 'M-12 -17 Q-8 -22 -4 -22 Q-6 -19 -9 -18 M-11 -17 Q-7 -18 -4 -17', null, '#dab989', 0.68);
    paint(c, 'M-16 -5 Q-6 -.8 3 -4 M-8 -9 Q-8 -6 -10 -5 M-5 -7 L-6 -4', null, '#9ea593', 0.65);
    paint(c, 'M-5 -27 Q0 -23 7 -27 L9 -25 Q5 -21 -1 -22 Z', '#854353', ink, 0.65);
    ring(c, 5, -23.8, 1.8, 1.8, '#ba965d', ink, 0.55);
    paint(c, 'M4 -22 Q3 -18 4 -17 M6 -22 Q7 -18 6 -16 M3 -16 L5 -16 M5 -15 L7 -15', null, '#bd9b68', 0.7);
    paint(c, 'M-8 -29 Q-10 -36 -3 -40 Q4 -44 10 -38 Q14 -32 10 -27 Q6 -23 1 -25 Z', '#d2b99d', ink, 1.45);
    paint(
      c,
      'M-9 -30 Q-13 -40 -7 -44 Q0 -48 7 -43 Q12 -42 13 -37 Q6 -40 1 -35 Q-3 -30 -9 -30 Z',
      '#596367',
      ink,
      1.4,
    );
    paint(c, 'M-10 -38 Q-14 -42 -15 -48 Q-13 -44 -9 -42 M-7 -41 Q-9 -48 -6 -51', null, '#9b886d', 1.2);
    paint(c, 'M-9 -35 Q-7 -40 -2 -41 Q2 -42 7 -40 M-7 -37 L-6 -36 M-3 -40 L-2 -39', null, '#9ba39a', 0.7);
    paint(c, 'M1 -31 Q3 -33 5 -32 M7 -32 Q9 -34 10.8 -33', null, ink, 1.1);
    paint(c, 'M10 -29 Q7 -26 5 -27', null, '#8a705e', 0.8);
    paint(c, 'M.5 -29.8 Q2 -30.4 3 -29.8 M8.6 -30.5 L10 -30.7 M3 -26.7 L4.4 -25.8', null, '#9b7865', 0.55);
    limb(c, 6, -21, 12, -16, 16, -20, '#a58969', 2.4);
    paint(c, 'M16 -1 Q16 -19 19 -33 Q20 -38 24 -37 Q28 -34 24 -32', null, '#654533', 2.8);
    paint(c, 'M18.5 -30 Q19 -36 23 -36', null, gold, 0.85);
    paint(c, 'M24 -32 L24 -27 M21 -23 Q22 -27 24 -27 Q26 -27 27 -23 L28 -22 L20 -22 Z', '#ce9861', ink, 0.85);
    ring(c, 24, -21.4, 1.15, 1.15, '#e2b375', ink, 0.5);
    c.restore();
  }
  function lunger(c, e, t) {
    const coil = e.state === 'windup',
      rush = e.state === 'lunge',
      recover = e.state === 'recover';
    c.save();
    c.translate(e.x, e.y);
    c.scale(e.face || 1, 1);
    const phase = e.state === 'approach' ? Math.sin(t * 17) * 3 : 0;
    limb(c, -6, -10, -10, -6, -9 + phase, -1, '#6d5849', 2);
    limb(c, 5, -10, 8, -7, 8 - phase, -1, '#896347', 2);
    c.translate(rush ? 4 : 0, coil ? 3 : recover ? 2 : 0);
    const shell = e.flash > 0 ? '#fff4ce' : shade(c, -14, -22, 29, ['#794e46', '#b98a63', '#816047']);
    paint(
      c,
      'M-15 -10 Q-16 -21 -9 -26 Q-2 -32 7 -25 Q12 -21 11 -12 Q5 -6 -5 -7 Q-11 -7 -15 -10 Z',
      shell,
      ink,
      1.65,
    );
    paint(c, 'M-16 -10 Q-15 -22 -8 -25 Q-3 -27 1 -26 Q-5 -23 -8 -16 L-9 -9 Z', '#704d42');
    paint(c, 'M-12 -13 Q-9 -23 -3 -24 M-6 -11 Q-4 -20 1 -22 M1 -11 Q2 -17 6 -19', null, '#deb17a', 0.95);
    paint(c, 'M4 -16 Q8 -22 14 -21 Q19 -20 17 -15 Q16 -10 10 -9 Q6 -11 4 -16 Z', '#c3ab88');
    paint(c, 'M10 -16 Q13 -18 16 -17 Q15 -14 12 -14 Z', coil ? '#ffd989' : ink, null);
    paint(c, 'M13 -12 Q18 -12 21 -15 Q19 -10 13 -9 Z', '#dec391', ink, 0.8);
    paint(c, 'M-12 -10 Q-18 -13 -17 -17', null, '#453b34', 1.4);
    if (coil) paint(c, 'M15 -23 L17 -27 M18 -21 L22 -23', null, '#ffbd74', 1.3);
    c.restore();
  }
  function flier(c, e, t) {
    const coil = e.state === 'windup',
      dive = e.state === 'lunge',
      wing = Math.sin(t * (coil ? 20 : 14));
    c.save();
    c.translate(e.x, e.y - 7);
    c.scale(e.face || 1, 1);
    c.rotate(dive ? 0.6 : 0);
    c.save();
    c.rotate(-0.18 + wing * 0.32);
    paint(c, 'M-1 -5 Q-7 -18 -20 -20 Q-26 -20 -22 -15 Q-16 -7 -5 -4 Z', '#94a9a2', ink, 1.2);
    paint(c, 'M-1 -6 Q-12 -13 -21 -17 M-10 -11 L-13 -16', null, '#48636a', 0.75);
    c.restore();
    c.save();
    c.rotate(0.2 - wing * 0.28);
    paint(c, 'M1 -3 Q-8 -7 -19 -5 Q-23 -4 -20 -1 Q-13 2 -3 1 Z', '#768b89', ink, 1.1);
    c.restore();
    paint(
      c,
      'M-10 -.5 Q-10 -6 -3 -7 Q4 -8 10 -4 Q12 0 6 3 Q-2 8 -9 4 L-15 4 Z',
      e.flash > 0 ? '#fff5cf' : shade(c, -10, -5, 21, ['#484c61', '#828090', '#52566c']),
      ink,
      1.5,
    );
    paint(c, 'M1 -7 Q6 -10 12 -6 Q16 -2 12 .5 L7 1 Q4 -1 1 -7 Z', '#c6cbc2');
    ring(c, 9, -4, 2.5, 2.1, coil ? '#ffd47b' : '#332e38', ink, 0.7);
    paint(c, 'M11 -2 L18 -1 L12 1 M0 3 Q-3 8 -7 8', null, '#88755e', 1.3);
    if (coil) paint(c, 'M16 -8 L20 -11 M17 -5 L22 -6', null, '#ffd487', 1.2);
    c.restore();
  }
  function orris(c, o, t) {
    c.save();
    c.translate(o.x, o.y);
    limb(c, -5, -12, -8, -7, -7, -1, '#544b46', 2.8);
    limb(c, 3, -12, 6, -8, 6, -1, '#594a43', 2.9);
    paint(c, 'M-8 -2 Q-12 -1 -12 0 L-5 0 L-4 -2 Z M5 -2 L9 -1 Q11 -1 11 0 L4 0 Z', '#6d5142', ink, 0.8);
    c.translate(0, Math.sin(t * 2) * 0.4);
    paint(c, 'M-13 -32 Q-18 -33 -18 -29 L-17 -14 Q-16 -10 -11 -10 L-7 -13 L-8 -29 Z', '#594a42', ink, 1.3);
    paint(c, 'M-17 -29 L-9 -30 L-8 -15 L-16 -14 Z', '#967959', ink, 0.9);
    c.save();
    for (let i = 0; i < 5; i++) {
      paint(c, 'M-16 -27 L-10 -28', null, i % 2 ? '#4d493e' : '#d5ad71', 0.65);
      c.translate(0, 1.8);
    }
    c.restore();
    paint(
      c,
      'M-20 -30 Q-16 -33 -8 -32 L-7 -29 Q-13 -27 -19 -27 Z M-19 -15 Q-14 -16 -8 -17 L-6 -14 Q-12 -10 -18 -12 Z',
      '#ba986a',
      ink,
      0.9,
    );
    paint(
      c,
      'M-7 -29 Q-12 -23 -12 -16 L-10 -8 L-4 -7 L0 -9 L5 -7 L9 -10 Q9 -17 6 -25 L3 -29 Z',
      shade(c, -12, -24, 23, ['#314c52', '#63807d', '#3c5558']),
      ink,
      1.4,
    );
    paint(c, 'M-6 -27 Q-4 -18 4 -12 L7 -14 Q-.5 -22 -3 -29 Z', '#8c6849', ink, 0.85);
    paint(c, 'M-10 -13 Q-2 -11 8 -15 L8 -12 Q1 -9 -10 -10 Z', '#674c3c', ink, 0.8);
    ring(c, 0, -12, 1.7, 1.5, gold, ink, 0.55);
    paint(
      c,
      'M-6 -36 Q-4 -42 3 -41 Q11 -40 12 -33 Q13 -28 8 -25 Q2 -23 -4 -27 Q-7 -30 -6 -36 Z',
      '#b8a38a',
      ink,
      1.4,
    );
    paint(c, 'M-6 -37 Q-7 -42 -10 -46 M0 -39 Q1 -45 4 -46', null, ink, 1.25);
    paint(c, 'M-10 -47 Q-7 -47 -7 -44 Q-10 -44 -10 -47 Z', '#ba9360', ink, 0.75);
    paint(
      c,
      'M-10 -35 Q-10 -41 -5 -44 Q3 -47 9 -42 Q12 -40 12 -37 L16 -35 L17 -32 Q11 -31 7 -32 L-9 -31 Z',
      '#a17d56',
      ink,
      1.4,
    );
    paint(c, 'M-8 -37 Q0 -41 10 -38 M-5 -42 Q0 -44 6 -42', null, '#e3bc79', 1);
    paint(c, 'M-6 -35 Q3 -37 12 -35 L16 -34 L14 -31 Q5 -30 -4 -31 Z', '#69594c', ink, 0.9);
    paint(c, 'M0 -33 Q3 -34 6 -33 L4 -31.5 L.5 -31.5 Z M8 -33 L12 -33 L10 -31.6 L8 -31.8 Z', '#b9c9b6', null);
    paint(c, 'M4 -28 Q7 -26.5 10 -29', null, '#69594e', 0.8);
    limb(c, 5, -23, 12, -17, 13, -20, '#53726d', 2.6);
    c.save();
    c.translate(13, -20 + Math.sin(t * 3) * 0.65);
    paint(
      c,
      'M-3 -1 L-.8 -3 Q0 -4 1 -3 L2 -2 L3 -4 Q5 -4 5 -2 L4 .5 Q2 3 -.5 3 L-3 1 Z',
      '#ae744b',
      ink,
      0.9,
    );
    if (o.lit) ring(c, 3, -3, 1.15, 1.15, gold, ink, 0.5);
    c.restore();
    c.restore();
  }
  function cantor(c, e, t) {
    const wind = e.state === 'windup',
      strike = e.state === 'slam' || e.state === 'lunge',
      exposed = e.state === 'recover';
    const raised = wind && e.attack === 'roots',
      strut = e.state === 'approach' ? Math.sin(t * 9) * 2.5 : 0;
    c.save();
    c.translate(e.x, e.y);
    c.scale(e.face || 1, 1);
    limb(c, -7, -15, -9, -6, -10 - strut, -1, '#34323b', 3);
    limb(c, 5, -16, 9, -8, 10 + strut, -1, '#605348', 3);
    c.translate(exposed ? 2 : wind && !raised ? 4 : 0, exposed ? 5 : wind && !raised ? 4 : 0);
    if (wind && !raised) c.rotate(0.1);
    const cloth = e.flash > 0 ? '#f8e6bb' : shade(c, -24, -35, 51, ['#283b48', '#537574', '#30474f']);
    paint(
      c,
      'M-10 -47 Q-20 -43 -22 -32 Q-21 -19 -32 -8 Q-24 -9 -19 -12 L-22 -6 Q-14 -8 -7 -12 Q-2 -7 4 -5 L7 -11 Q15 -7 25 -6 Q17 -15 19 -29 Q20 -43 10 -49 Z',
      cloth,
      ink,
      1.85,
    );
    paint(
      c,
      'M-10 -43 Q-17 -33 -17 -18 Q-21 -14 -26 -11 M-4 -35 Q-11 -21 -10 -16 M8 -41 Q10 -24 16 -13',
      null,
      '#77918a',
      1.2,
    );
    // The split outer robes frame a darker, bell-shaped chasuble and its embroidered stole.
    paint(
      c,
      'M-15 -42 Q-12 -46 -6 -45 Q-8 -35 -7 -28 Q-9 -17 -18 -11 L-22 -9 Q-16 -19 -16 -26 Z',
      shade(c, -19, -33, 17, ['#522c3e', '#92535e', '#643846']),
      ink,
      1,
    );
    paint(
      c,
      'M4 -45 Q10 -47 14 -42 Q14 -30 14 -23 Q16 -16 21 -10 Q12 -11 6 -17 Q2 -25 4 -45 Z',
      shade(c, 4, -30, 16, ['#8a4654', '#a45e64', '#633341']),
      ink,
      1.1,
    );
    paint(
      c,
      'M-7 -41 Q-2 -44 5 -42 Q7 -31 9 -24 L11 -14 L6 -15 L2 -9 L-2 -14 L-8 -12 Q-6 -22 -7 -29 Z',
      shade(c, -7, -31, 18, ['#452d41', '#71404f', '#492f40']),
      ink,
      1,
    );
    paint(
      c,
      'M-13 -39 Q-10 -30 -13 -23 Q-15 -17 -19 -13 M8 -40 Q7 -23 16 -14 M-4 -30 Q-2 -21 -4 -15 L-.5 -17 L2 -13 L5 -17 L8 -16',
      null,
      '#bc9369',
      0.84,
    );
    paint(
      c,
      'M-24 -12 Q-20 -12 -18 -15 M-17 -15 Q-15 -20 -16 -23 M16 -17 Q18 -14 19 -12 M1 -27 Q3 -24 3 -22 Q2 -20 .5 -19 Q1 -23 -.8 -23 Z',
      null,
      '#c9a471',
      0.65,
    );
    // Etched shoulder pieces repeat the profile of the belfry’s shell-shaped arches.
    paint(
      c,
      'M-17 -44 Q-15 -50 -8 -50 L-5 -47 Q-7 -42 -12 -39 L-17 -36 L-16 -40 L-21 -39 Z',
      shade(c, -18, -47, 15, ['#746451', '#b3976c', '#705443']),
      ink,
      1.05,
    );
    paint(
      c,
      'M8 -48 Q15 -50 19 -44 L21 -38 L16 -40 L16 -36 Q10 -40 7 -44 Z',
      shade(c, 8, -48, 13, ['#9a815c', '#c1a478', '#76634d']),
      ink,
      1.05,
    );
    paint(
      c,
      'M-18 -41 Q-15 -42 -10 -47 M-16 -39 Q-11 -42 -8 -46 M11 -46 Q16 -44 17 -41',
      null,
      '#dfbd89',
      0.68,
    );
    paint(
      c,
      'M-13 -46 Q-6 -50 7 -49 L14 -44 Q9 -34 5 -25 L1 -28 L-4 -24 Q-8 -36 -13 -46 Z',
      '#6f3e44',
      ink,
      1.35,
    );
    paint(c, 'M-10 -44 Q-4 -39 2 -27 Q8 -38 12 -43', null, gold, 1);
    paint(c, 'M-11 -44 Q-7 -38 -1 -40 Q5 -39 11 -44', null, '#dbb57c', 0.82);
    for (const [x, y] of [
      [-8, -41],
      [6.8, -41],
    ]) {
      c.save();
      c.translate(x, y);
      paint(c, 'M-1.4 -.5 Q-1.4 -2.2 0 -2.2 Q1.2 -2.2 1.3 -.5 L2.1 1 Q.2 2 -2 1 Z', '#ae8555', ink, 0.5);
      ring(c, 0, 1.9, 0.58, 0.67, '#dab77e', null);
      c.restore();
    }
    paint(
      c,
      'M-11 -51 Q-13 -61 -6 -65 Q5 -69 13 -62 Q19 -54 14 -48 Q9 -44 2 -42 Q0 -49 -7 -49 Z',
      e.flash > 0 ? bone : shade(c, -11, -60, 28, ['#ad9b8d', '#f1e0c6', '#d0bba5']),
      ink,
      1.7,
    );
    paint(c, 'M3 -64 Q1 -57 5 -51 Q7 -47 2 -42 M-9 -57 Q-8 -62 -4 -62', null, '#a89a81', 1);
    paint(
      c,
      'M-7.5 -62 L-4.5 -60.1 L-5.1 -58.1 L-2.7 -57.1 M-4.8 -60.3 L-2.8 -60.9 M11.6 -62 L10.8 -59 L12.4 -58.3 M-7.6 -51.6 L-5.7 -51.4 L-4.5 -49.4 M8 -49 L9 -48',
      null,
      '#8a7c6c',
      0.67,
    );
    paint(c, 'M-8 -54 Q-6 -50 -3 -49 M10 -51 Q12 -51.4 13.4 -53.5', null, '#c8ad8a', 0.75);
    paint(
      c,
      'M-6 -56 Q-2 -58 1 -54 Q1 -52 -2 -52 Q-5 -52 -6 -56 Z M7 -54 Q11 -59 15 -57 Q14 -53 10 -52 Z',
      ink,
      null,
    );
    paint(
      c,
      'M-9 -63 Q-22 -67 -18 -78 Q-18 -70 -10 -70 Q-5 -70 -6 -78 Q-1 -71 -7 -65 M6 -65 Q10 -71 8 -79 Q17 -72 11 -66',
      null,
      '#a57c52',
      2.2,
    );
    paint(
      c,
      'M-12 -66 Q-17 -68 -17 -73 Q-15 -69 -11 -69 L-8 -70 L-8 -67 M8 -66 L10 -71 L12 -73 Q12 -69 10 -66 Z',
      '#b49b69',
      ink,
      0.65,
    );
    paint(
      c,
      'M-10 -63.6 Q-3 -66.6 1 -67.4 Q6 -65 11 -64 Q9 -61.7 7 -61.3 Q4 -63 1 -63.8 Q-4 -63.8 -9 -61.7 Z',
      shade(c, -10, -66, 22, ['#866a4f', '#d6ba83', '#a48961']),
      ink,
      0.8,
    );
    ring(c, 1, -65, 2.5, 2.1, '#d7a563', ink, 0.7);
    const hand = raised
      ? { x: 16, y: -68 }
      : strike
        ? { x: 26, y: -27 }
        : exposed
          ? { x: 16, y: -18 }
          : wind
            ? { x: 24, y: -24 }
            : { x: 20, y: -39 };
    limb(c, 10, -42, 14, -31, hand.x, hand.y, '#a69a80', 2.5);
    c.save();
    c.translate(hand.x, hand.y);
    c.rotate(raised ? -0.8 : strike ? 0.92 : wind ? 1.48 : 0.19);
    paint(c, 'M-1.4 7 L-1.15 -14 L-2.8 -17 L0 -21 L2.8 -17 L1.15 -14 L1.4 7 L0 10 Z', '#a9865c', ink, 0.95);
    paint(c, 'M-.4 5 L-.4 -13 M-1.5 -11 L1.5 -12 M-1.5 -9 L1.5 -10 M-1.5 -7 L1.5 -8', null, '#e3c08a', 0.7);
    paint(
      c,
      'M0 -15 Q-3 -16 -5 -19 Q-8 -23 -7.6 -30 L-5.6 -36 L-4.7 -29 Q-4.9 -24 -2.5 -22 Q-.7 -20.6 0 -22 Q.8 -20.6 2.6 -22 Q5 -24 4.8 -29 L5.9 -36 L7.8 -30 Q8.3 -24 5.2 -19 Q3 -16 0 -15 Z',
      shade(c, -8, -28, 16, ['#8e704e', '#e4c48b', '#a98760']),
      ink,
      1.1,
    );
    paint(
      c,
      'M-6 -31 Q-6.7 -25 -4 -21 M6.3 -31 Q7 -25 4 -21 M-2.4 -17.5 Q0 -19.4 2.4 -17.5',
      null,
      '#f5d9a3',
      0.8,
    );
    ring(c, 0, -17.3, 1.5, 1.6, raised ? '#bde3dc' : '#a65d61', ink, 0.5);
    ring(c, 0, 5.6, 1.85, 1, '#d2ae79', ink, 0.55);
    c.restore();
    const core = exposed ? '#fff2ae' : '#c89b69';
    ring(c, 0, -36, 3.4, 5, core, ink, 0.85);
    ring(c, -0.3, -37, 1.2, 2.3, '#fff0b7', null);
    if (raised) paint(c, 'M14 -70 Q24 -76 25 -84 M18 -67 Q30 -69 34 -74', null, '#b5dbda', 1.3);
    else if (wind) paint(c, 'M49 -27 L55 -27 M49 -30 L53 -32 M48 -24 L52 -22', null, '#ffd193', 1.3);
    if (exposed) {
      ring(c, 0, -36, 5 + Math.sin(t * 8), 7 + Math.sin(t * 8), null, 'rgba(255,219,139,.65)', 0.9);
      paint(c, 'M-5 -42 L-7 -44 M4 -32 L6 -29', null, '#f9e8a6', 0.8);
    }
    c.restore();
  }
  window.VesperFigures = { vey, iona, orris, lunger, flier, cantor };
})();
