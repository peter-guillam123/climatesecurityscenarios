// The screens of the game, in order. Each one says what the panel shows,
// what the globe does and what the heads-up display reads.
//
// Words quoted from the report live in content.js. The linking copy here is
// mine, and so are the five questions put to the player.

import { h, typed, pips, choice } from './util.js';
import { pathways } from './pathways.js';
import {
  REPORT, CONVEYOR_STEPS, STAGES, BRIEFINGS, REGIONS, PATHWAYS, REACTIONS, APPROACHES,
  NO_REGRET, CASCADE, INSIGHTS, TIME_PROBLEM, TIMELINE, REC_AREAS, REC_GROUPS, RECS,
} from './content.js';

const ATLANTIC = [-36, 30];

// --- Shared pieces ---------------------------------------------------------
const head = (kicker, title, level = 'h2') => [
  kicker ? h('p', { class: 'kicker' }, kicker) : null,
  h(level, { class: level === 'h1' ? 'title' : 'heading', id: 'screen-title', tabindex: '-1' }, title),
];

const p = (text, cls) => h('p', cls ? { class: cls } : null, text);

const quote = (text, source = 'From the scenario') =>
  h('figure', { class: 'quote' }, h('blockquote', null, text), h('figcaption', null, source));

const note = (...children) => h('p', { class: 'note' }, ...children);

// The scenario timeline, filled in as the story reaches each entry.
const timeline = (upTo) =>
  h(
    'ol',
    { class: 'timeline', 'aria-label': 'Scenario timeline' },
    TIMELINE.slice(0, upTo).map((t, i) => h('li', { class: i === upTo - 1 ? 'now' : '' }, h('span', null, t.when), t.what)),
  );

const QUESTIONS = {
  lead: {
    legend: 'Who leads the task force?',
    options: [
      { id: 'environment', label: 'The environment ministry' },
      { id: 'defence', label: 'The defence ministry' },
      { id: 'finance', label: 'The finance ministry' },
      { id: 'centre', label: 'The prime minister’s office' },
    ],
  },
  guess: {
    legend: 'Where will a weaker AMOC hit hardest by mid-century?',
    options: [
      { id: 'north', label: 'Europe and the North Atlantic' },
      { id: 'tropics', label: 'The tropics and the monsoon regions' },
      { id: 'everywhere', label: 'Everywhere, about equally' },
    ],
  },
  worry: {
    legend: 'What worries the task force most?',
    options: [
      { id: 'direct', label: 'The direct hits', sub: 'Food production, public health, water availability' },
      { id: 'knock', label: 'The knock-on effects', sub: 'Broken supply chains, financial crises, conflict, displacement, lost trust in government' },
    ],
  },
  call: {
    legend: 'Where does the task force put its weight?',
    options: [
      { id: 'prevent', label: 'Prevention', sub: 'Everything goes on stopping a shutdown.' },
      { id: 'prepare', label: 'Preparation', sub: 'Assume a shutdown is coming and get ready.' },
      { id: 'both', label: 'Both', sub: 'Split the effort and hope it stretches.' },
    ],
  },
  enough: {
    legend: 'Is your strategy big enough to stop a shutdown?',
    options: [
      { id: 'yes', label: 'Yes' },
      { id: 'unsure', label: 'I’m not sure' },
      { id: 'no', label: 'No' },
    ],
  },
};

const answer = (state, key) => {
  const o = QUESTIONS[key].options.find((x) => x.id === state.choices[key]);
  return o ? o.label : null;
};

function ask(ctx, key, hint) {
  const q = QUESTIONS[key];
  return choice({
    name: key,
    legend: q.legend,
    options: q.options,
    value: ctx.state.choices[key],
    hint,
    onChange: (id) => {
      ctx.state.choices[key] = id;
      ctx.save();
      ctx.refresh();
    },
  });
}

function yourCall(text) {
  return h(
    'aside',
    { class: 'yourcall' },
    h('p', { class: 'yourcall-label' }, 'Your call'),
    h('p', null, text || 'You skipped this question, so there is nothing to compare.'),
  );
}

// --- The round title cards -------------------------------------------------
function roundCard(stage) {
  return {
    id: `round-${stage.n}`,
    title: `Round ${stage.n}: ${stage.name}`,
    stage: stage.id,
    layout: 'card',
    hud: { year: '2031', amoc: 0.86, amocText: 'Weakening' },
    globe: () => ({ center: ATLANTIC, strength: 0.85, currents: 0.7, spin: true }),
    next: 'Begin',
    render: () => [
      h('p', { class: 'round-count' }, `Round ${stage.n} of 3`),
      h('h2', { class: 'round-name', id: 'screen-title', tabindex: '-1' }, stage.name),
      h('p', { class: 'round-task' }, stage.task),
      h('p', { class: 'round-src' }, 'The task, as the report puts it'),
      h(
        'ol',
        { class: 'round-steps', 'aria-label': 'The three rounds' },
        STAGES.map((s) => h('li', { class: s.n === stage.n ? 'on' : s.n < stage.n ? 'done' : '' }, h('span', null, String(s.n)), s.name)),
      ),
    ],
  };
}

