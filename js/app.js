// The engine: moves between screens, keeps the heads-up display in step
// and tells the globe what to show.

import { Globe } from './globe.js';
import { SCREENS } from './screens.js';
import { CONVEYOR_STEPS, STAGES } from './content.js';
import { h, reducedMotion } from './util.js';

const STORE = 'year2031';
const fresh = () => ({
  choices: {},
  sort: [],
  read: { mid: [], end: [] },
  pathway: 'forestalled',
  recFilter: { area: 'all', group: 'all' },
  last: null,
});

function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE));
    if (saved && saved.choices) return { ...fresh(), ...saved };
  } catch {
    /* private mode or bad data: start fresh */
  }
  return fresh();
}

let state = load();
const save = () => {
  try {
    sessionStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    /* nothing to do */
  }
};

const stage = document.getElementById('stage');
const hud = document.getElementById('hud');
const strip = document.getElementById('strip');
const byId = new Map(SCREENS.map((s, i) => [s.id, { ...s, index: i }]));

const globe = new Globe(document.getElementById('globe'), { reducedMotion: reducedMotion() });
globe.setMarkers(CONVEYOR_STEPS);
globe.load().catch(() => document.body.classList.add('no-globe'));

// --- Where the globe sits for each kind of screen --------------------------
const HUD_H = () => (window.innerWidth < 900 ? 52 : 60);
const isShort = (w, h) => w < 900 && h < 520;
const LAYOUTS = {
  hero: (w, h) =>
    isShort(w, h)
      ? LAYOUTS.wide(w, h)
      : w < 900
      ? { cx: w / 2, cy: HUD_H() + h * 0.19, r: Math.min(w * 0.42, h * 0.17) }
      : { cx: w * 0.7, cy: h * 0.52, r: Math.min(w * 0.27, h * 0.39) },
  side: (w, h) => {
    if (isShort(w, h)) return LAYOUTS.wide(w, h);
    if (w < 900) return { cx: w / 2, cy: HUD_H() + h * 0.165, r: Math.min(w * 0.4, h * 0.15) };
    const panel = Math.min(580, Math.max(420, w * 0.42)) + Math.max(24, w * 0.04);
    return { cx: (panel + w) / 2, cy: h * 0.52, r: Math.min((w - panel) * 0.4, h * 0.37) };
  },
  wide: (w, h) => (w < 900 ? { cx: w * 0.5, cy: h * 0.42, r: w * 0.62 } : { cx: w * 0.88, cy: h * 0.6, r: h * 0.5 }),
  card: (w, h) => (w < 900 ? { cx: w * 0.5, cy: h * 0.5, r: w * 0.7 } : { cx: w * 0.5, cy: h * 0.54, r: h * 0.52 }),
};

const GLOBE_DEFAULTS = {
  zoom: 1, strength: 1, currents: 1, frost: 0, elnino: 0, impacts: 0, era: 0, markers: 0,
  spin: false, selected: null, activeMarker: null, interactive: false,
};

// --- Heads-up display ------------------------------------------------------
const hudStages = hud.querySelector('.hud-stages');
const hudRead = hud.querySelector('.hud-read');
const hudYear = document.getElementById('hud-year');
const hudFill = document.getElementById('hud-fill');
const hudText = document.getElementById('hud-amoc-text');
const hudGauge = document.getElementById('hud-gauge');

const TRACK = [
  { id: 'intro', label: 'Briefing' },
  ...STAGES.map((s) => ({ id: s.id, label: s.name, n: s.n })),
  { id: 'debrief', label: 'Debrief' },
];

function drawStages(current) {
  const at = TRACK.findIndex((t) => t.id === current);
  hudStages.replaceChildren(
    ...TRACK.map((t, i) =>
      h(
        'li',
        { class: i === at ? 'on' : i < at ? 'done' : '', 'aria-current': i === at ? 'step' : null },
        t.n ? h('span', { class: 'hud-n', 'aria-hidden': 'true' }, String(t.n)) : null,
        h('span', { class: 'hud-stage-name' }, t.label),
        i < at ? h('span', { class: 'sr-only' }, ' (done)') : null,
      ),
    ),
  );
}

let yearTimer = 0;
function setYear(text) {
  cancelAnimationFrame(yearTimer);
  const from = parseInt(hudYear.textContent, 10);
  const to = parseInt(text, 10);
  if (reducedMotion() || Number.isNaN(from) || Number.isNaN(to) || String(to) !== text || from === to) {
    hudYear.textContent = text;
    return;
  }
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / 900);
    hudYear.textContent = String(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))));
    if (t < 1) yearTimer = requestAnimationFrame(step);
  };
  yearTimer = requestAnimationFrame(step);
}

function setHud(cfg) {
  hudRead.hidden = !cfg;
  if (!cfg) return;
  setYear(cfg.year);
  const gaugeWrap = hud.querySelector('.hud-amoc');
  gaugeWrap.hidden = cfg.amoc === null || cfg.amoc === undefined;
  if (!gaugeWrap.hidden) {
    hudFill.style.transform = `scaleX(${cfg.amoc})`;
    hudFill.dataset.level = cfg.amoc <= 0.3 ? 'low' : cfg.amoc <= 0.75 ? 'mid' : 'high';
    hudText.textContent = cfg.amocText || '';
    hudGauge.setAttribute('aria-label', `AMOC strength: ${cfg.amocText || ''}`);
  }
}

