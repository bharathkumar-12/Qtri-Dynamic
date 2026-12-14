// Illustrations. Every picture in the app is generated here as a small SVG, so
// the site has no photo hosting, no licences to track and works fully offline.
//
// Scenes are deterministic: the same id always draws the same picture. Each
// adventure gets three variants (different light, different composition) for its
// gallery, and each city gets a skyline built from a few landmark-style motifs.

import { hashString, mulberry32 } from './rng.js';

const W = 800;
const H = 520;

const r1 = (n) => Math.round(n * 10) / 10;
const attrs = (a) =>
  Object.entries(a)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ` ${k}="${typeof v === 'number' ? r1(v) : v}"`)
    .join('');
const tag = (name, a = {}, inner = null) =>
  inner === null ? `<${name}${attrs(a)}/>` : `<${name}${attrs(a)}>${inner}</${name}>`;
const rect = (x, y, w, h, fill, extra = {}) => tag('rect', { x, y, width: w, height: h, fill, ...extra });
const circle = (cx, cy, r, fill, extra = {}) => tag('circle', { cx, cy, r, fill, ...extra });
const path = (d, fill, extra = {}) => tag('path', { d, fill, ...extra });
const lerp = (a, b, t) => a + (b - a) * t;

function linear(id, stops, { x1 = 0, y1 = 0, x2 = 0, y2 = 1, units } = {}) {
  const s = stops.map(([o, c, op]) => tag('stop', { offset: o, 'stop-color': c, 'stop-opacity': op })).join('');
  return tag('linearGradient', { id, x1, y1, x2, y2, gradientUnits: units }, s);
}

function radial(id, color, inner = 0.9) {
  return tag(
    'radialGradient',
    { id },
    tag('stop', { offset: 0, 'stop-color': color, 'stop-opacity': inner }) +
      tag('stop', { offset: 1, 'stop-color': color, 'stop-opacity': 0 }),
  );
}

// ---------------------------------------------------------------- palettes

const PALETTES = {
  Beaches: [
    {
      sky: ['#3d3b7a', '#c9607d', '#f6a770', '#ffdca4'],
      sun: '#fff1c6',
      sunX: 0.62,
      sea: ['#f39b78', '#32809a', '#1b4d68'],
      sand: '#e8cd9b',
      shade: '#d4b57f',
      ink: '#1d3140',
      cloud: '#ffd8c0',
    },
    {
      sky: ['#78c0e2', '#bfe5ee', '#fdeccf'],
      sun: '#fffbe8',
      sunX: 0.28,
      sea: ['#92dad2', '#2d9ba8', '#1d6f88'],
      sand: '#f0dcb0',
      shade: '#dcc592',
      ink: '#23424e',
      cloud: '#ffffff',
    },
    {
      sky: ['#5f9fd6', '#f0c27c', '#ffe5ae'],
      sun: '#fff7da',
      sunX: 0.78,
      sea: ['#f3cd94', '#3b9ca3', '#216d81'],
      sand: '#efd3a1',
      shade: '#d9b984',
      ink: '#2a3c44',
      cloud: '#fff1d4',
    },
  ],
  Hillside: [
    {
      sky: ['#8f86c0', '#f3a99b', '#ffd9ae'],
      sun: '#fff0cf',
      sunX: 0.7,
      far: '#9a8ab8',
      mid: '#6d7f9f',
      near: '#3f6459',
      front: '#26463f',
      mist: '#ffd7c4',
    },
    {
      sky: ['#9dbfd8', '#d6e6ea', '#f7f3e6'],
      sun: '#ffffff',
      sunX: 0.3,
      far: '#8fa7bd',
      mid: '#6b8da0',
      near: '#3f7468',
      front: '#2a5649',
      mist: '#ffffff',
    },
    {
      sky: ['#6aa0d2', '#f1d59a', '#fff0c8'],
      sun: '#fff8dc',
      sunX: 0.5,
      far: '#8a9cc0',
      mid: '#5d8f8b',
      near: '#3b7050',
      front: '#295238',
      mist: '#fff3cf',
    },
  ],
  Cycling: [
    {
      sky: ['#f4a261', '#fbd08a', '#fff0c8'],
      sun: '#fffbe6',
      sunX: 0.5,
      hill: ['#c9a063', '#a98450'],
      field: '#c9b36c',
      road: '#6f5a52',
      line: '#fff2c9',
      tree: '#4f6b3e',
      ink: '#2a2f33',
    },
    {
      sky: ['#9cc5df', '#d9ecee', '#f8f3e1'],
      sun: '#ffffff',
      sunX: 0.7,
      hill: ['#8fb4a0', '#6f9a86'],
      field: '#b9c97a',
      road: '#59636b',
      line: '#f4f1e1',
      tree: '#3f6b49',
      ink: '#24303a',
    },
    {
      sky: ['#6c6aa8', '#e98b86', '#ffd1a1'],
      sun: '#fff0c2',
      sunX: 0.34,
      hill: ['#8d6f95', '#6a5a82'],
      field: '#c79b6d',
      road: '#4c4658',
      line: '#ffe3b8',
      tree: '#3d4f55',
      ink: '#1f2430',
    },
  ],
  Party: [
    {
      sky: ['#1a1642', '#43276f', '#8a3d7d'],
      moon: '#fff1c9',
      far: '#2a1f55',
      near: '#17123a',
      glow: '#ffb45c',
      accent: '#ff7aa8',
    },
    {
      sky: ['#0f2442', '#1f4466', '#3d6f86'],
      moon: '#f6f7ff',
      far: '#16304f',
      near: '#0c1f38',
      glow: '#ffd27a',
      accent: '#6fe0d0',
    },
    {
      sky: ['#2b1237', '#7a2f5c', '#e0765f'],
      moon: '#ffe8bd',
      far: '#3d1c4a',
      near: '#220f30',
      glow: '#ffcf70',
      accent: '#ffa24a',
    },
  ],
};

