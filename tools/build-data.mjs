// Prepares the map data the site draws: a simplified world map and the
// highlighted regions from the report's two impact maps.
//
// Run from this folder:  pnpm install && pnpm run data
//
// The region shapes are indicative, as they are in the report. Country sets
// and outlines were read off the report's maps by eye.

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature, merge } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import { geoArea, geoCentroid } from 'd3-geo';
import polygonClipping from 'polygon-clipping';

const require = createRequire(import.meta.url);
const source = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));

// --- 1. Simplify the world so it is light enough for a phone -------------
const weighted = presimplify(source);
// quantile(…, 0.22) keeps the most important 22% of the points.
const simplified = simplify(weighted, quantile(weighted, 0.22));

// Keep only what the site needs: country shapes with their numeric ids.
delete simplified.objects.land;
for (const g of simplified.objects.countries.geometries) {
  g.properties = undefined;
}

const round = (n, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;

// --- 2. Helpers -----------------------------------------------------------
const countries = simplified.objects.countries.geometries;
const byId = new Map(countries.map((g) => [g.id, g]));

// d3 treats rings as spherical: a ring wound the wrong way covers the whole
// globe apart from the shape. Flip any that come out inside-out.
function rewind(geometry) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  for (const poly of polys) {
    const outer = { type: 'Polygon', coordinates: [poly[0]] };
    if (geoArea(outer) > 2 * Math.PI) poly[0].reverse();
    for (let i = 1; i < poly.length; i++) {
      const hole = { type: 'Polygon', coordinates: [poly[i]] };
      if (geoArea(hole) < 2 * Math.PI) poly[i].reverse();
    }
  }
  return geometry;
}

function roundCoords(geometry) {
  const r = (c) => (typeof c[0] === 'number' ? [round(c[0]), round(c[1])] : c.map(r));
  geometry.coordinates = r(geometry.coordinates);
  return geometry;
}

// Merge a list of countries into one shape, optionally dropping far-off
// territories (French Guiana is part of France in this data, for instance).
function mergeCountries(ids, keep) {
  const geoms = [];
  for (const id of ids) {
    const g = byId.get(id);
    if (!g) throw new Error(`No country with id ${id}`);
    if (!keep) { geoms.push(g); continue; }
    const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
    const kept = polys.filter((arcs) => {
      const f = feature(simplified, { type: 'Polygon', arcs });
      return keep(geoCentroid(f));
    });
    if (kept.length) geoms.push({ type: 'MultiPolygon', arcs: kept });
  }
  return merge(simplified, geoms);
}

// Cut a hand-drawn outline down to the land inside it.
function clipToLand(outline, landIds) {
  const land = landIds
    ? merge(simplified, landIds.map((id) => byId.get(id)))
    : merge(simplified, countries);
  const landCoords = land.type === 'Polygon' ? [land.coordinates] : land.coordinates;
  const ring = [...outline, outline[0]];
  const out = polygonClipping.intersection(landCoords, [[ring]]);
  return rewind({ type: 'MultiPolygon', coordinates: out });
}

function ellipse(cx, cy, a, b, tiltDeg, n = 72) {
  const t = (tiltDeg * Math.PI) / 180;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * 2 * Math.PI;
    const x = a * Math.cos(th);
    const y = b * Math.sin(th);
    const xr = x * Math.cos(t) - y * Math.sin(t);
    const yr = x * Math.sin(t) + y * Math.cos(t);
    const lat = cy + yr;
    pts.push([cx + xr / Math.cos((lat * Math.PI) / 180), lat]);
  }
  pts.push(pts[0]);
  return rewind({ type: 'Polygon', coordinates: [pts] });
}

// --- 3. The regions on the report's maps ----------------------------------
const EUROPE = [
  '352', '372', '826', '620', '724', '250', '056', '528', '442', '276', '756',
  '040', '380', '208', '578', '752', '246', '233', '428', '440', '616', '203',
  '703', '348', '705', '191', '070', '688', '499', '008', '807', '300', '100',
  '642',
];
const inEurope = ([lon, lat]) => lon > -26 && lon < 33 && lat > 34 && lat < 72;

