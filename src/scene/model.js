// Scene configuration: defaults, normalisation and helpers shared by the 3D scene and the plan editor.
// Coordinates are metres. x points right on the plan, z points down on the plan ("front" of a building is +z
// in its own frame). `north` is the compass direction of the plan's up axis (-z) in degrees: 0 = up is north,
// 90 = up is east. rot is clockwise on the plan, in degrees.

export const TYPES = ['house', 'building', 'carport', 'pv', 'battery', 'grid', 'heatpump', 'wallbox', 'tree', 'hedge', 'path', 'area'];
export const ROOFS = ['gable', 'hip', 'shed', 'flat', 'pyramid'];
export const SIDES = ['front', 'back', 'left', 'right'];
export const SURFACES = ['gravel', 'paving', 'asphalt', 'sand', 'deck', 'water', 'meadow'];
export const TREE_KINDS = ['deciduous', 'conifer', 'blue', 'slim'];
/** Objects that carry power and draw a flow line to the main house. */
export const FLOW_TYPES = { pv: 'source', battery: 'source', grid: 'source', heatpump: 'consumer', wallbox: 'consumer' };
export const POLY_TYPES = ['hedge', 'path', 'area'];

const DEF = {
  house: { w: 10, d: 8, floors: 2, roof: 'gable', pitch: 38, overhang: .5, wall_color: '#d9d4cc', roof_color: '#4a4f5a', windows: { front: 3, back: 3, left: 1, right: 1 }, door: 'front' },
  building: { w: 6, d: 5, floors: 1, roof: 'gable', pitch: 30, overhang: .35, wall_color: '#c9b79c', roof_color: '#6b3a32', windows: { front: 1, back: 0, left: 0, right: 0 }, door: 'front', door_type: 'garage' },
  carport: { w: 6, d: 5.5, h: 2.5, roof: 'flat', pitch: 12, color: '#8a5a36', roof_color: '#3c4049' },
  pv: { mount: 'roof', on: '', face: 'front', rows: 2, cols: 6, tilt: 25, portrait: true, offset_u: 0, offset_v: 0 },
  battery: { invert: false },
  grid: { style: 'mast', invert: false },
  heatpump: {},
  wallbox: { car: true, car_color: '#c8ccd2' },
  tree: { size: 1, kind: 'deciduous' },
  hedge: { height: 1.6, width: .9, points: [] },
  path: { width: 1.2, surface: 'paving', points: [] },
  area: { surface: 'paving', points: [] },
};

let uid = 0;
export function newId(type, objects) {
  const used = new Set((objects || []).map(o => o.id));
  let i = 1, id;
  do { id = `${type}_${i++}`; } while (used.has(id));
  return id;
}

// Values come from YAML that people share and paste, so nothing is trusted: numbers become real numbers, choices
// are checked against their lists. The plan editor writes these values into SVG markup.
const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const NUMS = ['x', 'z', 'rot', 'w', 'd', 'h', 'floors', 'pitch', 'overhang', 'size', 'width', 'height', 'rows', 'cols', 'tilt', 'offset_u', 'offset_v', 'stack', 'row_gap'];
const CHOICES = { roof: ROOFS, surface: SURFACES, kind: TREE_KINDS, mount: ['roof', 'ground'], face: SIDES, style: ['mast', 'box'], door: [...SIDES, 'none'], door_type: ['door', 'garage'] };
/** A finite number, or the fallback. */
export function num(v, fallback = 0) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}
/** Same for the number fields of a stored object, in place: numeric text becomes a number, anything else is removed so the default applies. */
export function fixNumbers(o) {
  for (const k of NUMS) if (o[k] != null && !(typeof o[k] === 'number' && Number.isFinite(o[k]))) { const v = num(o[k], NaN); if (Number.isFinite(v)) o[k] = v; else delete o[k]; }
  return o;
}
/** A list of [x, z] points with real numbers; anything that is not a pair is dropped. */
export function cleanPoints(p) {
  return Array.isArray(p) ? p.filter(q => Array.isArray(q) && q.length >= 2).map(q => [num(q[0]), num(q[1])]) : [];
}
/** Windows and doors of a custom list: known side, kind and type, real numbers. Entries without a valid side are dropped. */
export function cleanOpenings(list) {
  return (Array.isArray(list) ? list : []).filter(p => p && typeof p === 'object' && SIDES.includes(p.side)).map(p => {
    const kind = p.kind === 'door' ? 'door' : 'window', type = has(OPENINGS[kind], p.type) ? p.type : kind === 'door' ? 'door' : 'single';
    const [w, h, y] = OPENINGS[kind][type];
    return { side: p.side, kind, type, u: num(p.u), y: num(p.y, y), w: num(p.w, w), h: num(p.h, h) };
  });
}