const CITY_SKIES = [
  {
    sky: ['#4c3f8f', '#d9647b', '#ffa66e', '#ffe0a8'],
    sun: '#fff2cc',
    far: '#8e5d9a',
    mid: '#5d3c7d',
    near: '#2d1f4e',
  },
  { sky: ['#2f6fa8', '#8cc6df', '#fde7b8'], sun: '#fffbe8', far: '#6b9bb6', mid: '#3f6f8c', near: '#1f3f58' },
  { sky: ['#b44a5c', '#f08a6a', '#ffd08a'], sun: '#fff1c4', far: '#c7747a', mid: '#8c4a63', near: '#4a2a45' },
  { sky: ['#255b66', '#5fae9f', '#f3e3b0'], sun: '#fffbe3', far: '#5d9a96', mid: '#357c7a', near: '#1b4a53' },
  { sky: ['#6a4c93', '#c77dae', '#ffc09a'], sun: '#fff0d4', far: '#9a78b0', mid: '#6d4f8e', near: '#352552' },
  { sky: ['#1f4e79', '#e8935a', '#ffd9a0'], sun: '#fff3c9', far: '#7e7fa0', mid: '#4a5c86', near: '#233a5e' },
];

// ----------------------------------------------------------------- pieces

function skyDefs(id, stops) {
  const step = 1 / (stops.length - 1);
  return linear(
    id,
    stops.map((c, i) => [r1(i * step), c]),
  );
}

function sunWithGlow(cx, cy, radius, color, idSuffix = '') {
  const id = `glow${idSuffix}`;
  return {
    defs: radial(id, color, 0.8),
    body: circle(cx, cy, radius * 3.2, `url(#${id})`) + circle(cx, cy, radius, color),
  };
}

function cloud(x, y, s, color, opacity = 0.7) {
  return tag(
    'g',
    { fill: color, opacity },
    tag('ellipse', { cx: x, cy: y, rx: 60 * s, ry: 12 * s }) +
      tag('ellipse', { cx: x - 28 * s, cy: y + 3 * s, rx: 34 * s, ry: 9 * s }) +
      tag('ellipse', { cx: x + 24 * s, cy: y - 7 * s, rx: 30 * s, ry: 11 * s }),
  );
}

function clouds(rand, n, color, yMin, yMax, opacity) {
  let out = '';
  for (let i = 0; i < n; i += 1) out += cloud(rand() * W, lerp(yMin, yMax, rand()), 0.7 + rand() * 0.9, color, opacity);
  return out;
}

/** A closed filled landscape: smooth rolling hills, or jagged mountains. */
function ridge(rand, { y, amp, color, jag = false, base = H, fill }) {
  const pts = [];
  if (jag) {
    let x = -30;
    let up = true;
    while (x < W + 60) {
      pts.push([x, up ? y - amp * (0.55 + 0.45 * rand()) : y - amp * (0.05 + 0.2 * rand())]);
      x += 45 + rand() * 70;
      up = !up;
    }
  } else {
    const f1 = 0.004 + rand() * 0.005;
    const f2 = 0.011 + rand() * 0.008;
    const p1 = rand() * 6.28;
    const p2 = rand() * 6.28;
    for (let x = -20; x <= W + 20; x += 20) {
      const n = 0.62 * (0.5 + 0.5 * Math.sin(x * f1 + p1)) + 0.38 * (0.5 + 0.5 * Math.sin(x * f2 + p2));
      pts.push([x, y - amp * n]);
    }
  }
  const d = `M${r1(pts[0][0])},${base} ${pts.map(([px, py]) => `L${r1(px)},${r1(py)}`).join(' ')} L${r1(pts.at(-1)[0])},${base} Z`;
  return path(d, fill ?? color);
}

function pine(x, y, s, color) {
  const tier = (w, h, dy) =>
    path(
      `M${r1(x - w * s)},${r1(y - dy * s)} L${r1(x)},${r1(y - (dy + h) * s)} L${r1(x + w * s)},${r1(y - dy * s)} Z`,
      color,
    );
  return rect(x - 1.6 * s, y - 6 * s, 3.2 * s, 7 * s, color) + tier(12, 22, 4) + tier(10, 20, 15) + tier(7.5, 17, 27);
}

function roundTree(x, y, s, trunk, leaf) {
  return (
    rect(x - 1.8 * s, y - 14 * s, 3.6 * s, 15 * s, trunk) +
    tag('ellipse', { cx: x, cy: y - 22 * s, rx: 12 * s, ry: 14 * s, fill: leaf }) +
    tag('ellipse', { cx: x - 6 * s, cy: y - 17 * s, rx: 8 * s, ry: 9 * s, fill: leaf })
  );
}

