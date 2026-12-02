// The globe: a canvas world with the Atlantic current flowing across it.
// Three stacked canvases, so the expensive land layer is only redrawn when
// the view changes and the moving particles stay cheap.

import {
  geoOrthographic,
  geoPath,
  geoGraticule10,
  geoArea,
  geoContains,
  geoInterpolate,
  feature,
  mesh,
  merge,
} from '../vendor/geo.js';

const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Intensity colours, 1 (serious) to 4 (catastrophic).
export const LEVEL_RGB = [
  [120, 140, 155],
  [247, 210, 122],
  [243, 154, 61],
  [229, 86, 47],
  [201, 32, 58],
];
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// --- The path of the current, as points on the map ------------------------
// A simplified conveyor after the report's figure: warm surface water runs
// north, cools and sinks near Greenland and in the Nordic seas, then cold
// deep water runs south.
const WARM_TRUNK = [
  [18, -36], [8, -30], [-4, -22], [-18, -12], [-30, -4], [-40, 3], [-50, 9],
  [-60, 13.5], [-69, 15.6], [-77, 17.4], [-82.6, 19.8], [-84.6, 22.4], [-82.8, 24],
  [-80.4, 25.2], [-79.6, 27.6], [-79.2, 30.2], [-77.4, 32.8], [-74.4, 35.6],
  [-69, 37.8], [-61, 39.6], [-51, 41.8], [-41, 45.4], [-31, 50], [-23, 54.6],
];
const PATHS = [
  {
    id: 'warmNordic',
    tone: 'warm',
    share: 0.3,
    points: [...WARM_TRUNK, [-15.5, 58.6], [-8, 61.6], [-2, 64.6], [4, 68], [9, 71.4]],
  },
  {
    id: 'warmLabrador',
    tone: 'warm',
    share: 0.26,
    points: [...WARM_TRUNK, [-21.5, 58.4], [-25, 61.2], [-32, 61.4], [-39, 60], [-45, 58.3], [-51, 57.4]],
  },
  {
    id: 'coldLabrador',
    tone: 'cold',
    share: 0.24,
    points: [
      [-52, 56.6], [-49, 52], [-46, 47], [-47.5, 42.6], [-54, 39], [-62, 35.4],
      [-67.6, 31.4], [-69.6, 27], [-67, 22.6], [-59.5, 18], [-53, 12.4], [-46, 6],
      [-38.5, 0.4], [-33, -6], [-31.6, -14], [-34.6, -22], [-39, -30], [-44.6, -38],
      [-47.6, -46], [-44, -54],
    ],
  },
  {
    id: 'coldNordic',
    tone: 'cold',
    share: 0.2,
    points: [
      [4, 67.6], [-3.6, 64.4], [-10.6, 62.2], [-18, 60.2], [-27, 57.4], [-36, 54.6],
      [-42.6, 51], [-45.6, 46.6], [-47.5, 42.4], [-54, 38.6], [-62, 35], [-68, 31],
      [-70.2, 26.8], [-67.6, 22.2], [-60, 17.6], [-53.4, 12], [-46.4, 5.6],
      [-39, 0], [-33.6, -6.4], [-32.2, -14.2], [-35.2, -22.2], [-39.6, -30.2],
      [-45.2, -38.2], [-48.2, -46.2], [-44.6, -54.2],
    ],
  },
];

const WARM_RAMP = [[255, 112, 48], [255, 150, 60], [255, 190, 96], [255, 214, 150]];
const COLD_RAMP = [[150, 222, 255], [104, 190, 255], [72, 156, 245], [58, 128, 225]];

