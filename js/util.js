// Small helpers shared by the screens.

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Build an element: h('p', { class: 'x' }, 'text', child, ...)
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v === null || v === undefined) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function svg(tag, attrs, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v);
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// A briefing that arrives word by word. The whole text is in the page from
// the start, so screen readers get it at once; only the look is staged.
export function typed(text, { speed = 34, className = 'typed' } = {}) {
  const el = h('p', { class: className });
  if (reducedMotion()) {
    el.textContent = text;
    return el;
  }
  const words = text.split(' ');
  words.forEach((w, i) => {
    const s = h('span', { class: 'w', style: { animationDelay: `${i * speed}ms` } }, w);
    el.append(s, i < words.length - 1 ? ' ' : '');
  });
  el.dataset.duration = String(words.length * speed + 400);
  el.addEventListener('click', () => el.classList.add('is-done'));
  return el;
}

// Four pips showing intensity from 1 (serious) to 4 (catastrophic).
export function pips(level, { ghost = null, label = true } = {}) {
  const el = h('span', {
    class: 'pips',
    role: 'img',
    'aria-label': label ? (level ? `Intensity ${level} of 4` : 'Not on this map') : null,
    'aria-hidden': label ? null : 'true',
  });
  for (let i = 1; i <= 4; i++) {
    const on = i <= level;
    el.append(h('i', { class: `pip pip-${i}${on ? ` on lv-${level}` : ''}${!on && ghost && i <= ghost ? ' was' : ''}` }));
  }
  return el;
}

// A set of options where one can be picked. Native radio buttons underneath,
// so arrow keys and screen readers work without extra code.
export function choice({ name, legend, options, value, onChange, hint }) {
  const group = h('fieldset', { class: 'choice' }, h('legend', { class: 'choice-legend' }, legend));
  if (hint) group.append(h('p', { class: 'choice-hint' }, hint));
  const list = h('div', { class: 'choice-list' });
  options.forEach((o, i) => {
    const id = `${name}-${o.id}`;
    const input = h('input', { type: 'radio', name, id, value: o.id, checked: value === o.id });
    input.addEventListener('change', () => onChange(o.id));
    list.append(
      h(
        'label',
        { class: 'choice-item', for: id },
        input,
        h('span', { class: 'choice-key', 'aria-hidden': 'true' }, String.fromCharCode(65 + i)),
        h('span', { class: 'choice-text' }, h('strong', null, o.label), o.sub ? h('span', { class: 'choice-sub' }, o.sub) : null),
      ),
    );
  });
  group.append(list);
  return group;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