function palm(x, y, s, color, lean = 1) {
  const topX = x + 34 * s * lean;
  const topY = y - 120 * s;
  const trunk = path(`M${r1(x)},${r1(y)} Q${r1(x + 4 * s * lean)},${r1(y - 70 * s)} ${r1(topX)},${r1(topY)}`, 'none', {
    stroke: color,
    'stroke-width': 5 * s,
    'stroke-linecap': 'round',
  });
  let fronds = '';
  [-155, -125, -95, -60, -25, 5, 30].forEach((a) => {
    fronds += tag(
      'g',
      { transform: `translate(${r1(topX)} ${r1(topY)}) rotate(${a}) scale(${r1(s)})` },
      path('M0,0 Q26,-26 70,-6 Q32,-12 0,0 Z', color),
    );
  });
  return trunk + fronds;
}

function cyclist(x, y, s, color) {
  const wheel = (cx) => circle(cx, 0, 14, 'none', { stroke: color, 'stroke-width': 3 });
  const frame = path('M-24,0 L-4,0 L-9,-22 L15,-24 L24,0 M-4,0 L15,-24 M-9,-22 L-12,-26', 'none', {
    stroke: color,
    'stroke-width': 3,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
  });
  const bars = path('M15,-24 L19,-30', 'none', { stroke: color, 'stroke-width': 3, 'stroke-linecap': 'round' });
  const rider = path('M-9,-27 L8,-44 L19,-31 M-9,-27 L2,-13 L-2,2', 'none', {
    stroke: color,
    'stroke-width': 4.5,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
  });
  const head = circle(12, -52, 5.5, color) + path('M6,-55 Q12,-62 19,-55 Z', color);
  return tag(
    'g',
    { transform: `translate(${r1(x)} ${r1(y)}) scale(${r1(s)})` },
    wheel(-24) + wheel(24) + frame + bars + rider + head,
  );
}

function umbrella(x, y, s, a, b) {
  return (
    rect(x - 1.2 * s, y - 52 * s, 2.4 * s, 54 * s, '#6b5a4a') +
    path(`M${r1(x - 34 * s)},${r1(y - 50 * s)} Q${r1(x)},${r1(y - 88 * s)} ${r1(x + 34 * s)},${r1(y - 50 * s)} Z`, a) +
    path(
      `M${r1(x - 12 * s)},${r1(y - 50 * s)} Q${r1(x - 4 * s)},${r1(y - 80 * s)} ${r1(x)},${r1(y - 82 * s)} Q${r1(x + 4 * s)},${r1(y - 80 * s)} ${r1(x + 12 * s)},${r1(y - 50 * s)} Z`,
      b,
    )
  );
}

function birds(rand, n, color) {
  let out = '';
  for (let i = 0; i < n; i += 1) {
    const x = 120 + rand() * 560;
    const y = 70 + rand() * 90;
    const s = 6 + rand() * 6;
    out += path(
      `M${r1(x - s)},${r1(y)} Q${r1(x - s / 2)},${r1(y - s / 1.5)} ${r1(x)},${r1(y)} Q${r1(x + s / 2)},${r1(y - s / 1.5)} ${r1(x + s)},${r1(y)}`,
      'none',
      { stroke: color, 'stroke-width': 1.6, 'stroke-linecap': 'round' },
    );
  }
  return out;
}

function wave(y, amp, phase, color, width, opacity) {
  let d = `M-20,${r1(y)}`;
  for (let x = -20; x <= W + 40; x += 40) d += ` q10,${r1(-amp)} 20,0 t20,0`;
  return path(d, 'none', {
    stroke: color,
    'stroke-width': width,
    opacity,
    'stroke-linecap': 'round',
    transform: `translate(${r1(phase)} 0)`,
  });
}

function windowsGrid(rand, x, y, w, h, color, density = 0.45) {
  let out = '';
  for (let wy = y + 8; wy < y + h - 6; wy += 11) {
    for (let wx = x + 5; wx < x + w - 6; wx += 9) {
      if (rand() < density) out += rect(wx, wy, 4, 5, color, { opacity: 0.55 + rand() * 0.45 });
    }
  }
  return out;
}

// ----------------------------------------------------------------- scenes