const regions = {
  europe: mergeCountries(EUROPE, inEurope),
  centralAmerica: mergeCountries(['484', '320', '084', '340', '222', '558', '188', '591']),
  southAsia: mergeCountries(['356', '586', '050', '524', '064', '144']),
  westCentralAfrica: clipToLand([
    [-19, 17.6], [14, 17.6], [16, 15.5], [23, 15.5], [24.5, 11.5], [20, 7.5],
    [16, 3.6], [9, 3.2], [-9, 3.6], [-19, 9],
  ]),
  eastAsia: clipToLand([
    [103.5, 26], [106, 22.6], [110, 20.9], [116, 22.3], [119.6, 25.2], [122.6, 30.5],
    [122.8, 37.6], [121.5, 40.6], [117, 41.8], [110, 41.2], [105, 38], [103.4, 32],
  ], ['156']),
  // Mid-century: the La Plata basin. Century's end: the maize-growing regions.
  southAmericaMid: clipToLand([
    [-63, -17], [-56, -15], [-50, -17.5], [-47.5, -23], [-49, -29], [-53, -34.5],
    [-58, -36.5], [-62.5, -34], [-65, -27], [-65, -21],
  ]),
  southAmericaEnd: {
    type: 'MultiPolygon',
    coordinates: [
      ...clipToLand([
        [-58, -11.5], [-51, -11], [-46, -15], [-45.5, -21], [-49, -25.5], [-54, -26],
        [-58, -22], [-60, -16],
      ]).coordinates,
      ...clipToLand([
        [-64, -31.5], [-60, -30.8], [-57.8, -34], [-59.5, -38], [-63.5, -38], [-65, -34.5],
      ]).coordinates,
    ],
  },
  northAtlantic: ellipse(-35, 53, 13.5, 6.2, 24),
  usEastCoast: {
    type: 'LineString',
    coordinates: [
      [-80.0, 25.6], [-80.3, 28.4], [-81.1, 30.7], [-80.6, 32.1], [-79.5, 32.9],
      [-77.8, 33.9], [-76.3, 34.7], [-75.3, 35.4], [-75.7, 36.9], [-74.9, 38.5],
      [-74.2, 39.5], [-73.7, 40.5], [-71.6, 41.1], [-69.8, 41.6], [-70.4, 42.7],
      [-69.9, 43.7], [-68.5, 44.2], [-66.9, 44.7],
    ],
  },
};

const out = {};
for (const [id, geometry] of Object.entries(regions)) {
  if (geometry.type !== 'LineString') roundCoords(geometry);
  out[id] = { type: 'Feature', id, properties: {}, geometry };
}

// --- 4. Write -------------------------------------------------------------
// Re-quantise so the world file stays small.
const { quantize } = await import('topojson-client');
const world = quantize(
  { type: 'Topology', arcs: simplified.arcs, objects: simplified.objects, bbox: simplified.bbox },
  2e4,
);
// Drop the simplification weights that presimplify adds to each point.
world.arcs = world.arcs.map((arc) => arc.map((p) => [p[0], p[1]]));

writeFileSync(new URL('../data/world.json', import.meta.url), JSON.stringify(world));
writeFileSync(new URL('../data/regions.json', import.meta.url), JSON.stringify(out));

const kb = (p) => (readFileSync(new URL(p, import.meta.url)).length / 1024).toFixed(0) + ' KB';
console.log('world.json', kb('../data/world.json'));
console.log('regions.json', kb('../data/regions.json'));
for (const [id, f] of Object.entries(out)) {
  if (f.geometry.type === 'LineString') continue;
  console.log(id.padEnd(20), 'area', geoArea(f).toFixed(4), 'centroid', geoCentroid(f).map((n) => n.toFixed(1)).join(', '));
}
