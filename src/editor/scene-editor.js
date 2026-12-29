// <pt-scene-editor>: property configurator. A tool bar, an object palette, a 2D plan to draw the lot and place objects,
// an inspector and a live 3D preview. Emits "scene-changed" with the complete scene config; all of it is configuration.
import { TwinScene } from '../scene/twin-scene.js';
import { normObject, makeObject, footprint, toPlan, fromPlan, bounds, autoOpenings, facadeSize, cleanPoints, cleanOpenings, fixNumbers, POLY_TYPES, FLOW_TYPES, MODULE, OPENINGS, SIDES, FLOOR_H } from '../scene/model.js';
import { SCENE_CSS } from '../styles.js';
import { tr, fmtW } from '../i18n.js';
import { svgIcon, iconPath, escapeHtml as esc } from '../icons.js';
import { renderFields, setPath, FIELD_CSS } from './fields.js';
import { watts } from '../card.js';

const GROUPS = [['g_build', ['house', 'building', 'carport']], ['g_energy', ['pv', 'battery', 'grid', 'heatpump', 'wallbox']], ['g_garden', ['tree', 'hedge', 'path', 'area']]];
const TICON = { house: 'home', building: 'building', carport: 'carport', pv: 'pv', battery: 'battery', grid: 'grid', heatpump: 'heatpump', wallbox: 'wallbox', tree: 'tree', hedge: 'hedge', path: 'path', area: 'area' };
const TCOL = { house: '#64748b', building: '#8b6f4e', carport: '#a16207', pv: '#f59e0b', battery: '#22c55e', grid: '#ef4444', heatpump: '#0ea5e9', wallbox: '#a855f7', tree: '#16a34a', hedge: '#15803d', path: '#8a8378', area: '#3b9ad6' };
const FILL = { house: '#ece4d6', building: '#dccbb1', carport: '#c2ad95', pv: '#1d2a44', battery: '#bbf7d0', grid: '#fecaca', heatpump: '#bae6fd', wallbox: '#d7dbe2' };
const SURF = { gravel: '#c9c1b0', paving: '#cfcac0', asphalt: '#6b6e73', sand: '#dccaa1', deck: '#b98557', water: '#5aa7e0', meadow: '#8fc46f' };
const BOXES = ['house', 'building', 'carport'], PINS = ['battery', 'grid', 'heatpump', 'wallbox'];
const DEF_LOT = [[-20, -15], [20, -15], [20, 15], [-20, 15]];
const clone = o => JSON.parse(JSON.stringify(o || {}));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const pts = a => a.map(p => p.join(',')).join(' ');
const glyph = name => `<svg viewBox="0 0 24 24"><path d="${iconPath(name)}"/></svg>`;
const chip = (type, cls = '') => { const ok = Object.keys(TCOL).includes(type); return `<i class="chip ${cls}" style="--c:${ok ? TCOL[type] : '#64748b'}">${svgIcon(ok && TICON[type] ? TICON[type] : 'dot')}</i>`; };

export class PtSceneEditor extends HTMLElement {
  constructor() {
    super(); this.attachShadow({ mode: 'open' });
    this.sel = null; this.uiLang = 'en'; this._scene = null; this.view = null; this.sim = { hour: null, weather: null };
    this.arm = null; this.ghost = null; this.hover = null; this.snapOn = true; this.mode = 'split'; this.hist = []; this.hi = 0; this._closed = new Set();
  }
  /** The scene is YAML that may be pasted from somewhere else: points and openings become real numbers and known choices before anything is drawn or dragged. */
  sanitize() {
    const s = this._scene = this._scene && typeof this._scene === 'object' ? this._scene : {};
    s.lot = cleanPoints(s.lot); if (s.lot.length < 3) s.lot = clone(DEF_LOT);
    s.objects = (Array.isArray(s.objects) ? s.objects : []).filter(o => o && typeof o === 'object');
    for (const o of s.objects) {
      fixNumbers(o);
      if (o.points != null || POLY_TYPES.includes(o.type)) o.points = cleanPoints(o.points);
      if (o.openings != null) { if (Array.isArray(o.openings)) o.openings = cleanOpenings(o.openings); else delete o.openings; }
    }
  }
  set hass(h) { this._hass = h; if (this.twin && this._scene) this._previewValues(); if (this.inited && !this._propsRendered) this.renderProps(); }
  get hass() { return this._hass; }
  set scene(s) {
    const js = JSON.stringify(s || {});
    if (js === this._lastJson) return;
    this._lastJson = js; this._scene = clone(s);
    this.sanitize();
    if (this.sel && this.sel !== 'lot' && !this._scene.objects.some(o => o.id === this.sel)) this.sel = null;
    this.hist = [JSON.stringify(this._scene)]; this.hi = 0;
    if (this.inited) { this.fitView(); this.draw(); this.renderProps(); this.previewNow(); this.syncBar(); }
  }
  get t() { return tr(this.uiLang); }
  num(v, d = 2) { return (+(+v).toFixed(d)).toLocaleString(this.uiLang === 'de' ? 'de-DE' : 'en-US'); }
  sn(v, s = .25) { const k = this.snapOn ? s : .05; return Math.round(v / k) * k; }