function beachScene(p, rand, seed, variant) {
  const horizon = 270 + rand() * 24;
  const sunX = W * (p.sunX + (rand() - 0.5) * 0.08);
  const sunY = horizon - 38 - rand() * 36;
  const sun = sunWithGlow(sunX, sunY, 34, p.sun);
  let body = rect(0, 0, W, horizon + 2, 'url(#sky)') + sun.body;
  body += clouds(rand, 3, p.cloud, 50, 170, 0.55);
  body += birds(rand, 3, p.ink);
  body += rect(0, horizon, W, H - horizon, 'url(#sea)');
  for (let i = 0; i < 6; i += 1) {
    const w = 190 - i * 24;
    body += rect(sunX - w / 2, horizon + 6 + i * 11, w, 3, p.sun, { opacity: 0.38 - i * 0.05, rx: 1.5 });
  }
  for (let i = 0; i < 6; i += 1)
    body += wave(horizon + 24 + i * 17, 3 + i * 0.5, rand() * 40, '#ffffff', 1.5 + i * 0.35, 0.16 + i * 0.05);
  if (rand() < 0.7) {
    const bx = 130 + rand() * 540;
    const by = horizon + 16;
    body +=
      path(
        `M${r1(bx - 16)},${r1(by)} L${r1(bx + 16)},${r1(by)} L${r1(bx + 10)},${r1(by + 6)} L${r1(bx - 11)},${r1(by + 6)} Z`,
        p.ink,
      ) +
      path(`M${r1(bx + 1)},${r1(by - 2)} L${r1(bx + 1)},${r1(by - 24)} L${r1(bx + 13)},${r1(by - 2)} Z`, '#fff8e8', {
        opacity: 0.95,
      });
  }
  const shoreY = H - 118 - rand() * 18;
  body += path(
    `M0,${r1(shoreY + 20)} Q${W * 0.3},${r1(shoreY - 22)} ${W * 0.62},${r1(shoreY + 4)} T${W},${r1(shoreY - 14)} L${W},${H} L0,${H} Z`,
    p.sand,
  );
  body += path(
    `M0,${r1(shoreY + 20)} Q${W * 0.3},${r1(shoreY - 22)} ${W * 0.62},${r1(shoreY + 4)} T${W},${r1(shoreY - 14)}`,
    'none',
    { stroke: '#ffffff', 'stroke-width': 3, opacity: 0.7 },
  );
  body += path(
    `M0,${r1(shoreY + 70)} Q${W * 0.4},${r1(shoreY + 36)} ${W},${r1(shoreY + 64)} L${W},${H} L0,${H} Z`,
    p.shade,
    { opacity: 0.55 },
  );
  const leftPalm = rand() < 0.5;
  body += palm(leftPalm ? 92 : W - 96, H - 24, 1.1, p.ink, leftPalm ? 1 : -1);
  if (rand() < 0.8) body += palm(leftPalm ? 152 : W - 160, H - 8, 0.7, p.ink, leftPalm ? 1 : -1);
  body += umbrella(W * (0.42 + rand() * 0.16), H - 46, 1, '#e8553d', '#fff3df');
  return {
    defs:
      skyDefs('sky', p.sky) +
      sun.defs +
      linear(
        'sea',
        p.sea.map((c, i) => [i / (p.sea.length - 1), c]),
      ),
    body,
  };
}

function hillScene(p, rand, seed, variant, snow) {
  const horizon = 282 + rand() * 36;
  const sunX = W * (p.sunX + (rand() - 0.5) * 0.1);
  const sun = sunWithGlow(sunX, 190 + rand() * 40, 30, p.sun, 'h');
  let defs =
    skyDefs('sky', p.sky) +
    sun.defs +
    linear('mist', [
      [0, p.mist, 0],
      [0.6, p.mist, 0.55],
      [1, p.mist, 0],
    ]);
  let body = rect(0, 0, W, H, 'url(#sky)') + sun.body + clouds(rand, 2, '#ffffff', 60, 150, 0.45);
  if (snow) {
    defs += linear(
      'snow',
      [
        [0, '#ffffff'],
        [0.3, '#f1f4fa'],
        [0.55, p.far],
      ],
      { x1: 0, y1: 120, x2: 0, y2: 330, units: 'userSpaceOnUse' },
    );
    body += ridge(rand, { y: horizon + 20, amp: 210, color: p.far, jag: true, fill: 'url(#snow)' });
  } else {
    body += ridge(rand, { y: horizon + 10, amp: 150, color: p.far, jag: true });
  }
  body += rect(0, horizon - 30, W, 90, 'url(#mist)');
  body += ridge(rand, { y: horizon + 70, amp: 90, color: p.mid });
  body += rect(0, horizon + 5, W, 90, 'url(#mist)', { opacity: 0.7 });
  body += ridge(rand, { y: horizon + 150, amp: 80, color: p.near });
  for (let i = 0; i < 14; i += 1)
    body += pine(30 + i * 58 + rand() * 30, horizon + 190 + rand() * 20, 0.75 + rand() * 0.5, p.near);
  body += path(
    `M0,${H} L0,${horizon + 200} Q${W * 0.35},${horizon + 150} ${W * 0.7},${horizon + 190} T${W},${horizon + 170} L${W},${H} Z`,
    p.front,
  );
  for (let i = 0; i < 9; i += 1)
    body += pine(10 + i * 100 + rand() * 60, H - 4 - rand() * 36, 1.5 + rand() * 1.4, p.front);
  // A winding trail
  const trail = path(
    `M${W * 0.34},${H} C${W * 0.42},${H - 60} ${W * 0.3},${H - 90} ${W * 0.46},${H - 126} S${W * 0.58},${H - 168} ${W * 0.56},${H - 196}`,
    'none',
    { stroke: p.mist, 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0.6 },
  );
  body += seed & 1 ? `<g transform="translate(${W} 0) scale(-1 1)">${trail}</g>` : trail;
  return { defs, body };
}

