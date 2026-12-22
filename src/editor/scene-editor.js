// <pt-scene-editor>: property configurator. 2D plan to draw the lot and place objects, a properties form, and a live
// 3D preview. Emits "scene-changed" with the complete scene config; nothing here is code, all of it is configuration.
import { TwinScene } from '../scene/twin-scene.js';
import { normObject, makeObject, footprint, toPlan, fromPlan, bounds, POLY_TYPES, MODULE } from '../scene/model.js';
import { SCENE_CSS } from '../styles.js';
import { tr } from '../i18n.js';
import { svgIcon, escapeHtml as esc } from '../icons.js';
import { renderFields, setPath, FIELD_CSS } from './fields.js';
import { watts } from '../card.js';
import { fmtW } from '../i18n.js';

const ADD = ['house', 'building', 'carport', 'pv', 'battery', 'grid', 'heatpump', 'wallbox', 'tree', 'hedge', 'path', 'area'];
const FILL = { house: '#e7ded0', building: '#d8c7ad', carport: '#b9a58f', pv: '#1d2a44', battery: '#4ade80', grid: '#ef4444', heatpump: '#7dd3fc', wallbox: '#c084fc' };
const SURF = { gravel: '#c9c1b0', paving: '#cfcac0', asphalt: '#6b6e73', sand: '#dccaa1', deck: '#b98557', water: '#5aa7e0', meadow: '#8fc46f' };
const clone = o => JSON.parse(JSON.stringify(o || {}));
const snap = (v, s = .25) => Math.round(v / s) * s;

export class PtSceneEditor extends HTMLElement {
  constructor() {
    super(); this.attachShadow({ mode: 'open' });
    this.sel = null; this.uiLang = 'en'; this._scene = null; this.view = null; this.sim = { hour: null, weather: null };
  }
  set hass(h) { this._hass = h; if (this.twin && this._scene) this._previewValues(); if (this.inited && !this._propsRendered) this.renderProps(); }
  get hass() { return this._hass; }
  set scene(s) {
    const js = JSON.stringify(s || {});
    if (js === this._lastJson) return;
    this._lastJson = js; this._scene = clone(s);
    if (!Array.isArray(this._scene.lot) || this._scene.lot.length < 3) this._scene.lot = [[-20, -15], [20, -15], [20, 15], [-20, 15]];
    if (!Array.isArray(this._scene.objects)) this._scene.objects = [];
    if (this.sel && this.sel !== 'lot' && !this._scene.objects.some(o => o.id === this.sel)) this.sel = null;
    if (this.inited) { this.fitView(); this.draw(); this.renderProps(); this.previewNow(); }
  }
  get t() { return tr(this.uiLang); }