/** Fill in defaults without changing the stored config (stored config stays as short as the user wrote it). */
export function normObject(o) {
  o = o && typeof o === 'object' ? o : {};
  const type = TYPES.includes(o.type) ? o.type : 'unknown', d = DEF[type] || {};
  const n = { ...d, x: 0, z: 0, rot: 0, ...o, type };
  for (const k of NUMS) if (n[k] != null) n[k] = num(n[k], has(d, k) ? d[k] : 0);
  for (const k in CHOICES) if (n[k] != null && !CHOICES[k].includes(n[k])) { if (has(d, k)) n[k] = d[k]; else delete n[k]; }
  if (d.windows) { n.windows = {}; for (const sd of SIDES) n.windows[sd] = num(o.windows && o.windows[sd], d.windows[sd]); }
  if (d.points) n.points = cleanPoints(o.points);
  if (Array.isArray(o.openings)) n.openings = cleanOpenings(o.openings);
  n.id = typeof o.id === 'string' && o.id ? o.id : typeof o.id === 'number' ? String(o.id) : `${type}_${++uid}`;
  if (n.name != null && typeof n.name !== 'string') n.name = String(n.name);
  return n;
}

export function normScene(s) {
  s = s && typeof s === 'object' ? s : {};
  const pts = cleanPoints(s.lot), lot = pts.length >= 3 ? pts : [[-20, -15], [20, -15], [20, 15], [-20, 15]];
  return { north: num(s.north), lot, objects: (Array.isArray(s.objects) ? s.objects : []).filter(o => o && typeof o === 'object').map(normObject), ground: s.ground && typeof s.ground === 'object' ? s.ground : {} };
}

/** Default size per window and door type: [w, h, y] with y = bottom edge above the ground floor level. */
export const OPENINGS = {
  window: { single: [1.1, 1.2, .9], double: [1.8, 1.25, .9], pano: [2.4, 2.1, .1], round: [.8, .8, 1.3] },
  door: { door: [1.05, 2.1, 0], patio: [1.8, 2.15, 0], garage: [2.6, 2.2, 0] },
};
export const FLOOR_H = 2.7;
/** Height of the facade that can take openings: [wall height, extra gable height] above the ground floor level. */
export function facadeSize(o, side) {
  const along = side === 'front' || side === 'back', len = along ? o.w : o.d, wall = Math.max(1, o.floors || 1) * FLOOR_H;
  const gable = !along && (o.roof || 'gable') === 'gable' ? o.d / 2 * Math.tan(Math.min(60, Math.max(3, o.pitch || 30)) * Math.PI / 180) : 0;
  return { len, wall, gable };
}
/**
 * Windows and doors spread evenly from the simple settings (windows per side, door side, door type).
 * An object with its own `openings` list uses that list instead. u = horizontal position seen from outside, 0 = middle.
 */
export function autoOpenings(o) {
  const res = [], floors = Math.max(1, o.floors || 1), r2 = v => Math.round(v * 100) / 100;
  const doorSide = o.door && o.door !== 'none' ? o.door : null;
  const add = (side, kind, type, u, y, w, h) => res.push({ side, kind, type, u: r2(u), y: r2(y), w: r2(w), h: r2(h) });
  for (const side of SIDES) {
    const n = Math.max(0, Math.min(12, o.windows?.[side] | 0)), { len, gable } = facadeSize(o, side);
    for (let f = 0; f < floors; f++) {
      let slots = n;
      const hasDoor = f === 0 && side === doorSide;
      if (hasDoor && o.door_type === 'garage') {
        const gw = Math.min(len - .8, 2.6);
        add(side, 'door', 'garage', n ? -len / 2 + gw / 2 + .5 : 0, 0, gw, 2.2);
        slots = Math.max(0, n - 1);
        for (let i = 0; i < slots; i++) add(side, 'window', 'single', -len / 2 + gw + 1 + (len - gw - 1) * (i + .5) / slots, .875, 1.1, 1.15);
        continue;
      }
      if (hasDoor) slots = Math.max(1, n);
      const cw = len / Math.max(1, slots), ww = Math.min(1.25, cw * .55);
      for (let i = 0; i < slots; i++) {
        const u = -len / 2 + cw * (i + .5);
        if (hasDoor && i === Math.floor((slots - 1) / 2)) add(side, 'door', 'door', u, 0, Math.min(1.05, cw * .6), 2.1);
        else add(side, 'window', 'single', u, f * FLOOR_H + .85, ww, 1.2);
      }
    }
    if (gable > 2.3) add(side, 'window', 'single', 0, floors * FLOOR_H + gable * .38 - .45, .9, .9);
  }
  return res;
}