// The warm water in the Pacific during an El Niño: a tongue that reaches
// west from South America along the equator. Drawn as nested layers so it
// glows hotter towards the middle. Illustrative, not data.
function elninoLayers(count = 7) {
  const layers = [];
  const mid = -1.5;
  const east = -81.5;
  for (let k = 0; k < count; k++) {
    const t = k / (count - 1);
    const west = -176 + t * 44;
    const half = 8.4 - t * 6.4;
    const north = [];
    const south = [];
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const lon = west + (east - west) * f;
      const taper = Math.sin(Math.min(1, f * 1.5) * Math.PI * 0.5) * (0.5 + 0.5 * f);
      const wave = 0.7 * Math.sin(f * 9 + k) * (1 - t);
      north.push([lon, mid + half * taper + wave]);
      south.push([lon, mid - half * 1.12 * taper + wave * 0.6]);
    }
    layers.push([...north, ...south.reverse()]);
  }
  return layers;
}

// Round off a line drawn through a few points.
function chaikin(points, rounds = 2) {
  let pts = points;
  for (let r = 0; r < rounds; r++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

const PINS = {
  northAtlantic: [-35, 53],
  europe: [10, 50.5],
  usEastCoast: [-76.4, 35.2],
  centralAmerica: [-100, 22],
  westCentralAfrica: [3, 11],
  southAsia: [78.5, 22],
  eastAsia: [113, 32],
  southAmerica: [-55, -22],
};

function rewindPolygon(coords) {
  const ring = [...coords, coords[0]];
  const poly = { type: 'Polygon', coordinates: [ring] };
  if (geoArea(poly) > 2 * Math.PI) ring.reverse();
  return poly;
}

// Smooth a list of points into an even run of samples, with the sideways
// direction at each one so particles can spread across the stream.
function buildPath(points, count = 240) {
  const dense = [];
  const P = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    for (let s = 0; s < 14; s++) {
      const t = s / 14;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a, b, c, d) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  dense.push(points[points.length - 1]);

  const dist = [0];
  for (let i = 1; i < dense.length; i++) {
    const [a, b] = [dense[i - 1], dense[i]];
    const dx = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * RAD);
    const dy = b[1] - a[1];
    dist.push(dist[i - 1] + Math.hypot(dx, dy));
  }
  const total = dist[dist.length - 1];

  const lon = new Float32Array(count);
  const lat = new Float32Array(count);
  let j = 1;
  for (let i = 0; i < count; i++) {
    const d = (i / (count - 1)) * total;
    while (j < dist.length - 1 && dist[j] < d) j++;
    const t = (d - dist[j - 1]) / (dist[j] - dist[j - 1] || 1);
    lon[i] = lerp(dense[j - 1][0], dense[j][0], t);
    lat[i] = lerp(dense[j - 1][1], dense[j][1], t);
  }
  const nLon = new Float32Array(count);
  const nLat = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(count - 1, i + 1);
    const c = Math.cos(lat[i] * RAD);
    const tx = (lon[b] - lon[a]) * c;
    const ty = lat[b] - lat[a];
    const len = Math.hypot(tx, ty) || 1;
    nLon[i] = -ty / len / (c || 1);
    nLat[i] = tx / len;
  }
  return { lon, lat, nLon, nLat, count, length: total };
}

function makeCanvas(host, name) {
  const c = document.createElement('canvas');
  c.className = `globe-layer globe-${name}`;
  c.setAttribute('aria-hidden', 'true');
  host.appendChild(c);
  return c;
}

export class Globe {
  constructor(host, { reducedMotion = false } = {}) {
    this.host = host;
    this.reduced = reducedMotion;
    this.base = makeCanvas(host, 'base');
    this.mid = makeCanvas(host, 'regions');
    this.fx = makeCanvas(host, 'fx');
    this.bctx = this.base.getContext('2d');
    this.mctx = this.mid.getContext('2d');
    this.fctx = this.fx.getContext('2d');

    this.projection = geoOrthographic().clipAngle(90).precision(0.5);
    this.bpath = geoPath(this.projection, this.bctx);
    this.mpath = geoPath(this.projection, this.mctx);

    // Numbers that glide towards their targets.
    this.cur = {
      zoom: 1, strength: 1, currents: 0, frost: 0, elnino: 0, impacts: 0, era: 0, markers: 0,
      cx: 0, cy: 0, r: 100,
    };
    this.tweens = {};
    this.center = [-30, 25];
    this.centerTween = null;
    this.spin = false;
    this.selected = null;
    this.activeMarker = null;
    this.interactive = false;
    this.markers = [];
    this.layoutFn = (w, h) => ({ cx: w / 2, cy: h / 2, r: Math.min(w, h) * 0.38 });
    this.onSelect = null;
    this.ready = false;
    this.dirty = true;
    this.time = 0;
    this.last = 0;

    this.paths = PATHS.map((p) => ({ ...p, geom: buildPath(p.points) }));
    this.particles = [];
    this.elnino = elninoLayers().map(rewindPolygon);

    this._resize = this._resize.bind(this);
    this._frame = this._frame.bind(this);
    window.addEventListener('resize', this._resize);
    this._bindPointer();
    this._resize();
  }