// --- The impact maps -------------------------------------------------------
function regionExplorer(ctx, fixedEra) {
  const compare = fixedEra === 'end';
  let era = fixedEra;
  let open = null;
  const read = ctx.state.read[fixedEra];

  const list = h('ul', { class: 'regions' });
  const tally = h('p', { class: 'tally', 'aria-live': 'polite' });

  const fly = () => {
    const r = REGIONS.find((x) => x.id === open);
    if (r) ctx.globe.set({ selected: r.id, center: r.view.center, zoom: r.view.zoom, spin: r.id === 'worldwide' }, { duration: 1500 });
    else ctx.globe.set({ selected: null, zoom: 1, spin: true }, { duration: 1200 });
  };

  const draw = () => {
    const shown = REGIONS.filter((r) => r[era]);
    list.replaceChildren(
      ...shown.map((r) => {
        const data = r[era];
        const isOpen = open === r.id;
        const was = compare && era === 'end' && r.mid ? r.mid.level : null;
        const bodyId = `region-${r.id}`;
        const btn = h(
          'button',
          {
            class: 'region-btn',
            type: 'button',
            'aria-expanded': String(isOpen),
            'aria-controls': bodyId,
            'data-region': r.id,
            onClick: () => {
              open = isOpen ? null : r.id;
              if (open && !read.includes(r.id)) {
                read.push(r.id);
                ctx.save();
              }
              draw();
              fly();
            },
          },
          h('span', { class: 'region-name' }, r.name),
          read.includes(r.id) ? h('span', { class: 'region-read' }, 'Read') : null,
          pips(data.level, { ghost: was, label: false }),
          h('span', { class: 'sr-only' }, `Intensity ${data.level} of 4${was ? `, up from ${was} around mid-century` : ''}`),
        );
        const body = h(
          'div',
          { class: 'region-body', id: bodyId, hidden: !isOpen },
          h('ul', null, data.lines.map((l) => h('li', null, l))),
          compare && era === 'end' && !r.mid ? note('Not on the mid-century map.') : null,
          was ? note(`Around mid-century this was rated ${was} of 4.`) : null,
        );
        return h('li', { class: `region lv-${data.level}${isOpen ? ' is-open' : ''}` }, btn, body);
      }),
    );
    tally.textContent = `Briefings read: ${read.length} of ${REGIONS.filter((r) => r[fixedEra]).length}`;
  };

  ctx.globe.labels = Object.fromEntries(REGIONS.map((r) => [r.id, r.name]));
  ctx.globe.onSelect = (id) => {
    if (!REGIONS.find((r) => r.id === id)?.[era]) return;
    open = id;
    if (!read.includes(id)) {
      read.push(id);
      ctx.save();
    }
    draw();
    fly();
    const btn = list.querySelector(`[data-region="${id}"]`);
    if (btn) btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  let toggle = null;
  if (compare) {
    toggle = h('fieldset', { class: 'seg seg-small' }, h('legend', { class: 'seg-legend' }, 'Compare the two briefings'));
    const row = h('div', { class: 'seg-row' });
    [
      { id: 'mid', label: 'Around mid-century' },
      { id: 'end', label: 'Through century’s end' },
    ].forEach((o) => {
      const input = h('input', { type: 'radio', name: 'era', id: `era-${o.id}`, value: o.id, checked: o.id === era });
      input.addEventListener('change', () => {
        era = o.id;
        if (open && !REGIONS.find((r) => r.id === open)[era]) open = null;
        ctx.globe.set({ era: era === 'end' ? 1 : 0, strength: era === 'end' ? 0.2 : 0.7 }, { duration: 1600 });
        ctx.hud(era === 'end' ? HUD_2100 : HUD_2050);
        draw();
        fly();
      });
      row.append(h('label', { class: 'seg-item', for: `era-${o.id}` }, input, h('span', null, o.label)));
    });
    toggle.append(row);
  }

  draw();
  return [
    toggle,
    list,
    h(
      'div',
      { class: 'legend' },
      h('span', null, 'Intensity of impact'),
      h('span', { class: 'legend-scale' }, 'Serious', pips(4, { label: false }), 'Catastrophic'),
      tally,
    ),
    note('Intensity ratings are indicative. Regions are drawn roughly, as they are on the report’s maps.'),
  ];
}

const HUD_2031 = { year: '2031', amoc: 0.86, amocText: 'Weakening fast' };
const HUD_2050 = { year: '2050', amoc: 0.7, amocText: '30% weaker' };
const HUD_2100 = { year: '2100', amoc: 0.2, amocText: '80% weaker: shutdown' };

// --- The card sort ---------------------------------------------------------
function cardSort(ctx) {
  const wrap = h('div', { class: 'sort' });
  const picks = ctx.state.sort;

  const summary = () => {
    const protect = picks.filter((x) => x === 'protect').length;
    wrap.replaceChildren(
      h('p', { class: 'sort-result', tabindex: '-1' }, `You filed ${protect} under protect and ${picks.length - protect} under prevent. All six belong in both.`),
      h(
        'table',
        { class: 'nr-table' },
        h('caption', null, 'Actions that protect against AMOC weakening can also help stop a shutdown'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Action'), h('th', { scope: 'col' }, 'Protect'), h('th', { scope: 'col' }, 'Prevent'))),
        h('tbody', null, NO_REGRET.map((c) => h('tr', null, h('th', { scope: 'row' }, c.action), h('td', null, c.protect), h('td', null, c.prevent)))),
      ),
      note('The report’s table of no-regret options, as identified by exercise participants.'),
      h('button', { class: 'btn btn-quiet', type: 'button', onClick: () => { picks.length = 0; ctx.save(); card(); ctx.refresh(); } }, 'Sort them again'),
    );
  };

  const card = (revealed = false) => {
    const i = revealed ? picks.length - 1 : picks.length;
    if (i >= NO_REGRET.length) return summary();
    const c = NO_REGRET[i];
    const pick = picks[i];
    const el = h(
      'div',
      { class: `card${revealed ? ' is-revealed' : ''}` },
      h('p', { class: 'card-count' }, `Proposal ${i + 1} of ${NO_REGRET.length}`),
      h('h3', { class: 'card-title', tabindex: '-1' }, c.action),
      revealed
        ? [
            h('p', { class: 'stamp' }, 'No regret: it does both'),
            h(
              'dl',
              { class: 'card-both' },
              h('div', { class: pick === 'protect' ? 'picked' : '' }, h('dt', null, 'Protect'), h('dd', null, c.protect)),
              h('div', { class: pick === 'prevent' ? 'picked' : '' }, h('dt', null, 'Prevent'), h('dd', null, c.prevent)),
            ),
            h('p', { class: 'card-you' }, `You filed it under ${pick}.`),
            h(
              'button',
              { class: 'btn btn-primary btn-inline', type: 'button', onClick: () => { card(); wrap.querySelector('.card-title, .sort-result')?.focus?.(); ctx.refresh(); } },
              i + 1 < NO_REGRET.length ? 'Next proposal' : 'See all six',
            ),
          ]
        : h(
            'div',
            { class: 'card-actions' },
            ['protect', 'prevent'].map((kind) =>
              h(
                'button',
                {
                  class: `btn btn-file btn-${kind}`,
                  type: 'button',
                  onClick: () => {
                    picks.push(kind);
                    ctx.save();
                    card(true);
                    wrap.querySelector('.card-title').focus({ preventScroll: true });
                  },
                },
                h('span', { class: 'file-kind' }, kind === 'protect' ? 'Protect' : 'Prevent'),
                h('span', { class: 'file-sub' }, kind === 'protect' ? 'Shields people from a weaker AMOC' : 'Helps stop a shutdown'),
              ),
            ),
          ),
    );
    const dots = h('div', { class: 'card-dots', 'aria-hidden': 'true' }, NO_REGRET.map((_, n) => h('i', { class: n < picks.length ? 'done' : n === i ? 'now' : '' })));
    wrap.replaceChildren(el, dots);
  };

  if (picks.length >= NO_REGRET.length) summary();
  else card();
  return wrap;
}

// --- Debrief graphics ------------------------------------------------------
function compareTable() {
  return h(
    'table',
    { class: 'cmp-table' },
    h('caption', null, 'The two impact maps, side by side'),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Region'), h('th', { scope: 'col' }, 'Around mid-century'), h('th', { scope: 'col' }, 'Through century’s end'))),
    h(
      'tbody',
      null,
      REGIONS.map((r) =>
        h(
          'tr',
          null,
          h('th', { scope: 'row' }, r.name),
          h('td', null, r.mid ? pips(r.mid.level) : h('span', { class: 'muted' }, 'Not on the map')),
          h('td', null, pips(r.end.level)),
        ),
      ),
    ),
  );
}

function cascade() {
  return h(
    'ol',
    { class: 'cascade', 'aria-label': 'A common destination of impact' },
    CASCADE.map((tier, i) =>
      h(
        'li',
        { class: `tier tier-${i + 1}` },
        h('h3', null, tier.title),
        h('ul', null, tier.items.map((t, n) => h('li', { style: { '--n': n } }, t))),
      ),
    ),
  );
}

function timeProblem() {
  return h(
    'figure',
    { class: 'timeprob' },
    h('figcaption', null, 'The time period problem'),
    TIME_PROBLEM.map((t, i) =>
      h('div', { class: `tp-row tp-${i}` }, h('p', { class: 'tp-who' }, t.who), h('div', { class: 'tp-bar', 'aria-hidden': 'true' }, h('i')), h('p', { class: 'tp-span' }, t.span)),
    ),
    note('Bars are for illustration, not to scale.'),
  );
}

const lists = (ins) =>
  ins.lists
    ? h('div', { class: 'lists' }, ins.lists.map((l) => h('section', { class: 'list-box' }, h('h3', null, l.title), h('ul', null, l.items.map((t) => h('li', null, t))))))
    : null;

const INSIGHT_EXTRAS = {
  geography: (state) => [
    compareTable(),
    yourCall(
      answer(state, 'guess') &&
        `You expected the worst to land on: ${answer(state, 'guess').toLowerCase()}. On the mid-century map the highest rating goes to West and Central Africa. By the century’s end Europe, the North Atlantic, West and Central Africa and South Asia all sit at the top of the scale.`,
    ),
  ],
  ability: (state) => [
    cascade(),
    yourCall(
      state.choices.worry &&
        (state.choices.worry === 'knock'
          ? 'You were most worried about the knock-on effects. So were the people in the real rooms.'
          : 'You were most worried about the direct hits. The people in the real rooms mostly went the other way: they expected the knock-on effects to do more damage.'),
    ),
  ],
  sense: () => [timeProblem()],
  noregret: (state) => [
    h('ul', { class: 'both-list' }, NO_REGRET.map((c) => h('li', null, h('span', null, c.action), h('span', { class: 'both-tags' }, h('i', null, 'Protect'), h('i', null, 'Prevent'))))),
    yourCall(
      state.sort.length === NO_REGRET.length &&
        `You filed ${state.sort.filter((x) => x === 'protect').length} proposals under protect and ${state.sort.filter((x) => x === 'prevent').length} under prevent. Every one belonged in both piles. ${
          state.choices.call === 'both'
            ? 'You had already chosen to do both.'
            : state.choices.call
              ? `Earlier you put the task force’s weight on ${answer(state, 'call').toLowerCase()}. The overlap means it is less of a choice than it looks.`
              : ''
        }`,
    ),
  ],
  common: (_, ins) => [lists(ins)],
  imagination: (state) => [
    yourCall(
      state.choices.enough &&
        {
          yes: 'You thought your strategy was big enough to stop a shutdown. The real rooms were less sure of theirs.',
          unsure: 'You weren’t sure your strategy was big enough to stop a shutdown. Neither were the real rooms.',
          no: 'You didn’t think your strategy was big enough to stop a shutdown. The real rooms had the same trouble.',
        }[state.choices.enough],
    ),
  ],
  institutions: (state) => [
    yourCall(
      answer(state, 'lead') &&
        `You handed the task force to ${answer(state, 'lead').toLowerCase()}. I added that question, and no answer to it is wrong. In the real rooms nobody could say who owned the risk. The report’s fifth recommendation is that governments decide.`,
    ),
  ],
  exercising: (_, ins) => [lists(ins)],
};

function insightScreen(ins, i) {
  return {
    id: `insight-${i + 1}`,
    title: `Insight ${ins.n}: ${ins.title}`,
    stage: 'debrief',
    layout: 'wide',
    strip: 'real',
    hud: { year: '2026', amoc: null },
    globe: () => (ins.id === 'geography' ? { impacts: 1, era: 1, strength: 0.2, currents: 0.6, spin: true } : { strength: 1, currents: 0.8, spin: true }),
    next: i < INSIGHTS.length - 1 ? 'Next insight' : 'See the recommendations',
    render: (ctx) => [
      h(
        'nav',
        { class: 'insight-nav', 'aria-label': 'The eight insights' },
        INSIGHTS.map((x, n) =>
          h('a', { href: `#/insight-${n + 1}`, class: n === i ? 'on' : '', 'aria-current': n === i ? 'step' : null, 'aria-label': `Insight ${n + 1}: ${x.title}` }, x.n),
        ),
      ),
      ...head(`Insight ${ins.n} of viii`, ins.title),
      h(
        'div',
        { class: 'insight-grid' },
        h('div', { class: 'insight-text' }, ins.found.map((t) => p(t)), ins.quote ? quote(ins.quote, 'From the report') : null, ins.note ? note(ins.note) : null),
        h('div', { class: 'insight-side' }, INSIGHT_EXTRAS[ins.id](ctx.state, ins)),
      ),
    ],
  };
}

// --- Your file, shown at the end -------------------------------------------
function taskForceFile(state) {
  const sorted = state.sort.length === NO_REGRET.length;
  const protect = state.sort.filter((x) => x === 'protect').length;
  const mid = REGIONS.filter((r) => r.mid).length;
  const rows = [
    ['Task force led by', answer(state, 'lead')],
    ['Expected the worst to land on', answer(state, 'guess')],
    ['Most worried about', answer(state, 'worry')],
    ['Put the weight on', answer(state, 'call')],
    ['Proposals filed', sorted ? `${protect} protect, ${NO_REGRET.length - protect} prevent. All six were both.` : null],
    ['Strategy big enough?', answer(state, 'enough')],
    ['Briefings read', `${state.read.mid.length} of ${mid} for mid-century, ${state.read.end.length} of ${REGIONS.length} for the century’s end`],
  ];
  return h(
    'section',
    { class: 'file', 'aria-labelledby': 'file-title' },
    h('div', { class: 'file-head' }, h('h3', { id: 'file-title' }, 'Your task force file'), h('span', null, 'Closed 2031')),
    h('dl', null, rows.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', { class: v ? '' : 'none' }, v || 'No call made')))),
  );
}

// --- The recommendations ---------------------------------------------------
function recsExplorer(ctx) {
  const f = ctx.state.recFilter;
  const count = h('p', { class: 'tally', 'aria-live': 'polite' });
  const aim = h('p', { class: 'rec-aim' });
  const list = h('ol', { class: 'recs' });

  const chips = (label, key, options) => {
    const row = h('div', { class: 'chips', role: 'group', 'aria-label': label }, h('span', { class: 'chips-label' }, label));
    [{ id: 'all', name: 'All' }, ...options].forEach((o) => {
      row.append(
        h(
          'button',
          {
            type: 'button',
            class: `chip${key === 'area' && o.id !== 'all' ? ` chip-${o.id}` : ''}`,
            'aria-pressed': String(f[key] === o.id),
            onClick: () => {
              f[key] = o.id;
              ctx.save();
              row.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', 'false'));
              row.querySelectorAll('.chip')[[{ id: 'all' }, ...options].findIndex((x) => x.id === o.id)].setAttribute('aria-pressed', 'true');
              draw();
            },
          },
          o.name,
        ),
      );
    });
    return row;
  };

  const draw = () => {
    const shown = RECS.filter((r) => (f.area === 'all' || r.area === f.area) && (f.group === 'all' || r.groups.includes(f.group)));
    const area = REC_AREAS.find((a) => a.id === f.area);
    aim.textContent = area ? `${area.name}: ${area.aim}` : 'Four areas: prevent, protect, monitor, practise.';
    count.textContent = `Showing ${shown.length} of ${RECS.length}`;
    list.replaceChildren(
      ...shown.map((r) =>
        h(
          'li',
          { class: `rec rec-${r.area}`, value: r.n },
          h('span', { class: 'rec-n', 'aria-hidden': 'true' }, String(r.n).padStart(2, '0')),
          h(
            'div',
            null,
            h('p', { class: 'rec-text' }, r.text),
            h('p', { class: 'rec-tags' }, h('span', { class: `tag tag-${r.area}` }, REC_AREAS.find((a) => a.id === r.area).name), r.groups.map((g) => h('span', { class: 'tag' }, REC_GROUPS.find((x) => x.id === g).name))),
          ),
        ),
      ),
    );
  };
  draw();
  return [h('div', { class: 'filters' }, chips('Area', 'area', REC_AREAS), chips('For', 'group', REC_GROUPS)), aim, count, list];
}

// --- The screens, in order -------------------------------------------------
export const SCREENS = [
  {
    id: 'title',
    title: 'The year is 2031',
    stage: 'intro',
    layout: 'hero',
    strip: 'source',
    hud: null,
    globe: () => ({ center: [-44, 26], strength: 1, currents: 1 }),
    next: 'Take your seat',
    render: (ctx) => [
      ...head('A playable climate security scenario', 'The year is 2031', 'h1'),
      p('Europe has just come through a winter nobody thought possible. Scientists think they know why. You have a seat on the task force that has to decide what to do about it.', 'lede'),
      p('Three rounds, ten minutes or so. There are no right answers. A debrief at the end sets your calls against what happened when real security experts and policymakers played it.'),
      h(
        'p',
        { class: 'source' },
        'Built on ',
        h('a', { href: REPORT.url, rel: 'noopener' }, h('cite', null, REPORT.title)),
        ', a report on scenario exercises run in late 2026 by the Strategic Climate Risks Initiative, the University of Exeter and the UCL Climate Action Unit. The scenario is a worst case, written to test responses. It is not a prediction.',
      ),
      ctx.state.last && ctx.state.last !== 'end'
        ? h('p', { class: 'resume' }, h('a', { href: `#/${ctx.state.last}` }, 'Pick up where you left off'))
        : null,
    ],
    extraActions: () => h('a', { class: 'btn btn-ghost', href: 'about.html', 'aria-label': 'About this project' }, 'About'),
  },

  {
    id: 'conveyor',
    title: 'The current that keeps Europe mild',
    stage: 'intro',
    layout: 'side',
    strip: 'source',
    hud: { year: 'Today', amoc: 1, amocText: 'Weakening as the world warms' },
    globe: () => ({ center: [-42, 24], markers: 1, strength: 1, currents: 1 }),
    next: 'Go to 2031',
    render: (ctx) => {
      let active = null;
      const list = h('ol', { class: 'steps' });
      const draw = () =>
        list.replaceChildren(
          ...CONVEYOR_STEPS.map((s) =>
            h(
              'li',
              null,
              h(
                'button',
                {
                  type: 'button',
                  class: `step step-${s.tone}${active === s.n ? ' on' : ''}`,
                  'aria-pressed': String(active === s.n),
                  onClick: () => {
                    active = active === s.n ? null : s.n;
                    ctx.globe.set({ activeMarker: active });
                    draw();
                    list.querySelectorAll('button')[s.n - 1].focus({ preventScroll: true });
                  },
                },
                h('span', { class: 'step-n', 'aria-hidden': 'true' }, String(s.n)),
                h('span', null, s.text),
              ),
            ),
          ),
        );
      draw();
      return [
        ...head('Before you start', 'The current that keeps Europe mild'),
        p('The Atlantic Meridional Overturning Circulation, or AMOC, carries heat north from the tropics. It makes Europe milder than other places at the same latitude, and it keeps the tropical rain belt over the regions that depend on the monsoon.'),
        p('It works like a conveyor belt. Pick a step to find it on the globe.', 'hint'),
        list,
        p('It is weakening as the world warms. Scientists used to think a shutdown could only come at high levels of heating. Recent studies have revised that view: one that begins in the coming decades cannot be ruled out.'),
        note('The four steps are the report’s, after NASA. The route on the globe is simplified.'),
      ];
    },
  },

  {
    id: 'year-2031',
    title: 'The year is 2031',
    stage: 'intro',
    layout: 'side',
    hud: HUD_2031,
    globe: () => ({ center: [-126, 3], zoom: 1.08, elnino: 1, currents: 0.4, strength: 0.85 }),
    next: 'Winter 2030/31',
    render: () => [
      ...head('The scenario begins', 'The year is 2031'),
      p('Global heating has definitively surpassed 1.5°C.', 'lede'),
      p('The years before went as badly as forecast. Heat extremes kept climbing, partly driven by an unprecedented El Niño in 2026/27 that brought food shocks around the world. All the while, states competed over critical resources and technologies.'),
      p('Such trends were expected. What came next was not.'),
      timeline(1),
    ],
  },

  {
    id: 'cold-snap',
    title: 'Then Europe froze',
    stage: 'intro',
    layout: 'side',
    hud: HUD_2031,
    globe: () => ({ center: [7, 51], zoom: 1.55, frost: 1, currents: 0.75, strength: 0.85 }),
    next: 'Hear the briefing',
    render: () => [
      ...head('Winter 2030/31', 'Then Europe froze'),
      quote('Europe experienced a severe cold snap, far beyond what was thought possible under worsening climate change.'),
      h(
        'ul',
        { class: 'facts' },
        h('li', null, 'Roads and railways widely disrupted'),
        h('li', null, 'Winter harvests severely reduced, pushing up inflation already running high from the food shocks'),
        h('li', null, 'Sowing disrupted for the following season in some places'),
        h('li', null, 'Excess deaths at levels unseen in years'),
        h('li', null, 'Widespread losses to animal populations'),
      ),
      p('A leading international meteorological institution convenes an expert group to work out what happened. Today it briefs government officials in private. You are in the room.'),
      timeline(3),
    ],
  },

  {
    id: 'briefing-1',
    title: BRIEFINGS.initial.title,
    stage: 'intro',
    layout: 'side',
    hud: { year: '2031', amoc: 0.86, amocText: 'Could be 30% weaker by 2050' },
    globe: () => ({ center: [-38, 38], zoom: 1.12, frost: 0.5, currents: 1, strength: 0.82 }),
    next: 'Start round one',
    render: () => [
      ...head('Private briefing · 2031', BRIEFINGS.initial.title),
      h('div', { class: 'transcript' }, h('p', { class: 'transcript-tag' }, 'Transcript'), typed(`“${BRIEFINGS.initial.text}”`)),
      note('Word for word from the report’s scenario. Some participants thought it implausible that scientists would agree enough to say this.'),
    ],
  },

  roundCard(STAGES[0]),

  {
    id: 'task-force',
    title: 'Your government sets up an AMOC task force',
    stage: 'respond',
    layout: 'side',
    hud: HUD_2031,
    globe: () => ({ center: [-30, 32], strength: 0.85, currents: 1 }),
    ready: (s) => !!s.choices.lead,
    render: (ctx) => [
      ...head('Round 1 · Respond', 'Your government sets up an AMOC task force'),
      p('Its first job is to work out how to protect people from an AMOC that is 30% weaker by 2050.'),
      p('Before that, a practical matter. Somebody has to run it.'),
      ask(ctx, 'lead'),
      note('This question is my addition, not the report’s. You’ll see why in the debrief.'),
    ],
  },

  {
    id: 'guess',
    title: 'Before the impact briefings land',
    stage: 'respond',
    layout: 'side',
    hud: HUD_2031,
    globe: () => ({ center: [-20, 24], strength: 0.85, currents: 1, spin: true }),
    ready: (s) => !!s.choices.guess,
    next: 'Open the briefings',
    render: (ctx) => [
      ...head('Round 1 · Respond', 'Before the impact briefings land'),
      p('The task force is about to be handed a map of who gets hurt, and how badly. Make a call before you look.'),
      ask(ctx, 'guess'),
    ],
  },

  {
    id: 'map-2050',
    title: 'Impact briefing: a 30% weaker AMOC',
    stage: 'respond',
    layout: 'side',
    hud: HUD_2050,
    globe: () => ({ center: [-24, 22], impacts: 1, era: 0, strength: 0.7, currents: 0.55, spin: true, interactive: true }),
    render: (ctx) => [
      ...head('Impact briefing · around mid-century', 'A 30% weaker AMOC'),
      p('This is what the task force is told to expect. Pick a region to read its briefing. You can also turn the globe and pick from there.'),
      ...regionExplorer(ctx, 'mid'),
    ],
  },

  {
    id: 'worry',
    title: 'What worries the task force most?',
    stage: 'respond',
    layout: 'side',
    hud: HUD_2050,
    globe: () => ({ center: [-24, 22], impacts: 1, era: 0, strength: 0.7, currents: 0.55, spin: true }),
    ready: (s) => !!s.choices.worry,
    next: 'End round one',
    render: (ctx) => [
      ...head('Round 1 · Respond', 'Now decide where to start'),
      p('You have seen the map. A plan to protect people has to start somewhere, and the task force can’t worry about everything at once.'),
      ask(ctx, 'worry'),
    ],
  },

  roundCard(STAGES[1]),

  {
    id: 'briefing-2',
    title: BRIEFINGS.tipping.title,
    stage: 'ready',
    layout: 'side',
    hud: { year: '2031', amoc: 0.86, amocText: 'Tipping point: unknown' },
    globe: () => ({ center: [-42, 50], zoom: 1.3, strength: 0.8, currents: 1 }),
    next: 'See the expert group’s graph',
    render: () => [
      ...head('Second briefing · 2031', BRIEFINGS.tipping.title),
      p('The task force has its plans for protecting people. Then the expert group comes back. The AMOC could pass a tipping point in the coming years or decades, after which the decline is unstoppable. The date is uncertain.'),
      h('div', { class: 'transcript' }, h('p', { class: 'transcript-tag' }, 'Transcript'), typed(`“${BRIEFINGS.tipping.text}”`)),
    ],
  },

  {
    id: 'pathways',
    title: 'Two worlds, and you can’t tell which is yours',
    stage: 'ready',
    layout: 'wide',
    hud: { year: '2031', amoc: 0.86, amocText: 'Tipping point: unknown' },
    globe: () => ({ center: ATLANTIC, strength: 0.8, currents: 0.8, spin: true }),
    next: 'Leave the briefing room',
    render: (ctx) => [
      ...head('The expert group’s graph', 'Two worlds, and you can’t tell which is yours'),
      p('The group draws two versions of the future. Choose what the world does and watch both.'),
      pathways(ctx.state.pathway, (id) => { ctx.state.pathway = id; ctx.save(); }),
      p('In world A, your choice decides the outcome. In world B it changes nothing. The task force cannot know which one it is living in.'),
      quote(PATHWAYS.locked.risk + '.', 'From the expert group’s graph'),
      note(PATHWAYS.credit),
    ],
  },

  {
    id: 'society',
    title: 'The news gets out',
    stage: 'ready',
    layout: 'side',
    hud: { year: '2031', amoc: 0.86, amocText: 'Tipping point: unknown' },
    globe: () => ({ center: [-10, 34], strength: 0.8, currents: 0.9, spin: true }),
    next: 'Make the call',
    render: () => [
      ...head('Round 2 · Ready', 'The news gets out'),
      quote('A shutdown must be prevented, but there’s a chance this isn’t possible.'),
      p('While the task force works, everyone else reacts.'),
      h(
        'ul',
        { class: 'feed' },
        REACTIONS.map((r, i) => h('li', { style: { '--i': i } }, h('span', { class: 'feed-tag' }, r.tag), h('span', null, r.quote, '.'))),
      ),
      note('Each line is the scenario’s wording, lightly trimmed. The labels are mine.'),
    ],
  },

  {
    id: 'call',
    title: 'Prevent it, or prepare for it?',
    stage: 'ready',
    layout: 'side',
    hud: { year: '2031', amoc: 0.86, amocText: 'Tipping point: unknown' },
    globe: () => ({ center: [-30, 30], strength: 0.8, currents: 0.9, spin: true }),
    ready: (s) => !!s.choices.call,
    next: 'See what a shutdown means',
    render: (ctx) => [
      ...head('Round 2 · Ready', 'Prevent it, or prepare for it?'),
      p('Nobody can tell you whether the tipping point is behind you or ahead. The task force still has to decide where its weight goes.'),
      ask(ctx, 'call'),
    ],
  },

  {
    id: 'map-2100',
    title: 'Shutdown briefing: an 80% weaker AMOC',
    stage: 'ready',
    layout: 'side',
    hud: HUD_2100,
    globe: () => ({ center: [-24, 22], impacts: 1, era: 1, strength: 0.2, currents: 0.75, spin: true, interactive: true }),
    next: 'End round two',
    render: (ctx) => [
      ...head('Shutdown briefing · through century’s end', 'An 80% weaker AMOC'),
      p('A weakening of 80% by 2100 is what the scenario counts as a shutdown. This is the briefing on what would follow. East Asia joins the map, and every rating rises.'),
      ...regionExplorer(ctx, 'end'),
    ],
  },

  roundCard(STAGES[2]),

  {
    id: 'approaches',
    title: 'Two approaches, one strategy',
    stage: 'reconcile',
    layout: 'side',
    hud: HUD_2031,
    globe: () => ({ center: [-34, 30], strength: 0.8, currents: 1 }),
    next: 'Open the proposals',
    render: (ctx) => {
      const call = ctx.state.choices.call;
      return [
        ...head('Round 3 · Reconcile', 'Two approaches, one strategy'),
        p(
          `${
            call === 'both'
              ? 'You chose both. The task force agrees.'
              : call
                ? `You put the weight on ${answer(ctx.state, 'call').toLowerCase()}. The task force goes wider.`
                : 'The task force goes wide.'
          } It is generally concluded that a “high impact, uncertain likelihood” problem like this needs two broad approaches.`,
        ),
        h(
          'div',
          { class: 'approaches' },
          APPROACHES.map((a) => h('section', { class: 'approach' }, h('p', { class: 'approach-pole' }, a.pole), h('h3', null, a.when), h('p', null, a.then))),
        ),
        quote('There are considerable complements between the two.'),
        p('The last job is to find them: actions that protect, prevent and prepare at the same time.'),
      ];
    },
  },

  {
    id: 'sort',
    title: 'File the proposals',
    stage: 'reconcile',
    layout: 'wide',
    hud: HUD_2031,
    globe: () => ({ center: [-34, 30], strength: 0.8, currents: 0.8, spin: true }),
    ready: (s) => s.sort.length >= NO_REGRET.length,
    readyHint: 'File all six proposals to continue',
    next: 'Present the strategy',
    render: (ctx) => [
      ...head('Round 3 · Reconcile', 'File the proposals'),
      p('Six proposals have reached the task force. All of them came from people in the real exercises. File each one: does it protect people from a weaker AMOC, or does it help prevent a shutdown?'),
      cardSort(ctx),
    ],
  },

  {
    id: 'strategy',
    title: 'The strategy goes to the government',
    stage: 'reconcile',
    layout: 'side',
    hud: { year: '2031', amoc: 0.86, amocText: 'Tipping point: unknown' },
    globe: () => ({ center: [-34, 34], strength: 0.8, currents: 1 }),
    ready: (s) => !!s.choices.enough,
    next: 'Step out of the scenario',
    render: (ctx) => [
      ...head('Round 3 · Reconcile', 'The strategy goes to the government'),
      p('You have a plan that protects, prevents and prepares. One question before it leaves the room.'),
      ask(ctx, 'enough'),
      ctx.state.choices.enough
        ? h(
            'div',
            { class: 'ending' },
            quote('The resultant strategy is presented to the government, which will soon announce its response… This brings the storyline to an end.'),
            p('The scenario stops there. You never learn whether the tipping point had already been passed.'),
          )
        : null,
    ],
  },

  {
    id: 'debrief',
    title: 'Back to the real world',
    stage: 'debrief',
    layout: 'side',
    strip: 'real',
    hud: { year: '2026', amoc: null },
    globe: () => ({ center: [-20, 44], zoom: 1.2, strength: 1, currents: 1 }),
    next: 'Insight one',
    render: () => [
      ...head('Debrief', 'Back to the real world'),
      p('That was the storyline the authors took on the road in late 2026. They played it with non-government security experts in Washington DC, and with policymakers and humanitarians in London, Helsinki, Vienna and Reykjavik. They believe it is the first time AMOC change has been exercised this way.'),
      p('The workshops ran under the Chatham House rule, so nobody’s answers are on the record. What the report gives instead is eight insights, drawn from what participants produced, their reflections and the authors’ own observations.'),
      p('Here they are, set against the calls you made.'),
    ],
  },

  ...INSIGHTS.map(insightScreen),

  {
    id: 'recommendations',
    title: 'What the authors recommend',
    stage: 'debrief',
    layout: 'wide',
    strip: 'real',
    hud: { year: '2026', amoc: null },
    globe: () => ({ strength: 1, currents: 0.8, spin: true }),
    next: 'Finish',
    render: (ctx) => [
      ...head('Recommendations', 'What the authors recommend'),
      p('The report ends with 27 recommendations in four areas, for three groups: governments, humanitarian organisations and researchers. They are quoted in full. Filter them to find yours.'),
      ...recsExplorer(ctx),
    ],
  },

  {
    id: 'end',
    title: 'That’s the exercise',
    stage: 'debrief',
    layout: 'side',
    strip: 'real',
    hud: { year: '2026', amoc: null },
    globe: () => ({ center: [-44, 26], strength: 1, currents: 1 }),
    next: null,
    render: (ctx) => [
      ...head('The end', 'That’s the exercise'),
      quote('The past is no longer a useful guide to what comes next. Exercising plausible futures can help realise a better one.', 'The report’s last lines'),
      taskForceFile(ctx.state),
      p('The real thing is played in a room, in role, with a facilitator and other people to argue with. If this ten-minute version left you wanting that, the authors have published a guide to building your own, Designing Games for Overshoot, alongside the report.'),
      h(
        'p',
        { class: 'end-links' },
        h('a', { class: 'btn btn-primary', href: REPORT.url, rel: 'noopener' }, 'Read the report'),
        h('a', { class: 'btn btn-ghost', href: 'about.html' }, 'About this project'),
        h('button', { class: 'btn btn-ghost', type: 'button', onClick: () => ctx.restart() }, 'Play again'),
      ),
      h(
        'p',
        { class: 'credit' },
        REPORT.citation,
        ' ',
        h('a', { href: REPORT.url, rel: 'noopener' }, REPORT.urlLabel),
        '. Used under the ',
        h('a', { href: REPORT.licenceUrl, rel: 'noopener license' }, REPORT.licence),
        ' licence. This is an unofficial, non-commercial retelling. The authors did not make it and have not endorsed it.',
      ),
    ],
  },
];