/** A new object of the given type, placed at (x, z). */
export function makeObject(type, x, z, objects) {
  const o = { type, id: newId(type, objects), x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2 };
  if (POLY_TYPES.includes(type)) { delete o.x; delete o.z; o.points = [[round(x - 3), round(z)], [round(x + 3), round(z)]]; }
  if (type === 'area') o.points = [[round(x - 2), round(z - 2)], [round(x + 2), round(z - 2)], [round(x + 2), round(z + 2)], [round(x - 2), round(z + 2)]];
  if (type === 'house') o.name = 'House';
  if (type === 'pv') { o.mount = 'ground'; o.rows = 1; o.cols = 6; }
  return o;
}
const round = v => Math.round(v * 2) / 2;

/** Footprint size on the plan [w, d] for box-like objects. */
export function footprint(o) {
  switch (o.type) {
    case 'house': case 'building': case 'carport': return [o.w, o.d];
    case 'pv': return o.mount === 'ground' ? pvGroundSize(o) : [0, 0];
    case 'battery': return [.75, .45];
    case 'grid': return o.style === 'box' ? [.8, .4] : [.6, .6];
    case 'heatpump': return [1.3, .7];
    case 'wallbox': return o.car ? [2.2, 4.6] : [.5, .4];
    case 'tree': return [3.6 * o.size, 3.6 * o.size];
    default: return [0, 0];
  }
}
export const MODULE = [1.13, 1.72];
export function pvGroundSize(o) {
  const mw = o.portrait ? MODULE[0] : MODULE[1], mh = o.portrait ? MODULE[1] : MODULE[0];
  const stack = Math.max(1, o.stack || 2), depth = mh * stack * Math.cos((o.tilt || 25) * Math.PI / 180);
  const rows = Math.max(1, o.rows || 1), gap = o.row_gap || 2.2;
  return [o.cols * (mw + .02), rows * depth + (rows - 1) * gap];
}

/** Plan point (local object frame) -> plan coordinates. */
export function toPlan(o, lx, lz) {
  const r = (o.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [o.x + lx * c - lz * s, o.z + lx * s + lz * c];
}
export function fromPlan(o, px, pz) {
  const r = (o.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), dx = px - o.x, dz = pz - o.z;
  return [dx * c + dz * s, -dx * s + dz * c];
}

export function bounds(pts) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return { x0, z0, x1, z1, w: x1 - x0, d: z1 - z0, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
}

export function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Power semantics per object type, used to sum up the house balance. */
export function balance(objects, values) {
  let pv = 0, grid = 0, bat = 0, cons = 0, soc = null, hasGrid = false, hasBat = false;
  for (const o of objects) {
    const v = values[o.id]; if (!v || v.power == null || isNaN(v.power)) continue;
    if (o.type === 'pv') pv += Math.max(0, v.power);
    else if (o.type === 'grid') { grid += v.power; hasGrid = true; }
    else if (o.type === 'battery') { bat += v.power; hasBat = true; if (v.soc != null) soc = v.soc; }
    else if (o.type === 'heatpump' || o.type === 'wallbox') cons += Math.max(0, v.power);
  }
  const house = objects.find(o => o.type === 'house'), hv = house && values[house.id];
  const home = hv && hv.power != null && !isNaN(hv.power) ? hv.power : Math.max(0, pv + grid + bat);
  return { pv, grid, bat, cons, home, soc, hasGrid, hasBat };
}