  connectedCallback() {
    // in Home Assistant's card dialog the dashboard cards behind it need not keep rendering
    { let n = this, dlg = false; for (let i = 0; n && i < 40; i++) { if (n.localName === 'hui-dialog-edit-card') { dlg = true; break; } n = n.parentNode || n.host; } this.cover('dialog', dlg); }
    if (this.inited) { if (this.twin && this.mode !== 'plan') this.twin.start(); return; }
    this.inited = true;
    const t = this.t, tb = (act, icon, cls = '', label = '') => `<button class="tb ${cls}" data-act="${act}" title="${esc(t(act))}" aria-label="${esc(t(act))}">${svgIcon(icon)}${label}</button>`;
    this.shadowRoot.innerHTML = `<style>${CSS}${FIELD_CSS}</style>
      <div class="se m-split" tabindex="-1">
        <div class="bar">
          <div class="bg">${tb('undo', 'undo')}${tb('redo', 'redo')}<i class="sep"></i>${tb('snap', 'magnet', 'tg', '<span class="sv"></span>')}</div>
          <div class="seg views">${[['plan', 'plan'], ['split', 'split'], ['3d', 'cube']].map(([m, ic]) => `<button data-view="${m}" title="${esc(t('v_' + m))}">${svgIcon(ic)}<span>${esc(t('v_' + m))}</span></button>`).join('')}</div>
          <button class="tb primary" data-act="full">${svgIcon('expand')}<span></span></button>
        </div>
        <div class="pal">${GROUPS.map(([g, types]) => `<div class="pg"><span class="pgt">${esc(t(g))}</span><div class="pgi">${types.map(k =>
          `<button class="pt" data-add="${k}" title="${esc(t('add'))}: ${esc(t('t_' + k))}">${chip(k)}<span>${esc(t('t_' + k))}</span></button>`).join('')}</div></div>`).join('')}</div>
        <div class="stage">
          <div class="plan"><div class="pv"><svg tabindex="0"></svg>
            <div class="north"><svg viewBox="0 0 40 40"><path d="M20 5l5.5 15h-11z" fill="#dc2626"/><path d="M20 35l5.5-15h-11z" fill="#94a3b8"/></svg><b>N</b></div>
            <div class="readout" hidden></div>
            <div class="scale"><i></i><span></span></div>
            <div class="zoom">${tb('zoom_out', 'minus')}${tb('fit', 'fit')}${tb('zoom_in', 'plus')}</div></div>
            <div class="pfoot">${svgIcon('info')}<span></span></div>
          </div>
          <div class="prev"><div class="pt-stage"></div><div class="ptag">${svgIcon('cube')}${esc(t('preview'))}</div>
            <div class="sim"><div class="time">${svgIcon('sun')}<input type="range" min="0" max="24" step=".25" value="12" class="hour" aria-label="${esc(t('sim_time'))}"><b class="hv"></b><button data-now="1">${esc(cap(t('now')))}</button></div>
              <div class="wx">${[['live', 'live'], ['sunny', 'sunny'], ['cloudy', 'cloudy'], ['rainy', 'rainy'], ['snowy', 'snowy'], ['fog', 'fog'], ['windy', 'windy'], ['lightning-rainy', 'lightning']].map(([w, k]) => `<button data-wx="${w}" class="${w === 'live' ? 'on' : ''}">${esc(t('w_' + k))}</button>`).join('')}</div></div></div>
        </div>
        <div class="props"></div>
      </div>`;
    const $ = s => this.shadowRoot.querySelector(s);
    this.root = $('.se'); this.svg = $('.plan svg'); this.propsBox = $('.props');
    $('.bar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.view) this.setMode(b.dataset.view); else this.act(b.dataset.act); });
    $('.zoom').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.act(b.dataset.act); });
    $('.pal').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) this.setArm(this.arm === b.dataset.add ? null : b.dataset.add); });
    this.svg.addEventListener('pointerdown', e => this.down(e));
    this.svg.addEventListener('pointermove', e => this.move(e));
    this.svg.addEventListener('pointerup', e => this.up(e));
    this.svg.addEventListener('pointercancel', e => this.up(e));
    this.svg.addEventListener('pointerleave', () => { if (this.ghost || this.hover) { this.ghost = null; this.hover = null; this.draw(); } });
    this.svg.addEventListener('dblclick', e => this.dbl(e));
    this.svg.addEventListener('wheel', e => this.wheel(e), { passive: false });
    this.root.addEventListener('keydown', e => this.key(e));
    const hour = $('.hour'), hv = $('.hv'), nowB = $('[data-now]');
    const showHour = () => { hv.textContent = this.sim.hour == null ? cap(t('now')) : `${String(Math.floor(this.sim.hour)).padStart(2, '0')}:${String(Math.round(this.sim.hour % 1 * 60)).padStart(2, '0')}`; nowB.hidden = this.sim.hour == null; };
    hour.addEventListener('input', () => { this.sim.hour = +hour.value; showHour(); this.twin && this.twin.setSim({ hour: this.sim.hour }); });
    nowB.addEventListener('click', () => { this.sim.hour = null; const d = new Date(); hour.value = d.getHours() + d.getMinutes() / 60; showHour(); this.twin && this.twin.setSim({ hour: null }); });
    $('.wx').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.sim.weather = b.dataset.wx === 'live' ? null : b.dataset.wx; this.twin && this.twin.setSim({ weather: this.sim.weather });
      this.shadowRoot.querySelectorAll('.wx button').forEach(x => x.classList.toggle('on', x === b)); });
    { const d = new Date(); hour.value = d.getHours() + d.getMinutes() / 60; } showHour();
    new ResizeObserver(() => { this.root.classList.toggle('wide', this.root.clientWidth >= 900); if (this.view) this.draw(); }).observe(this.root);
    new ResizeObserver(() => { if (this.view) this.draw(); }).observe($('.pv'));
    this.twin = new TwinScene($('.pt-stage'), { quality: 'normal', tilt: false, idleSway: false, focusOnTap: false, az: 35, pol: 55, maxPixels: 3e6,
      onPick: id => { if (id) this.select(id); },
      formatLabel: o => this.previewLabel(o) });
    if (this._scene) { this.fitView(); this.draw(); this.renderProps(); this.previewNow(); }
    this.syncBar(); this.twin.start();
  }
  disconnectedCallback() { if (this._overlay) this.toggleFull(); this.cover('dialog', false); if (this.twin) this.twin.stop(); }
  /** Tells the cards on the page that a configurator hides them, so they stop rendering (see card.js, _covered). */
  cover(kind, on) {
    const c = window.__ptCover || (window.__ptCover = { full: 0, dialog: 0 }), k = '_cov_' + kind;
    if (!!this[k] === on) return; this[k] = on; c[kind] = Math.max(0, c[kind] + (on ? 1 : -1));
    window.dispatchEvent(new CustomEvent('power-twin-cover'));
  }

  // --------------------------------------------------------------- tool bar
  act(a) {
    if (a === 'undo') this.step(-1); else if (a === 'redo') this.step(1);
    else if (a === 'snap') { this.snapOn = !this.snapOn; this.syncBar(); }
    else if (a === 'full') this.toggleFull();
    else if (a === 'fit') { this.fitView(); this.draw(); }
    else if (a === 'zoom_in' || a === 'zoom_out') { const v = this.view; this.zoomAt(v.x + v.w / 2, v.y + v.h / 2, a === 'zoom_in' ? 1 / 1.3 : 1.3); }
  }
  setMode(m) { this.mode = m; this.root.className = this.root.className.replace(/m-\w+/, 'm-' + m); if (this.twin) { if (m === 'plan') this.twin.stop(); else this.twin.start(); } this.syncBar(); }
  setArm(type) { this.arm = type; this.ghost = null; if (type && this.mode === '3d') this.setMode('split'); this.syncBar(); this.draw(); }
  syncBar() {
    if (!this.root) return;
    const q = s => this.shadowRoot.querySelector(s), t = this.t, full = !!this._overlay;
    q('[data-act=undo]').disabled = this.hi <= 0; q('[data-act=redo]').disabled = this.hi >= this.hist.length - 1;
    q('[data-act=snap]').classList.toggle('on', this.snapOn); q('.sv').textContent = `${this.num(.25)} m`;
    this.shadowRoot.querySelectorAll('.views button').forEach(b => b.classList.toggle('on', b.dataset.view === this.mode));
    this.shadowRoot.querySelectorAll('.pt').forEach(b => b.classList.toggle('on', b.dataset.add === this.arm));
    const fb = q('[data-act=full]'); fb.querySelector('span').textContent = full ? t('done') : t('fullscreen'); fb.title = full ? t('exit_full') : t('fullscreen');
    fb.querySelector('svg').outerHTML = svgIcon(full ? 'collapse' : 'expand');
    q('.plan').classList.toggle('armed', !!this.arm);
    q('.pfoot span').textContent = this.hint();
  }
  hint() {
    const t = this.t;
    if (this.arm) return this.arm === 'pv' ? t('hint_arm_pv') : t('hint_arm', t('t_' + this.arm));
    if (this.sel === 'lot') return t('hint_lot');
    const o = this.sel && this.obj(this.sel); if (!o) return t('hint_idle');
    if (POLY_TYPES.includes(o.type)) return t('hint_poly');
    if (o.type === 'pv' && o.mount !== 'ground') return t('hint_roofpv');
    if (o.type === 'tree') return t('hint_tree');
    return t(BOXES.includes(o.type) ? 'hint_box' : 'hint_pin');
  }
  key(e) {
    if (e.target.closest && e.target.closest('input, select, textarea, ha-entity-picker, ha-icon-picker')) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), o = this.sel && this.sel !== 'lot' ? this.obj(this.sel) : null;
    if (mod && k === 'z') { e.preventDefault(); this.step(e.shiftKey ? 1 : -1); }
    else if (mod && k === 'y') { e.preventDefault(); this.step(1); }
    else if (mod && k === 'd' && o) { e.preventDefault(); this.duplicate(o.id); }
    else if (e.key === 'Escape') { if (this.arm) this.setArm(null); else if (this.sel) this.select(null); else return; e.stopPropagation(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && o) { e.preventDefault(); this.remove(o.id); }
    else if (e.key.startsWith('Arrow') && o && !(o.type === 'pv' && o.mount !== 'ground')) {
      e.preventDefault();
      const st = (this.snapOn ? .25 : .05) * (e.shiftKey ? 4 : 1), dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dz = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
      if (o.points) o.points = o.points.map(([a, b]) => [+(a + dx).toFixed(2), +(b + dz).toFixed(2)]); else { o.x = +((o.x || 0) + dx).toFixed(2); o.z = +((o.z || 0) + dz).toFixed(2); }
      this.draw(); this.renderProps(); this.commit();
    }
  }

  // --------------------------------------------------------------- preview
  previewNow() {
    if (!this.twin || !this._scene) return;
    clearTimeout(this._pt);
    this.twin.setConfig(this._scene);
    const h = this._hass; if (h && h.config) this.twin.setLocation(h.config.latitude, h.config.longitude);
    this._vsig = null; this._previewValues(); this.twin.setSelected(this.sel === 'lot' ? null : this.sel);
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
    if (['tree', 'hedge', 'path', 'area'].includes(o.type) || o.label === false) return null;
    const t = this.t, h = this._hass, st = o.entity && h && h.states[o.entity];
    return { name: o.name || t('t_' + o.type), value: st ? fmtW(watts(st) || 0, this.uiLang) : '', color: this.sel === o.id ? '#38bdf8' : '#fff' };
  }

  // --------------------------------------------------------------- edits and history
  emit() {
    const s = clone(this._scene); this._lastJson = JSON.stringify(s);
    this.dispatchEvent(new CustomEvent('scene-changed', { detail: { scene: s }, bubbles: true, composed: true }));
  }
  commit() {
    const js = JSON.stringify(this._scene);
    if (this.hist[this.hi] !== js) { this.hist.length = this.hi + 1; this.hist.push(js); if (this.hist.length > 100) this.hist.shift(); this.hi = this.hist.length - 1; }
    this.emit(); this.preview(); this.syncBar();
  }
  step(d) {
    const i = this.hi + d; if (i < 0 || i >= this.hist.length) return;
    this.hi = i; this._scene = JSON.parse(this.hist[i]); this.sanitize();
    if (this.sel && this.sel !== 'lot' && !this.obj(this.sel)) this.sel = null;
    this.draw(); this.renderProps(); this.emit(); this.previewNow(); this.syncBar();
  }
  obj(id) { return this._scene.objects.find(o => o.id === id); }
  hostAt(x, z) {
    for (const raw of [...this._scene.objects].reverse()) {
      if (!BOXES.includes(raw.type)) continue;
      const h = normObject(raw), [lx, lz] = fromPlan(h, x, z);
      if (Math.abs(lx) <= h.w / 2 && Math.abs(lz) <= h.d / 2) return { h, lz };
    }
    return null;
  }
  place(type, x, z, keep) {
    const s = this._scene, o = makeObject(type, x, z, s.objects);
    if (type === 'house') o.name = this.t('t_house');
    if (type === 'pv') {
      const hit = this.hostAt(x, z);
      if (hit) { const h = hit.h; Object.assign(o, { mount: 'roof', on: h.id, face: h.roof === 'flat' ? 'top' : h.roof === 'shed' || hit.lz >= 0 ? 'front' : 'back', rows: 2, cols: 5 }); delete o.x; delete o.z; }
    }
    s.objects.push(o); this.ghost = null; if (!keep) this.arm = null;
    this.select(o.id); this.commit();
  }
  remove(id) { this._scene.objects = this._scene.objects.filter(o => o.id !== id && o.on !== id); this.sel = null; this.draw(); this.renderProps(); this.commit(); }
  duplicate(id) {
    const o = this.obj(id); if (!o) return; const c = clone(o); c.id = makeObject(o.type, 0, 0, this._scene.objects).id;
    if (c.points) c.points = c.points.map(([x, z]) => [x + 2, z + 2]); else if (c.x != null) { c.x += 2; c.z += 2; } else c.offset_u = (c.offset_u || 0) + 1.5;
    this._scene.objects.push(c); this.select(c.id); this.commit();
  }
  select(id) { this.sel = id; this.hover = null; this.draw(); this.renderProps(); this.syncBar(); if (this.twin) this.twin.setSelected(id === 'lot' ? null : id); }

  // --------------------------------------------------------------- plan view
  fitView() {
    const all = [...this._scene.lot];
    for (const o of this._scene.objects) { if (o.points) all.push(...o.points); else if (o.x != null) all.push([o.x, o.z]); }
    const b = bounds(all), m = Math.max(b.w, b.d) * .1 + 3;
    const rect = this.svg.getBoundingClientRect(), a = rect.width && rect.height ? rect.width / rect.height : 1.5;
    let w = b.w + m * 2, h = b.d + m * 2; if (w / h < a) w = h * a; else h = w / a;
    this.view = { x: b.cx - w / 2, y: b.cz - h / 2, w, h };
  }
  zoomAt(x, z, k) {
    const v = this.view, w = Math.min(600, Math.max(8, v.w * k)), kk = w / v.w;
    this.view = { x: x - (x - v.x) * kk, y: z - (z - v.y) * kk, w, h: v.h * kk }; this.draw();
  }
  toLocal(e) { const p = this.svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(this.svg.getScreenCTM().inverse()); return [q.x, q.y]; }
  corners(o, w, d) { return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => toPlan(o, a, b)); }
  draw() {
    if (!this.svg || !this.view) return;
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    { const a = rect.width / rect.height, cy = this.view.y + this.view.h / 2; this.view.h = this.view.w / a; this.view.y = cy - this.view.h / 2; }
    // u is the drawing unit for pins, handles and text: 1 % of the plan width, but never more than 8.5 px, so a large screen does not blow them up
    const v = this.view, s = this._scene, u = v.w / rect.width * Math.min(rect.width / 100, 8.5), sel = this.sel, parts = [], t = this.t;
    this.svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    // grid every 1 m and 5 m
    const g1 = [], g5 = [], x0 = Math.floor(v.x), x1 = Math.ceil(v.x + v.w), y0 = Math.floor(v.y), y1 = Math.ceil(v.y + v.h), fine = v.w < 130;
    for (let x = fine ? x0 : Math.ceil(x0 / 5) * 5; x <= x1; x += fine ? 1 : 5) (x % 5 ? g1 : g5).push(`M${x} ${y0}V${y1}`);
    for (let y = fine ? y0 : Math.ceil(y0 / 5) * 5; y <= y1; y += fine ? 1 : 5) (y % 5 ? g1 : g5).push(`M${x0} ${y}H${x1}`);
    parts.push(`<path d="${g1.join('')}" class="g1" stroke-width="${u * .07}"/><path d="${g5.join('')}" class="g5" stroke-width="${u * .12}"/>`);
    parts.push(`<polygon class="lotsh" points="${pts(s.lot)}" transform="translate(${u * .5} ${u * .7})"/>`);
    parts.push(`<polygon class="lot ${sel === 'lot' ? 'sel' : ''}" data-lot="1" points="${pts(s.lot)}" fill="${esc((s.ground && s.ground.color) || '#7fb26a')}" stroke-width="${u * (sel === 'lot' ? .45 : .3)}"/>`);
    const order = o => ({ area: 0, path: 1, hedge: 2 }[o.type] ?? (o.type === 'tree' ? 9 : PINS.includes(o.type) ? 7 : o.type === 'pv' ? 6 : 5));
    const objs = [...s.objects].sort((a, b) => order(a) - order(b)), top = [];
    for (const raw of objs) {
      const o = normObject(raw), isSel = sel === o.id, cls = `obj ${isSel ? 'sel' : ''} ${this.hover === o.id ? 'hov' : ''}`, id = `data-id="${esc(o.id)}"`, sw = u * (isSel ? .38 : .2);
      const name = esc(o.name || t('t_' + o.type));
      if (o.type === 'area' && o.points.length >= 3) parts.push(`<polygon class="${cls}" ${id} points="${pts(o.points)}" fill="${SURF[o.surface] || '#ccc'}" stroke-width="${sw}"/>`);
      else if ((o.type === 'path' || o.type === 'hedge') && o.points.length >= 2) {
        if (isSel || this.hover === o.id) parts.push(`<polyline class="halo" points="${pts(o.points)}" stroke-width="${o.width + u * .9}"/>`);
        parts.push(`<polyline class="${cls} line" ${id} points="${pts(o.points)}" style="stroke:${o.type === 'hedge' ? '#2f7a3e' : SURF[o.surface] || '#ccc'}" stroke-width="${o.width}"/>`);
      } else if (o.type === 'tree') {
        const r = 1.8 * o.size, c = o.kind === 'deciduous' ? ['#4f9d4a', '#6cb862'] : o.kind === 'blue' ? ['#5f7f93', '#7f9db0'] : ['#24663c', '#35804e'];
        parts.push(`<g class="${cls}" ${id}><circle cx="${o.x}" cy="${o.z}" r="${r}" fill="${c[0]}" stroke-width="${sw}"/><circle cx="${o.x - r * .18}" cy="${o.z - r * .2}" r="${r * .5}" fill="${c[1]}" stroke="none" opacity=".8"/></g>`);
      } else if (o.type === 'pv' && o.mount !== 'ground') {
        const poly = this.roofPv(o); if (poly) top.push(`<polygon class="${cls} pvr" ${id} points="${pts(poly)}" stroke-width="${sw}"/>`);
      } else {
        const [w, d] = footprint(o); if (!w) continue;
        const c = this.corners(o, w, d);
        if (PINS.includes(o.type)) {
          const r = u * 1.55, k = r * 1.15 / 24, show = isSel || this.hover === o.id;
          parts.push(`<polygon class="fp" points="${pts(c)}" fill="${FILL[o.type]}" stroke-width="${u * .12}"/>`);
          top.push(`<g class="${cls} pin" ${id}><circle class="pb" cx="${o.x}" cy="${o.z}" r="${r}" stroke-width="${u * (isSel ? .45 : .28)}" fill="${TCOL[o.type]}"/><path class="pi" d="${iconPath(TICON[o.type])}" transform="translate(${o.x - 12 * k} ${o.z - 12 * k}) scale(${k})"/></g>`);
          if (show) top.push(`<text x="${o.x}" y="${o.z + r + u * 1.6}" font-size="${u * 1.55}" class="lbl small">${name}</text>`);
        } else if (o.type === 'pv') {
          parts.push(`<polygon class="${cls} pvr" ${id} points="${pts(c)}" stroke-width="${sw}"/>`);
          if (isSel || this.hover === o.id) top.push(`<text x="${o.x}" y="${o.z + Math.max(w, d) / 2 + u * 2}" font-size="${u * 1.55}" class="lbl small">${name}</text>`);
        } else {
          parts.push(`<polygon class="${cls} bld" ${id} points="${pts(c)}" fill="${FILL[o.type] || '#ddd'}" stroke-width="${sw}"/>`);
          if (o.roof === 'gable' || (o.type !== 'carport' && o.roof === 'hip')) { const r = o.roof === 'hip' ? Math.max(0, (w - d) / 2) : w / 2; const [ax, az] = toPlan(o, -r, 0), [bx, bz] = toPlan(o, r, 0); parts.push(`<line x1="${ax}" y1="${az}" x2="${bx}" y2="${bz}" class="ridge" stroke-width="${u * .14}"/>`); }
          parts.push(`<polygon points="${pts([toPlan(o, -.8, d / 2), toPlan(o, .8, d / 2), toPlan(o, 0, d / 2 + 1)])}" class="front"/>`);
          top.push(`<text x="${o.x}" y="${o.z}" font-size="${u * 1.7}" class="lbl">${name}</text>`);
        }
      }
    }
    parts.push(...top);
    // ghost of the object about to be placed
    if (this.arm && this.ghost) {
      const [gx, gz] = this.ghost, type = this.arm, hit = type === 'pv' && this.hostAt(gx, gz);
      if (hit) parts.push(`<polygon class="drop" points="${pts(this.corners(hit.h, hit.h.w, hit.h.d))}" stroke-width="${u * .5}"/>`);
      else if (type === 'tree') parts.push(`<circle class="ghost" cx="${gx}" cy="${gz}" r="1.8" stroke-width="${u * .25}"/>`);
      else if (type === 'area') parts.push(`<rect class="ghost" x="${gx - 2}" y="${gz - 2}" width="4" height="4" stroke-width="${u * .25}"/>`);
      else if (type === 'path' || type === 'hedge') parts.push(`<line class="ghost" x1="${gx - 3}" y1="${gz}" x2="${gx + 3}" y2="${gz}" stroke-width="1" stroke-linecap="round" opacity=".5"/>`);
      else { const g = normObject({ ...makeObject(type, gx, gz, []), x: gx, z: gz }), [w, d] = footprint(g); parts.push(`<polygon class="ghost" points="${pts(this.corners(g, Math.max(w, .8), Math.max(d, .8)))}" stroke-width="${u * .25}"/>`); }
    }
    // handles and dimensions of the selection
    const hr = u * 1.1, dim = (x, y, txt) => parts.push(`<text class="dim" x="${x}" y="${y}" font-size="${u * 1.7}" stroke-width="${u * .5}">${esc(txt)}</text>`);
    if (sel === 'lot') {
      const b = bounds(s.lot);
      s.lot.forEach((p, i) => {
        const q = s.lot[(i + 1) % s.lot.length], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        let nx = -(q[1] - p[1]) / (len || 1), nz = (q[0] - p[0]) / (len || 1); if (nx * (mx - b.cx) + nz * (mz - b.cz) < 0) { nx = -nx; nz = -nz; }
        if (len > u * 9) dim(mx + nx * u * 3, mz + nz * u * 3, `${this.num(len, 1)} m`);
        parts.push(`<circle class="mid" data-h="lotmid" data-i="${i}" cx="${mx}" cy="${mz}" r="${hr * .75}"/>`);
      });
      s.lot.forEach((p, i) => parts.push(`<circle class="hd" data-h="lotpt" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="${hr}" stroke-width="${u * .3}"/>`));
    } else if (sel) {
      const o = normObject(this.obj(sel) || {});
      if (POLY_TYPES.includes(o.type)) {
        const P = o.points, closed = o.type === 'area';
        for (let i = 0; i < P.length - (closed ? 0 : 1); i++) { const p = P[i], q = P[(i + 1) % P.length]; parts.push(`<circle class="mid" data-h="mid" data-i="${i}" cx="${(p[0] + q[0]) / 2}" cy="${(p[1] + q[1]) / 2}" r="${hr * .75}"/>`); }
        P.forEach((p, i) => parts.push(`<circle class="hd" data-h="pt" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="${hr}" stroke-width="${u * .3}"/>`));
      } else if (o.type && !(o.type === 'pv' && o.mount !== 'ground')) {
        const [w, d] = footprint(o), pin = PINS.includes(o.type);
        if (o.type !== 'tree') { const off = pin ? u * 4.2 : d / 2 + Math.max(1.5, u * 3.6), [rx, rz] = toPlan(o, 0, -off), [bx, bz] = toPlan(o, 0, pin ? 0 : -d / 2); parts.push(`<line x1="${bx}" y1="${bz}" x2="${rx}" y2="${rz}" class="rl" stroke-width="${u * .18}"/><circle class="hd rot" data-h="rot" cx="${rx}" cy="${rz}" r="${hr}" stroke-width="${u * .3}"/>`); }
        if (BOXES.includes(o.type)) {
          const [sx, sz] = toPlan(o, w / 2, d / 2); parts.push(`<rect class="hd" data-h="size" x="${sx - hr}" y="${sz - hr}" width="${hr * 2}" height="${hr * 2}" rx="${hr * .3}" stroke-width="${u * .3}"/>`);
          const [wx, wz] = toPlan(o, 0, d / 2 + u * 3.4), [dx, dz] = toPlan(o, -w / 2 - u * 3.4, 0);
          dim(wx, wz, `${this.num(w)} m`); dim(dx, dz, `${this.num(d)} m`);
        }
        if (o.type === 'tree') parts.push(`<circle class="hd" data-h="tsize" cx="${o.x + 1.8 * o.size}" cy="${o.z}" r="${hr}" stroke-width="${u * .3}"/>`);
      }
    }
    this.svg.innerHTML = parts.join('');
    const q = c => this.shadowRoot.querySelector(c);
    q('.north').style.transform = `rotate(${-(s.north || 0)}deg)`;
    const mpp = v.w / rect.width, nice = [.5, 1, 2, 5, 10, 20, 50, 100].find(n => n / mpp >= 56) || 100;
    q('.scale i').style.width = `${nice / mpp}px`; q('.scale span').textContent = `${this.num(nice)} m`;
  }
  roofPv(o) {
    const host = this._scene.objects.find(x => x.id === o.on) || this._scene.objects.find(x => BOXES.includes(x.type));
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
  readout(txt) { const r = this.shadowRoot.querySelector('.readout'); r.hidden = !txt; r.textContent = txt || ''; }
  down(e) {
    if (e.button === 2) return;
    this.svg.focus({ preventScroll: true });
    const [x, z] = this.toLocal(e), tg = e.target, s = this._scene, hit = tg.closest('[data-id]');
    this.drag = { sx: e.clientX, sy: e.clientY, x, z, moved: false };
    if (this.arm) this.drag.kind = 'place';
    else if (tg.dataset.h) {
      const hh = tg.dataset.h, i = +tg.dataset.i;
      if (hh === 'lotmid') { s.lot.splice(i + 1, 0, [this.sn(x), this.sn(z)]); this.drag.kind = 'lotpt'; this.drag.i = i + 1; this.drag.moved = true; this.draw(); }
      else if (hh === 'mid') { const o = this.obj(this.sel); o.points.splice(i + 1, 0, [this.sn(x), this.sn(z)]); this.drag.kind = 'pt'; this.drag.i = i + 1; this.drag.moved = true; this.draw(); }
      else { this.drag.kind = hh; this.drag.i = i; }
    } else if (hit) {
      if (this.sel !== hit.dataset.id) this.select(hit.dataset.id);
      const o = this.obj(hit.dataset.id);
      this.drag.kind = o.type === 'pv' && o.mount !== 'ground' ? 'roofpv' : 'move';
      this.drag.orig = clone(o);
    } else { this.drag.kind = 'pan'; this.drag.view = { ...this.view }; this.drag.lot = !!tg.dataset.lot; }
    this.svg.setPointerCapture(e.pointerId);
  }
  move(e) {
    const d = this.drag;
    if (!d) { if (this.arm) { const [x, z] = this.toLocal(e); this.ghost = [this.sn(x, .5), this.sn(z, .5)]; this.draw(); }
      else { const h = e.target.closest('[data-id]'), id = h ? h.dataset.id : null; if (id !== this.hover) { this.hover = id; this.draw(); } }
      return; }
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
    d.moved = true;
    const s = this._scene;
    if (d.kind === 'place') { const [x, z] = this.toLocal(e); this.ghost = [this.sn(x, .5), this.sn(z, .5)]; this.draw(); return; }
    if (d.kind === 'pan') {
      const r = this.svg.getBoundingClientRect(), k = d.view.w / r.width;
      this.view = { ...d.view, x: d.view.x - (e.clientX - d.sx) * k, y: d.view.y - (e.clientY - d.sy) * k }; this.svg.classList.add('panning'); this.draw(); return;
    }
    const [x, z] = this.toLocal(e), o = this.sel && this.sel !== 'lot' ? this.obj(this.sel) : null, n = v => this.num(v);
    if (d.kind === 'lotpt') { s.lot[d.i] = [this.sn(x), this.sn(z)]; this.readout(`${n(s.lot[d.i][0])} · ${n(s.lot[d.i][1])} m`); }
    else if (d.kind === 'pt' && o) { o.points[d.i] = [this.sn(x), this.sn(z)]; this.readout(`${n(o.points[d.i][0])} · ${n(o.points[d.i][1])} m`); }
    else if (d.kind === 'move' && o) {
      const dx = this.sn(x - d.x), dz = this.sn(z - d.z);
      if (o.points) { o.points = d.orig.points.map(([a, b]) => [a + dx, b + dz]); this.readout(`Δ ${n(dx)} · ${n(dz)} m`); }
      else { o.x = +((d.orig.x || 0) + dx).toFixed(2); o.z = +((d.orig.z || 0) + dz).toFixed(2); this.readout(`X ${n(o.x)} · Z ${n(o.z)} m`); }
    } else if (d.kind === 'roofpv' && o) {
      const host = this._scene.objects.find(q => q.id === o.on) || this._scene.objects.find(q => BOXES.includes(q.type)); if (!host) return;
      const h = normObject(host), [ax, az] = fromPlan(h, d.x, d.z), [bx, bz] = fromPlan(h, x, z), no = normObject(o);
      const flat = h.roof === 'flat' || no.face === 'top', pitch = (flat ? (no.tilt ?? 12) : (h.pitch || 30)) * Math.PI / 180, sg = no.face === 'back' ? -1 : 1;
      const k = this.snapOn ? .1 : .02, r = q => Math.round(q / k) * k;
      setPath(o, 'offset_u', +r((d.orig.offset_u || 0) + bx - ax).toFixed(2) || ''); setPath(o, 'offset_v', +r((d.orig.offset_v || 0) - (bz - az) / (Math.cos(pitch) * sg)).toFixed(2) || '');
      this.readout(`↔ ${n(o.offset_u || 0)} · ↕ ${n(o.offset_v || 0)} m`);
    } else if (d.kind === 'rot' && o) {
      let r = Math.atan2(x - o.x, -(z - o.z)) * 180 / Math.PI; r = e.shiftKey ? Math.round(r) : Math.round(r / 5) * 5; o.rot = ((r % 360) + 360) % 360; this.readout(`${o.rot}°`);
    } else if (d.kind === 'size' && o) {
      const [lx, lz] = fromPlan(o, x, z), st = this.snapOn ? .5 : .1; o.w = Math.max(1, +this.sn(Math.abs(lx) * 2, st).toFixed(2)); o.d = Math.max(1, +this.sn(Math.abs(lz) * 2, st).toFixed(2)); this.readout(`${n(o.w)} × ${n(o.d)} m`);
    } else if (d.kind === 'tsize' && o) { o.size = Math.max(.3, Math.round(Math.hypot(x - o.x, z - o.z) / 1.8 * 10) / 10); this.readout(`× ${n(o.size)}`); }
    else return;
    this.draw();
  }
  up(e) {
    const d = this.drag; this.drag = null; if (!d) return;
    try { this.svg.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    this.svg.classList.remove('panning'); this.readout('');
    if (d.kind === 'place') { if (e.type === 'pointerup') { const [x, z] = this.toLocal(e); this.place(this.arm, x, z, e.shiftKey); } return; }
    if (!d.moved) { if (d.kind === 'pan') this.select(d.lot ? 'lot' : null); return; }
    if (d.kind !== 'pan') { this.renderProps(); this.commit(); }
  }
  dbl(e) {
    const tg = e.target, i = +tg.dataset.i;
    if (tg.dataset.h === 'lotpt' && this._scene.lot.length > 3) { this._scene.lot.splice(i, 1); this.draw(); this.commit(); }
    else if (tg.dataset.h === 'pt') { const o = this.obj(this.sel), min = o.type === 'area' ? 3 : 2; if (o.points.length > min) { o.points.splice(i, 1); this.draw(); this.commit(); } }
  }
  wheel(e) { e.preventDefault(); const [x, z] = this.toLocal(e); this.zoomAt(x, z, Math.exp(Math.sign(e.deltaY) * .12)); }

  // --------------------------------------------------------------- inspector
  section(box, id, title, count) {
    const d = document.createElement('details'); d.className = 'sec'; d.open = !this._closed.has(id);
    d.innerHTML = `<summary>${svgIcon('chev')}<span>${esc(title)}</span>${count != null ? `<em>${count}</em>` : ''}</summary><div class="sb"></div>`;
    d.addEventListener('toggle', () => { if (d.open) this._closed.delete(id); else this._closed.add(id); });
    box.appendChild(d); return d.querySelector('.sb');
  }
  renderProps() {
    const box = this.propsBox; if (!box || !this._scene) return;
    this._propsRendered = !!this._hass;
    const t = this.t, s = this._scene, keep = box.scrollTop;
    box.textContent = '';
    const head = document.createElement('div'); head.className = 'ph'; box.appendChild(head);
    if (!this.sel || this.sel === 'lot') {
      let area = 0; s.lot.forEach((p, i) => { const q = s.lot[(i + 1) % s.lot.length]; area += p[0] * q[1] - q[0] * p[1]; });
      head.innerHTML = `<i class="chip lg" style="--c:#16a34a">${svgIcon('lot')}</i><div class="pht"><b>${esc(t('lot'))}</b><small>${this.num(Math.abs(area) / 2, 0)} m² · ${esc(t('objs', s.objects.length))}</small></div>`;
      const lb = this.section(box, 'lot', t('border')), f = document.createElement('div'); lb.appendChild(f);
      renderFields(f, [
        { key: 'north', label: t('north'), type: 'number', step: 5, def: 0, half: true },
        { key: 'ground.color', label: t('ground_color'), type: 'color', def: '#4b9a4f', half: true },
      ], s, this._hass, (k, v) => { setPath(s, k, v); this.draw(); this.commit(); });
      const hint = document.createElement('p'); hint.className = 'note'; hint.textContent = t('north_hint'); lb.appendChild(hint);
      const row = document.createElement('div'); row.className = 'btns';
      row.innerHTML = `<button class="act ${this.sel === 'lot' ? 'on' : ''}" data-b="edit">${svgIcon('lot')}${esc(t('edit_border'))}</button><button class="act" data-b="rect">${esc(t('reset_lot'))} 40 × 30 m</button>`;
      row.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b === 'edit') this.select(this.sel === 'lot' ? null : 'lot'); else { s.lot = clone(DEF_LOT); this.fitView(); this.draw(); this.commit(); this.renderProps(); } };
      lb.appendChild(row);
      const ob = this.section(box, 'objs', t('objects'), s.objects.length), h = this._hass;
      if (!s.objects.length) ob.innerHTML = `<p class="note">${esc(t('empty_objs'))}</p>`;
      for (const [g, types] of GROUPS) {
        const list = s.objects.filter(o => types.includes(o.type)); if (!list.length) continue;
        ob.insertAdjacentHTML('beforeend', `<div class="gt">${esc(t(g))}</div>` + list.map(o => {
          const st = o.entity && h && h.states[o.entity], flow = FLOW_TYPES[o.type];
          const val = st ? fmtW(watts(st) || 0, this.uiLang) : flow && !o.entity ? `<span class="warn">${esc(t('no_sensor'))}</span>`
            : o.type === 'tree' ? esc(t('k_' + normObject(o).kind)) : o.type === 'path' || o.type === 'area' ? esc(t('s_' + normObject(o).surface)) : '';
          return `<button class="row" data-sel="${esc(o.id)}">${chip(o.type, 'sm')}<span class="rn">${esc(o.name || t('t_' + o.type))}</span><span class="rv">${val}</span>${svgIcon('chev')}</button>`;
        }).join(''));
      }
      ob.addEventListener('click', e => { const b = e.target.closest('[data-sel]'); if (b) this.select(b.dataset.sel); });
      ob.addEventListener('pointerover', e => { const b = e.target.closest('[data-sel]'), id = b ? b.dataset.sel : null; if (id !== this.hover) { this.hover = id; this.draw(); } });
      ob.addEventListener('pointerleave', () => { if (this.hover) { this.hover = null; this.draw(); } });
      box.scrollTop = keep;
      return;
    }
    const raw = this.obj(this.sel); if (!raw) return;
    const o = normObject(raw), title = () => esc(raw.name || t('t_' + o.type));
    head.innerHTML = `<button class="ib" data-back="1" title="${esc(t('back_list'))}" aria-label="${esc(t('back_list'))}">${svgIcon('back')}</button>${chip(o.type, 'lg')}<div class="pht"><b>${title()}</b><small>${esc(t('t_' + o.type))} · ${esc(o.id)}</small></div>
      <button class="ib" data-dup="1" title="${esc(t('duplicate'))}" aria-label="${esc(t('duplicate'))}">${svgIcon('copy')}</button><button class="ib danger" data-del="1" title="${esc(t('remove'))}" aria-label="${esc(t('remove'))}">${svgIcon('trash')}</button>`;
    head.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.del) this.remove(o.id); else if (b.dataset.dup) this.duplicate(o.id); else if (b.dataset.back) this.select(null); };
    if (this._fobj !== raw.id) { this._fobj = raw.id; this.fsel = null; this.fside = 'front'; }
    const sch = this.schema(o);
    // every object that can carry a value gets a switch for its label in the picture
    if (['house', 'building', 'carport', 'pv', 'battery', 'grid', 'heatpump', 'wallbox'].includes(o.type)) { const g = sch.find(x => x[0] === 'sec_general'); if (g && g[1]) g[1].push({ key: 'label', label: t('show_label'), type: 'bool', def: true }); }
    for (const [id, fields] of sch) {
      const f = document.createElement('div'); this.section(box, id, t(id)).appendChild(f);
      if (!fields) { this.facade(f, raw); continue; }
      renderFields(f, fields, raw, this._hass, (k, v, fd) => {
        setPath(raw, k, fd.type === 'bool' && v === !!fd.def ? '' : v);
        if (k === 'name') head.querySelector('.pht b').innerHTML = title();
        if (fd.rebuild) this.renderProps();
        this.draw(); this.commit();
      });
    }
    box.scrollTop = keep;
  }
  /** Facade drawing of one side of a building: windows and doors can be dragged, added, typed and sized. */
  facade(box, raw) {
    const t = this.t, r2 = v => Math.round(v * 100) / 100;
    const custom = () => Array.isArray(raw.openings);
    const list = () => (custom() ? raw.openings : (this._auto = this._auto && this._autoFor === JSON.stringify([raw.windows, raw.door, raw.door_type, raw.w, raw.d, raw.floors, raw.roof, raw.pitch]) ? this._auto
      : (this._autoFor = JSON.stringify([raw.windows, raw.door, raw.door_type, raw.w, raw.d, raw.floors, raw.roof, raw.pitch]), autoOpenings(normObject(raw)))));
    const own = () => { if (!custom()) { raw.openings = list(); this._auto = null; } return raw.openings; };
    const done = () => { this.commit(); };
    box.innerHTML = `<div class="f-seg fsides"></div><div class="fac"><svg></svg></div><div class="btns fb"></div><div class="ff"></div>`;
    const segEl = box.querySelector('.fsides'), svg = box.querySelector('svg'), btns = box.querySelector('.fb'), ff = box.querySelector('.ff');
    const size = () => facadeSize(normObject(raw), this.fside);
    const drawSvg = () => {
      const o = normObject(raw), { len, wall, gable } = size(), H = wall + gable, m = .45, L = list(), parts = [];
      svg.setAttribute('viewBox', `${-len / 2 - m} ${-H - m - (gable ? 0 : .3)} ${len + m * 2} ${H + m + (gable ? 0 : .3) + .55}`);
      svg.style.aspectRatio = `${len + m * 2} / ${H + m + (gable ? 0 : .3) + .55}`;
      parts.push(`<rect class="fgr" x="${-len / 2 - m}" y="0.3" width="${len + m * 2}" height=".25"/><rect class="fpl" x="${-len / 2 - .1}" y="0" width="${len + .2}" height=".3"/>`);
      parts.push(gable ? `<polygon class="fw" fill="${esc(o.wall_color)}" points="${-len / 2},0 ${len / 2},0 ${len / 2},${-wall} 0,${-H} ${-len / 2},${-wall}"/><polyline class="frf" style="stroke:${esc(o.roof_color)}" points="${-len / 2 - .3},${-wall + .15} 0,${-H - .12} ${len / 2 + .3},${-wall + .15}"/>`
        : `<rect class="fw" fill="${esc(o.wall_color)}" x="${-len / 2}" y="${-wall}" width="${len}" height="${wall}"/><rect fill="${esc(o.roof_color)}" x="${-len / 2 - .3}" y="${-wall - .3}" width="${len + .6}" height=".3" rx=".05"/>`);
      for (let f = 1; f < Math.max(1, o.floors); f++) parts.push(`<line class="ffl" x1="${-len / 2}" x2="${len / 2}" y1="${-f * FLOOR_H}" y2="${-f * FLOOR_H}"/>`);
      L.forEach((p, i) => {
        if (p.side !== this.fside) return;
        const x = p.u - p.w / 2, y = -(p.y || 0) - p.h, cls = `op ${p.kind === 'door' ? 'od ' + (Object.keys(OPENINGS.door).includes(p.type) ? p.type : 'door') : 'ow'} ${this.fsel === i ? 'sel' : ''}`;
        let g = p.type === 'round' ? `<circle cx="${p.u}" cy="${y + p.h / 2}" r="${Math.min(p.w, p.h) / 2}"/>` : `<rect x="${x}" y="${y}" width="${p.w}" height="${p.h}" rx=".04"/>`;
        if (p.type === 'double' || p.type === 'patio') g += `<line x1="${p.u}" x2="${p.u}" y1="${y}" y2="${y + p.h}"/>`;
        if (p.type === 'garage') for (let j = 1; j < 4; j++) g += `<line x1="${x}" x2="${x + p.w}" y1="${y + p.h * j / 4}" y2="${y + p.h * j / 4}"/>`;
        if (p.type === 'door') g += `<rect class="dg" x="${p.u - p.w * .25}" y="${y + p.h * .1}" width="${p.w * .5}" height="${p.h * .26}"/>`;
        parts.push(`<g class="${cls}" data-i="${i}">${g}</g>`);
      });
      svg.innerHTML = parts.join('');
    };
    const drawSeg = () => { segEl.innerHTML = SIDES.map(sd => `<button type="button" data-v="${sd}" class="${sd === this.fside ? 'on' : ''}"><span>${esc(cap(t(sd)))} · ${list().filter(p => p.side === sd).length}</span></button>`).join(''); };
    const num = (key, label, extra = {}) => ({ key, label: t(label), type: 'number', step: .05, quarter: true, ...extra });
    const drawFields = () => {
      const p = this.fsel != null ? list()[this.fsel] : null;
      btns.innerHTML = `<button class="act" data-b="window">${svgIcon('plus')}${esc(t('op_window'))}</button><button class="act" data-b="door">${svgIcon('plus')}${esc(t('op_door'))}</button>`
        + (p ? `<button class="act danger" data-b="del">${svgIcon('trash')}${esc(t('remove'))}</button>` : '') + (custom() ? `<button class="act" data-b="auto">${esc(t('op_auto'))}</button>` : '');
      ff.textContent = '';
      if (p && p.side === this.fside) {
        const f = document.createElement('div'); ff.appendChild(f);
        const round = p.type === 'round';
        renderFields(f, [
          { key: 'type', label: t('op_type'), type: 'seg', options: Object.keys(OPENINGS[p.kind]).map(k => [k, t('o_' + k), glyph('o_' + k)]), def: p.type },
          num('u', 'op_pos', round || p.kind === 'door' ? { third: true, quarter: false } : {}), ...(p.kind === 'door' ? [] : [num('y', 'op_sill', round ? { third: true, quarter: false } : {})]),
          ...(round ? [num('w', 'op_dia', { third: true, quarter: false, min: .3 })] : [num('w', 'w', p.kind === 'door' ? { third: true, quarter: false, min: .3 } : { min: .3 }), num('h', 'h', p.kind === 'door' ? { third: true, quarter: false, min: .3 } : { min: .3 })]),
        ], p, this._hass, (k, v) => {
          own();
          if (k === 'type') { const [w, h, y] = OPENINGS[p.kind][v]; Object.assign(p, { type: v, w, h, y }); if (p.kind === 'door') p.y = 0; drawFields(); }
          else { p[k] = typeof v === 'number' ? r2(v) : 0; if (round && k === 'w') p.h = p.w; }
          drawSvg(); done();
        });
      } else if (!custom()) {
        const f = document.createElement('div'); ff.appendChild(f);
        const sides = SIDES.map(k => [k, cap(t(k))]), o = normObject(raw);
        renderFields(f, [{ type: 'heading', label: t('windows') }, ...sides.map(([k, l]) => ({ key: 'windows.' + k, label: l, type: 'number', step: 1, min: 0, quarter: true, def: o.windows[k] })),
          { key: 'door', label: t('door'), type: 'select', options: [['none', cap(t('none'))], ...sides], half: true, def: o.door },
          { key: 'door_type', label: t('door_type'), type: 'seg', options: [['door', t('d_door')], ['garage', t('d_garage')]], half: true, def: o.door_type || 'door' }],
        raw, this._hass, (k, v) => { setPath(raw, k, v); this.fsel = null; drawSeg(); drawSvg(); done(); });
      }
      const note = document.createElement('p'); note.className = 'note'; note.textContent = t(custom() ? 'op_free' : 'op_note'); ff.appendChild(note);
    };
    const all = () => { drawSeg(); drawSvg(); drawFields(); };
    segEl.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.fside = b.dataset.v; this.fsel = null; all(); };
    btns.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.b;
      if (k === 'auto') { delete raw.openings; this.fsel = null; }
      else if (k === 'del') { own().splice(this.fsel, 1); this.fsel = null; }
      else {
        const L = own(), type = k === 'door' ? 'door' : 'single', [w, h, y] = OPENINGS[k][type], { len } = size();
        // first free spot on this facade, searched outwards from the middle
        const same = L.filter(p => p.side === this.fside), max = len / 2 - w / 2;
        const hit = u => same.some(q => Math.abs(q.u - u) < (q.w + w) / 2 + .15 && (q.y || 0) < y + h + .1 && y < (q.y || 0) + q.h + .1);
        let u = 0; for (let i = 1; hit(u) && i < 80; i++) { const c = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .25; if (Math.abs(c) <= max) u = r2(c); }
        if (hit(u)) u = 0;
        L.push({ side: this.fside, kind: k, type, u, y, w, h }); this.fsel = L.length - 1;
      }
      all(); done();
    };
    const loc = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; };
    let drag = null;
    svg.onpointerdown = e => {
      const g = e.target.closest('[data-i]'), i = g ? +g.dataset.i : null;
      if (i !== this.fsel) { this.fsel = i; drawSvg(); drawFields(); }
      if (i == null) return;
      const [x, y] = loc(e); drag = { x, y, o: { ...list()[i] }, moved: false, sx: e.clientX, sy: e.clientY }; svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove = e => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 3) return;
      drag.moved = true;
      const p = own()[this.fsel], [x, y] = loc(e), { len, wall, gable } = size(), st = this.snapOn ? .05 : .01, sn = v => r2(Math.round(v / st) * st);
      p.u = Math.max(-len / 2 + p.w / 2, Math.min(len / 2 - p.w / 2, sn(drag.o.u + x - drag.x)));
      if (p.kind !== 'door') p.y = Math.max(0, Math.min(wall + gable - p.h, sn((drag.o.y || 0) - (y - drag.y))));
      drawSvg();
    };
    svg.onpointerup = svg.onpointercancel = e => {
      const d = drag; drag = null; try { svg.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
      if (d && d.moved) { drawSeg(); drawFields(); done(); }
    };
    all();
  }
  /** Sections of the inspector per object type: [[sectionKey, fields], ...] */
  schema(o) {
    const t = this.t, n = (key, label, step = .5, extra = {}) => ({ key, label: t(label), type: 'number', step, third: true, def: o[key], ...extra });
    const pos = ['sec_pos', [n('x', 'x', .25), n('z', 'z', .25), n('rot', 'rot', 5)]];
    const name = { key: 'name', label: t('name'), type: 'text', placeholder: t('t_' + o.type) };
    const ent = (key, label, hint) => ({ key, label: t(label), type: 'entity', domains: ['sensor'], hint: hint ? t(hint) : undefined });
    const sides = [['front', cap(t('front'))], ['back', cap(t('back'))], ['left', cap(t('left'))], ['right', cap(t('right'))]];
    const roofs = ['gable', 'hip', 'shed', 'flat', 'pyramid'].map(r => [r, t('r_' + r), glyph('r_' + r)]);
    const col = (key, label, extra = {}) => ({ key, label: t(label), type: 'color', half: true, def: o[key], ...extra });
    const surf = list => list.map(k => [k, t('s_' + k), `<i style="background:${SURF[k]}"></i>`]);
    const hosts = this._scene.objects.filter(x => BOXES.includes(x.type)).map(x => [x.id, x.name || t('t_' + x.type)]);
    switch (o.type) {
      case 'house': case 'building': return [
        ['sec_general', [name, ...(o.type === 'house' ? [ent('entity', 'house_entity')] : [])]], pos,
        ['sec_size', [n('w', 'w'), n('d', 'd'), n('floors', 'floors', 1, { min: 1, max: 4 })]],
        ['sec_roof', [{ key: 'roof', label: t('roof'), type: 'seg', options: roofs, def: o.roof }, n('pitch', 'pitch', 1, { half: true, third: false }), n('overhang', 'overhang', .1, { half: true, third: false })]],
        ['sec_openings', null],
        ['sec_look', [col('wall_color', 'wall_color'), col('roof_color', 'roof_color')]]];
      case 'carport': return [['sec_general', [name]], pos, ['sec_size', [n('w', 'w'), n('d', 'd'), n('h', 'h', .1)]],
        ['sec_roof', [{ key: 'roof', label: t('roof'), type: 'seg', options: roofs.filter(([r]) => r !== 'hip' && r !== 'pyramid'), def: o.roof }, n('pitch', 'pitch', 1, { half: true, third: false })]],
        ['sec_look', [col('color', 'color'), col('roof_color', 'roof_color')]]];
      case 'pv': {
        const gen = ['sec_general', [name, { key: 'mount', label: t('mount'), type: 'seg', options: [['roof', t('m_roof')], ['ground', t('m_ground')]], rebuild: true, def: o.mount }]];
        const sens = ['sec_sensor', [ent('entity', 'power_entity')]], port = { key: 'portrait', label: t('portrait'), type: 'bool', def: true };
        if (o.mount === 'ground') return [gen, sens, pos, ['sec_modules', [n('rows', 'rows', 1, { min: 1 }), n('cols', 'cols', 1, { min: 1 }), n('stack', 'stack', 1, { min: 1, def: 2 }),
          n('tilt', 'tilt', 1), n('row_gap', 'row_gap', .1, { def: 2.2 }), n('height', 'mheight', .1), port]]];
        return [gen, sens, ['sec_roof', [{ key: 'on', label: t('on'), type: 'select', options: hosts, def: o.on }, { key: 'face', label: t('face'), type: 'seg', options: [sides[0], sides[1], ['top', cap(t('top'))]], def: o.face },
          n('offset_u', 'offset_u', .1, { half: true, third: false }), n('offset_v', 'offset_v', .1, { half: true, third: false })]],
          ['sec_modules', [n('rows', 'rows', 1, { min: 1 }), n('cols', 'cols', 1, { min: 1 }), n('tilt', 'tilt', 1), port]]];
      }
      case 'battery': return [['sec_general', [name]], ['sec_sensor', [ent('entity', 'power_entity', 'bat_hint'), ent('soc_entity', 'soc_entity'), { key: 'invert', label: t('invert'), type: 'bool' }]], pos];
      case 'grid': return [['sec_general', [name, { key: 'style', label: t('style'), type: 'seg', options: [['mast', t('s_mast')], ['box', t('s_box')]], def: o.style, rebuild: true, hint: o.style === 'box' ? t('box_hint') : '' }]],
        ['sec_sensor', [ent('entity', 'power_entity', 'grid_hint'), { key: 'invert', label: t('invert'), type: 'bool' }]], pos];
      case 'heatpump': return [['sec_general', [name]], ['sec_sensor', [ent('entity', 'power_entity')]], pos];
      case 'wallbox': return [['sec_general', [name]], ['sec_sensor', [ent('entity', 'power_entity')]], ['sec_look', [{ key: 'car', label: t('car'), type: 'bool', def: true }, col('car_color', 'car_color', { half: false })]], pos];
      case 'tree': return [['sec_look', [{ key: 'kind', label: t('kind'), type: 'seg', options: ['deciduous', 'conifer', 'blue', 'slim'].map(k => [k, t('k_' + k)]), def: o.kind }, n('size', 'size', .1, { min: .3 })]],
        ['sec_pos', [n('x', 'x', .25), n('z', 'z', .25)]]];
      case 'hedge': return [['sec_size', [n('height', 'h', .1, { half: true, third: false }), n('width', 'width', .1, { half: true, third: false })]]];
      case 'path': return [['sec_look', [{ key: 'surface', label: t('surface'), type: 'seg', wrap: true, options: surf(['gravel', 'paving', 'asphalt', 'sand']), def: o.surface }, n('width', 'width', .1, { half: true, third: false })]]];
      case 'area': return [['sec_look', [{ key: 'surface', label: t('surface'), type: 'seg', wrap: true, options: surf(['paving', 'gravel', 'asphalt', 'sand', 'deck', 'water', 'meadow']), def: o.surface }]]];
      default: return [['sec_general', [name]]];
    }
  }

  // --------------------------------------------------------------- full screen (the HA dialog is narrow)
  toggleFull() {
    // Home Assistant's dialog sits in the browser's top layer, so the editor stays where it is and joins that layer as a popover
    const on = !this._overlay;
    this._overlay = on; this.classList.toggle('full', on); this.cover('full', on);
    try {
      if (on) { this.setAttribute('popover', 'manual'); this.showPopover && this.showPopover(); }
      else { if (this.matches(':popover-open')) this.hidePopover(); this.removeAttribute('popover'); }
    } catch (e) { /* no popover support: fixed positioning alone */ }
    this.syncBar();
    requestAnimationFrame(() => { this.root.classList.toggle('wide', this.root.clientWidth >= 900); this.fitView(); this.draw(); if (this.twin && this.mode !== 'plan') this.twin.start(); });
  }
}