  async load() {
    const [world, regions] = await Promise.all([
      fetch('data/world.json').then((r) => r.json()),
      fetch('data/regions.json').then((r) => r.json()),
    ]);
    const countries = world.objects.countries;
    this.land = merge(world, countries.geometries);
    this.borders = mesh(world, countries, (a, b) => a !== b);
    this.graticule = geoGraticule10();
    regions.usEastCoast.geometry.coordinates = chaikin(regions.usEastCoast.geometry.coordinates, 3);
    this.regions = regions;

    // Points inside Europe that twinkle during the cold snap.
    this.frostPoints = [];
    let guard = 0;
    while (this.frostPoints.length < 70 && guard++ < 4000) {
      const p = [-10 + Math.random() * 38, 37 + Math.random() * 32];
      if (geoContains(regions.europe, p)) this.frostPoints.push([p[0], p[1], Math.random() * 6.28]);
    }
    this.ready = true;
    this.dirty = true;
    this.host.classList.add('is-ready');
    requestAnimationFrame(this._frame);
  }

  setMarkers(list) {
    this.markers = list;
  }

  setLayout(fn, instant = false) {
    this.layoutFn = fn;
    const t = fn(this.w, this.h);
    this._to({ cx: t.cx, cy: t.cy, r: t.r }, instant ? 0 : 1300);
  }

  // Move the world to a new state. Anything left out stays as it is.
  set(state, { instant = false, duration = 1400 } = {}) {
    const dur = instant || this.reduced ? 0 : duration;
    const nums = {};
    for (const k of ['zoom', 'strength', 'currents', 'frost', 'elnino', 'impacts', 'era', 'markers']) {
      if (state[k] !== undefined) nums[k] = state[k];
    }
    this._to(nums, dur);
    if (state.center) {
      if (dur === 0) {
        this.center = [...state.center];
        this.centerTween = null;
      } else {
        this.centerTween = {
          interp: geoInterpolate(this.center, state.center),
          t0: performance.now(),
          dur,
        };
      }
    }
    if (state.spin !== undefined) this.spin = state.spin && !this.reduced;
    if (state.selected !== undefined) this.selected = state.selected;
    if (state.activeMarker !== undefined) this.activeMarker = state.activeMarker;
    if (state.interactive !== undefined) {
      this.interactive = state.interactive;
      this.fx.style.pointerEvents = state.interactive ? 'auto' : 'none';
    }
    this.dirty = true;
  }