  connectedCallback() {
    if (this.inited) { if (this.twin) this.twin.start(); return; }
    this.inited = true;
    const t = this.t;
    this.shadowRoot.innerHTML = `<style>${CSS}${FIELD_CSS}</style>
      <div class="se">
        <div class="tools">${ADD.map(k => `<button data-add="${k}" title="${esc(t('add'))}: ${esc(t('t_' + k))}">${svgIcon('plus')}${esc(t('t_' + k))}</button>`).join('')}
          <span class="sp"></span><button class="full" data-full="1">${svgIcon('expand')}<span>${esc(t('fullscreen'))}</span></button></div>
        <div class="plan"><svg tabindex="0"></svg><div class="north"></div><div class="ph">${esc(t('plan_hint'))}</div></div>
        <div class="props"></div>
        <div class="prev"><div class="pt-stage"></div>
          <div class="sim"><label>${esc(t('sim_time'))} <input type="range" min="0" max="24" step=".25" value="12" class="hour"><span class="hv"></span></label>
            <span class="wx">${['live', 'sunny', 'cloudy', 'rainy', 'snowy', 'fog', 'lightning'].map(w => `<button data-wx="${w}">${esc(t('w_' + w))}</button>`).join('')}</span></div></div>
      </div>`;
    const $ = s => this.shadowRoot.querySelector(s);
    this.svg = $('.plan svg'); this.propsBox = $('.props');
    $('.tools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.add) this.add(b.dataset.add); if (b.dataset.full) this.toggleFull(); });
    this.svg.addEventListener('pointerdown', e => this.down(e));
    this.svg.addEventListener('pointermove', e => this.move(e));
    this.svg.addEventListener('pointerup', e => this.up(e));
    this.svg.addEventListener('pointercancel', e => this.up(e));
    this.svg.addEventListener('dblclick', e => this.dbl(e));
    this.svg.addEventListener('wheel', e => this.wheel(e), { passive: false });
    this.svg.addEventListener('keydown', e => { if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel && this.sel !== 'lot') { e.preventDefault(); this.remove(this.sel); } });
    const hour = $('.hour'), hv = $('.hv');
    const showHour = () => { hv.textContent = this.sim.hour == null ? t('now') : `${String(Math.floor(this.sim.hour)).padStart(2, '0')}:${String(Math.round(this.sim.hour % 1 * 60)).padStart(2, '0')}`; };
    hour.addEventListener('input', () => { this.sim.hour = +hour.value; showHour(); this.twin && this.twin.setSim({ hour: this.sim.hour }); });
    $('.wx').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.sim.weather = b.dataset.wx === 'live' ? null : b.dataset.wx; this.twin && this.twin.setSim({ weather: this.sim.weather });
      this.shadowRoot.querySelectorAll('.wx button').forEach(x => x.classList.toggle('on', x === b)); });
    showHour();
    new ResizeObserver(() => { if (this.view) this.draw(); }).observe($('.plan'));
    this.twin = new TwinScene($('.pt-stage'), { quality: 'normal', tilt: false, idleSway: false, focusOnTap: false, az: 35, pol: 55,
      onPick: id => { if (id) this.select(id); },
      formatLabel: o => this.previewLabel(o) });
    if (this._scene) { this.fitView(); this.draw(); this.renderProps(); this.previewNow(); }
    this.twin.start();
  }
  disconnectedCallback() { if (this.twin) this.twin.stop(); }

  // --------------------------------------------------------------- preview
  previewNow() {
    if (!this.twin || !this._scene) return;
    clearTimeout(this._pt);
    this.twin.setConfig(this._scene);
    const h = this._hass; if (h && h.config) this.twin.setLocation(h.config.latitude, h.config.longitude);
    this._previewValues(); this.twin.setSelected(this.sel);
  }
  preview() { clearTimeout(this._pt); this._pt = setTimeout(() => this.previewNow(), 280); }
  _previewValues() {
    const h = this._hass; if (!h || !this._scene) return;
    const v = {};
    for (const o of this._scene.objects) {
      if (!o.entity && !o.soc_entity) continue;
      let p = o.entity && h.states[o.entity] ? watts(h.states[o.entity]) : null; if (p != null && o.invert) p = -p;
      v[o.id] = { power: p, soc: o.soc_entity && h.states[o.soc_entity] ? parseFloat(h.states[o.soc_entity].state) : null };
    }
    const sig = JSON.stringify(v); if (sig === this._vsig) return; this._vsig = sig; this.twin.setValues(v);
  }
  previewLabel(o) {
    if (['tree', 'hedge', 'path', 'area'].includes(o.type)) return null;
    const t = this.t, h = this._hass, st = o.entity && h && h.states[o.entity];
    const name = o.name || t('t_' + o.type);
    return { name, value: st ? fmtW(watts(st) || 0, this.uiLang) : '', color: this.sel === o.id ? '#38bdf8' : '#fff' };
  }

  // --------------------------------------------------------------- edits
  emit() {
    const s = clone(this._scene); this._lastJson = JSON.stringify(s);
    this.dispatchEvent(new CustomEvent('scene-changed', { detail: { scene: s }, bubbles: true, composed: true }));
  }
  commit() { this.emit(); this.preview(); }
  obj(id) { return this._scene.objects.find(o => o.id === id); }
  add(type) {
    const v = this.view, o = makeObject(type, v.x + v.w / 2, v.y + v.h / 2, this._scene.objects), t = this.t;
    if (type === 'house') o.name = t('t_house');
    if (type === 'pv') {
      const host = this._scene.objects.find(x => x.type === 'house' || x.type === 'building' || x.type === 'carport');
      if (host) { Object.assign(o, { mount: 'roof', on: host.id, face: host.roof === 'flat' ? 'top' : 'front', rows: 2, cols: 5 }); delete o.x; delete o.z; }
    }
    this._scene.objects.push(o); this.select(o.id); this.draw(); this.commit();
  }
  remove(id) { this._scene.objects = this._scene.objects.filter(o => o.id !== id); this.sel = null; this.draw(); this.renderProps(); this.commit(); }
  duplicate(id) {
    const o = this.obj(id); if (!o) return; const c = clone(o); c.id = makeObject(o.type, 0, 0, this._scene.objects).id;
    if (c.points) c.points = c.points.map(([x, z]) => [x + 2, z + 2]); else if (c.x != null) { c.x += 2; c.z += 2; }
    this._scene.objects.push(c); this.select(c.id); this.draw(); this.commit();
  }
  select(id) { this.sel = id; this.draw(); this.renderProps(); if (this.twin) this.twin.setSelected(id === 'lot' ? null : id); }

  // --------------------------------------------------------------- plan view
  fitView() {
    const pts = [...this._scene.lot];
    for (const o of this._scene.objects) { if (o.points) pts.push(...o.points); else if (o.x != null) pts.push([o.x, o.z]); }
    const b = bounds(pts), m = Math.max(b.w, b.d) * .08 + 3;
    const rect = this.svg.getBoundingClientRect(), a = rect.width && rect.height ? rect.width / rect.height : 1.5;
    let w = b.w + m * 2, h = b.d + m * 2; if (w / h < a) w = h * a; else h = w / a;
    this.view = { x: b.cx - w / 2, y: b.cz - h / 2, w, h };
  }
  toLocal(e) { const p = this.svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(this.svg.getScreenCTM().inverse()); return [q.x, q.y]; }
  draw() {
    if (!this.svg || !this.view) return;
    const rect = this.svg.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) { const a = rect.width / rect.height, cy = this.view.y + this.view.h / 2; this.view.h = this.view.w / a; this.view.y = cy - this.view.h / 2; }
    const v = this.view, s = this._scene, u = v.w / 100, sel = this.sel, parts = [];
    this.svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    // grid every 1 m and 5 m
    const g1 = [], g5 = [], x0 = Math.floor(v.x), x1 = Math.ceil(v.x + v.w), y0 = Math.floor(v.y), y1 = Math.ceil(v.y + v.h);
    if (v.w < 160) for (let x = x0; x <= x1; x++) (x % 5 ? g1 : g5).push(`M${x} ${y0}V${y1}`); else for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += 5) g5.push(`M${x} ${y0}V${y1}`);
    if (v.w < 160) for (let y = y0; y <= y1; y++) (y % 5 ? g1 : g5).push(`M${x0} ${y}H${x1}`); else for (let y = Math.ceil(y0 / 5) * 5; y <= y1; y += 5) g5.push(`M${x0} ${y}H${x1}`);
    parts.push(`<path d="${g1.join('')}" class="g1" stroke-width="${u * .08}"/><path d="${g5.join('')}" class="g5" stroke-width="${u * .14}"/>`);
    parts.push(`<polygon class="lot ${sel === 'lot' ? 'sel' : ''}" data-lot="1" points="${s.lot.map(p => p.join(',')).join(' ')}" fill="${esc((s.ground && s.ground.color) || '#7fb26a')}" stroke-width="${u * .35}"/>`);
    const order = o => ({ area: 0, path: 1, hedge: 2 }[o.type] ?? (o.type === 'tree' ? 9 : 5));
    const objs = [...s.objects].sort((a, b) => order(a) - order(b));
    for (const raw of objs) {
      const o = normObject(raw), isSel = sel === o.id, cls = `obj ${isSel ? 'sel' : ''}`;
      if (o.type === 'area' && o.points.length >= 3) parts.push(`<polygon class="${cls}" data-id="${esc(o.id)}" points="${o.points.map(p => p.join(',')).join(' ')}" fill="${SURF[o.surface] || '#ccc'}" stroke-width="${u * .2}"/>`);
      else if (o.type === 'path' && o.points.length >= 2) parts.push(`<polyline class="${cls} line" data-id="${esc(o.id)}" points="${o.points.map(p => p.join(',')).join(' ')}" style="stroke:${SURF[o.surface] || '#ccc'}" stroke-width="${o.width}"/>`);
      else if (o.type === 'hedge' && o.points.length >= 2) parts.push(`<polyline class="${cls} line" data-id="${esc(o.id)}" points="${o.points.map(p => p.join(',')).join(' ')}" style="stroke:#2f7a3e" stroke-width="${o.width}"/>`);
      else if (o.type === 'tree') parts.push(`<circle class="${cls}" data-id="${esc(o.id)}" cx="${o.x}" cy="${o.z}" r="${1.8 * o.size}" fill="${o.kind === 'deciduous' ? '#4f9d4a' : o.kind === 'blue' ? '#6d8a9c' : '#24663c'}" fill-opacity=".85" stroke-width="${u * .2}"/>`);
      else if (o.type === 'pv' && o.mount !== 'ground') { const poly = this.roofPv(o); if (poly) parts.push(`<polygon class="${cls} pvr" data-id="${esc(o.id)}" points="${poly.map(p => p.join(',')).join(' ')}" fill="#1d2a44" fill-opacity=".85" stroke-width="${u * .18}"/>`); }
      else {
        const [w, d] = footprint(o); if (!w) continue;
        const c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => toPlan(o, a, b));
        parts.push(`<polygon class="${cls}" data-id="${esc(o.id)}" points="${c.map(p => p.join(',')).join(' ')}" fill="${FILL[o.type] || '#ddd'}" stroke-width="${u * .2}"/>`);
        if (o.type === 'house' || o.type === 'building' || o.type === 'carport') {
          if (o.roof === 'gable' || (o.type !== 'carport' && o.roof === 'hip')) { const r = o.roof === 'hip' ? Math.max(0, (w - d) / 2) : w / 2; const [ax, az] = toPlan(o, -r, 0), [bx, bz] = toPlan(o, r, 0); parts.push(`<line x1="${ax}" y1="${az}" x2="${bx}" y2="${bz}" class="ridge" stroke-width="${u * .15}"/>`); }
          const f = [toPlan(o, -.8, d / 2), toPlan(o, .8, d / 2), toPlan(o, 0, d / 2 + 1)];
          parts.push(`<polygon points="${f.map(p => p.join(',')).join(' ')}" class="front"/>`);
          parts.push(`<text x="${o.x}" y="${o.z}" font-size="${u * 2.2}" class="lbl">${esc(o.name || this.t('t_' + o.type))}</text>`);
        } else if (o.type === 'pv') parts.push(`<polygon points="${c.map(p => p.join(',')).join(' ')}" fill="none" stroke="#7aa2ff" stroke-width="${u * .1}" stroke-dasharray="${u * .6} ${u * .4}"/>`);
        else parts.push(`<text x="${o.x}" y="${o.z + Math.max(w, d) / 2 + u * 2.6}" font-size="${u * 1.8}" class="lbl small">${esc(o.name || this.t('t_' + o.type))}</text>`);
      }
    }
    // handles
    const hr = u * 1.1;
    if (sel === 'lot') {
      s.lot.forEach((p, i) => { const q = s.lot[(i + 1) % s.lot.length]; parts.push(`<circle class="mid" data-h="lotmid" data-i="${i}" cx="${(p[0] + q[0]) / 2}" cy="${(p[1] + q[1]) / 2}" r="${hr * .8}"/>`); });
      s.lot.forEach((p, i) => parts.push(`<circle class="hd" data-h="lotpt" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="${hr}"/>`));
    } else if (sel) {
      const o = normObject(this.obj(sel) || {});
      if (POLY_TYPES.includes(o.type)) {
        const P = o.points, closed = o.type === 'area';
        for (let i = 0; i < P.length - (closed ? 0 : 1); i++) { const p = P[i], q = P[(i + 1) % P.length]; parts.push(`<circle class="mid" data-h="mid" data-i="${i}" cx="${(p[0] + q[0]) / 2}" cy="${(p[1] + q[1]) / 2}" r="${hr * .8}"/>`); }
        P.forEach((p, i) => parts.push(`<circle class="hd" data-h="pt" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="${hr}"/>`));
      } else if (o.type && !(o.type === 'pv' && o.mount !== 'ground')) {
        const [w, d] = footprint(o);
        if (o.type !== 'tree') { const [rx, rz] = toPlan(o, 0, -d / 2 - Math.max(1.5, u * 4)), [bx, bz] = toPlan(o, 0, -d / 2); parts.push(`<line x1="${bx}" y1="${bz}" x2="${rx}" y2="${rz}" class="rl" stroke-width="${u * .15}"/><circle class="hd rot" data-h="rot" cx="${rx}" cy="${rz}" r="${hr}"/>`); }
        if (['house', 'building', 'carport'].includes(o.type)) { const [sx, sz] = toPlan(o, w / 2, d / 2); parts.push(`<rect class="hd" data-h="size" x="${sx - hr}" y="${sz - hr}" width="${hr * 2}" height="${hr * 2}"/>`); }
        if (o.type === 'tree') parts.push(`<circle class="hd" data-h="tsize" cx="${o.x + 1.8 * o.size}" cy="${o.z}" r="${hr}"/>`);
      }
    }
    this.svg.innerHTML = parts.join('');
    const n = this.shadowRoot.querySelector('.north');
    if (n) n.style.transform = `rotate(${-(s.north || 0)}deg)`;
  }
  roofPv(o) {
    const host = this._scene.objects.find(x => x.id === o.on) || this._scene.objects.find(x => ['house', 'building', 'carport'].includes(x.type));
    if (!host) return null;
    const h = normObject(host), mw = o.portrait !== false ? MODULE[0] : MODULE[1], mh = o.portrait !== false ? MODULE[1] : MODULE[0];
    const flat = h.roof === 'flat' || o.face === 'top', pitch = (flat ? (o.tilt ?? 12) : (h.pitch || 30)) * Math.PI / 180;
    const W = o.cols * (mw + .02), D = o.rows * (mh + .02) * Math.cos(pitch);
    let cz = 0;
    if (!flat && h.roof !== 'shed') cz = (h.d / 4 + (h.overhang ?? .4) / 2) * (o.face === 'back' ? -1 : 1);
    cz -= (o.offset_v || 0) * Math.cos(pitch) * (o.face === 'back' ? -1 : 1);
    const cx = (o.offset_u || 0);
    return [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]].map(([a, b]) => toPlan(h, cx + a, cz + b));
  }
  down(e) {
    if (e.button === 2) return;
    this.svg.focus({ preventScroll: true });
    const [x, z] = this.toLocal(e), tg = e.target, s = this._scene;
    this.drag = { sx: e.clientX, sy: e.clientY, x, z, moved: false, tg };
    if (tg.dataset.h) {
      const hh = tg.dataset.h, i = +tg.dataset.i;
      if (hh === 'lotmid') { s.lot.splice(i + 1, 0, [snap(x), snap(z)]); this.drag.kind = 'lotpt'; this.drag.i = i + 1; this.draw(); }
      else if (hh === 'mid') { const o = this.obj(this.sel); o.points.splice(i + 1, 0, [snap(x), snap(z)]); this.drag.kind = 'pt'; this.drag.i = i + 1; this.draw(); }
      else { this.drag.kind = hh; this.drag.i = i; }
    } else if (tg.dataset.id) {
      if (this.sel !== tg.dataset.id) this.select(tg.dataset.id);
      const o = this.obj(tg.dataset.id);
      this.drag.kind = o.mount === 'roof' || (o.type === 'pv' && o.mount !== 'ground') ? 'none' : 'move';
      this.drag.orig = clone(o);
    } else { this.drag.kind = 'pan'; this.drag.view = { ...this.view }; this.drag.lot = !!tg.dataset.lot; }
    this.svg.setPointerCapture(e.pointerId);
  }
  move(e) {
    const d = this.drag; if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
    d.moved = true;
    const s = this._scene;
    if (d.kind === 'pan') {
      const r = this.svg.getBoundingClientRect(), k = d.view.w / r.width;
      this.view = { ...d.view, x: d.view.x - (e.clientX - d.sx) * k, y: d.view.y - (e.clientY - d.sy) * k }; this.draw(); return;
    }
    const [x, z] = this.toLocal(e), o = this.sel && this.sel !== 'lot' ? this.obj(this.sel) : null;
    if (d.kind === 'lotpt') { s.lot[d.i] = [snap(x), snap(z)]; }
    else if (d.kind === 'pt' && o) { o.points[d.i] = [snap(x), snap(z)]; }
    else if (d.kind === 'move' && o) {
      const dx = snap(x - d.x), dz = snap(z - d.z);
      if (o.points) o.points = d.orig.points.map(([a, b]) => [a + dx, b + dz]); else { o.x = d.orig.x + dx; o.z = d.orig.z + dz; }
    } else if (d.kind === 'rot' && o) {
      let r = Math.atan2(x - o.x, -(z - o.z)) * 180 / Math.PI; r = e.shiftKey ? Math.round(r) : Math.round(r / 5) * 5; o.rot = ((r % 360) + 360) % 360;
    } else if (d.kind === 'size' && o) {
      const [lx, lz] = fromPlan(o, x, z); o.w = Math.max(1, snap(Math.abs(lx) * 2, .5)); o.d = Math.max(1, snap(Math.abs(lz) * 2, .5));
    } else if (d.kind === 'tsize' && o) { o.size = Math.max(.3, Math.round(Math.hypot(x - o.x, z - o.z) / 1.8 * 10) / 10); }
    else return;
    this.draw();
  }
  up(e) {
    const d = this.drag; this.drag = null; if (!d) return;
    try { this.svg.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    if (!d.moved) {
      if (d.kind === 'pan') this.select(d.lot ? 'lot' : null);
      return;
    }
    if (d.kind !== 'pan' && d.kind !== 'none') { this.renderProps(); this.commit(); }
  }
  dbl(e) {
    const tg = e.target, i = +tg.dataset.i;
    if (tg.dataset.h === 'lotpt' && this._scene.lot.length > 3) { this._scene.lot.splice(i, 1); this.draw(); this.commit(); }
    else if (tg.dataset.h === 'pt') { const o = this.obj(this.sel), min = o.type === 'area' ? 3 : 2; if (o.points.length > min) { o.points.splice(i, 1); this.draw(); this.commit(); } }
  }
  wheel(e) {
    e.preventDefault();
    const [x, z] = this.toLocal(e), k = Math.exp(Math.sign(e.deltaY) * .12), v = this.view;
    const w = Math.min(600, Math.max(8, v.w * k)), kk = w / v.w;
    this.view = { x: x - (x - v.x) * kk, y: z - (z - v.y) * kk, w, h: v.h * kk }; this.draw();
  }

  // --------------------------------------------------------------- properties
  renderProps() {
    const box = this.propsBox; if (!box || !this._scene) return;
    this._propsRendered = !!this._hass;
    const t = this.t, s = this._scene;
    box.textContent = '';
    const head = document.createElement('div'); head.className = 'ph2'; box.appendChild(head);
    const fields = document.createElement('div'); box.appendChild(fields);
    if (!this.sel || this.sel === 'lot') {
      head.innerHTML = `<b>${esc(t('lot'))}</b><span class="tip">${esc(t('lot_hint'))}</span>`;
      renderFields(fields, [
        { key: 'north', label: t('north'), type: 'number', step: 5, def: 0 },
        { key: 'ground.color', label: t('ground_color'), type: 'color', def: '#4b9a4f' },
      ], s, this._hass, (k, v) => { setPath(s, k, v); this.draw(); this.commit(); });
      const b = document.createElement('button'); b.className = 'act'; b.textContent = `${t('reset_lot')} 40 × 30 m`;
      b.onclick = () => { s.lot = [[-20, -15], [20, -15], [20, 15], [-20, 15]]; this.fitView(); this.draw(); this.commit(); };
      fields.appendChild(b);
      const lst = document.createElement('div'); lst.className = 'olist';
      lst.innerHTML = `<div class="f-head">${esc(t('objects'))}</div>` + s.objects.map(o => `<button data-sel="${esc(o.id)}"><i style="background:${FILL[o.type] || SURF[o.surface] || '#4f9d4a'}"></i>${esc(o.name || t('t_' + o.type))}<small>${esc(o.id)}</small></button>`).join('');
      lst.addEventListener('click', e => { const b2 = e.target.closest('[data-sel]'); if (b2) this.select(b2.dataset.sel); });
      box.appendChild(lst);
      return;
    }
    const raw = this.obj(this.sel); if (!raw) return;
    const o = normObject(raw);
    head.innerHTML = `<b>${esc(t('t_' + o.type))}</b><span class="sp"></span><button class="ib" data-dup="1" title="${esc(t('duplicate'))}">${svgIcon('copy')}</button><button class="ib" data-del="1" title="${esc(t('remove'))}">${svgIcon('trash')}</button><button class="ib" data-close="1" title="${esc(t('close'))}">${svgIcon('close')}</button>`;
    head.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.del) this.remove(o.id); if (b.dataset.dup) this.duplicate(o.id); if (b.dataset.close) this.select(null); };
    renderFields(fields, this.schema(o), raw, this._hass, (k, v, f) => {
      setPath(raw, k, v);
      if (f.rebuild) this.renderProps();
      this.draw(); this.commit();
    });
  }
  schema(o) {
    const t = this.t, n = (key, label, step = .5, extra = {}) => ({ key, label: t(label), type: 'number', step, half: true, ...extra });
    const pos = [n('x', 'x', .25), n('z', 'z', .25), n('rot', 'rot', 5)];
    const name = { key: 'name', label: t('name'), type: 'text' };
    const ent = (key, label, domains = ['sensor'], hint) => ({ key, label: t(label), type: 'entity', domains, hint: hint ? t(hint) : undefined });
    const sides = [['front', t('front')], ['back', t('back')], ['left', t('left')], ['right', t('right')]];
    const roofs = ['gable', 'hip', 'shed', 'flat', 'pyramid'].map(r => [r, t('r_' + r)]);
    const hosts = this._scene.objects.filter(x => ['house', 'building', 'carport'].includes(x.type)).map(x => [x.id, x.name || x.id]);
    switch (o.type) {
      case 'house': case 'building': return [name, ...(o.type === 'house' ? [ent('entity', 'house_entity')] : []), ...pos, n('w', 'w'), n('d', 'd'), n('floors', 'floors', 1, { min: 1, max: 4 }),
        { key: 'roof', label: t('roof'), type: 'select', options: roofs }, n('pitch', 'pitch', 1), n('overhang', 'overhang', .1),
        { key: 'wall_color', label: t('wall_color'), type: 'color', half: true, def: o.wall_color }, { key: 'roof_color', label: t('roof_color'), type: 'color', half: true, def: o.roof_color },
        n('windows.front', 'win_front', 1, { min: 0 }), n('windows.back', 'win_back', 1, { min: 0 }), n('windows.left', 'win_left', 1, { min: 0 }), n('windows.right', 'win_right', 1, { min: 0 }),
        { key: 'door', label: t('door'), type: 'select', options: [['none', t('none')], ...sides], half: true, def: o.door },
        { key: 'door_type', label: t('door_type'), type: 'select', options: [['door', t('d_door')], ['garage', t('d_garage')]], half: true, def: o.door_type || 'door' }];
      case 'carport': return [name, ...pos, n('w', 'w'), n('d', 'd'), n('h', 'h', .1), { key: 'roof', label: t('roof'), type: 'select', options: roofs.filter(([r]) => r !== 'hip' && r !== 'pyramid'), half: true }, n('pitch', 'pitch', 1),
        { key: 'color', label: t('color'), type: 'color', half: true, def: o.color }, { key: 'roof_color', label: t('roof_color'), type: 'color', half: true, def: o.roof_color }];
      case 'pv': {
        const base = [name, ent('entity', 'power_entity'), { key: 'mount', label: t('mount'), type: 'select', options: [['roof', t('m_roof')], ['ground', t('m_ground')]], rebuild: true, def: o.mount }];
        if (o.mount === 'ground') return [...base, ...pos, n('rows', 'rows', 1, { min: 1 }), n('cols', 'cols', 1, { min: 1 }), n('stack', 'stack', 1, { min: 1, def: 2 }), n('tilt', 'tilt', 1), n('row_gap', 'row_gap', .1), n('height', 'mheight', .1),
          { key: 'portrait', label: t('portrait'), type: 'bool', def: true }];
        return [...base, { key: 'on', label: t('on'), type: 'select', options: hosts, half: true, def: o.on }, { key: 'face', label: t('face'), type: 'select', options: [...sides.slice(0, 2), ['top', t('top')]], half: true },
          n('rows', 'rows', 1, { min: 1 }), n('cols', 'cols', 1, { min: 1 }), n('offset_u', 'offset_u', .1), n('offset_v', 'offset_v', .1), n('tilt', 'tilt', 1), { key: 'portrait', label: t('portrait'), type: 'bool', def: true }];
      }
      case 'battery': return [name, ent('entity', 'power_entity', ['sensor'], 'bat_hint'), ent('soc_entity', 'soc_entity'), { key: 'invert', label: t('invert'), type: 'bool' }, ...pos];
      case 'grid': return [name, ent('entity', 'power_entity', ['sensor'], 'grid_hint'), { key: 'invert', label: t('invert'), type: 'bool' }, { key: 'style', label: t('style'), type: 'select', options: [['mast', t('s_mast')], ['box', t('s_box')]] }, ...pos];
      case 'heatpump': return [name, ent('entity', 'power_entity'), ...pos];
      case 'wallbox': return [name, ent('entity', 'power_entity'), { key: 'car', label: t('car'), type: 'bool', def: true }, { key: 'car_color', label: t('car_color'), type: 'color', def: o.car_color }, ...pos];
      case 'tree': return [{ key: 'kind', label: t('kind'), type: 'select', options: ['deciduous', 'conifer', 'blue', 'slim'].map(k => [k, t('k_' + k)]) }, n('size', 'size', .1, { min: .3 }), n('x', 'x', .25), n('z', 'z', .25)];
      case 'hedge': return [n('height', 'h', .1), n('width', 'width', .1)];
      case 'path': return [{ key: 'surface', label: t('surface'), type: 'select', options: ['gravel', 'paving', 'asphalt', 'sand'].map(k => [k, t('s_' + k)]), half: true }, n('width', 'width', .1)];
      case 'area': return [{ key: 'surface', label: t('surface'), type: 'select', options: ['paving', 'gravel', 'asphalt', 'sand', 'deck', 'water', 'meadow'].map(k => [k, t('s_' + k)]) }];
      default: return [name];
    }
  }

  // --------------------------------------------------------------- full screen (the HA dialog is narrow)
  toggleFull() {
    const t = this.t, btn = this.shadowRoot.querySelector('[data-full] span');
    if (!this._overlay) {
      this._home = { parent: this.parentNode, next: this.nextSibling };
      const ov = this._overlay = document.createElement('div');
      Object.assign(ov.style, { position: 'fixed', inset: '0', zIndex: '9999', background: 'var(--primary-background-color, #f4f5f7)', padding: '12px', boxSizing: 'border-box' });
      document.body.appendChild(ov); ov.appendChild(this); this.classList.add('full'); btn.textContent = t('exit_full');
    } else {
      const { parent, next } = this._home; parent.insertBefore(this, next); this._overlay.remove(); this._overlay = null; this.classList.remove('full'); btn.textContent = t('fullscreen');
    }
    requestAnimationFrame(() => { this.fitView(); this.draw(); this.twin && this.twin.start(); });
  }
}