const CSS = `
:host { display: block; --ac: var(--primary-color, #0284c7); --bg: var(--card-background-color, #fff); --bd: var(--divider-color, #dde2ea);
  --tx: var(--primary-text-color, #17202e); --tx2: var(--secondary-text-color, #64708a); --soft: color-mix(in srgb, var(--tx) 6%, transparent); --acs: color-mix(in srgb, var(--ac) 13%, transparent);
  --sh: 0 1px 2px rgba(15, 23, 42, .06), 0 4px 14px rgba(15, 23, 42, .06);
  color: var(--tx); font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, 'Segoe UI', sans-serif); font-size: 13px; --pt-font: inherit; }
:host(.full) { position: fixed; inset: 0; z-index: 9999; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; border: 0; padding: 12px; box-sizing: border-box; overflow: hidden;
  background: var(--primary-background-color, #eef1f5); color: var(--tx); }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; }
.ico { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.se { display: flex; flex-direction: column; gap: 10px; outline: none; }
:host(.full) .se { height: 100%; overflow: auto; }
.bar, .pal, .plan, .props { background: var(--bg); border: 1px solid var(--bd); border-radius: 14px; box-shadow: var(--sh); }

/* tool bar */
.bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; padding: 5px; }
.bg { display: flex; align-items: center; gap: 2px; } .bar > .primary { justify-self: end; }
.sep { width: 1px; height: 20px; background: var(--bd); margin: 0 5px; }
.tb { height: 34px; min-width: 34px; padding: 0 8px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 9px; background: transparent; cursor: pointer; font-size: 12.5px; transition: background .15s, color .15s, opacity .15s; }
.tb:hover { background: var(--soft); } .tb:disabled { opacity: .3; cursor: default; background: transparent; }
.tb:focus-visible, .pt:focus-visible, .row:focus-visible, .ib:focus-visible, .act:focus-visible, .seg button:focus-visible { outline: 2px solid var(--ac); outline-offset: 1px; }
.tb.tg { color: var(--tx2); } .tb.tg.on { color: var(--ac); background: var(--acs); } .tb.tg:not(.on) .sv { text-decoration: line-through; }
.tb.primary { background: var(--ac); color: #fff; padding: 0 13px; font-weight: 600; } .tb.primary:hover { filter: brightness(1.08); }
.seg { display: inline-flex; gap: 2px; padding: 3px; border-radius: 11px; background: var(--soft); }
.seg button { height: 28px; padding: 0 11px; display: inline-flex; align-items: center; gap: 6px; border: 0; border-radius: 8px; background: transparent; color: var(--tx2); cursor: pointer; font-size: 12.5px; transition: background .15s, color .15s; }
.seg button:hover { color: var(--tx); } .seg button.on { background: var(--bg); color: var(--ac); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,.16); }
.se:not(.wide) .views span, .se:not(.wide) .sv { display: none; } .se:not(.wide) .seg button { padding: 0 10px; }

/* palette */
.pal { display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 9px 10px; }
.pg { display: flex; flex-direction: column; gap: 5px; flex: none; }
.pgt { font-size: 10px; font-weight: 600; letter-spacing: .07em; text-transform: uppercase; color: var(--tx2); padding-left: 3px; }
.pgi { display: flex; gap: 2px; }
.pt { width: 68px; padding: 6px 2px 5px; display: flex; flex-direction: column; align-items: center; gap: 4px; border: 1px solid transparent; border-radius: 11px; background: transparent; cursor: pointer; font-size: 11px; line-height: 1.15; text-align: center; transition: background .15s, border-color .15s, transform .15s; }
.pt span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pt:hover { background: var(--soft); } .pt:hover .chip { transform: translateY(-1px) scale(1.06); }
.pt.on { background: var(--acs); border-color: var(--ac); color: var(--ac); font-weight: 600; }
.chip { width: 32px; height: 32px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; flex: none; background: color-mix(in srgb, var(--c) 15%, transparent); color: var(--c); transition: transform .15s; }
.chip .ico { width: 19px; height: 19px; } .chip.sm { width: 26px; height: 26px; border-radius: 8px; } .chip.sm .ico { width: 15px; height: 15px; } .chip.lg { width: 38px; height: 38px; border-radius: 12px; } .chip.lg .ico { width: 22px; height: 22px; }

/* plan */
.stage { display: contents; }
.plan { order: 3; height: 420px; display: flex; flex-direction: column; overflow: hidden; }
.pv { position: relative; flex: 1; min-height: 0; background: color-mix(in srgb, var(--tx) 5%, var(--bg)); color: var(--tx); }
.pv > svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; outline: none; cursor: default; }
.pv > svg.panning { cursor: grabbing; } .plan.armed .pv > svg, .plan.armed .obj, .plan.armed .lot { cursor: crosshair; }
.pfoot { display: flex; align-items: flex-start; gap: 7px; padding: 7px 11px; min-height: 32px; font-size: 11.5px; line-height: 1.4; color: var(--tx2); border-top: 1px solid var(--bd); }
.pfoot .ico { width: 15px; height: 15px; margin-top: 1px; color: var(--ac); } .plan.armed .pfoot { background: var(--acs); color: var(--tx); }
.north { position: absolute; right: 10px; top: 10px; width: 40px; height: 40px; border-radius: 50%; background: var(--bg); box-shadow: var(--sh); pointer-events: none; transition: transform .3s; }
.north svg { position: absolute; inset: 0; } .north b { position: absolute; left: 0; right: 0; top: 14px; text-align: center; font: 700 10px/1 sans-serif; color: #fff; mix-blend-mode: normal; text-shadow: 0 0 2px rgba(0,0,0,.5); }
.readout { position: absolute; left: 10px; top: 10px; padding: 5px 10px; border-radius: 9px; background: rgba(15, 23, 42, .88); color: #fff; font: 600 12px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; pointer-events: none; }
.scale { position: absolute; left: 12px; bottom: 10px; display: flex; flex-direction: column; gap: 3px; font-size: 10.5px; color: var(--tx2); pointer-events: none; }
.scale i { height: 5px; border: 1.5px solid var(--tx2); border-top: 0; display: block; }
.zoom { position: absolute; right: 10px; bottom: 10px; display: flex; padding: 2px; border-radius: 11px; background: var(--bg); box-shadow: var(--sh); border: 1px solid var(--bd); }
.zoom .tb { height: 30px; min-width: 30px; padding: 0; }
.g1 { stroke: currentColor; opacity: .06; fill: none; } .g5 { stroke: currentColor; opacity: .13; fill: none; }
.lotsh { fill: rgba(15, 23, 42, .16); stroke: none; pointer-events: none; }
.lot { stroke: #3d6b33; stroke-linejoin: round; fill-opacity: .92; } .lot.sel { stroke: var(--ac); stroke-dasharray: 1.2 .8; }
.obj { stroke: rgba(15, 23, 42, .5); stroke-linejoin: round; cursor: move; transition: stroke .12s; }
.obj circle { stroke: inherit; } g.obj { stroke: rgba(15, 23, 42, .4); }
.obj.line { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.halo { fill: none; stroke: var(--ac); opacity: .45; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
.obj:hover, .obj.hov, g.obj:hover, g.obj.hov { stroke: var(--ac); } .obj.line:hover { filter: brightness(1.08); }
.obj.sel, g.obj.sel { stroke: var(--ac); } .obj.bld.sel, .obj.pvr.sel { filter: drop-shadow(0 0 .6px var(--ac)); }
.pvr { fill: #1d2a44; fill-opacity: .9; stroke: #7aa2ff; } .fp { stroke: rgba(15, 23, 42, .3); pointer-events: none; }
.pin .pb { stroke: #fff; } .pin.sel .pb, .pin:hover .pb, .pin.hov .pb { stroke: var(--ac); } .pin { filter: drop-shadow(0 .25px .5px rgba(15, 23, 42, .45)); }
.pi { fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
.ridge { stroke: rgba(15, 23, 42, .32); pointer-events: none; } .front { fill: var(--ac); opacity: .75; pointer-events: none; }
.lbl { text-anchor: middle; dominant-baseline: middle; fill: #1f2937; font-family: system-ui, sans-serif; font-weight: 600; pointer-events: none; paint-order: stroke; stroke: rgba(255,255,255,.75); stroke-width: .35; stroke-linejoin: round; }
.lbl.small { font-weight: 500; fill: #263241; }
.dim { text-anchor: middle; dominant-baseline: middle; fill: var(--ac); font-family: system-ui, sans-serif; font-weight: 700; pointer-events: none; paint-order: stroke; stroke: #fff; stroke-linejoin: round; }
.hd { fill: #fff; stroke: var(--ac); cursor: pointer; } .hd:hover { fill: var(--ac); } .hd.rot { cursor: grab; } .mid { fill: var(--ac); opacity: .5; cursor: copy; } .mid:hover { opacity: 1; }
.rl { stroke: var(--ac); pointer-events: none; }
.ghost { fill: var(--ac); fill-opacity: .18; stroke: var(--ac); stroke-dasharray: .8 .5; pointer-events: none; } line.ghost { stroke-dasharray: none; }
.drop { fill: var(--ac); fill-opacity: .22; stroke: var(--ac); pointer-events: none; }

/* 3D preview */
.prev { order: 5; position: relative; height: 320px; border-radius: 14px; overflow: hidden; background: #0b1020; box-shadow: var(--sh); }
.prev .pt-stage { position: absolute; inset: 0; }
.m-plan .prev, .m-3d .plan { display: none; } .m-3d .prev { height: 460px; }
${SCENE_CSS}
.ptag { position: absolute; left: 10px; top: 10px; display: flex; align-items: center; gap: 6px; padding: 5px 10px 5px 8px; border-radius: 9px; font-size: 11.5px; font-weight: 600; color: #fff; background: rgba(10, 14, 26, .5); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); pointer-events: none; }
.ptag .ico { width: 14px; height: 14px; }
.sim { position: absolute; left: 10px; right: 10px; bottom: 10px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: space-between; font-size: 12px; color: #fff; pointer-events: none; }
.sim > * { pointer-events: auto; background: rgba(10, 14, 26, .55); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,.12); border-radius: 11px; }
.time { display: flex; align-items: center; gap: 8px; padding: 0 6px 0 10px; height: 34px; flex: 1 1 220px; max-width: 360px; }
.time .ico { color: #fbbf24; } .time input { flex: 1; min-width: 60px; accent-color: #fbbf24; } .time b { font: 600 12px ui-monospace, monospace; min-width: 38px; text-align: right; }
.time button { border: 0; border-radius: 7px; height: 24px; padding: 0 8px; background: rgba(255,255,255,.16); color: #fff; cursor: pointer; font-size: 11.5px; } .time button:hover { background: rgba(255,255,255,.28); }
.wx { display: flex; gap: 2px; padding: 3px; flex-wrap: wrap; }
.wx button { border: 0; height: 26px; padding: 0 9px; border-radius: 8px; background: transparent; color: rgba(255,255,255,.75); cursor: pointer; font-size: 11.5px; }
.wx button:hover { color: #fff; background: rgba(255,255,255,.12); } .wx button.on { background: #fff; color: #0b1020; font-weight: 600; }

/* inspector */
.props { order: 4; overflow: hidden; }
.ph { display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 14px; position: sticky; top: 0; z-index: 2; background: var(--bg); border-bottom: 1px solid var(--bd); }
.pht { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; } .pht b { font-size: 15px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pht small { font-size: 11.5px; color: var(--tx2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ib { width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: 0; background: transparent; cursor: pointer; border-radius: 9px; flex: none; color: var(--tx2); transition: background .15s, color .15s; }
.ib:hover { background: var(--soft); color: var(--tx); } .ib.danger:hover { background: color-mix(in srgb, #ef4444 14%, transparent); color: #dc2626; } .ib[data-back] { margin: 0 -4px 0 -6px; }
.sec + .sec { border-top: 1px solid var(--bd); }
.sec summary { list-style: none; display: flex; align-items: center; gap: 6px; padding: 11px 14px; cursor: pointer; font-size: 11px; font-weight: 650; letter-spacing: .07em; text-transform: uppercase; color: var(--tx2); user-select: none; }
.sec summary::-webkit-details-marker { display: none; } .sec summary:hover { color: var(--tx); }
.sec summary .ico { width: 13px; height: 13px; transition: transform .15s; } .sec[open] summary .ico { transform: rotate(90deg); }
.sec summary em { font-style: normal; margin-left: auto; padding: 1px 7px; border-radius: 9px; background: var(--soft); font-size: 11px; letter-spacing: 0; }
.sb { padding: 0 14px 14px; }
.note { margin: 8px 0 0; font-size: 11.5px; line-height: 1.4; color: var(--tx2); }
.btns { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.act { height: 32px; padding: 0 11px; display: inline-flex; align-items: center; gap: 6px; border-radius: 9px; border: 1px solid var(--bd); background: var(--bg); cursor: pointer; font-size: 12.5px; transition: border-color .15s, background .15s; }
.act:hover { border-color: var(--ac); } .act.on { background: var(--acs); border-color: var(--ac); color: var(--ac); font-weight: 600; } .act .ico { width: 15px; height: 15px; }
.fsides { margin-bottom: 8px; } .fsides button { flex-direction: row; }
.fac { border: 1px solid var(--bd); border-radius: 11px; overflow: hidden; background: linear-gradient(#dbeafe, #f1f5f9 70%); }
.fac svg { display: block; width: 100%; max-height: 240px; touch-action: none; }
.fgr { fill: #7fb26a; } .fpl { fill: #8a8782; } .fw { stroke: rgba(15, 23, 42, .35); stroke-width: .04; } .frf { fill: none; stroke-width: .3; stroke-linejoin: round; stroke-linecap: round; }
.ffl { stroke: rgba(15, 23, 42, .22); stroke-width: .03; stroke-dasharray: .2 .15; }
.op { cursor: move; stroke: #334155; stroke-width: .05; } .op.ow { fill: #a9cdee; } .op.od { fill: #5d6b78; } .op.od.patio { fill: #a9cdee; } .op.od.garage { fill: #cfd4da; }
.op line { stroke-width: .04; } .op .dg { fill: #a9cdee; stroke-width: .03; }
.op:hover { stroke: var(--ac); } .op.sel { stroke: var(--ac); stroke-width: .09; filter: drop-shadow(0 0 .08px var(--ac)); }
.act.danger:hover { border-color: #dc2626; color: #dc2626; } .ff { margin-top: 10px; }
.gt { font-size: 10.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tx2); margin: 10px 0 3px 2px; } .gt:first-child { margin-top: 0; }
.row { width: 100%; display: flex; align-items: center; gap: 10px; padding: 5px 6px; border: 0; border-radius: 10px; background: transparent; cursor: pointer; text-align: left; font-size: 13px; transition: background .12s; }
.row:hover { background: var(--soft); } .row > .ico { width: 13px; height: 13px; color: var(--tx2); opacity: 0; transition: opacity .12s; } .row:hover > .ico { opacity: 1; }
.rn { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rv { font-size: 12px; color: var(--tx2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.warn { color: #d97706; }

/* wide layout: palette left, plan and preview in the middle, inspector right */
.se.wide { display: grid; grid-template-columns: 158px minmax(0, 1fr) 364px; grid-template-rows: auto minmax(0, 1fr); height: 780px; }
:host(.full) .se.wide { height: 100%; overflow: visible; }
.wide .bar { grid-column: 1 / 4; }
.wide .pal { flex-direction: column; gap: 12px; overflow: hidden auto; padding: 12px 8px; }
.wide .pg + .pg { border-top: 1px solid var(--bd); padding-top: 12px; }
.wide .pgi { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; } .wide .pt { width: auto; padding: 8px 2px 7px; }
.wide .stage { display: flex; flex-direction: column; gap: 10px; min-width: 0; min-height: 0; }
.wide .plan { height: auto; flex: 1.2 1 0; min-height: 0; } .wide .prev, .wide.m-3d .prev { height: auto; flex: 1 1 0; min-height: 0; }
.wide .props { overflow: hidden auto; scrollbar-width: thin; }
`;
if (!customElements.get('pt-scene-editor')) customElements.define('pt-scene-editor', PtSceneEditor);