function cyclingScene(p, rand, seed, variant) {
  const hy = 268 + rand() * 20;
  const vx = W * (0.46 + rand() * 0.14);
  const sunX = W * (p.sunX + (rand() - 0.5) * 0.06);
  const sun = sunWithGlow(sunX, hy - 46 - rand() * 30, 32, p.sun, 'c');
  let body = rect(0, 0, W, H, 'url(#sky)') + sun.body + clouds(rand, 3, '#ffffff', 50, 150, 0.5);
  body += ridge(rand, { y: hy + 4, amp: 70, color: p.hill[0] });
  body += ridge(rand, { y: hy + 14, amp: 40, color: p.hill[1] });
  body += rect(0, hy + 10, W, H - hy - 10, p.field);
  // crop rows fanning out from the vanishing point
  for (let i = -9; i <= 9; i += 1) {
    if (Math.abs(i) < 2) continue;
    body += path(`M${r1(vx)},${r1(hy + 10)} L${r1(vx + i * 150)},${H}`, 'none', {
      stroke: '#ffffff',
      'stroke-width': 1.5,
      opacity: 0.12,
    });
  }
  const left = (t) => lerp(vx - 4, -W * 0.08, t);
  const right = (t) => lerp(vx + 4, W * 1.08, t);
  body += path(
    `M${r1(left(0))},${r1(hy + 10)} L${r1(right(0))},${r1(hy + 10)} L${r1(right(1))},${H} L${r1(left(1))},${H} Z`,
    p.road,
  );
  for (let i = 0; i < 9; i += 1) {
    const t0 = (i / 9) ** 1.7;
    const t1 = t0 + 0.05 + t0 * 0.06;
    const y0 = lerp(hy + 10, H, t0);
    const y1 = lerp(hy + 10, H, Math.min(1, t1));
    const w0 = 1 + 9 * t0;
    const w1 = 1 + 9 * Math.min(1, t1);
    const cx0 = lerp(vx, W * 0.5, t0);
    const cx1 = lerp(vx, W * 0.5, Math.min(1, t1));
    body += path(
      `M${r1(cx0 - w0)},${r1(y0)} L${r1(cx0 + w0)},${r1(y0)} L${r1(cx1 + w1)},${r1(y1)} L${r1(cx1 - w1)},${r1(y1)} Z`,
      p.line,
      { opacity: 0.85 },
    );
  }
  for (let i = 0; i < 7; i += 1) {
    const t = 0.1 + (i / 7) ** 1.5 * 0.85;
    const y = lerp(hy + 12, H - 4, t);
    const s = 0.25 + 2.1 * t * t;
    body += roundTree(left(t) - 24 * s - 6, y, s, '#4a3b30', p.tree);
    body += roundTree(right(t) + 26 * s + 6, y, s, '#4a3b30', p.tree);
  }
  body += cyclist(W * 0.5 + (rand() - 0.5) * 40, H - 92, 2.1, p.ink);
  return { defs: skyDefs('sky', p.sky) + sun.defs, body };
}

function partyScene(p, rand, seed, variant) {
  let body = rect(0, 0, W, H, 'url(#sky)');
  for (let i = 0; i < 55; i += 1)
    body += circle(rand() * W, rand() * 220, 0.7 + rand() * 1.1, '#ffffff', { opacity: 0.3 + rand() * 0.6 });
  const mx = 90 + rand() * 620;
  body += circle(mx, 92, 26, p.moon) + circle(mx + 11, 86, 23, p.sky[0], { opacity: 0.96 });
  const skyline = (baseY, color, minH, maxH, windows) => {
    let out = '';
    let x = -10;
    while (x < W) {
      const w = 40 + rand() * 54;
      const h = minH + rand() * (maxH - minH);
      out += rect(x, baseY - h, w, h + (H - baseY), color);
      if (rand() < 0.3) out += rect(x + w / 2 - 1, baseY - h - 18, 2, 18, color);
      if (windows) out += windowsGrid(rand, x, baseY - h, w, h, p.glow, 0.42);
      x += w + rand() * 6;
    }
    return out;
  };
  body += skyline(360, p.far, 70, 190, false);
  body += skyline(400, p.near, 50, 130, true);
  // bokeh
  for (let i = 0; i < 16; i += 1)
    body += circle(rand() * W, 150 + rand() * 230, 8 + rand() * 20, i % 3 === 0 ? p.accent : p.glow, {
      opacity: 0.08 + rand() * 0.12,
    });
  // string lights
  const strand = (y0, sag, x0, x1, n) => {
    let out = path(`M${x0},${y0} Q${(x0 + x1) / 2},${y0 + sag} ${x1},${y0}`, 'none', {
      stroke: '#0b0820',
      'stroke-width': 1.6,
    });
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const x = lerp(x0, x1, t);
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag) + t * t * y0;
      out +=
        circle(x, y + 6, 12, 'url(#bulb)', { opacity: 0.9 }) + circle(x, y + 5, 3.4, i % 4 === 0 ? p.accent : p.glow);
    }
    return out;
  };
  body += strand(40 + rand() * 20, 44, -10, W * 0.56, 14);
  body += strand(76 + rand() * 20, 56, W * 0.3, W + 10, 15);
  // rooftop railing and floor
  body += rect(0, H - 96, W, 96, p.near);
  body += rect(0, H - 100, W, 5, '#0b0820', { opacity: 0.7 });
  for (let x = 12; x < W; x += 26) body += rect(x, H - 140, 3, 42, '#0b0820', { opacity: 0.55 });
  body += rect(0, H - 142, W, 4, '#0b0820', { opacity: 0.55 });
  for (let i = 0; i < 5; i += 1) {
    const tx = 90 + i * 150 + rand() * 50;
    body +=
      tag('ellipse', { cx: tx, cy: H - 52, rx: 44, ry: 10, fill: p.glow, opacity: 0.1 }) +
      circle(tx, H - 62, 6, p.glow, { opacity: 0.9 }) +
      rect(tx - 1, H - 58, 2, 14, '#0b0820');
  }
  return { defs: skyDefs('sky', p.sky) + radial('bulb', p.glow, 0.85), body };
}

// ------------------------------------------------------------ city skylines