const STRIPS = {
  scenario: 'A what-if scenario, not a prediction',
  real: 'Out of the scenario: what the real rooms found',
  source: 'An unofficial retelling of Gaming Overshoot',
};

// --- Showing a screen ------------------------------------------------------
let current = null;
let primary = null;

function ctxFor(screen) {
  return {
    state,
    save,
    globe,
    hud: setHud,
    refresh: () => refresh(screen),
    restart: () => {
      state = fresh();
      save();
      go('title');
    },
  };
}

function isReady(screen) {
  return !screen.ready || screen.ready(state);
}

function buildActions(screen) {
  const prev = SCREENS[screen.index - 1];
  const next = SCREENS[screen.index + 1];
  const nav = h('nav', { class: 'actions', 'aria-label': 'Move through the scenario' });
  if (prev) nav.append(h('a', { class: 'btn btn-back', href: `#${prev.id}`, 'aria-label': 'Back' }, h('span', { 'aria-hidden': 'true' }, '←'), h('span', { class: 'btn-back-text' }, 'Back')));
  if (screen.extraActions) nav.append(screen.extraActions(ctxFor(screen)));
  if (next && screen.next !== null) {
    const ready = isReady(screen);
    primary = h(
      'button',
      {
        class: 'btn btn-primary',
        type: 'button',
        'aria-disabled': String(!ready),
        'aria-describedby': ready ? null : 'next-hint',
        onClick: () => {
          if (!isReady(screen)) {
            nav.classList.remove('nudge');
            void nav.offsetWidth;
            nav.classList.add('nudge');
            return;
          }
          go(next.id);
        },
      },
      screen.next || 'Continue',
      h('kbd', { 'aria-hidden': 'true' }, '↵'),
    );
    if (!ready) nav.append(h('span', { class: 'next-hint', id: 'next-hint' }, screen.readyHint || 'Choose one to continue'));
    nav.append(primary);
  } else {
    primary = null;
  }
  return nav;
}

// Redraw the current screen in place, after a choice for instance.
function refresh(screen) {
  const active = document.activeElement;
  const key = active && active.id;
  const scroll = stage.scrollTop;
  draw(screen);
  stage.scrollTop = scroll;
  if (key) document.getElementById(key)?.focus({ preventScroll: true });
}

function draw(screen) {
  const panel = h('section', { class: `panel panel-${screen.layout}`, 'aria-labelledby': 'screen-title' });
  const body = h('div', { class: 'panel-body' }, screen.render(ctxFor(screen)));
  panel.append(body, buildActions(screen));
  stage.replaceChildren(panel);
  return panel;
}

function show(id, { focus = true } = {}) {
  const screen = byId.get(id) || byId.get('title');
  const first = current === null;
  current = screen;
  // Remember the place, so the title screen can offer a way back to it.
  if (screen.id !== 'title') state.last = screen.id;
  save();

  document.body.dataset.layout = screen.layout;
  document.body.dataset.stage = screen.stage;
  document.body.dataset.screen = screen.id;
  document.title = screen.id === 'title' ? 'The year is 2031: a playable climate security scenario' : `${screen.title} · The year is 2031`;

  globe.onSelect = null;
  const panel = draw(screen);
  if (!first) panel.classList.add('is-entering');
  stage.scrollTop = 0;

  drawStages(screen.stage);
  setHud(screen.hud);
  strip.textContent = STRIPS[screen.strip || 'scenario'];
  strip.dataset.kind = screen.strip || 'scenario';

  globe.setLayout(LAYOUTS[screen.layout] || LAYOUTS.side, first);
  globe.set({ ...GLOBE_DEFAULTS, ...screen.globe(state) }, { instant: first });

  if (focus && !first) document.getElementById('screen-title')?.focus({ preventScroll: true });
}

function go(id) {
  if (location.hash === `#${id}`) show(id);
  else location.hash = `#${id}`;
}

const fromHash = () => location.hash.replace(/^#\/?/, '') || 'title';
window.addEventListener('hashchange', () => show(fromHash()));

// The skip link moves focus without touching the address, which the
// screens use to know where you are.
document.querySelector('.skip').addEventListener('click', (e) => {
  e.preventDefault();
  (document.getElementById('screen-title') || stage).focus();
});

// Enter moves on, unless you are on a control that uses Enter itself.
// A, B, C and D pick the matching answer when a question is on screen.
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target;
  if (e.key === 'Enter') {
    if (t.closest && t.closest('button, a, input:not([type=radio]), select, textarea, summary, [contenteditable]')) return;
    if (primary) primary.click();
    return;
  }
  if (/^[a-d]$/i.test(e.key)) {
    if (t.closest && t.closest('input:not([type=radio]), select, textarea, [contenteditable]')) return;
    const radios = stage.querySelectorAll('fieldset.choice input[type=radio]');
    const pick = radios[e.key.toLowerCase().charCodeAt(0) - 97];
    if (pick) {
      pick.focus({ preventScroll: true });
      pick.click();
    }
  }
});

show(fromHash(), { focus: false });
document.body.classList.add('is-loaded');
