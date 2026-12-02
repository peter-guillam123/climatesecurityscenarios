// The expert group's graph, redrawn as something you can play with.
// It is a schematic, as it is in the report: no real data, not to scale.

import { svg, h, lerp, easeInOut, reducedMotion } from './util.js';
import { PATHWAYS } from './content.js';

const W = 400;
const H = 284;
const X0 = 36;
const X1 = 390;
const TODAY = 132;
const TOP = 26;
const FLOOR = 240;
const SHUT = 198;
const N = 64; // samples from today to the right-hand edge

const COLOURS = { forestalled: '#22b3a0', offramp: '#cc9022', shutdown: '#ec4f4f' };

const before = (x) => 62 + ((x - X0) / (TODAY - X0)) * 42;
const shut = (d) => 104 + 0.33 * d + 0.0003 * d * d;
const slope = (d) => 0.33 + 0.0006 * d;

// A path that follows the decline until action starts, then levels off.
function acted(d, start, tau, recover) {
  if (d <= start) return shut(d);
  const eased = shut(start) + slope(start) * tau * (1 - Math.exp(-(d - start) / tau));
  const later = Math.max(0, d - start - 55);
  return eased - recover * later;
}

const CURVES = {
  forestalled: (d) => acted(d, 26, 30, 0.075),
  offramp: (d) => acted(d, 150, 38, 0.04),
  shutdown: (d) => shut(d),
};