const MOTIFS = {
  highrise(x, y, s, c, light, rand) {
    const w = 38 * s;
    const h = (110 + rand() * 60) * s;
    return (
      rect(x - w / 2, y - h, w, h, c) +
      rect(x - 1, y - h - 18 * s, 2, 18 * s, c) +
      windowsGrid(rand, x - w / 2, y - h, w, h, light, 0.4)
    );
  },
  dome(x, y, s, c, light) {
    let out = rect(x - 40 * s, y - 44 * s, 80 * s, 44 * s, c) + rect(x - 23 * s, y - 62 * s, 46 * s, 18 * s, c);
    out += path(
      `M${r1(x - 27 * s)},${r1(y - 62 * s)} C${r1(x - 27 * s)},${r1(y - 104 * s)} ${r1(x + 27 * s)},${r1(y - 104 * s)} ${r1(x + 27 * s)},${r1(y - 62 * s)} Z`,
      c,
    );
    out += rect(x - 1.2 * s, y - 118 * s, 2.4 * s, 16 * s, c) + circle(x, y - 119 * s, 2.6 * s, c);
    for (const dx of [-36, 36])
      out +=
        rect(x + dx * s - 5 * s, y - 58 * s, 10 * s, 14 * s, c) +
        path(
          `M${r1(x + dx * s - 6 * s)},${r1(y - 58 * s)} Q${r1(x + dx * s)},${r1(y - 76 * s)} ${r1(x + dx * s + 6 * s)},${r1(y - 58 * s)} Z`,
          c,
        );
    for (let i = -2; i <= 2; i += 1)
      out += path(
        `M${r1(x + i * 14 * s - 4 * s)},${r1(y)} L${r1(x + i * 14 * s - 4 * s)},${r1(y - 18 * s)} Q${r1(x + i * 14 * s)},${r1(y - 25 * s)} ${r1(x + i * 14 * s + 4 * s)},${r1(y - 18 * s)} L${r1(x + i * 14 * s + 4 * s)},${r1(y)} Z`,
        light,
        { opacity: 0.35 },
      );
    return out;
  },
  minaret(x, y, s, c, light) {
    const tower = (dx) => {
      const tx = x + dx * s;
      return (
        rect(tx - 7 * s, y - 118 * s, 14 * s, 118 * s, c) +
        rect(tx - 11 * s, y - 86 * s, 22 * s, 5 * s, c) +
        rect(tx - 11 * s, y - 52 * s, 22 * s, 5 * s, c) +
        path(
          `M${r1(tx - 8 * s)},${r1(y - 118 * s)} Q${r1(tx)},${r1(y - 150 * s)} ${r1(tx + 8 * s)},${r1(y - 118 * s)} Z`,
          c,
        ) +
        rect(tx - 0.8 * s, y - 160 * s, 1.6 * s, 14 * s, c)
      );
    };
    let out = tower(-34) + tower(34) + rect(x - 36 * s, y - 70 * s, 72 * s, 70 * s, c);
    out += path(
      `M${r1(x - 16 * s)},${r1(y)} L${r1(x - 16 * s)},${r1(y - 34 * s)} Q${r1(x)},${r1(y - 56 * s)} ${r1(x + 16 * s)},${r1(y - 34 * s)} L${r1(x + 16 * s)},${r1(y)} Z`,
      light,
      { opacity: 0.3 },
    );
    return out;
  },
  temple(x, y, s, c, light) {
    let out = '';
    [92, 76, 60, 45, 31].forEach((w, i) => {
      out += rect(x - (w / 2) * s, y - (i + 1) * 15 * s, w * s, 15 * s, c);
      if (i < 3)
        out += rect(x - (w / 2 - 6) * s, y - (i + 1) * 15 * s + 5 * s, (w - 12) * s, 4 * s, light, { opacity: 0.22 });
    });
    out +=
      path(
        `M${r1(x - 12 * s)},${r1(y - 75 * s)} Q${r1(x)},${r1(y - 104 * s)} ${r1(x + 12 * s)},${r1(y - 75 * s)} Z`,
        c,
      ) +
      rect(x - 1 * s, y - 118 * s, 2 * s, 16 * s, c) +
      circle(x, y - 119 * s, 3 * s, c);
    return out;
  },
  fort(x, y, s, c, light) {
    let out = rect(x - 84 * s, y - 50 * s, 168 * s, 50 * s, c);
    for (let i = 0; i < 10; i += 1) out += rect(x - 84 * s + i * 18.6 * s, y - 58 * s, 10 * s, 9 * s, c);
    for (const dx of [-84, 84]) {
      const tx = x + dx * s;
      out += rect(tx - 14 * s, y - 84 * s, 28 * s, 84 * s, c);
      for (let i = 0; i < 3; i += 1) out += rect(tx - 14 * s + i * 10.5 * s, y - 93 * s, 7 * s, 10 * s, c);
    }
    out += path(
      `M${r1(x - 14 * s)},${r1(y)} L${r1(x - 14 * s)},${r1(y - 26 * s)} Q${r1(x)},${r1(y - 44 * s)} ${r1(x + 14 * s)},${r1(y - 26 * s)} L${r1(x + 14 * s)},${r1(y)} Z`,
      light,
      { opacity: 0.28 },
    );
    out += path(
      `M${r1(x - 20 * s)},${r1(y - 50 * s)} Q${r1(x)},${r1(y - 86 * s)} ${r1(x + 20 * s)},${r1(y - 50 * s)} Z`,
      c,
    );
    return out;
  },
  church(x, y, s, c, light) {
    let out =
      rect(x - 6 * s, y - 46 * s, 58 * s, 46 * s, c) +
      path(
        `M${r1(x - 10 * s)},${r1(y - 46 * s)} L${r1(x + 23 * s)},${r1(y - 78 * s)} L${r1(x + 56 * s)},${r1(y - 46 * s)} Z`,
        c,
      );
    out +=
      rect(x - 30 * s, y - 84 * s, 24 * s, 84 * s, c) +
      path(
        `M${r1(x - 32 * s)},${r1(y - 84 * s)} L${r1(x - 18 * s)},${r1(y - 120 * s)} L${r1(x - 4 * s)},${r1(y - 84 * s)} Z`,
        c,
      );
    out += rect(x - 19 * s, y - 138 * s, 2 * s, 20 * s, c) + rect(x - 24 * s, y - 132 * s, 12 * s, 2 * s, c);
    out += path(
      `M${r1(x + 14 * s)},${r1(y)} L${r1(x + 14 * s)},${r1(y - 22 * s)} Q${r1(x + 23 * s)},${r1(y - 34 * s)} ${r1(x + 32 * s)},${r1(y - 22 * s)} L${r1(x + 32 * s)},${r1(y)} Z`,
      light,
      { opacity: 0.3 },
    );
    return out;
  },
  palm(x, y, s, c) {
    return palm(x, y, 0.8 * s, c, 1);
  },
  peak(x, y, s, c, light, rand, snow) {
    const w = 190 * s;
    const h = (130 + rand() * 40) * s;
    let out = path(
      `M${r1(x - w / 2)},${r1(y)} L${r1(x - w * 0.08)},${r1(y - h)} L${r1(x + w * 0.04)},${r1(y - h * 0.9)} L${r1(x + w * 0.12)},${r1(y - h * 0.98)} L${r1(x + w / 2)},${r1(y)} Z`,
      c,
    );
    if (snow)
      out += path(
        `M${r1(x - w * 0.08)},${r1(y - h)} L${r1(x - w * 0.17)},${r1(y - h * 0.72)} L${r1(x - w * 0.09)},${r1(y - h * 0.78)} L${r1(x - w * 0.02)},${r1(y - h * 0.68)} L${r1(x + w * 0.05)},${r1(y - h * 0.78)} L${r1(x + w * 0.14)},${r1(y - h * 0.7)} L${r1(x + w * 0.12)},${r1(y - h * 0.98)} L${r1(x + w * 0.04)},${r1(y - h * 0.9)} Z`,
        '#ffffff',
        { opacity: 0.92 },
      );
    return out;
  },
  pine(x, y, s, c) {
    return pine(x, y, 2.4 * s, c) + pine(x + 38 * s, y + 2, 1.7 * s, c) + pine(x - 36 * s, y + 3, 1.9 * s, c);
  },
  lighthouse(x, y, s, c, light) {
    let out = path(
      `M${r1(x - 13 * s)},${r1(y)} L${r1(x - 8 * s)},${r1(y - 96 * s)} L${r1(x + 8 * s)},${r1(y - 96 * s)} L${r1(x + 13 * s)},${r1(y)} Z`,
      c,
    );
    out +=
      rect(x - 12 * s, y - 100 * s, 24 * s, 5 * s, c) +
      rect(x - 7 * s, y - 118 * s, 14 * s, 18 * s, light, { opacity: 0.9 }) +
      path(
        `M${r1(x - 11 * s)},${r1(y - 118 * s)} L${r1(x)},${r1(y - 134 * s)} L${r1(x + 11 * s)},${r1(y - 118 * s)} Z`,
        c,
      );
    out += path(
      `M${r1(x + 7 * s)},${r1(y - 110 * s)} L${r1(x + 170 * s)},${r1(y - 140 * s)} L${r1(x + 170 * s)},${r1(y - 84 * s)} Z`,
      light,
      { opacity: 0.22 },
    );
    out +=
      rect(x - 10.5 * s, y - 64 * s, 21 * s, 9 * s, light, { opacity: 0.35 }) +
      rect(x - 8.5 * s, y - 36 * s, 17 * s, 9 * s, light, { opacity: 0.35 });
    return out;
  },
  stupa(x, y, s, c, light) {
    let out = rect(x - 46 * s, y - 10 * s, 92 * s, 10 * s, c) + rect(x - 38 * s, y - 20 * s, 76 * s, 10 * s, c);
    out += path(
      `M${r1(x - 34 * s)},${r1(y - 20 * s)} C${r1(x - 34 * s)},${r1(y - 78 * s)} ${r1(x + 34 * s)},${r1(y - 78 * s)} ${r1(x + 34 * s)},${r1(y - 20 * s)} Z`,
      c,
    );
    out += rect(x - 9 * s, y - 84 * s, 18 * s, 12 * s, c);
    for (let i = 0; i < 5; i += 1) out += rect(x - (7 - i) * s, y - (90 + i * 5) * s, (14 - 2 * i) * s, 4 * s, c);
    out += circle(x, y - 118 * s, 2.5 * s, c);
    out += path(
      `M${r1(x - 60 * s)},${r1(y - 8 * s)} L${r1(x)},${r1(y - 118 * s)} L${r1(x + 60 * s)},${r1(y - 8 * s)}`,
      'none',
      { stroke: light, 'stroke-width': 1, opacity: 0.35 },
    );
    return out;
  },
  bridge(x, y, s, c) {
    const deck = y - 16 * s;
    let out = rect(x - 120 * s, deck, 240 * s, 5 * s, c);
    for (const dx of [-70, 70])
      out +=
        rect(x + dx * s - 4 * s, deck - 72 * s, 8 * s, 90 * s, c) +
        rect(x + dx * s - 7 * s, deck - 76 * s, 14 * s, 6 * s, c);
    const top = deck - 70 * s;
    out += path(
      `M${r1(x - 120 * s)},${r1(deck - 4 * s)} Q${r1(x - 96 * s)},${r1(top)} ${r1(x - 70 * s)},${r1(top)} Q${r1(x)},${r1(deck - 8 * s)} ${r1(x + 70 * s)},${r1(top)} Q${r1(x + 96 * s)},${r1(top)} ${r1(x + 120 * s)},${r1(deck - 4 * s)}`,
      'none',
      { stroke: c, 'stroke-width': 2.4 * s },
    );
    for (let i = -11; i <= 11; i += 1) {
      const hx = x + i * 10 * s;
      const t = Math.abs(i * 10) / 70;
      const hy =
        Math.abs(i * 10) <= 70 ? lerp(deck - 8 * s, top, t * t) : lerp(top, deck - 4 * s, (Math.abs(i * 10) - 70) / 50);
      out += rect(hx - 0.5 * s, hy, 1 * s, deck - hy, c, { opacity: 0.8 });
    }
    return out;
  },
};