const CSS = `
:host { display: block; color: var(--primary-text-color, #1c2430); font-family: var(--paper-font-body1_-_font-family, system-ui, sans-serif); --pt-font: inherit; }
:host(.full) { height: 100%; }
.se { display: grid; grid-template-columns: 1fr; gap: 10px; }
:host(.full) .se { height: 100%; grid-template-columns: minmax(0, 1fr) 380px; grid-template-rows: auto minmax(0, 1.1fr) minmax(0, 1fr); }
:host(.full) .tools { grid-column: 1 / 3; }
:host(.full) .plan { height: auto; } :host(.full) .prev { height: auto; grid-column: 1; grid-row: 3; }
:host(.full) .props { grid-column: 2; grid-row: 2 / 4; overflow: auto; max-height: none; }
.tools { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.tools button, .act, .sim button { font: inherit; font-size: 12px; display: inline-flex; align-items: center; gap: 3px; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--divider-color, #d5d9e0); background: var(--card-background-color, #fff); color: inherit; cursor: pointer; }
.tools button:hover, .act:hover, .sim button:hover { border-color: var(--primary-color, #0284c7); }
.tools .sp { flex: 1; } .tools .full { background: var(--primary-color, #0284c7); color: #fff; border-color: transparent; }
.ico { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.plan { position: relative; height: 380px; border-radius: 12px; overflow: hidden; background: #e9efe5; border: 1px solid var(--divider-color, #d5d9e0); }
.plan svg { width: 100%; height: 100%; display: block; touch-action: none; outline: none; cursor: grab; }
.plan .ph { position: absolute; left: 8px; bottom: 6px; right: 8px; font-size: 10.5px; color: #4b5563; pointer-events: none; }
.plan .north { position: absolute; right: 10px; top: 10px; width: 30px; height: 30px; border-radius: 50%; background: rgba(255,255,255,.85); box-shadow: 0 1px 3px rgba(0,0,0,.2); pointer-events: none; }
.plan .north::before { content: 'N'; position: absolute; left: 0; right: 0; top: 1px; text-align: center; font: 700 10px/1 sans-serif; color: #b91c1c; }
.plan .north::after { content: ''; position: absolute; left: 12px; top: 12px; border: 3px solid transparent; border-bottom: 12px solid #b91c1c; transform: translateY(-6px); }
.g1 { stroke: rgba(0,0,0,.06); fill: none; } .g5 { stroke: rgba(0,0,0,.13); fill: none; }
.lot { stroke: #3d6b33; fill-opacity: .85; cursor: grab; } .lot.sel { stroke: #0284c7; }
.obj { stroke: rgba(0,0,0,.45); cursor: move; } .obj.line { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-opacity: .95; }
.obj.line.sel { stroke-opacity: .7; }
.obj.sel { stroke: #0284c7; } .obj.line.sel { stroke-opacity: 1; filter: drop-shadow(0 0 .4px #0284c7) drop-shadow(0 0 .4px #0284c7); }
.ridge { stroke: rgba(0,0,0,.35); pointer-events: none; } .front { fill: #0284c7; opacity: .7; pointer-events: none; }
.lbl { text-anchor: middle; dominant-baseline: middle; fill: #1f2937; font-family: sans-serif; font-weight: 600; pointer-events: none; } .lbl.small { font-weight: 500; fill: #374151; }
.hd { fill: #fff; stroke: #0284c7; stroke-width: .15; cursor: pointer; } .hd.rot { fill: #e0f2fe; } .mid { fill: #0284c7; opacity: .55; cursor: copy; } .rl { stroke: #0284c7; stroke-dasharray: .4 .3; }
.props { border: 1px solid var(--divider-color, #d5d9e0); border-radius: 12px; padding: 10px 12px; max-height: 520px; overflow: auto; background: var(--card-background-color, #fff); }
.ph2 { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; } .ph2 .sp { flex: 1; } .ph2 .tip { width: 100%; font-size: 11.5px; color: var(--secondary-text-color, #667); }
.ib { border: 0; background: transparent; cursor: pointer; padding: 5px; border-radius: 7px; color: inherit; } .ib:hover { background: rgba(0,0,0,.07); }
.olist { display: flex; flex-direction: column; gap: 2px; } .olist button { font: inherit; font-size: 13px; text-align: left; border: 0; background: transparent; padding: 5px 6px; border-radius: 7px; cursor: pointer; color: inherit; display: flex; align-items: center; gap: 8px; }
.olist button:hover { background: rgba(0,0,0,.06); } .olist i { width: 10px; height: 10px; border-radius: 3px; flex: none; } .olist small { margin-left: auto; opacity: .5; }
.prev { position: relative; height: 320px; border-radius: 12px; overflow: hidden; background: #0b1020; }
.prev .pt-stage { position: absolute; inset: 0; }
${SCENE_CSS}
.sim { position: absolute; left: 8px; right: 8px; bottom: 8px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12px; color: #fff; }
.sim label { display: flex; align-items: center; gap: 6px; background: rgba(10,14,26,.6); padding: 4px 8px; border-radius: 8px; }
.sim .wx { display: flex; gap: 3px; flex-wrap: wrap; } .sim button { background: rgba(10,14,26,.6); color: #fff; border-color: rgba(255,255,255,.15); padding: 4px 7px; } .sim button.on { background: #0284c7; }
`;
if (!customElements.get('pt-scene-editor')) customElements.define('pt-scene-editor', PtSceneEditor);
