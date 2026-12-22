// Builds the 3D world from a normalised scene config (see model.js). Everything is created inside one group so a
// scene can be rebuilt (editor) or disposed without touching anything else.
import * as THREE from 'three';
import { FLOW_TYPES, MODULE, bounds, inPoly, footprint, toPlan, autoOpenings, fromPlan } from './model.js';

const RAD = Math.PI / 180;
const G = .1;                                                       // height of flow lines above the ground
export const FLOW_COLORS = { pv: 0xf5a524, grid: 0xef4444, battery: 0x4ade80, heatpump: 0x7dd3fc, wallbox: 0xc084fc };

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function buildWorld(cfg, opt = {}) {
  const low = opt.quality === 'low';
  const rnd = rng(7);
  const world = new THREE.Group();
  const out = {
    world, flows: {}, labels: [], picks: {}, trees: [], meadow: [], snowMats: [], lamps: [], aoHide: [],
    winMats: [], pvMats: [], fans: [], batteries: [], seasonal: { leaf: [], crowns: [], bush: [], grass: null },
    lotBounds: bounds(cfg.lot), hub: null,
  };
  const M = (color, o = {}) => {
    const { snow, ...rest } = o;
    const m = new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, flatShading: true, ...rest });
    if (snow) out.snowMats.push([m, m.color.clone(), snow]);
    return m;
  };
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || world).add(m); return m;
  };
  const box = (w, h, d, mat, parent, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z);
  const group = (x, z, rotDeg = 0, parent = world) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -rotDeg * RAD; parent.add(g); return g; };
  const keep = [];                                                   // footprints where no grass grows: [poly]
  const noGrass = [];                                                // circles [x, z, r]

  // --------------------------------------------------------------- shared materials
  const winMat = new THREE.MeshStandardMaterial({ color: 0x9fb6cc, emissive: 0xffc46b, emissiveIntensity: 0, roughness: .12, metalness: .7 });
  const winDim = new THREE.MeshStandardMaterial({ color: 0x9fb6cc, emissive: 0xffc46b, emissiveIntensity: 0, roughness: .12, metalness: .7 });
  out.winMats.push([winMat, 1], [winDim, .35]);
  const trim = M(0xf3f3f0), dark = M(0x3b4047), zinc = M(0x9aa0a6, { metalness: .5, roughness: .45 });
  const pvTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 224; const x = c.getContext('2d');
    x.fillStyle = '#07080b'; x.fillRect(0, 0, 128, 224);
    const g = x.createLinearGradient(0, 0, 128, 224); g.addColorStop(0, '#182033'); g.addColorStop(1, '#0a0e18');
    x.fillStyle = g; x.fillRect(4, 4, 120, 216);
    x.strokeStyle = 'rgba(150,170,210,.25)'; x.lineWidth = 1;
    for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(4 + i * 20, 4); x.lineTo(4 + i * 20, 220); x.stroke(); }
    for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(4, 4 + i * 18); x.lineTo(124, 4 + i * 18); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  if (opt.envTex) [winMat, winDim].forEach(m => { m.envMap = opt.envTex; });

  // --------------------------------------------------------------- ground: diorama island in the shape of the lot
  const lot = cfg.lot, lb = out.lotBounds, gcol = new THREE.Color(cfg.ground.color || '#4b9a4f');
  {
    const shape = new THREE.Shape(lot.map(([x, z]) => new THREE.Vector2(x, z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false }); geo.rotateX(Math.PI / 2);
    const gc = document.createElement('canvas'); gc.width = gc.height = 512; const gx = gc.getContext('2d');
    gx.fillStyle = '#' + gcol.getHexString(); gx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 120; i++) {
      const x = rnd() * 512, y = rnd() * 512, r = 20 + rnd() * 60, gr = gx.createRadialGradient(x, y, 0, x, y, r), c = rnd() < .5 ? '86,170,84' : '52,128,62';
      gr.addColorStop(0, `rgba(${c},.3)`); gr.addColorStop(1, `rgba(${c},0)`); gx.fillStyle = gr; gx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 5000; i++) { gx.fillStyle = rnd() < .5 ? 'rgba(120,196,104,.35)' : 'rgba(30,96,48,.3)'; gx.fillRect(rnd() * 512, rnd() * 512, 1.4, 2.6); }
    const grass = new THREE.CanvasTexture(gc); grass.colorSpace = THREE.SRGBColorSpace; grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(1 / 24, 1 / 24);
    const grassMat = new THREE.MeshStandardMaterial({ map: grass, roughness: .95 });
    const top = mesh(geo, [grassMat, M(0x6a4f3a)]); top.castShadow = false;
    const l1 = mesh(geo, M(0x4a382b), world, 0, -1.6, 0); l1.scale.set(.985, 1.3, .985); l1.castShadow = false;
    out.seasonal.grass = [grassMat, grassMat.color.clone()];
    const cover = new THREE.ShapeGeometry(shape); cover.rotateX(Math.PI / 2);
    out.snowCover = mesh(cover, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide, transparent: true, opacity: 0, emissive: 0xdfe8ff, emissiveIntensity: 0 }), world, 0, .085, 0);
    out.snowCover.castShadow = false; out.snowCover.visible = false;
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sx = sc.getContext('2d');
    const sg = sx.createRadialGradient(64, 64, 8, 64, 64, 64); sg.addColorStop(0, 'rgba(0,0,0,.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(lb.w * 1.9 + 10, lb.d * 1.9 + 10), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(lb.cx, -6, lb.cz); world.add(sh);
  }

  // --------------------------------------------------------------- surfaces for paths and areas
  const SURF = { gravel: 0xb9b2a3, paving: 0xbdb9b0, asphalt: 0x53565b, sand: 0xcdb894, deck: 0xa8754a, water: 0x3b8fd0, meadow: 0x6fae55 };
  const surfMat = s => s === 'water'
    ? new THREE.MeshStandardMaterial({ color: SURF.water, roughness: .1, metalness: .35, transparent: true, opacity: .92, side: THREE.DoubleSide, envMap: opt.envTex || null, envMapIntensity: .8 })
    : M(SURF[s] || SURF.paving, { side: THREE.DoubleSide, snow: .9 });
  function ribbon(pts, width, mat, y = .04) {
    const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', .3)
      : new THREE.LineCurve3(new THREE.Vector3(pts[0][0], y, pts[0][1]), new THREE.Vector3(pts[1][0], y, pts[1][1]));
    const n = Math.max(2, Math.round(curve.getLength() * 2)), pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), nx = -t.z, nz = t.x;
      pos.push(p.x + nx * width / 2, y, p.z + nz * width / 2, p.x - nx * width / 2, y, p.z - nz * width / 2);
      if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      if (i % 2 === 0) noGrass.push([p.x, p.z, width / 2 + .4]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = mesh(g, mat); m.castShadow = false; return m;
  }

  // --------------------------------------------------------------- buildings
  /** Walls as one extruded profile along x (front = +z). Returns the roof planes usable for PV. */
  function building(o, isHouse) {
    const g = group(o.x, o.z, o.rot);
    const w = o.w, d = o.d, floors = Math.max(1, o.floors || 1), plinth = .3, wallH = plinth + floors * 2.7, ov = o.overhang ?? .4;
    const roof = o.roof || 'gable', s = Math.tan(Math.min(60, Math.max(3, o.pitch || 30)) * RAD);
    const wall = M(o.wall_color || '#d9d4cc'), rmat = M(o.roof_color || '#4a4f5a', { snow: .92 });
    box(w + .2, plinth, d + .2, M(0x7d7a76), g, 0, plinth / 2, 0);
    let rh = 0;
    const prof = new THREE.Shape();
    if (roof === 'gable') { rh = d / 2 * s; prof.moveTo(-d / 2, 0); prof.lineTo(d / 2, 0); prof.lineTo(d / 2, wallH); prof.lineTo(0, wallH + rh); prof.lineTo(-d / 2, wallH); }
    else if (roof === 'shed') { rh = d * s; prof.moveTo(-d / 2, 0); prof.lineTo(d / 2, 0); prof.lineTo(d / 2, wallH); prof.lineTo(-d / 2, wallH + rh); }
    else { prof.moveTo(-d / 2, 0); prof.lineTo(d / 2, 0); prof.lineTo(d / 2, wallH); prof.lineTo(-d / 2, wallH); }
    prof.closePath();
    // shape x = plan z mirrored so that after rotating the extrusion onto the x axis, +shape-x ends up at +z
    const pts = prof.getPoints().map(p => new THREE.Vector2(-p.x, p.y));
    const eg = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: w, bevelEnabled: false });
    eg.rotateY(Math.PI / 2); eg.translate(-w / 2, 0, 0);
    mesh(eg, wall, g);
    const planes = {};
    const thick = .22;
    if (roof === 'gable') {
      const half = d / 2 + ov, H = half * s, len = Math.hypot(half, H), ang = Math.atan(s), y0 = wallH + rh - H;
      for (const sd of [1, -1]) {
        const m = box(w + ov * 2, thick, len, rmat, g, 0, y0 + H / 2 + thick / 2 / Math.cos(ang), sd * half / 2); m.rotation.x = sd * ang;
        planes[sd > 0 ? 'front' : 'back'] = plane(new THREE.Vector3(0, y0 + H / 2 + thick, sd * half / 2), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(ang), -sd * Math.cos(ang)), w + ov * 2, len);
      }
      box(w + ov * 2 + .05, .16, .36, rmat, g, 0, wallH + rh + .05, 0);
      for (const sd of [1, -1]) box(w + ov * 2, .12, .18, zinc, g, 0, y0 + .02, sd * (half - .02));
    } else if (roof === 'shed') {
      const D = d + ov * 2, H = D * s, len = Math.hypot(D, H), ang = Math.atan(s), yMid = wallH + rh / 2;
      const m = box(w + ov * 2, thick, len, rmat, g, 0, yMid + thick / 2 / Math.cos(ang), 0); m.rotation.x = ang;
      planes.front = plane(new THREE.Vector3(0, yMid + thick, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(ang), -Math.cos(ang)), w + ov * 2, len);
    } else if (roof === 'flat') {
      box(w + .3, .3, d + .3, rmat, g, 0, wallH + .15, 0);
      box(w + .3, .35, .15, rmat, g, 0, wallH + .45, d / 2 + .08); box(w + .3, .35, .15, rmat, g, 0, wallH + .45, -d / 2 - .08);
      box(.15, .35, d + .3, rmat, g, w / 2 + .08, wallH + .45, 0); box(.15, .35, d + .3, rmat, g, -w / 2 - .08, wallH + .45, 0);
      planes.top = plane(new THREE.Vector3(0, wallH + .5, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), w - .4, d - .4, true);
      rh = .6;
    } else {
      // hip / pyramid: own geometry with the eave rectangle and a ridge along the longer side
      const W = w + ov * 2, D = d + ov * 2, y0 = wallH - ov * s, H = Math.min(W, D) / 2 * s;
      const along = W >= D, r = roof === 'pyramid' ? 0 : Math.abs(W - D) / 2;
      const A = [-W / 2, -D / 2], B = [W / 2, -D / 2], C = [W / 2, D / 2], Dd = [-W / 2, D / 2];
      const R1 = along ? [-r, 0] : [0, -r], R2 = along ? [r, 0] : [0, r];
      const v = (p, y) => [p[0], y, p[1]], tri = [];
      const quad = (a, b, c, dd) => tri.push(a, b, c, a, c, dd);
      if (along) { quad(v(Dd, y0), v(C, y0), v(R2, y0 + H), v(R1, y0 + H)); quad(v(B, y0), v(A, y0), v(R1, y0 + H), v(R2, y0 + H)); tri.push(v(A, y0), v(Dd, y0), v(R1, y0 + H), v(C, y0), v(B, y0), v(R2, y0 + H)); }
      else { quad(v(A, y0), v(Dd, y0), v(R2, y0 + H), v(R1, y0 + H)); quad(v(C, y0), v(B, y0), v(R1, y0 + H), v(R2, y0 + H)); tri.push(v(Dd, y0), v(C, y0), v(R2, y0 + H), v(B, y0), v(A, y0), v(R1, y0 + H)); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3)); geo.computeVertexNormals();
      const rm = mesh(geo, rmat.clone(), g); rm.material.side = THREE.DoubleSide; out.snowMats.push([rm.material, rm.material.color.clone(), .92]);
      const ang = Math.atan(s), half = D / 2, len = Math.hypot(half, H);
      if (along) for (const sd of [1, -1]) planes[sd > 0 ? 'front' : 'back'] = plane(new THREE.Vector3(0, y0 + H / 2 + .06, sd * half / 2), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(ang), -sd * Math.cos(ang)), r * 2 + (W - r * 2) * .45, len);
      rh = H;
    }
    // windows and doors: the object's own list, or spread automatically from the simple settings
    const sideN = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };
    const fpos = (m, side, u, yc, off) => {
      const n = sideN[side];
      if (side === 'front' || side === 'back') m.position.set(side === 'front' ? u : -u, yc, n[1] * (d / 2 + off)); else m.position.set(n[0] * (w / 2 + off), yc, side === 'right' ? -u : u);
      return m;
    };
    const fbox = (side, u, yc, ww, hh, th, mat, off = .02) => {
      const along = side === 'front' || side === 'back';
      return fpos(box(along ? ww : th, hh, along ? th : ww, mat, g, 0, 0, 0), side, u, yc, off);
    };
    const doorM = M(o.door_color || '#5d6b78'), garM = M(0xc9ced4, { metalness: .25, roughness: .5 }), grooveM = M(0x8f98a2), stepM = M(0x8a8782);
    let entry = null;
    (Array.isArray(o.openings) ? o.openings : autoOpenings(o)).forEach((p, i) => {
      if (!p || !sideN[p.side]) return;
      const s = p.side, ww = Math.max(.3, +p.w || 1), hh = Math.max(.3, +p.h || 1), u = +p.u || 0, y0 = plinth + (+p.y || 0), yc = y0 + hh / 2;
      const glass = (i * 7 + s.length) % 3 ? winMat : winDim;
      if (p.kind === 'door') {
        if (p.type === 'garage') {
          fbox(s, u, yc, ww + .16, hh + .08, .08, trim, -.01); fbox(s, u, yc, ww, hh, .1, garM);
          const k = Math.max(2, Math.round(hh / .55)); for (let j = 1; j < k; j++) fbox(s, u, y0 + hh * j / k, ww, .03, .1, grooveM, .03);
        } else if (p.type === 'patio') {
          fbox(s, u, yc, ww + .14, hh + .1, .08, dark, -.01); fbox(s, u, yc, ww, hh, .1, glass); fbox(s, u, yc, .07, hh, .1, dark, .035);
          fbox(s, u, plinth / 2, ww + .4, plinth, .5, stepM, .25);
        } else {
          fbox(s, u, yc, ww + .16, hh + .08, .08, trim, -.01); fbox(s, u, yc, ww, hh, .1, doorM); fbox(s, u, y0 + hh * .72, ww * .5, hh * .26, .1, glass, .035);
          fbox(s, u, plinth / 2, ww + .5, plinth, .6, stepM, .3);
          if (!entry) entry = { side: s, u };
        }
      } else if (p.type === 'round') {
        const along = s === 'front' || s === 'back', r = Math.min(ww, hh) / 2, cyl = (rad, th, mat, off) => {
          const m = fpos(mesh(new THREE.CylinderGeometry(rad, rad, th, 24), mat, g), s, u, yc, off); if (along) m.rotation.x = Math.PI / 2; else m.rotation.z = Math.PI / 2; return m;
        };
        cyl(r + .1, .08, trim, -.01); cyl(r, .1, glass, .02);
      } else {
        const pano = p.type === 'pano';
        fbox(s, u, yc, ww + (pano ? .12 : .22), hh + (pano ? .12 : .22), .08, pano ? dark : trim, -.01); fbox(s, u, yc, ww, hh, .1, glass);
        if (p.type === 'double') fbox(s, u, yc, .07, hh, .1, trim, .035);
        if (pano && ww > 2) fbox(s, u, yc, .05, hh, .1, dark, .035);
        if (!pano) fbox(s, u, y0 - .1, ww + .3, .06, .2, trim, .08);
      }
    });
    if (isHouse && entry && !out.door) {
      out.door = { g, ...entry };
      const { side, u } = entry, sn = sideN[side], along = side === 'front' || side === 'back';
      const lx = along ? (side === 'front' ? u : -u) : sn[0] * (w / 2 + .35), lz = along ? sn[1] * (d / 2 + .35) : (side === 'right' ? -u : u);
      lamp(g, lx + (along ? .8 : 0), 2.5, lz + (along ? 0 : .8), 14);
    }
    keepRect(o, w + .6, d + .6);
    return { g, planes, height: wallH + rh, wallH, w, d };
  }
  function plane(c, u, v, lu, lv, flat) {
    const n = new THREE.Vector3().crossVectors(v, u).normalize();
    if (n.y < 0) n.negate();
    return { c, u: u.normalize(), v: v.normalize(), n, lu, lv, flat: !!flat };
  }
  function keepRect(o, w, d) { keep.push([toPlan(o, -w / 2, -d / 2), toPlan(o, w / 2, -d / 2), toPlan(o, w / 2, d / 2), toPlan(o, -w / 2, d / 2)]); }

  function carport(o) {
    const g = group(o.x, o.z, o.rot), w = o.w, d = o.d, h = o.h || 2.5, post = M(o.color || '#8a5a36'), rmat = M(o.roof_color || '#3c4049', { snow: .92 });
    const nx = Math.max(2, Math.ceil(w / 6.5) + 1);                  // a double carport spans its 6 m without a post between the cars
    for (let i = 0; i < nx; i++) for (const sz of [-1, 1]) box(.16, h, .16, post, g, -w / 2 + .15 + (w - .3) * i / (nx - 1), h / 2, sz * (d / 2 - .15));
    for (const sz of [-1, 1]) box(w, .24, .14, post, g, 0, h - .1, sz * (d / 2 - .15));
    const planes = {}, s = Math.tan((o.pitch || 12) * RAD);
    let top = h;
    if (o.roof === 'gable') {
      const half = d / 2 + .3, H = half * s, len = Math.hypot(half, H), ang = Math.atan(s);
      for (const sd of [1, -1]) { const m = box(w + .4, .14, len, rmat, g, 0, h + H / 2 + .1, sd * half / 2); m.rotation.x = sd * ang; planes[sd > 0 ? 'front' : 'back'] = plane(new THREE.Vector3(0, h + H / 2 + .2, sd * half / 2), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(ang), -sd * Math.cos(ang)), w + .4, len); }
      top = h + H;
    } else if (o.roof === 'shed') {
      const D = d + .4, H = D * s, len = Math.hypot(D, H), ang = Math.atan(s);
      const m = box(w + .4, .14, len, rmat, g, 0, h + H / 2 + .07, 0); m.rotation.x = ang;
      planes.front = plane(new THREE.Vector3(0, h + H / 2 + .16, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(ang), -Math.cos(ang)), w + .4, len);
      top = h + H;
    } else {
      box(w + .4, .18, d + .4, rmat, g, 0, h + .09, 0);
      planes.top = plane(new THREE.Vector3(0, h + .2, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), w + .2, d + .2, true);
    }
    lamp(g, 0, h - .3, 0, 18);
    keepRect(o, w + .4, d + .4);
    return { g, planes, height: top + .3, w, d, open: true };
  }

  // --------------------------------------------------------------- PV
  const pvMat = () => { const m = new THREE.MeshStandardMaterial({ map: pvTex, roughness: .22, metalness: .5, emissive: 0x3a6cff, emissiveMap: pvTex, emissiveIntensity: 0, envMap: opt.envTex || null }); return m; };
  function modules(parent, basis, origin, cols, rows, portrait, mat) {
    const mw = portrait ? MODULE[0] : MODULE[1], mh = portrait ? MODULE[1] : MODULE[0];
    const geo = new THREE.BoxGeometry(mw, .04, mh), inst = new THREE.InstancedMesh(geo, mat, cols * rows), m4 = new THREE.Matrix4(), p = new THREE.Vector3();
    let k = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      p.copy(origin).addScaledVector(basis.u, (c - (cols - 1) / 2) * (mw + .02)).addScaledVector(basis.v, (r - (rows - 1) / 2) * (mh + .02));
      m4.makeBasis(basis.u, basis.n, new THREE.Vector3().crossVectors(basis.u, basis.n)).setPosition(p);
      inst.setMatrixAt(k++, m4);
    }
    inst.castShadow = true; inst.receiveShadow = true; parent.add(inst); return inst;
  }
  function pv(o, hosts) {
    const mat = pvMat(); out.pvMats.push([o.id, mat]);
    if (o.mount !== 'ground') {
      const host = hosts[o.on] || Object.values(hosts)[0];
      if (!host) return null;
      const pl = host.planes[o.face] || host.planes.front || host.planes.top || Object.values(host.planes)[0];
      if (!pl) return null;
      let basis = pl, c = pl.c.clone().addScaledVector(pl.u, o.offset_u || 0).addScaledVector(pl.v, o.offset_v || 0).addScaledVector(pl.n, .06);
      if (pl.flat) {                                                  // flat roof: rows tilted towards the front
        const a = (o.tilt ?? 12) * RAD; basis = { u: pl.u, v: new THREE.Vector3(0, Math.sin(a), -Math.cos(a)), n: new THREE.Vector3(0, Math.cos(a), Math.sin(a)) };
        c.y += .35;
      }
      modules(host.g, basis, c, o.cols, o.rows, o.portrait !== false, mat);
      host.g.updateMatrixWorld(true);
      const center = host.g.localToWorld(c.clone());
      const el = c.clone().addScaledVector(basis.v, -(pl.flat ? 0 : pl.lv / 2)).addScaledVector(basis.n, .05), eave = host.g.localToWorld(el.clone());
      // the cable leaves the roof at the nearest corner of the building instead of crossing the facade and its windows
      let down = null;
      if (host.w) {
        const sx = el.x >= 0 ? 1 : -1, sz = el.z >= 0 ? 1 : -1, cx = sx * (host.w / 2 - .15), wz = sz * (host.d / 2 + (host.open ? -.15 : .07));
        down = [new THREE.Vector3(cx, el.y, el.z), new THREE.Vector3(cx, pl.flat ? el.y : Math.max(.5, el.y - .35), wz), new THREE.Vector3(cx, G, wz)].map(q => host.g.localToWorld(q));
      }
      return { anchor: center, eave, down, height: center.y + .6, group: host.g };
    }
    const g = group(o.x, o.z, o.rot), tilt = (o.tilt ?? 25) * RAD, stack = Math.max(1, o.stack || 2), mh = o.portrait !== false ? MODULE[1] : MODULE[0];
    const depth = mh * stack, rows = Math.max(1, o.rows || 1), gap = o.row_gap || 2.2, rowD = depth * Math.cos(tilt), H = o.height ?? .8;
    const frame = M(0x8d949c, { metalness: .4, roughness: .5 }), [, totalD] = footprint(o);
    for (let r = 0; r < rows; r++) {
      const zc = -totalD / 2 + rowD / 2 + r * (rowD + gap), yc = H + depth / 2 * Math.sin(tilt);
      const basis = { u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, Math.sin(tilt), -Math.cos(tilt)), n: new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)) };
      modules(g, basis, new THREE.Vector3(0, yc, zc), o.cols, stack, o.portrait !== false, mat);
      const w = o.cols * ((o.portrait !== false ? MODULE[0] : MODULE[1]) + .02), nl = Math.max(2, Math.ceil(w / 3) + 1);
      for (let i = 0; i < nl; i++) {
        const x = -w / 2 + .2 + (w - .4) * i / (nl - 1);
        box(.08, H, .08, frame, g, x, H / 2, zc + rowD / 2 - .15);
        const hb = H + depth * Math.sin(tilt) - .1; box(.08, hb, .08, frame, g, x, hb / 2, zc - rowD / 2 + .15);
      }
    }
    keepRect(o, ...footprint(o).map(v => v + .4));
    g.updateMatrixWorld(true);
    const anchor = g.localToWorld(new THREE.Vector3(0, H, 0));
    return { anchor, eave: g.localToWorld(new THREE.Vector3(0, .9, totalD / 2 - .2)), height: H + depth * Math.sin(tilt) + .5, group: g };
  }

  // --------------------------------------------------------------- technology
  function battery(o) {
    // floor-standing home storage: stacked battery modules, an inverter unit on top and a charge level light bar
    const g = group(o.x, o.z, o.rot), W = .64, D = .34, body = M(0xeef0f2, { roughness: .38, metalness: .05 }), seam = M(0x2b2f36), topM = M(0xd9dde2, { roughness: .35, metalness: .15 });
    box(W + .06, .07, D + .06, seam, g, 0, .035, 0);
    const n = 4, mh = .3;
    for (let i = 0; i < n; i++) { box(W, mh - .015, D, body, g, 0, .07 + mh * i + mh / 2, 0); box(W - .03, .015, D - .03, seam, g, 0, .07 + mh * (i + 1) - .0075, 0).castShadow = false; }
    const yT = .07 + n * mh;
    box(W, .26, D, topM, g, 0, yT + .13, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.2, .09), new THREE.MeshBasicMaterial({ color: 0x0b1420 })); scr.position.set(-W / 2 + .17, yT + .14, D / 2 + .002); g.add(scr);
    const dot = new THREE.Mesh(new THREE.PlaneGeometry(.035, .035), new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false })); dot.position.set(-W / 2 + .1, yT + .14, D / 2 + .003); g.add(dot);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(.075, n * mh - .06), new THREE.MeshBasicMaterial({ color: 0x14181e })); strip.position.set(W / 2 - .09, .07 + n * mh / 2, D / 2 + .002); g.add(strip);
    const leds = [], N = 10, lh = (n * mh - .1) / N;
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.045, lh * .7), new THREE.MeshBasicMaterial({ color: 0x10301c, toneMapped: false }));
      m.position.set(W / 2 - .09, .12 + lh * (i + .5), D / 2 + .004); g.add(m); out.aoHide.push(m); leds.push(m.material);
    }
    out.batteries.push({ id: o.id, leds });
    keepRect(o, W + .7, D + .7);
    g.updateMatrixWorld(true);
    return { anchor: g.localToWorld(new THREE.Vector3(-W / 2 - .15, .5, 0)), height: 2, group: g };
  }
  function heatpump(o) {
    const g = group(o.x, o.z, o.rot), silver = M(0xcdd1d5, { metalness: .35, roughness: .4 }), black = M(0x1c1e22);
    box(1.4, .1, .8, M(0xbdb9b0), g, 0, .05, 0).castShadow = false;
    box(1.1, .95, .45, silver, g, 0, .6, 0); box(1.12, .04, .47, black, g, 0, 1.08, 0);
    const grill = new THREE.Mesh(new THREE.CircleGeometry(.33, 20), black); grill.position.set(-.18, .6, .231); g.add(grill);
    const fan = new THREE.Group(); fan.position.set(-.18, .6, .235); g.add(fan);
    for (let i = 0; i < 3; i++) { const bl = box(.28, .08, .01, M(0x7b838c), fan, 0, 0, 0); bl.geometry.translate(.14, 0, 0); bl.rotation.z = i * 2.094; }
    out.fans.push({ id: o.id, fan });
    keepRect(o, 1.6, 1);
    g.updateMatrixWorld(true);
    return { anchor: g.localToWorld(new THREE.Vector3(.4, .5, -.25)), height: 1.6, group: g };
  }
  /** Compact electric car, nose towards +z, with a charging cable to the wallbox behind it. */
  function car(g, color, z0) {
    const c = new THREE.Group(); c.position.z = z0; g.add(c);
    const paint = M(color, { metalness: .55, roughness: .3, flatShading: false, snow: .7, envMap: opt.envTex || null, envMapIntensity: .6 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x18222e, roughness: .08, metalness: .8, envMap: opt.envTex || null });
    const trimD = M(0x1b1e23, { roughness: .7 }), tire = M(0x121316, { roughness: .9 }), rim = M(0xb9c0c8, { metalness: .7, roughness: .3 });
    const W = 1.78, wz = 1.34, wr = .34;
    // side profile (z along the car, y up) with wheel arches, extruded across the width
    const extr = (shape, width, mat, bevel = .04) => {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
      geo.rotateY(-Math.PI / 2); geo.translate(width / 2 - bevel, 0, 0); geo.computeVertexNormals();
      return mesh(geo, mat, c);
    };
    const body = new THREE.Shape();
    body.moveTo(-2.08, .3); body.lineTo(-wz - .43, .3); body.absarc(-wz, wr, .43, Math.PI, 0, true); body.lineTo(wz - .43, .3); body.absarc(wz, wr, .43, Math.PI, 0, true);
    body.lineTo(2.06, .3); body.quadraticCurveTo(2.17, .34, 2.15, .58); body.quadraticCurveTo(2.1, .76, 1.7, .82); body.lineTo(.98, .9);
    body.lineTo(-1.82, .93); body.quadraticCurveTo(-2.14, .9, -2.15, .66); body.quadraticCurveTo(-2.17, .36, -2.08, .3);
    extr(body, W, paint);
    const cabin = new THREE.Shape();
    cabin.moveTo(1.02, .88); cabin.lineTo(.3, 1.38); cabin.quadraticCurveTo(.2, 1.44, 0, 1.45); cabin.lineTo(-1.1, 1.43); cabin.quadraticCurveTo(-1.3, 1.41, -1.42, 1.3); cabin.lineTo(-1.9, .92); cabin.closePath();
    extr(cabin, W - .22, glass, .03);
    const roof = new THREE.Shape();
    roof.moveTo(.34, 1.37); roof.quadraticCurveTo(.2, 1.47, 0, 1.475); roof.lineTo(-1.1, 1.455); roof.quadraticCurveTo(-1.32, 1.43, -1.45, 1.3); roof.lineTo(-1.36, 1.3); roof.quadraticCurveTo(-1.26, 1.39, -1.1, 1.4); roof.lineTo(0, 1.42); roof.quadraticCurveTo(.15, 1.42, .26, 1.34); roof.closePath();
    extr(roof, W - .2, paint, .02);
    for (const sx of [-1, 1]) {
      // pillars, mirrors, sills
      const pil = (z, y, len, ang) => { const m = box(.05, len, .09, paint, c, sx * (W / 2 - .125), y, z); m.rotation.x = ang; };
      pil(.67, 1.13, .68, -.96); pil(-.38, 1.17, .52, 0); pil(-1.64, 1.12, .62, .9);
      box(.16, .09, .2, paint, c, sx * (W / 2 + .03), .98, .78);
      box(.04, .1, 2.1, trimD, c, sx * (W / 2 - .01), .33, 0);
      for (const sz of [-1, 1]) {
        const wh = mesh(new THREE.CylinderGeometry(wr, wr, .23, 20), tire, c, sx * (W / 2 - .13), wr, sz * wz); wh.rotation.z = Math.PI / 2;
        const rm = mesh(new THREE.CylinderGeometry(.21, .21, .02, 10), rim, c, sx * (W / 2 - .01), wr, sz * wz); rm.rotation.z = Math.PI / 2; rm.castShadow = false;
      }
      const hl = new THREE.Mesh(new THREE.BoxGeometry(.42, .09, .06), new THREE.MeshBasicMaterial({ color: 0xf4f7ff, toneMapped: false })); hl.position.set(sx * .58, .68, 2.115); c.add(hl); out.aoHide.push(hl);
    }
    box(1.5, .16, .05, trimD, c, 0, .44, 2.14); box(1.5, .14, .05, trimD, c, 0, .42, -2.14);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, .055, .05), new THREE.MeshBasicMaterial({ color: 0xe11d2e, toneMapped: false })); tail.position.set(0, .8, -2.145); c.add(tail); out.aoHide.push(tail);
    // charging cable from the wallbox to the port at the rear left
    const port = new THREE.Vector3(-(W / 2 + .01), .78, -1.72 + z0), wb = new THREE.Vector3(-.12, 1.05, -1.82);
    const cable = new THREE.CatmullRomCurve3([wb, new THREE.Vector3(-.5, .35, -1.75), new THREE.Vector3(-1.02, .3, -1.6 + z0 * .5), new THREE.Vector3(-1.02, .6, -1.7 + z0), port]);
    mesh(new THREE.TubeGeometry(cable, 24, .025, 6), trimD, g).castShadow = false;
    box(.05, .1, .1, trimD, g, port.x - .02, port.y, port.z);
  }
  function wallbox(o) {
    const g = group(o.x, o.z, o.rot), dk = M(0x2b2f36);
    box(.12, 1.3, .12, M(0x8d949c), g, 0, .65, -1.9 * (o.car ? 1 : 0));
    box(.36, .5, .14, dk, g, 0, 1.2, -1.9 * (o.car ? 1 : 0) + .1);
    const led = new THREE.MeshBasicMaterial({ color: 0x86efac, toneMapped: false }); box(.2, .03, .02, led, g, 0, 1.3, -1.9 * (o.car ? 1 : 0) + .18);
    if (o.car) car(g, o.car_color || '#c8ccd2', .45);
    keepRect(o, ...footprint(o));
    g.updateMatrixWorld(true);
    return { anchor: g.localToWorld(new THREE.Vector3(0, .9, -1.9 * (o.car ? 1 : 0) - .1)), height: o.car ? 2 : 1.8, group: g };
  }
  function gridObj(o) {
    if (o.style === 'box') {
      // house connection box: placed within 2 m of a wall it mounts on that wall and faces away from it, else it stands free
      let x = o.x, z = o.z, rot = o.rot, best = 2;
      for (const b of objs) {
        if (b.type !== 'house' && b.type !== 'building') continue;
        const [lx, lz] = fromPlan(b, o.x, o.z), hw = b.w / 2, hd = b.d / 2, cx = Math.max(-hw + .35, Math.min(hw - .35, lx)), cz = Math.max(-hd + .35, Math.min(hd - .35, lz));
        for (const [dist, px, pz, turn] of [[Math.abs(lz - hd), cx, hd, 0], [Math.abs(lz + hd), cx, -hd, 180], [Math.abs(lx - hw), hw, cz, 270], [Math.abs(lx + hw), -hw, cz, 90]]) {
          if (dist < best && Math.abs(lx) < hw + 2 && Math.abs(lz) < hd + 2) { best = dist; [x, z] = toPlan(b, px, pz); rot = (b.rot || 0) + turn; }
        }
      }
      const g = group(x, z, rot), body = M(0xd9dde2, { roughness: .5 }), door = M(0xb4bbc3, { roughness: .45, metalness: .2 }), dk = M(0x3a3f47);
      box(.46, .62, .16, body, g, 0, 1.0, .09); box(.38, .5, .02, door, g, 0, 1.0, .18); box(.06, .06, .03, dk, g, .13, 1.0, .195);
      box(.07, .7, .06, dk, g, 0, .35, .05); box(.3, .08, .22, dk, g, 0, .04, .12).castShadow = false;
      g.updateMatrixWorld(true);
      return { anchor: g.localToWorld(new THREE.Vector3(0, .3, .3)), height: 1.7, group: g };
    }
    const g = group(o.x, o.z, o.rot);
    const wood = M(0x6b4e37);
    mesh(new THREE.CylinderGeometry(.16, .22, 8, 8), wood, g, 0, 4, 0);
    box(2.2, .16, .16, wood, g, 0, 7.4, 0);
    for (const x of [-.9, 0, .9]) box(.14, .3, .14, M(0xd7dde2), g, x, 7.62, 0);
    g.updateMatrixWorld(true);
    return { anchor: g.localToWorld(new THREE.Vector3(.28, 7.3, 0)), height: 8.4, group: g };
  }

  // --------------------------------------------------------------- plants
  const trunkG = new THREE.CylinderGeometry(.18, .26, 1, 6), coneG = new THREE.ConeGeometry(1, 1, 7), ballG = new THREE.IcosahedronGeometry(1, 0);
  const trunkM = M(0x5a4030);
  const greens = [0x1f5a36, 0x24663c, 0x2b7044].map(c => [0, .13, .28].map(k => M(new THREE.Color(c).lerp(new THREE.Color(0x86c96a), k), { snow: .35 + k * 1.4 })));
  const blues = [0x6d8a9c, 0x7f9cab].map(c => [0, .12, .26].map(k => M(new THREE.Color(c).lerp(new THREE.Color(0xc4d6dd), k), { snow: .35 + k * 1.4 })));
  const leafy = [0x4f9d4a, 0x62ad55].map(c => M(c, { snow: .6 }));
  out.seasonal.leaf = leafy.map(m => { const e = out.snowMats.find(x => x[0] === m); return [e, e[1].clone()]; });
  function tree(o) {
    const t = group(o.x, o.z, 0); const s = Math.max(.3, o.size || 1); t.scale.setScalar(s); t.userData.ph = rnd() * 6.3; out.trees.push(t);
    const trunk = mesh(trunkG, trunkM, t, 0, .7, 0); trunk.scale.y = 1.4;
    if (o.kind === 'deciduous' || !o.kind) {
      const b = mesh(ballG, leafy[rnd() * 2 | 0], t, 0, 3.1, 0); b.scale.set(1.9, 1.8, 1.9); b.rotation.y = rnd() * 3;
      const tw = new THREE.Group(); t.add(tw); tw.visible = false;
      for (let i = 0; i < 7; i++) {
        const piv = new THREE.Group(); piv.position.y = 1.25 + (i % 4) * .28; piv.rotation.set(0, i * 2.4, .45 + (i % 3) * .22, 'YXZ'); tw.add(piv);
        const len = 2.5 - (i % 4) * .3, br = mesh(trunkG, trunkM, piv, 0, len / 2, 0); br.scale.set(.32, len, .32);
      }
      out.seasonal.crowns.push({ ball: b, tw });
    } else {
      const set = o.kind === 'blue' ? blues[rnd() * 2 | 0] : greens[rnd() * greens.length | 0], w = o.kind === 'slim' ? .55 : 1;
      [[2.0, 2.6, 2.3], [1.55, 2.3, 3.9], [1.05, 2.1, 5.3]].forEach(([r, hh, y], i) => { const c = mesh(coneG, set[i], t, 0, y, 0); c.scale.set(r * w, hh, r * w); c.rotation.y = rnd() * 3; });
    }
    noGrass.push([o.x, o.z, 1.2 * s]);
    return { height: (o.kind === 'deciduous' || !o.kind ? 5 : 6.4) * s, group: t };
  }
  const hedgeM = [0x2f7a3e, 0x3a8a45].map(c => M(c, { snow: .6 }));
  out.seasonal.bush = hedgeM.map(m => { const e = out.snowMats.find(x => x[0] === m); return [e, e[1].clone()]; });
  function hedge(o) {
    const pts = o.points || [], g = new THREE.Group(); world.add(g);
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az); if (len < .1) continue;
      const n = Math.max(1, Math.round(len / 1.2));
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const m = mesh(ballG, hedgeM[(i + k) % 2], g, x, o.height / 2, z);
        m.scale.set(len / n * .75 + .2, o.height / 2, o.width / 2 + .05); m.rotation.y = -Math.atan2(bz - az, bx - ax) + (rnd() - .5) * .2;
        noGrass.push([x, z, o.width]);
      }
    }
    return { height: o.height + .3, group: g };
  }
  function path(o) {
    if ((o.points || []).length < 2) return null;
    const m = ribbon(o.points, o.width || 1.2, surfMat(o.surface), o.surface === 'asphalt' ? .045 : .04);
    return { height: .3, group: m };
  }
  function area(o) {
    const pts = o.points || []; if (pts.length < 3) return null;
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
    const geo = new THREE.ShapeGeometry(shape); geo.rotateX(Math.PI / 2);
    const water = o.surface === 'water', m = mesh(geo, surfMat(o.surface), world, 0, water ? .06 : .05, 0); m.castShadow = false;
    if (water) { const bed = mesh(geo, M(0x1d4f7a, { side: THREE.DoubleSide }), world, 0, .035, 0); bed.castShadow = false; m.receiveShadow = false; }
    if (o.surface === 'deck') m.position.y = .18;
    if (o.surface !== 'meadow') keep.push(pts);
    return { height: .3, group: m };
  }

  // --------------------------------------------------------------- lamps
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  function lamp(parent, x, y, z, power) {
    const light = low ? null : new THREE.PointLight(0xffb866, 0, 14, 1.8);
    if (light) { light.position.set(x, y, z); parent.add(light); }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(0xffc477).multiplyScalar(2.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    glow.position.set(x, y, z); glow.scale.setScalar(1.4); parent.add(glow); out.aoHide.push(glow);
    out.lamps.push({ light, glow, power });
  }

  // --------------------------------------------------------------- build all objects
  const objs = cfg.objects, hosts = {}, built = {};
  for (const o of objs) {
    let r = null;
    if (o.type === 'house' || o.type === 'building') { r = building(o, o.type === 'house'); hosts[o.id] = r; }
    else if (o.type === 'carport') { r = carport(o); hosts[o.id] = r; }
    if (r) built[o.id] = r;
  }
  for (const o of objs) {
    let r = null;
    try {
      switch (o.type) {
        case 'pv': r = pv(o, hosts); break;
        case 'battery': r = battery(o); break;
        case 'heatpump': r = heatpump(o); break;
        case 'wallbox': r = wallbox(o); break;
        case 'grid': r = gridObj(o); break;
        case 'tree': r = tree(o); break;
        case 'hedge': r = hedge(o); break;
        case 'path': r = path(o); break;
        case 'area': r = area(o); break;
        default: break;
      }
    } catch (e) { console.warn('power-twin: could not build', o.id, e); }
    if (r) built[o.id] = r;
  }
  world.updateMatrixWorld(true);

  // --------------------------------------------------------------- hub on the main house and flow lines
  const house = objs.find(o => o.type === 'house'), hb = house && built[house.id];
  const flowObjs = objs.filter(o => FLOW_TYPES[o.type] && built[o.id] && built[o.id].anchor);
  if (hb) {
    // house connection: a small meter cabinet on a free piece of the front wall, cables enter through a duct at its foot
    const low = (Array.isArray(house.openings) ? house.openings : autoOpenings(house)).filter(q => q && q.side === 'front' && (+q.y || 0) < 1.5);
    const free = u => !low.some(q => Math.abs((+q.u || 0) - u) < (+q.w || 1) / 2 + .45);
    let lx = null;
    for (let u = hb.w / 2 - .5; u >= -hb.w / 2 + .5 && lx == null; u -= .25) if (free(u)) lx = u;
    const side = lx == null, dw = Math.max(.5, flowObjs.length * .2 + .2), cab = M(0xe3e6ea, { roughness: .5 }), cabD = M(0xc2c8cf, { roughness: .45, metalness: .2 }), duct = M(0x3a3f47);
    const put = (m, a, y, o) => { if (side) m.position.set(hb.w / 2 + o, y, a); else m.position.set(a, y, hb.d / 2 + o); return m; };
    const fb = (wd, h, th, mat, a, y, o) => put(box(side ? th : wd, h, side ? wd : th, mat, hb.g, 0, 0, 0), a, y, o);
    const at = side ? hb.d / 2 - .6 : lx;
    fb(.44, .62, .13, cab, at, 1.0, .065); fb(.36, .5, .02, cabD, at, 1.0, .14); fb(.07, .56, .06, duct, at, .42, .04);
    fb(dw, .1, .3, duct, at, .05, .16).castShadow = false;
    const loc = (a, y, o) => hb.g.localToWorld(put(new THREE.Object3D(), a, y, o).position.clone());
    out.hub = loc(at, G, .2); out.hubOut = loc(at, G, 1.1);
    out.hubSide = hb.g.localToWorld(side ? new THREE.Vector3(hb.w / 2, 0, at + 1) : new THREE.Vector3(at + 1, 0, hb.d / 2)).sub(hb.g.localToWorld(side ? new THREE.Vector3(hb.w / 2, 0, at) : new THREE.Vector3(at, 0, hb.d / 2)));
  }
  if (out.hub) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), H = out.hubOut, hub = out.hub, S = out.hubSide, n = flowObjs.length;
    flowObjs.forEach((o, i) => {
      const role = FLOW_TYPES[o.type], b = built[o.id];
      const a = b.anchor, off = (i - (n - 1) / 2) * .26, pts = [];
      if (o.type === 'pv' && o.mount !== 'ground') pts.push(a.clone(), b.eave.clone(), ...(b.down || [V(b.eave.x, G, b.eave.z)]));
      else pts.push(a.clone(), V(a.x, G, a.z));
      // lanes run side by side to a point in front of the cabinet and close up as they enter the duct
      const last = pts[pts.length - 1], lane = H.clone().addScaledVector(S, off), end = hub.clone().addScaledVector(S, off * .6);
      const ax = Math.abs(S.x) >= Math.abs(S.z);                      // cabinet wall runs along world x
      pts.push(ax ? V(last.x, G, lane.z + off) : V(lane.x + off, G, last.z), ax ? V(lane.x, G, lane.z + off) : V(lane.x + off, G, lane.z), end);
      const clean = pts.filter((q, j) => j === 0 || q.distanceTo(pts[j - 1]) > .05);
      if (clean.length < 2) return;
      out.flows[o.id] = { curve: route(clean), color: FLOW_COLORS[o.type], dir: role === 'source' ? 1 : -1, type: o.type };
      for (let j = 0; j <= 40; j++) { const q = out.flows[o.id].curve.getPointAt(j / 40); if (q.y < 1) noGrass.push([q.x, q.z, .45]); }
    });
  }

  // --------------------------------------------------------------- labels and pick boxes
  const bx = new THREE.Box3();
  for (const o of objs) {
    const b = built[o.id]; if (!b) continue;
    const grp = b.group || b.g;
    if (grp) { bx.setFromObject(grp); if (!bx.isEmpty()) out.picks[o.id] = bx.clone(); }
    const pos = b.anchor && o.type !== 'pv' ? new THREE.Vector3(b.anchor.x, b.height || 2, b.anchor.z) : null;
    if (o.type === 'house' || o.type === 'building' || o.type === 'carport') { if (o.type === 'house' || o.entity) out.labels.push({ id: o.id, pos: new THREE.Vector3((grp.position.x), b.height + .6, grp.position.z) }); }
    else if (o.type === 'pv' && b.anchor) out.labels.push({ id: o.id, pos: new THREE.Vector3(b.anchor.x, b.height || b.anchor.y + 1, b.anchor.z) });
    else if (FLOW_TYPES[o.type] && pos) out.labels.push({ id: o.id, pos });
  }

  // --------------------------------------------------------------- grass and flowers
  if (!low || true) {
    const free = (x, z) => {
      if (!inPoly(lot, x, z)) return false;
      for (const p of keep) if (inPoly(p, x, z)) return false;
      for (const [px, pz, r] of noGrass) if (Math.abs(x - px) < r && Math.abs(z - pz) < r && Math.hypot(x - px, z - pz) < r) return false;
      return true;
    };
    const area = Math.abs(lot.reduce((s, [x, z], i) => { const [x2, z2] = lot[(i + 1) % lot.length]; return s + x * z2 - x2 * z; }, 0) / 2);
    const o3 = new THREE.Object3D(), col = new THREE.Color();
    const scatter = (inst, max, place) => {
      let n = 0;
      for (let i = 0; i < max * 4 && n < max; i++) {
        const x = lb.x0 + rnd() * lb.w, z = lb.z0 + rnd() * lb.d; if (!free(x, z)) continue;
        place(x, z); o3.updateMatrix(); inst.setMatrixAt(n, o3.matrix); inst.setColorAt(n, col); n++;
      }
      inst.count = n; inst.receiveShadow = true; world.add(inst); out.meadow.push(inst);
    };
    const nGrass = Math.min(low ? 2500 : 7000, Math.round(area * (low ? 1.2 : 2.6)));
    scatter(new THREE.InstancedMesh(new THREE.ConeGeometry(.13, .55, 4), M(0xffffff), nGrass), nGrass, (x, z) => {
      o3.position.set(x, .2, z); o3.rotation.set((rnd() - .5) * .5, rnd() * 3, (rnd() - .5) * .5); o3.scale.set(.7 + rnd(), .5 + rnd() * 1.3, .7 + rnd());
      col.setHSL(.3 + rnd() * .05, .42 + rnd() * .12, .24 + rnd() * .1);
    });
    const petals = [0xffffff, 0xffd84d, 0xff8fb3, 0xc9a6ff], nF = Math.min(220, Math.round(area / 6));
    scatter(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.1, 0), M(0xffffff), nF), nF, (x, z) => {
      o3.position.set(x, .36, z); o3.rotation.set(0, 0, 0); o3.scale.setScalar(.7 + rnd() * .7); col.set(petals[rnd() * 4 | 0]);
    });
  }
  return out;
}

/** Cable route through straight pieces with small rounded corners. */
export function route(pts, r = .32) {
  const path = new THREE.CurvePath(); let from = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = p.clone().sub(pts[i - 1]), b = pts[i + 1].clone().sub(p), k = Math.min(r, a.length() / 2, b.length() / 2);
    const c0 = p.clone().addScaledVector(a.normalize(), -k), c1 = p.clone().addScaledVector(b.normalize(), k);
    if (from.distanceTo(c0) > 1e-4) path.add(new THREE.LineCurve3(from, c0));
    path.add(new THREE.QuadraticBezierCurve3(c0, p, c1)); from = c1;
  }
  path.add(new THREE.LineCurve3(from, pts[pts.length - 1]));
  return path;
}