  _to(values, dur) {
    const now = performance.now();
    for (const [k, to] of Object.entries(values)) {
      if (dur === 0) {
        this.cur[k] = to;
        delete this.tweens[k];
      } else {
        this.tweens[k] = { from: this.cur[k], to, t0: now, dur };
      }
    }
    this.dirty = true;
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    for (const c of [this.base, this.mid, this.fx]) {
      c.width = Math.round(this.w * dpr);
      c.height = Math.round(this.h * dpr);
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const t = this.layoutFn(this.w, this.h);
    this._to({ cx: t.cx, cy: t.cy, r: t.r }, 0);
    this._seedParticles();
    this.dirty = true;
  }

  _seedParticles() {
    const total = this.w < 700 ? 300 : 560;
    this.particles = [];
    for (const path of this.paths) {
      const n = Math.round(total * path.share);
      for (let i = 0; i < n; i++) {
        this.particles.push({
          path,
          u: Math.random(),
          off: (Math.random() * 2 - 1) * (0.35 + Math.random() * 0.65),
          speed: 0.75 + Math.random() * 0.55,
          rank: Math.random(),
          phase: Math.random() * 6.28,
        });
      }
    }
  }

  // --- Pointer: drag to turn, click to pick a region ----------------------
  _bindPointer() {
    const el = this.fx;
    let down = null;
    el.addEventListener('pointerdown', (e) => {
      if (!this.interactive) return;
      down = { x: e.clientX, y: e.clientY, lon: this.center[0], lat: this.center[1], moved: false, touch: e.pointerType === 'touch' };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.interactive) return;
      if (!down) {
        el.style.cursor = this._hit(e.clientX, e.clientY) ? 'pointer' : 'grab';
        return;
      }
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) < 5) return;
      down.moved = true;
      this.spin = false;
      this.centerTween = null;
      const k = 1 / (this.cur.r * this.cur.zoom) / RAD;
      const lon = down.lon - dx * k;
      const lat = down.touch ? down.lat : clamp(down.lat + dy * k, -65, 75);
      this.center = [((lon + 540) % 360) - 180, lat];
      this.dirty = true;
      el.style.cursor = 'grabbing';
    });
    const up = (e) => {
      if (!down) return;
      const wasDrag = down.moved;
      down = null;
      if (!wasDrag && this.interactive) {
        const id = this._hit(e.clientX, e.clientY);
        if (id && this.onSelect) this.onSelect(id);
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { down = null; });
  }

  _regionList() {
    const end = this.cur.era > 0.5;
    const ids = ['northAtlantic', 'europe', 'usEastCoast', 'centralAmerica', 'westCentralAfrica', 'southAsia', 'southAmerica'];
    if (end) ids.push('eastAsia');
    return ids;
  }

  _feature(id) {
    if (id === 'southAmerica') return this.regions[this.cur.era > 0.5 ? 'southAmericaEnd' : 'southAmericaMid'];
    return this.regions[id];
  }

  _hit(x, y) {
    if (!this.ready || this.cur.impacts < 0.5) return null;
    const scale = this.cur.r * this.cur.zoom;
    if (Math.hypot(x - this.cur.cx, y - this.cur.cy) > scale) return null;
    const ids = this._regionList();
    let best = null;
    let bestD = 26;
    for (const id of ids) {
      const p = this._project(PINS[id][0], PINS[id][1]);
      if (!p) continue;
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < bestD) { bestD = d; best = id; }
    }
    if (best) return best;
    const ll = this.projection.invert([x, y]);
    if (!ll) return null;
    for (const id of ids) {
      const f = this._feature(id);
      if (f.geometry.type !== 'LineString' && geoContains(f, ll)) return id;
    }
    return null;
  }

  // Fast projection for particles and pins. Returns null on the far side.
  _prep() {
    this._l0 = this.center[0] * RAD;
    const p0 = this.center[1] * RAD;
    this._sp = Math.sin(p0);
    this._cp = Math.cos(p0);
    this._R = this.cur.r * this.cur.zoom;
  }

  _project(lon, lat, out) {
    const l = lon * RAD - this._l0;
    const p = lat * RAD;
    const cp = Math.cos(p);
    const sp = Math.sin(p);
    const cl = Math.cos(l);
    const cosc = this._sp * sp + this._cp * cp * cl;
    if (cosc < 0.02) return null;
    const x = this.cur.cx + this._R * cp * Math.sin(l);
    const y = this.cur.cy - this._R * (this._cp * sp - this._sp * cp * cl);
    if (out) { out[0] = x; out[1] = y; out[2] = cosc; return out; }
    return [x, y, cosc];
  }

  // --- The frame loop -----------------------------------------------------
  _frame(now) {
    requestAnimationFrame(this._frame);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (!this.reduced) this.time += dt;

    let moving = false;
    for (const [k, tw] of Object.entries(this.tweens)) {
      const t = clamp((now - tw.t0) / tw.dur, 0, 1);
      this.cur[k] = lerp(tw.from, tw.to, ease(t));
      if (t >= 1) delete this.tweens[k];
      moving = true;
    }
    if (this.centerTween) {
      const t = clamp((now - this.centerTween.t0) / this.centerTween.dur, 0, 1);
      this.center = this.centerTween.interp(ease(t));
      if (t >= 1) this.centerTween = null;
      moving = true;
    } else if (this.spin) {
      this.center = [((this.center[0] + dt * 5 + 540) % 360) - 180, this.center[1]];
      moving = true;
    }

    if (moving || this.dirty) {
      this.projection
        .translate([this.cur.cx, this.cur.cy])
        .scale(this.cur.r * this.cur.zoom)
        .rotate([-this.center[0], -this.center[1]]);
      this._prep();
      this._drawBase();
      this._drawRegions();
    }
    if (!this.reduced || moving || this.dirty) this._drawFx();
    this.dirty = false;
  }

  _haloColour() {
    const c = this.cur;
    const base = [70, 150, 190];
    if (c.impacts < 0.01) return base;
    const level = mixRgb(LEVEL_RGB[1], LEVEL_RGB[4], c.era);
    return mixRgb(base, level, c.impacts * (0.45 + 0.4 * c.era));
  }

  _drawBase() {
    const ctx = this.bctx;
    const { cx, cy } = this.cur;
    const R = this.cur.r * this.cur.zoom;
    ctx.clearRect(0, 0, this.w, this.h);

    // Atmosphere.
    const halo = this._haloColour();
    const g = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.32);
    g.addColorStop(0, rgba(halo, 0.34));
    g.addColorStop(0.35, rgba(halo, 0.1));
    g.addColorStop(1, rgba(halo, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.32, 0, Math.PI * 2);
    ctx.fill();

    // Ocean.
    const o = ctx.createRadialGradient(cx - R * 0.32, cy - R * 0.36, R * 0.05, cx, cy, R);
    o.addColorStop(0, '#11303f');
    o.addColorStop(0.55, '#0a1e2b');
    o.addColorStop(1, '#061119');
    ctx.fillStyle = o;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    this.bpath(this.graticule);
    ctx.strokeStyle = 'rgba(150,200,230,0.07)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.beginPath();
    this.bpath(this.land);
    ctx.fillStyle = '#243846';
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,212,235,0.5)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    ctx.beginPath();
    this.bpath(this.borders);
    ctx.strokeStyle = 'rgba(160,205,230,0.09)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Shade towards the edge so it reads as a ball.
    const s = ctx.createRadialGradient(cx, cy, R * 0.62, cx, cy, R);
    s.addColorStop(0, 'rgba(2,6,10,0)');
    s.addColorStop(1, 'rgba(2,6,10,0.58)');
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(mixRgb([150, 210, 240], halo, 0.6), 0.4);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  _drawRegions() {
    const ctx = this.mctx;
    const c = this.cur;
    const path = this.mpath;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineJoin = 'round';

    if (c.elnino > 0.01) {
      const n = this.elnino.length;
      this.elnino.forEach((poly, i) => {
        const t = i / (n - 1);
        ctx.beginPath();
        path(poly);
        ctx.fillStyle = rgba(mixRgb([255, 96, 40], [255, 214, 130], t), (0.07 + 0.05 * t) * c.elnino);
        ctx.fill();
      });
    }

    if (c.frost > 0.01 && c.impacts < 0.99) {
      const a = c.frost * (1 - c.impacts);
      ctx.beginPath();
      path(this.regions.europe);
      ctx.fillStyle = rgba([176, 226, 255], 0.5 * a);
      ctx.fill();
      ctx.strokeStyle = rgba([220, 244, 255], 0.85 * a);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (c.impacts > 0.01) {
      const draw = (key, midLevel, endLevel, id) => {
        const f = this.regions[key];
        let alpha = c.impacts;
        if (midLevel === 0) alpha *= c.era;
        if (endLevel === 0) alpha *= 1 - c.era;
        if (alpha < 0.01) return;
        const col = mixRgb(LEVEL_RGB[midLevel || endLevel], LEVEL_RGB[endLevel || midLevel], c.era);
        const isSel = this.selected === id;
        const faded = this.selected && this.selected !== 'worldwide' && !isSel;
        const k = faded ? 0.32 : 1;
        ctx.beginPath();
        path(f);
        if (f.geometry.type === 'LineString') {
          ctx.lineCap = 'round';
          ctx.strokeStyle = rgba(col, 0.28 * alpha * k);
          ctx.lineWidth = clamp(c.zoom * c.r * 0.045, 7, 18);
          ctx.stroke();
          ctx.strokeStyle = rgba(col, 0.95 * alpha * k);
          ctx.lineWidth = clamp(c.zoom * c.r * 0.016, 2.5, 6);
          ctx.stroke();
          return;
        }
        const ocean = key === 'northAtlantic';
        ctx.fillStyle = rgba(col, (ocean ? 0.34 : 0.82) * alpha * k);
        ctx.fill();
        ctx.strokeStyle = rgba(isSel ? [255, 255, 255] : mixRgb(col, [255, 255, 255], 0.35), (isSel ? 0.95 : 0.6) * alpha * k);
        ctx.lineWidth = isSel ? 1.6 : 0.9;
        ctx.stroke();
      };
      draw('northAtlantic', 1, 4, 'northAtlantic');
      draw('europe', 2, 4, 'europe');
      draw('centralAmerica', 2, 3, 'centralAmerica');
      draw('westCentralAfrica', 3, 4, 'westCentralAfrica');
      draw('southAsia', 2, 4, 'southAsia');
      draw('eastAsia', 0, 3, 'eastAsia');
      draw('southAmericaMid', 2, 0, 'southAmerica');
      draw('southAmericaEnd', 0, 3, 'southAmerica');
      draw('usEastCoast', 1, 3, 'usEastCoast');
    }
  }

  _drawFx() {
    const ctx = this.fctx;
    const c = this.cur;
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.ready) return;
    this._prep();
    const t = this.time;
    const pt = [0, 0, 0];

    // Frost twinkles over Europe.
    if (c.frost > 0.05 && c.impacts < 0.9) {
      const a = c.frost * (1 - c.impacts);
      ctx.fillStyle = '#fff';
      for (const f of this.frostPoints) {
        if (!this._project(f[0], f[1], pt)) continue;
        const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + f[2]);
        ctx.globalAlpha = a * tw * 0.9;
        const s = 1 + tw * 1.4;
        ctx.fillRect(pt[0] - s / 2, pt[1] - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    }

    // The current.
    if (c.currents > 0.01) {
      const dt = this.reduced ? 0 : 1 / 60;
      const flow = 0.2 + 0.8 * c.strength;
      const active = 0.22 + 0.78 * c.strength;
      const bright = (0.5 + 0.5 * c.strength) * c.currents;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const lw = clamp(this._R / 230, 0.9, 1.9);
      const pts = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (const p of this.particles) {
        p.u += dt * 0.042 * p.speed * flow;
        if (p.u > 1) { p.u -= 1; p.off = (Math.random() * 2 - 1) * (0.35 + Math.random() * 0.65); }
        // Fewer particles as the circulation weakens.
        const act = clamp((active - p.rank) * 6 + 0.5, 0, 1);
        if (act <= 0.01) continue;
        const g = p.path.geom;
        const warm = p.path.tone === 'warm';
        const fade = clamp(p.u / 0.05, 0, 1) * clamp((1 - p.u) / 0.07, 0, 1);
        const alpha = bright * act * fade * (warm ? 1 : 0.8);
        if (alpha < 0.02) continue;
        const width = (warm ? 1.5 : 1.25) * (0.75 + 0.9 * Math.sin(Math.PI * p.u));
        let ok = true;
        for (let s = 0; s < 4; s++) {
          const u = p.u - s * 0.0052;
          if (u <= 0) { ok = s > 1; pts[s][2] = -1; continue; }
          const fi = u * (g.count - 1);
          const i = fi | 0;
          const f = fi - i;
          const j = Math.min(g.count - 1, i + 1);
          const off = (p.off + 0.28 * Math.sin(u * 46 + p.phase + t * 0.5)) * width;
          const lon = lerp(g.lon[i], g.lon[j], f) + off * lerp(g.nLon[i], g.nLon[j], f);
          const lat = lerp(g.lat[i], g.lat[j], f) + off * lerp(g.nLat[i], g.nLat[j], f);
          if (!this._project(lon, lat, pts[s])) { ok = false; break; }
        }
        if (!ok || pts[1][2] < 0) continue;
        const ramp = warm ? WARM_RAMP : COLD_RAMP;
        const ri = clamp(p.u * (ramp.length - 1), 0, ramp.length - 1.001);
        const col = mixRgb(ramp[ri | 0], ramp[(ri | 0) + 1], ri - (ri | 0));
        const limb = clamp(pts[0][2] * 3, 0.15, 1);
        ctx.strokeStyle = rgba(col, alpha * limb * 0.5);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < 4; s++) if (pts[s][2] >= 0) ctx.lineTo(pts[s][0], pts[s][1]);
        ctx.stroke();
        ctx.strokeStyle = rgba(col, alpha * limb);
        ctx.lineWidth = lw * 1.25;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Numbered markers for the four steps of the conveyor.
    if (c.markers > 0.02) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 12px "IBM Plex Mono", ui-monospace, monospace';
      for (const m of this.markers) {
        if (!this._project(m.at[0], m.at[1], pt)) continue;
        const on = this.activeMarker === m.n;
        const col = m.tone === 'warm' ? [255, 160, 70] : [110, 196, 255];
        if (on) {
          const pulse = this.reduced ? 0.5 : (t * 0.7) % 1;
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 13 + pulse * 16, 0, 6.283);
          ctx.strokeStyle = rgba(col, (1 - pulse) * 0.8 * c.markers);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 12, 0, 6.283);
        ctx.fillStyle = on ? rgba(col, c.markers) : `rgba(7,14,20,${0.88 * c.markers})`;
        ctx.fill();
        ctx.strokeStyle = rgba(col, c.markers);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = on ? `rgba(7,14,20,${c.markers})` : rgba([240, 246, 250], c.markers);
        ctx.fillText(String(m.n), pt[0], pt[1] + 0.5);
      }
    }

    // Pins on the regions of the impact maps.
    if (c.impacts > 0.4 && this.interactive) {
      const big = this._R > 250;
      ctx.font = '500 12px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textBaseline = 'middle';
      for (const id of this._regionList()) {
        const at = PINS[id];
        if (!this._project(at[0], at[1], pt)) continue;
        const sel = this.selected === id;
        const x = pt[0];
        const y = pt[1];
        if (sel) {
          const pulse = this.reduced ? 0.4 : (t * 0.6) % 1;
          ctx.beginPath();
          ctx.arc(x, y, 7 + pulse * 22, 0, 6.283);
          ctx.strokeStyle = `rgba(255,255,255,${(1 - pulse) * 0.75})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x, y, sel ? 5 : 3.5, 0, 6.283);
        ctx.fillStyle = sel ? '#fff' : 'rgba(255,255,255,0.86)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,10,14,0.85)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (sel || (big && !this.selected)) {
          const label = (this.labels && this.labels[id]) || id;
          const text = label.toUpperCase();
          const w = ctx.measureText(text).width;
          const right = x + 12 + w + 8 < this.w - 8;
          ctx.textAlign = right ? 'left' : 'right';
          const lx = right ? x + 12 : x - 12;
          ctx.fillStyle = 'rgba(5,10,14,0.74)';
          ctx.fillRect(right ? lx - 5 : lx - w - 5, y - 10, w + 10, 20);
          ctx.fillStyle = sel ? '#fff' : 'rgba(226,236,243,0.92)';
          ctx.fillText(text, lx, y + 0.5);
        }
      }
    }
  }
}