function citySkyline(city, rand, seed) {
  const p = CITY_SKIES[seed % CITY_SKIES.length];
  const sunX = W * (0.2 + rand() * 0.6);
  const horizon = 330;
  const sun = sunWithGlow(sunX, horizon - 60 - rand() * 50, 30, p.sun, 'k');
  let defs =
    skyDefs('sky', p.sky) +
    sun.defs +
    linear('ground', [
      [0, p.near],
      [1, p.near],
    ]);
  let body = rect(0, 0, W, H, 'url(#sky)') + sun.body + clouds(rand, 3, '#ffffff', 50, 170, 0.35);

  const filler = (baseY, color, minH, maxH) => {
    let out = '';
    let x = -20;
    while (x < W + 20) {
      const w = 26 + rand() * 40;
      const h = minH + rand() * (maxH - minH);
      out += rect(x, baseY - h, w, h, color);
      x += w + rand() * 4;
    }
    return out;
  };
  body += filler(horizon + 40, p.far, 26, 80);
  body += filler(horizon + 55, p.mid, 22, 58);

  const motifs = city.motifs ?? [];
  const slots = [W * 0.2, W * 0.5, W * 0.8];
  motifs.forEach((m, i) => {
    const draw = MOTIFS[m];
    if (!draw) return;
    const x = slots[i % slots.length] + (rand() - 0.5) * 60;
    const s = 1.05 + rand() * 0.45;
    const baseY = horizon + 62;
    body += tag('g', { opacity: i === 1 ? 1 : 0.96 }, draw(x, baseY, s, p.near, p.sun, rand, city.snow));
  });
  body += rect(0, horizon + 60, W, H - horizon - 60, p.near);
  for (let i = 0; i < 12; i += 1) {
    const x = rand() * W;
    body += rect(x, horizon + 80 + rand() * 90, 20 + rand() * 60, 2, p.sun, { opacity: 0.1 + rand() * 0.1 });
  }
  for (let i = 0; i < 6; i += 1)
    body += roundTree(30 + i * 150 + rand() * 60, H - 10, 1.4 + rand() * 0.6, p.near, p.near);
  return { defs, body };
}

