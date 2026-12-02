// The globe: a canvas world with the Atlantic current flowing across it.
//
// Three stacked canvases: land, regions, and moving things. The land is only
// redrawn when the view changes. Shapes are stored as points on a unit
// sphere and turned with a few multiplications per point, which is far
// cheaper than a general map projection and keeps phones comfortable.

import { geoContains, geoInterpolate, mesh, merge } from '../vendor/geo.js';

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
const RAMP_STEPS = 6;
const ALPHA_STEPS = 4;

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
    layers.push({ type: 'Polygon', coordinates: [[...north, ...south.reverse()]] });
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

function graticule() {
  const lines = [];
  for (let lon = -180; lon < 180; lon += 20) {
    const line = [];
    for (let lat = -80; lat <= 80; lat += 4) line.push([lon, lat]);
    lines.push(line);
  }
  for (let lat = -80; lat <= 80; lat += 20) {
    const line = [];
    for (let lon = -180; lon <= 180; lon += 4) line.push([lon, lat]);
    lines.push(line);
  }
  return { type: 'MultiLineString', coordinates: lines };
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

// --- Shapes as points on a sphere -----------------------------------------
function toXYZ(coords) {
  const out = new Float32Array(coords.length * 3);
  for (let i = 0; i < coords.length; i++) {
    const l = coords[i][0] * RAD;
    const p = coords[i][1] * RAD;
    const c = Math.cos(p);
    out[i * 3] = c * Math.cos(l);
    out[i * 3 + 1] = c * Math.sin(l);
    out[i * 3 + 2] = Math.sin(p);
  }
  return out;
}

// Turn a GeoJSON geometry into rings (closed) or lines (open) of xyz points.
function prepare(geometry) {
  const g = geometry.geometry || geometry;
  let parts;
  let closed = true;
  if (g.type === 'Polygon') parts = g.coordinates;
  else if (g.type === 'MultiPolygon') parts = g.coordinates.flat();
  else if (g.type === 'LineString') { parts = [g.coordinates]; closed = false; }
  else { parts = g.coordinates; closed = false; }
  let longest = 0;
  const rings = parts.map((r) => {
    longest = Math.max(longest, r.length);
    return toXYZ(r);
  });
  return { rings, closed, longest };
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
  return { lon, lat, nLon, nLat, count };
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
    this.labels = {};
    this.layoutFn = (w, h) => ({ cx: w / 2, cy: h / 2, r: Math.min(w, h) * 0.38 });
    this.onSelect = null;
    this.ready = false;
    this.dirty = true;
    this.wasMoving = false;
    this.time = 0;
    this.last = 0;
    this.frameNo = 0;
    this.frameMs = 16;
    // The view as last drawn. Everything on screen is placed with this.
    this.v = { ex: 0, ey: 1, nx: 0, ny: 0, nz: 1, ox: 1, oy: 0, oz: 0, cx: 0, cy: 0, R: 100 };
    this.scratch = new Float32Array(3 * 4096);

    this.paths = PATHS.map((p) => ({ ...p, geom: buildPath(p.points) }));
    this.particles = [];
    this.buckets = Array.from({ length: 2 * RAMP_STEPS * ALPHA_STEPS }, () => []);
    this.rampCss = [WARM_RAMP, COLD_RAMP].map((ramp) =>
      Array.from({ length: RAMP_STEPS }, (_, i) => {
        const f = (i / (RAMP_STEPS - 1)) * (ramp.length - 1);
        const k = Math.min(ramp.length - 2, f | 0);
        return mixRgb(ramp[k], ramp[k + 1], f - k);
      }),
    );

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
    regions.usEastCoast.geometry.coordinates = chaikin(regions.usEastCoast.geometry.coordinates, 3);
    this.regions = regions;

    this.shapes = {
      land: prepare(merge(world, countries.geometries)),
      borders: prepare(mesh(world, countries, (a, b) => a !== b)),
      graticule: prepare(graticule()),
      elnino: elninoLayers().map(prepare),
    };
    for (const [id, f] of Object.entries(regions)) this.shapes[id] = prepare(f);
    const longest = Math.max(...Object.values(this.shapes).flat().map((s) => s.longest));
    this.scratch = new Float32Array(3 * (longest + 4));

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
    this._to({ cx: t.cx, cy: t.cy, r: t.r }, instant || this.reduced ? 0 : 1300);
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
    const total = this.w < 700 ? 280 : 540;
    this.particles = [];
    for (const path of this.paths) {
      const n = Math.round(total * path.share);
      for (let i = 0; i < n; i++) {
        this.particles.push({
          path,
          warm: path.tone === 'warm',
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
    el.addEventListener('pointerup', (e) => {
      if (!down) return;
      const wasDrag = down.moved;
      down = null;
      if (!wasDrag && this.interactive) {
        const id = this._hit(e.clientX, e.clientY);
        if (id && this.onSelect) this.onSelect(id);
      }
    });
    el.addEventListener('pointercancel', () => { down = null; });
  }

  _regionList() {
    const ids = ['northAtlantic', 'europe', 'usEastCoast', 'centralAmerica', 'westCentralAfrica', 'southAsia', 'southAmerica'];
    if (this.cur.era > 0.5) ids.push('eastAsia');
    return ids;
  }

  _feature(id) {
    if (id === 'southAmerica') return this.regions[this.cur.era > 0.5 ? 'southAmericaEnd' : 'southAmericaMid'];
    return this.regions[id];
  }

  // Which region, if any, is under this point on the screen?
  _hit(x, y) {
    if (!this.ready || this.cur.impacts < 0.5) return null;
    const v = this.v;
    const X = (x - v.cx) / v.R;
    const Y = -(y - v.cy) / v.R;
    const d2 = X * X + Y * Y;
    if (d2 > 1) return null;
    const ids = this._regionList();
    let best = null;
    let bestD = 26;
    const pt = [0, 0, 0];
    for (const id of ids) {
      if (!this._project(PINS[id][0], PINS[id][1], pt)) continue;
      const d = Math.hypot(pt[0] - x, pt[1] - y);
      if (d < bestD) { bestD = d; best = id; }
    }
    if (best) return best;
    const Z = Math.sqrt(1 - d2);
    const px = X * v.ex + Y * v.nx + Z * v.ox;
    const py = X * v.ey + Y * v.ny + Z * v.oy;
    const pz = Y * v.nz + Z * v.oz;
    const ll = [Math.atan2(py, px) / RAD, Math.asin(clamp(pz, -1, 1)) / RAD];
    for (const id of ids) {
      const f = this._feature(id);
      if (f.geometry.type !== 'LineString' && geoContains(f, ll)) return id;
    }
    return null;
  }

  // Fix the view for this frame: which way is east, north and out.
  _prep() {
    const l0 = this.center[0] * RAD;
    const p0 = this.center[1] * RAD;
    const v = this.v;
    v.ex = -Math.sin(l0);
    v.ey = Math.cos(l0);
    v.nx = -Math.sin(p0) * Math.cos(l0);
    v.ny = -Math.sin(p0) * Math.sin(l0);
    v.nz = Math.cos(p0);
    v.ox = Math.cos(p0) * Math.cos(l0);
    v.oy = Math.cos(p0) * Math.sin(l0);
    v.oz = Math.sin(p0);
    v.cx = this.cur.cx;
    v.cy = this.cur.cy;
    v.R = this.cur.r * this.cur.zoom;
  }

  // Place one point. Returns null when it is on the far side.
  _project(lon, lat, out) {
    const v = this.v;
    const l = lon * RAD;
    const p = lat * RAD;
    const c = Math.cos(p);
    const x = c * Math.cos(l);
    const y = c * Math.sin(l);
    const z = Math.sin(p);
    const depth = x * v.ox + y * v.oy + z * v.oz;
    if (depth < 0.02) return null;
    out[0] = v.cx + v.R * (x * v.ex + y * v.ey);
    out[1] = v.cy - v.R * (x * v.nx + y * v.ny + z * v.nz);
    out[2] = depth;
    return out;
  }

  // Add a shape to the current canvas path. Parts on the far side of the
  // globe are folded onto its edge, so fills stay correct at the horizon.
  _trace(ctx, shape, step = 1) {
    const v = this.v;
    const t = this.scratch;
    for (const ring of shape.rings) {
      const n = ring.length / 3;
      const s = n > 30 ? step : 1;
      let m = 0;
      let any = false;
      for (let i = 0; i < n; i += s) {
        const x = ring[i * 3];
        const y = ring[i * 3 + 1];
        const z = ring[i * 3 + 2];
        const d = x * v.ox + y * v.oy + z * v.oz;
        t[m * 3] = x * v.ex + y * v.ey;
        t[m * 3 + 1] = x * v.nx + y * v.ny + z * v.nz;
        t[m * 3 + 2] = d;
        if (d > 0) any = true;
        m++;
      }
      if (!any) continue;

      if (shape.closed) {
        let started = false;
        let lx = 9;
        let ly = 9;
        let px = t[(m - 1) * 3];
        let py = t[(m - 1) * 3 + 1];
        let pz = t[(m - 1) * 3 + 2];
        const emit = (x, y) => {
          const sx = v.cx + v.R * x;
          const sy = v.cy - v.R * y;
          if (started) ctx.lineTo(sx, sy);
          else { ctx.moveTo(sx, sy); started = true; }
        };
        for (let i = 0; i < m; i++) {
          const x = t[i * 3];
          const y = t[i * 3 + 1];
          const z = t[i * 3 + 2];
          if (z > 0 !== pz > 0) {
            const k = pz / (pz - z);
            const hx = px + k * (x - px);
            const hy = py + k * (y - py);
            const len = Math.hypot(hx, hy) || 1;
            emit(hx / len, hy / len);
            lx = hx / len;
            ly = hy / len;
          }
          if (z > 0) emit(x, y);
          else {
            const len = Math.hypot(x, y);
            if (len > 1e-6) {
              const qx = x / len;
              const qy = y / len;
              // Along the edge, a point every couple of degrees is plenty.
              if ((qx - lx) * (qx - lx) + (qy - ly) * (qy - ly) > 0.0012) {
                emit(qx, qy);
                lx = qx;
                ly = qy;
              }
            }
          }
          px = x;
          py = y;
          pz = z;
        }
        ctx.closePath();
      } else {
        let pen = false;
        for (let i = 0; i < m; i++) {
          const x = t[i * 3];
          const y = t[i * 3 + 1];
          const z = t[i * 3 + 2];
          if (i > 0) {
            const px = t[(i - 1) * 3];
            const py = t[(i - 1) * 3 + 1];
            const pz = t[(i - 1) * 3 + 2];
            if (z > 0 !== pz > 0) {
              const k = pz / (pz - z);
              const hx = px + k * (x - px);
              const hy = py + k * (y - py);
              const len = Math.hypot(hx, hy) || 1;
              const sx = v.cx + (v.R * hx) / len;
              const sy = v.cy - (v.R * hy) / len;
              if (pen) ctx.lineTo(sx, sy);
              else ctx.moveTo(sx, sy);
              pen = z > 0;
            }
          }
          if (z > 0) {
            const sx = v.cx + v.R * x;
            const sy = v.cy - v.R * y;
            if (pen) ctx.lineTo(sx, sy);
            else { ctx.moveTo(sx, sy); pen = true; }
          } else pen = false;
        }
      }
    }
  }

  // --- The frame loop -----------------------------------------------------
  _frame(now) {
    requestAnimationFrame(this._frame);
    const elapsed = now - (this.last || now);
    const dt = Math.min(0.05, elapsed / 1000);
    this.last = now;
    this.frameNo++;
    if (elapsed > 0 && elapsed < 250) this.frameMs += (elapsed - this.frameMs) * 0.08;
    if (!this.reduced) this.time += dt;

    let moving = false;
    let ending = false;
    for (const [k, tw] of Object.entries(this.tweens)) {
      const t = clamp((now - tw.t0) / tw.dur, 0, 1);
      this.cur[k] = lerp(tw.from, tw.to, ease(t));
      if (t >= 1) { delete this.tweens[k]; ending = true; }
      moving = true;
    }
    if (this.centerTween) {
      const t = clamp((now - this.centerTween.t0) / this.centerTween.dur, 0, 1);
      this.center = this.centerTween.interp(ease(t));
      if (t >= 1) { this.centerTween = null; ending = true; }
      moving = true;
    }

    // On a slow device, redraw the world on every other frame while it
    // moves. The particles keep their own pace on top.
    const slow = this.frameMs > 24;
    const skip = slow && moving && !ending && !this.dirty && this.frameNo % 2 === 1;
    const spinning = this.spin && !this.centerTween;
    const spinSkip = slow && spinning && !moving && !this.dirty && this.frameNo % 2 === 1;

    if (spinning && !spinSkip) {
      const step = slow ? dt * 2 : dt;
      this.center = [((this.center[0] + step * 5 + 540) % 360) - 180, this.center[1]];
      moving = true;
    }

    const settle = this.wasMoving && !moving && !spinning;
    if ((moving && !skip) || this.dirty || settle) {
      this._prep();
      // Fewer points while moving, or when the globe is small.
      const coarse = moving || this.v.R < 230;
      this._drawBase(coarse ? 2 : 1, !moving);
      this._drawRegions(coarse ? 2 : 1);
      this._drawFx(dt);
    } else if (!this.reduced) {
      this._drawFx(dt);
    }
    this.wasMoving = moving || spinning;
    this.dirty = false;
  }

  _haloColour() {
    const c = this.cur;
    const base = [70, 150, 190];
    if (c.impacts < 0.01) return base;
    const level = mixRgb(LEVEL_RGB[1], LEVEL_RGB[4], c.era);
    return mixRgb(base, level, c.impacts * (0.45 + 0.4 * c.era));
  }

  _drawBase(step, withBorders) {
    const ctx = this.bctx;
    const { cx, cy, R } = this.v;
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
    this._trace(ctx, this.shapes.graticule);
    ctx.strokeStyle = 'rgba(150,200,230,0.07)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.beginPath();
    this._trace(ctx, this.shapes.land, step);
    ctx.fillStyle = '#243846';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(170,212,235,0.5)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    if (withBorders) {
      ctx.beginPath();
      this._trace(ctx, this.shapes.borders, step);
      ctx.strokeStyle = 'rgba(160,205,230,0.1)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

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

  _drawRegions(step) {
    const ctx = this.mctx;
    const c = this.cur;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineJoin = 'round';

    if (c.elnino > 0.01) {
      const n = this.shapes.elnino.length;
      this.shapes.elnino.forEach((shape, i) => {
        const t = i / (n - 1);
        ctx.beginPath();
        this._trace(ctx, shape);
        ctx.fillStyle = rgba(mixRgb([255, 96, 40], [255, 214, 130], t), (0.07 + 0.05 * t) * c.elnino);
        ctx.fill();
      });
    }

    if (c.frost > 0.01 && c.impacts < 0.99) {
      const a = c.frost * (1 - c.impacts);
      ctx.beginPath();
      this._trace(ctx, this.shapes.europe, step);
      ctx.fillStyle = rgba([176, 226, 255], 0.5 * a);
      ctx.fill('evenodd');
      ctx.strokeStyle = rgba([220, 244, 255], 0.85 * a);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (c.impacts > 0.01) {
      const draw = (key, midLevel, endLevel, id) => {
        const shape = this.shapes[key];
        let alpha = c.impacts;
        if (midLevel === 0) alpha *= c.era;
        if (endLevel === 0) alpha *= 1 - c.era;
        if (alpha < 0.01) return;
        const col = mixRgb(LEVEL_RGB[midLevel || endLevel], LEVEL_RGB[endLevel || midLevel], c.era);
        const isSel = this.selected === id;
        const faded = this.selected && this.selected !== 'worldwide' && !isSel;
        const k = faded ? 0.32 : 1;
        ctx.beginPath();
        this._trace(ctx, shape, step);
        if (!shape.closed) {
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
        ctx.fill('evenodd');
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

  _drawFx(dt) {
    const ctx = this.fctx;
    const c = this.cur;
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.ready) return;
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

    if (c.currents > 0.01) this._drawCurrent(ctx, this.reduced ? 0 : dt);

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
      const big = this.v.R > 250;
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
          const text = (this.labels[id] || id).toUpperCase();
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

  // The current: hundreds of short streaks, sorted into a few groups by
  // colour and brightness so each group is drawn in one go.
  _drawCurrent(ctx, dt) {
    const c = this.cur;
    const v = this.v;
    const t = this.time;
    const flow = 0.2 + 0.8 * c.strength;
    const active = 0.22 + 0.78 * c.strength;
    const bright = (0.5 + 0.5 * c.strength) * c.currents;
    const buckets = this.buckets;
    for (const b of buckets) b.length = 0;
    const xs = [0, 0, 0, 0];
    const ys = [0, 0, 0, 0];

    for (const p of this.particles) {
      p.u += dt * 0.042 * p.speed * flow;
      if (p.u > 1) {
        p.u -= 1;
        p.off = (Math.random() * 2 - 1) * (0.35 + Math.random() * 0.65);
      }
      // Fewer particles as the circulation weakens.
      const act = clamp((active - p.rank) * 6 + 0.5, 0, 1);
      if (act <= 0.01) continue;
      const fade = clamp(p.u / 0.05, 0, 1) * clamp((1 - p.u) / 0.07, 0, 1);
      let alpha = bright * act * fade * (p.warm ? 1 : 0.8);
      if (alpha < 0.03) continue;
      const g = p.path.geom;
      const width = (p.warm ? 1.5 : 1.25) * (0.75 + 0.9 * Math.sin(Math.PI * p.u));
      let count = 0;
      let depth = 0;
      for (let s = 0; s < 4; s++) {
        const u = p.u - s * 0.0052;
        if (u <= 0) break;
        const fi = u * (g.count - 1);
        const i = fi | 0;
        const f = fi - i;
        const j = Math.min(g.count - 1, i + 1);
        const off = (p.off + 0.28 * Math.sin(u * 46 + p.phase + t * 0.5)) * width;
        const lon = (g.lon[i] + (g.lon[j] - g.lon[i]) * f + off * (g.nLon[i] + (g.nLon[j] - g.nLon[i]) * f)) * RAD;
        const lat = (g.lat[i] + (g.lat[j] - g.lat[i]) * f + off * (g.nLat[i] + (g.nLat[j] - g.nLat[i]) * f)) * RAD;
        const cl = Math.cos(lat);
        const x = cl * Math.cos(lon);
        const y = cl * Math.sin(lon);
        const z = Math.sin(lat);
        const d = x * v.ox + y * v.oy + z * v.oz;
        if (d < 0.02) break;
        if (s === 0) depth = d;
        xs[s] = v.cx + v.R * (x * v.ex + y * v.ey);
        ys[s] = v.cy - v.R * (x * v.nx + y * v.ny + z * v.nz);
        count++;
      }
      if (count < 2) continue;
      alpha *= clamp(depth * 3, 0.15, 1);
      const ci = Math.min(RAMP_STEPS - 1, (p.u * RAMP_STEPS) | 0);
      const ai = Math.min(ALPHA_STEPS - 1, (alpha * ALPHA_STEPS) | 0);
      const b = buckets[((p.warm ? 0 : 1) * RAMP_STEPS + ci) * ALPHA_STEPS + ai];
      b.push(count, xs[0], ys[0], xs[1], ys[1], xs[2], ys[2], xs[3], ys[3]);
    }

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const lw = clamp(v.R / 230, 0.9, 1.9);
    for (let bi = 0; bi < buckets.length; bi++) {
      const b = buckets[bi];
      if (!b.length) continue;
      const ai = bi % ALPHA_STEPS;
      const ci = ((bi / ALPHA_STEPS) | 0) % RAMP_STEPS;
      const tone = (bi / (ALPHA_STEPS * RAMP_STEPS)) | 0;
      const col = this.rampCss[tone][ci];
      const alpha = (ai + 0.7) / ALPHA_STEPS;
      // The tails, faint.
      ctx.beginPath();
      for (let k = 0; k < b.length; k += 9) {
        const n = b[k];
        ctx.moveTo(b[k + 1], b[k + 2]);
        for (let s = 1; s < n; s++) ctx.lineTo(b[k + 1 + s * 2], b[k + 2 + s * 2]);
      }
      ctx.strokeStyle = rgba(col, alpha * 0.55);
      ctx.lineWidth = lw;
      ctx.stroke();
      // The heads, bright.
      ctx.beginPath();
      for (let k = 0; k < b.length; k += 9) {
        ctx.moveTo(b[k + 1], b[k + 2]);
        ctx.lineTo(b[k + 3], b[k + 4]);
      }
      ctx.strokeStyle = rgba(col, alpha);
      ctx.lineWidth = lw * 1.3;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
