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

/** Fill in defaults without changing the stored config (stored config stays as short as the user wrote it). */
export function normObject(o) {
  const d = DEF[o.type] || {};
  const n = { ...d, x: 0, z: 0, rot: 0, ...o };
  if (d.windows) n.windows = { ...d.windows, ...(o.windows || {}) };
  if (!n.id) n.id = `${o.type}_${++uid}`;
  return n;
}

export function normScene(s) {
  s = s || {};
  const lot = Array.isArray(s.lot) && s.lot.length >= 3 ? s.lot : [[-20, -15], [20, -15], [20, 15], [-20, 15]];
  return { north: +s.north || 0, lot, objects: (s.objects || []).map(normObject), ground: s.ground || {} };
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
    case 'battery': return [1.1, .6];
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