const xs = Array.from({ length: N }, (_, i) => TODAY + ((X1 - TODAY) * i) / (N - 1));
const sample = (fn) => xs.map((x) => fn(x - TODAY));
const toPath = (ys) => ys.map((y, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${y.toFixed(1)}`).join('');

// A repeatable scatter of thin grey lines, like the report's ensemble.
function ensemble(locked) {
  let seed = locked ? 11 : 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const lines = [];
  for (let n = 0; n < 30; n++) {
    const w = locked ? 0.86 + rnd() * 0.3 : rnd() * 1.12;
    const a1 = 3 + rnd() * 4;
    const a2 = 2 + rnd() * 3;
    const p1 = rnd() * 6.28;
    const p2 = rnd() * 6.28;
    const f1 = 0.035 + rnd() * 0.03;
    const f2 = 0.09 + rnd() * 0.05;
    const shift = (rnd() - 0.5) * 16;
    let d = '';
    for (let x = X0; x <= X1; x += 6) {
      const noise = a1 * Math.sin(x * f1 + p1) + a2 * Math.sin(x * f2 + p2) + shift;
      let y;
      if (x <= TODAY) y = before(x);
      else {
        const dd = x - TODAY;
        y = lerp(CURVES.forestalled(dd), CURVES.shutdown(dd), w);
      }
      d += `${d ? 'L' : 'M'}${x},${(y + noise).toFixed(1)}`;
    }
    lines.push(d);
  }
  return lines;
}

function chart({ locked }) {
  const root = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: `pw-svg${locked ? ' is-locked' : ''}`,
    role: 'img',
    'aria-label': locked
      ? 'Schematic graph. AMOC strength falls over time to the shutdown line whatever action is taken. Red shading deepens to the right.'
      : 'Schematic graph of AMOC strength over time, with a shutdown line near the bottom and one highlighted pathway from today.',
  });

  if (locked) {
    const bands = 9;
    const bw = (X1 - X0) / bands;
    for (let i = 0; i < bands; i++) {
      root.append(svg('rect', { x: X0 + i * bw, y: TOP, width: bw + 0.5, height: FLOOR - TOP, fill: '#ec4f4f', opacity: (0.05 + (i / (bands - 1)) * 0.42).toFixed(3) }));
    }
  }

  const g = svg('g', { class: 'pw-ensemble' });
  ensemble(locked).forEach((d, i) => g.append(svg('path', { d, style: `--i:${i}`, pathLength: 1 })));
  root.append(g);

  root.append(
    svg('line', { x1: X0, y1: TOP - 8, x2: X0, y2: FLOOR, class: 'pw-axis' }),
    svg('line', { x1: X0, y1: FLOOR, x2: X1 + 4, y2: FLOOR, class: 'pw-axis' }),
    svg('path', { d: `M${X0 - 4},${TOP - 4}L${X0},${TOP - 11}L${X0 + 4},${TOP - 4}`, class: 'pw-arrow' }),
    svg('path', { d: `M${X1},${FLOOR - 4}L${X1 + 7},${FLOOR}L${X1},${FLOOR + 4}`, class: 'pw-arrow' }),
    svg('line', { x1: TODAY, y1: TOP, x2: TODAY, y2: FLOOR, class: 'pw-dash' }),
    svg('line', { x1: X0, y1: SHUT, x2: X1, y2: SHUT, class: 'pw-dash' }),
    svg('text', { x: TODAY, y: TOP - 8, class: 'pw-label', 'text-anchor': 'middle' }, 'Today'),
    svg('text', { x: X0 + 6, y: SHUT - 7, class: 'pw-label' }, 'Shutdown'),
    svg('text', { x: (X0 + X1) / 2, y: FLOOR + 26, class: 'pw-label', 'text-anchor': 'middle' }, 'Time'),
    svg('text', { x: 14, y: (TOP + FLOOR) / 2, class: 'pw-label', 'text-anchor': 'middle', transform: `rotate(-90 14 ${(TOP + FLOOR) / 2})` }, 'AMOC strength'),
  );

  const glow = svg('path', { class: 'pw-glow', fill: 'none' });
  const line = svg('path', { class: 'pw-line', fill: 'none' });
  const dot = svg('circle', { r: 4.5, class: 'pw-dot' });
  const start = svg('circle', { r: 4, cx: TODAY, cy: before(TODAY), class: 'pw-start' });
  const tag = svg('text', { class: 'pw-tag', 'text-anchor': 'end' });
  root.append(glow, line, start, dot, tag);

  let ys = sample(CURVES.shutdown);
  let raf = 0;
  const paint = (colour, label) => {
    const d = toPath(ys);
    line.setAttribute('d', d);
    glow.setAttribute('d', d);
    line.setAttribute('stroke', colour);
    glow.setAttribute('stroke', colour);
    dot.setAttribute('fill', colour);
    const end = ys[N - 1];
    dot.setAttribute('cx', X1);
    dot.setAttribute('cy', end);
    tag.textContent = label;
    tag.setAttribute('x', X1 - 8);
    // Sit the label above the line, or below it when the line is high.
    tag.setAttribute('y', end > 150 ? end - 12 : end + 22);
  };

  function set(id, instant) {
    const shown = locked ? 'shutdown' : id;
    const target = sample(CURVES[shown]);
    const colour = COLOURS[shown];
    const label = PATHWAYS.open.options.find((o) => o.id === shown).label;
    cancelAnimationFrame(raf);
    if (instant || reducedMotion()) {
      ys = target;
      paint(colour, label);
      return;
    }
    const from = ys.slice();
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 750);
      const e = easeInOut(t);
      ys = from.map((y, i) => lerp(y, target[i], e));
      paint(colour, label);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  return { el: root, set };
}

export function pathways(initial = 'forestalled', onChange) {
  const open = chart({ locked: false });
  const locked = chart({ locked: true });
  const status = h('p', { class: 'pw-status', 'aria-live': 'polite' });
  const lockedStatus = h('p', { class: 'pw-status' });

  const update = (id, instant) => {
    const o = PATHWAYS.open.options.find((x) => x.id === id);
    open.set(id, instant);
    locked.set(id, instant);
    status.replaceChildren(h('strong', { style: { color: COLOURS[id] } }, o.label), ` ${o.text}.`);
    lockedStatus.replaceChildren(
      h('strong', { style: { color: COLOURS.shutdown } }, 'Shutdown'),
      id === 'shutdown' ? ` ${PATHWAYS.locked.text}.` : ` ${o.control} changes nothing here. ${PATHWAYS.locked.text}.`,
    );
  };

  const control = h('fieldset', { class: 'seg' }, h('legend', { class: 'seg-legend' }, 'What does the world do?'));
  const row = h('div', { class: 'seg-row' });
  PATHWAYS.open.options.forEach((o) => {
    const input = h('input', { type: 'radio', name: 'pw', id: `pw-${o.id}`, value: o.id, checked: o.id === initial });
    input.addEventListener('change', () => {
      update(o.id);
      if (onChange) onChange(o.id);
    });
    row.append(h('label', { class: 'seg-item', for: `pw-${o.id}` }, input, h('span', null, o.control)));
  });
  control.append(row);

  const el = h(
    'div',
    { class: 'pw' },
    control,
    h(
      'div',
      { class: 'pw-grid' },
      h('figure', { class: 'pw-fig' }, h('figcaption', { class: 'pw-title' }, h('span', { class: 'pw-world' }, 'World A'), PATHWAYS.open.title), open.el, status),
      h(
        'figure',
        { class: 'pw-fig pw-fig-locked' },
        h('figcaption', { class: 'pw-title' }, h('span', { class: 'pw-world' }, 'World B'), PATHWAYS.locked.title),
        locked.el,
        lockedStatus,
        h('p', { class: 'pw-shade' }, h('span', { class: 'pw-shade-bar', 'aria-hidden': 'true' }), PATHWAYS.locked.shade, '.'),
      ),
    ),
  );
  update(initial, true);
  return el;
}