// -------------------------------------------------------------------- api

/**
 * @param {object} opts
 * @param {'Beaches'|'Hillside'|'Cycling'|'Party'|'City'} opts.kind
 * @param {string} opts.seed        any stable string (an id)
 * @param {number} [opts.variant]   0, 1 or 2: different light and layout
 * @param {object} [opts.city]      for kind "City": { motifs, snow }
 * @param {boolean} [opts.snow]     snow-capped peaks for hillside scenes
 */
export function sceneSVG({ kind, seed, variant = 0, city, snow = false }) {
  const hash = hashString(`${kind}|${seed}|${variant}`);
  const rand = mulberry32(hash);
  let parts;
  if (kind === 'City') parts = citySkyline(city ?? {}, rand, hash >>> 4);
  else {
    const palettes = PALETTES[kind] ?? PALETTES.Beaches;
    // Rotate the starting palette per adventure so a grid of cards mixes sunrise, midday and dusk.
    const base = hashString(`${kind}|${seed}`) % palettes.length;
    const palette = palettes[(variant + base) % palettes.length];
    if (kind === 'Hillside') parts = hillScene(palette, rand, hash, variant, snow);
    else if (kind === 'Cycling') parts = cyclingScene(palette, rand, hash, variant);
    else if (kind === 'Party') parts = partyScene(palette, rand, hash, variant);
    else parts = beachScene(palette, rand, hash, variant);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${parts.defs}</defs>${parts.body}</svg>`;
}

const cache = new Map();

/** A data: URI for use as an <img src>. Memoised, since the same scene is often shown twice. */
export function sceneURI(opts) {
  const key = `${opts.kind}|${opts.seed}|${opts.variant ?? 0}|${opts.snow ? 1 : 0}`;
  let uri = cache.get(key);
  if (!uri) {
    uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sceneSVG(opts))}`;
    cache.set(key, uri);
  }
  return uri;
}

/** Picks the scene options for a catalogue entry. */
export function adventureScene(adventure, city, variant = 0) {
  return { kind: adventure.category, seed: adventure.id, variant, snow: Boolean(city?.snow) };
}

export function cityScene(city) {
  return { kind: 'City', seed: city.id, city };
}
