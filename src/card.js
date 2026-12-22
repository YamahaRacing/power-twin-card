// <power-twin-card>: full-height card with the live 3D twin, an energy rail, a bottom menu and panels for rooms and energy.
import { TwinScene } from './scene/twin-scene.js';
import { normScene, balance, FLOW_TYPES } from './scene/model.js';
import { FLOW_COLORS } from './scene/builder.js';
import { CARD_CSS } from './styles.js';
import { lang, tr, fmtW } from './i18n.js';
import { svgIcon, anyIcon, escapeHtml as esc } from './icons.js';
import { handleAction, fireEvent } from './actions.js';
import { sampleScene, guessEntities } from './sample.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
const list = v => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map(s => String(s).trim()).filter(Boolean);
const num = s => { const v = parseFloat(s && s.state); return isFinite(v) ? v : null; };

/** Power in watts from a state (kW/MW are converted). */
export function watts(st) {
  const v = num(st); if (v == null) return null;
  const u = String(st.attributes?.unit_of_measurement || 'W').trim();
  return u === 'kW' ? v * 1000 : u === 'MW' ? v * 1e6 : v;
}

export class PowerTwinCard extends HTMLElement {
  static getConfigElement() { return document.createElement('power-twin-card-editor'); }
  static getStubConfig(hass) {
    const g = guessEntities(hass), de = lang({}, hass) === 'de';
    return { title: de ? 'Zuhause' : 'Home', ...(g.weather ? { weather: g.weather } : {}), scene: sampleScene({ de, pv: g.pv, grid: g.grid, bat: g.bat, soc: g.soc }), rooms: [], menu: [{ type: 'rooms' }, { type: 'energy' }] };
  }

  constructor() { super(); this.attachShadow({ mode: 'open' }); this._open = null; this._room = null; }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    const prevScene = this._config && JSON.stringify(this._config.scene);
    this._config = { ...config };
    if (!this._built) this._build();
    this.style.setProperty('--pt-height', config.height || '');
    if (this._twin && prevScene !== JSON.stringify(config.scene)) this._twin.setConfig(config.scene || {});
    this._renderMenu(); this._update(true);
  }
  set hass(h) {
    const first = !this._hass; this._hass = h;
    if (!this._built) return;
    if (first && this._twin) this._twin.setLocation(h.config?.latitude, h.config?.longitude);
    this._update();
  }
  get hass() { return this._hass; }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: 'full', rows: 8, min_rows: 6 }; }
  connectedCallback() { if (this._twin) this._twin.start(); this._tick = setInterval(() => this._clock(), 10000); this._clock(); }
  disconnectedCallback() { if (this._twin) this._twin.stop(); clearInterval(this._tick); }

  get _l() { return lang(this._config, this._hass); }
  get _t() { return tr(this._l); }

  _build() {
    this._built = true;
    const r = this.shadowRoot;
    r.innerHTML = `<style>${CARD_CSS}</style><ha-card>
      <div class="pt-stage"></div>
      <div class="top"><div class="brand glass"><h1></h1><div class="sub"></div></div><div class="clock glass"><div class="t"></div><div class="w"></div></div></div>
      <div class="sheet glass"><div class="hd"><h2></h2><button class="x" aria-label="close">${svgIcon('close')}</button></div><div class="bd"></div></div>
      <div class="rail glass"></div>
      <div class="menu glass"></div>
    </ha-card>`;
    this.$ = s => r.querySelector(s);
    const stage = this.$('.pt-stage');
    this._twin = new TwinScene(stage, {
      quality: this._config.quality,
      formatLabel: (o, v, bal) => this._label(o, v, bal),
      onLabel: id => { const o = this._obj(id); if (o && o.entity) fireEvent(this, 'hass-more-info', { entityId: o.entity }); },
    });
    this._twin.setConfig(this._config.scene || {});
    if (this._hass) this._twin.setLocation(this._hass.config?.latitude, this._hass.config?.longitude);
    if (this.isConnected) this._twin.start();
    this.$('.sheet .x').addEventListener('click', () => this._openPanel(null));
    this.$('.rail').addEventListener('click', e => { const row = e.target.closest('.row'); if (row) this._openPanel('energy'); });
    this.$('.menu').addEventListener('click', e => this._menuClick(e));
    this.$('.sheet .bd').addEventListener('click', e => this._sheetClick(e));
    this.$('.sheet .bd').addEventListener('change', e => this._sheetChange(e));
    // pause rendering while the card is off screen
    this._io = new IntersectionObserver(es => { for (const e of es) e.isIntersecting && this.isConnected ? this._twin.start() : this._twin.stop(); });
    this._io.observe(this);
  }

  _scene() { return normScene(this._config.scene); }
  _obj(id) { return this._scene().objects.find(o => o.id === id); }

  // --------------------------------------------------------------- values
  _values() {
    const h = this._hass, out = {}; if (!h) return out;
    for (const o of this._scene().objects) {
      if (!o.entity && !o.soc_entity) continue;
      const st = o.entity && h.states[o.entity];
      let p = st ? watts(st) : null;
      if (p != null && o.invert) p = -p;
      const v = { power: p };
      if (o.soc_entity) v.soc = num(h.states[o.soc_entity]);
      out[o.id] = v;
    }
    return out;
  }
  _update(force) {
    if (!this._built || !this._hass) { this._head(); return; }
    const vals = this._values(), sig = JSON.stringify(vals);
    if (force || sig !== this._sig) { this._sig = sig; this._vals = vals; this._twin.setValues(vals); }
    const w = this._config.weather && this._hass.states[this._config.weather];
    const wsig = w ? w.state + w.attributes.cloud_coverage + w.attributes.wind_speed : '';
    if (force || wsig !== this._wsig) { this._wsig = wsig; this._twin.setWeather(w ? { state: w.state, cloud: w.attributes.cloud_coverage, wind: w.attributes.wind_speed } : { state: 'sunny' }); }
    this._head(); this._rail();
    if (this._open) this._renderSheet();
  }
  _label(o, v, bal) {
    const t = this._t, l = this._l, name = o.name || t(o.type === 'house' ? 'home' : o.type);
    const color = hex(FLOW_COLORS[o.type] || 0xe2e8f0);
    if (o.type === 'house') {
      if (!bal || (!bal.pv && !bal.hasGrid && !bal.hasBat && !(v && v.power != null))) return null;
      const self = bal.home > 5 ? Math.round((1 - Math.min(bal.home, Math.max(0, bal.grid)) / bal.home) * 100) : null;
      return { name, value: fmtW(bal.home, l), sub: self != null ? `${self} % ${t('self')}` : '', color: '#e2e8f0' };
    }
    if (!v || (v.power == null && v.soc == null)) return o.entity ? { name, value: '–', off: true, color } : null;
    const p = v.power || 0;
    if (o.type === 'battery') return { name, value: v.soc != null ? `${Math.round(v.soc)} %` : fmtW(p, l), sub: p < -5 ? `${t('charging')} ${fmtW(p, l)}` : p > 5 ? `${t('discharging')} ${fmtW(p, l)}` : t('idle'), color };
    if (o.type === 'grid') return { name, value: fmtW(p, l), sub: p > 5 ? t('import') : p < -5 ? t('export') : '', off: Math.abs(p) < 5, color };
    return { name, value: fmtW(p, l), off: Math.abs(p) < 5, color };
  }

  // --------------------------------------------------------------- header, clock, rail
  _head() {
    if (!this.$) return;
    const c = this._config, t = this._t;
    this.$('.brand h1').textContent = c.title ?? 'Power Twin';
    const d = new Date(), l = this._l === 'de' ? 'de-DE' : 'en-US';
    this.$('.brand .sub').textContent = d.toLocaleDateString(l, { weekday: 'long', day: 'numeric', month: 'long' });
    this._clock();
    const w = this._hass && c.weather && this._hass.states[c.weather];
    this.$('.clock .w').textContent = w ? `${w.attributes.temperature ?? ''}${w.attributes.temperature_unit || '°'}  ${this._hass.formatEntityState ? this._hass.formatEntityState(w) : w.state}` : '';
    this.$('.brand').hidden = c.title === '';
    if (!(c.scene && c.scene.objects && c.scene.objects.length) && !this.$('.hint')) {
      const hEl = document.createElement('div'); hEl.className = 'hint glass'; hEl.textContent = t('configure'); this.$('ha-card').appendChild(hEl);
    } else if (c.scene && c.scene.objects && c.scene.objects.length && this.$('.hint')) this.$('.hint').remove();
  }
  _clock() { if (!this.$) return; const d = new Date(); this.$('.clock .t').textContent = d.toLocaleTimeString(this._l === 'de' ? 'de-DE' : 'en-US', { hour: '2-digit', minute: '2-digit' }); }
  _rail() {
    const objs = this._scene().objects, bal = balance(objs, this._vals || {}), t = this._t, l = this._l, rail = this.$('.rail');
    const hasPv = objs.some(o => o.type === 'pv' && o.entity);
    if (!hasPv && !bal.hasGrid && !bal.hasBat) { rail.hidden = true; return; }
    rail.hidden = false;
    const fromGrid = Math.min(bal.home, Math.max(0, bal.grid)), fromBat = Math.min(bal.home - fromGrid, Math.max(0, bal.bat)), fromPv = Math.max(0, bal.home - fromGrid - fromBat);
    const row = (k, ic, c, val, sub, on) => `<div class="row ${on ? 'on' : ''}" data-k="${k}" style="--c:${c}"><div class="ic">${svgIcon(ic)}</div><div class="tx"><b>${esc(val)}</b><span>${esc(sub)}</span></div></div>`;
    const self = bal.home > 5 ? Math.round((1 - fromGrid / bal.home) * 100) : null;
    let h = row('home', 'home', 'var(--home)', fmtW(bal.home, l), self != null ? `${t('home')} · ${self} % ${t('self')}` : t('home'), bal.home > 5);
    h += `<div class="share"><i style="background:var(--grid);flex-grow:${fromGrid}"></i><i style="background:var(--pv);flex-grow:${fromPv}"></i><i style="background:var(--bat);flex-grow:${fromBat}"></i></div>`;
    if (hasPv) h += row('pv', 'sun', 'var(--pv)', fmtW(bal.pv, l), t('pv'), bal.pv > 5);
    if (bal.hasGrid) h += row('grid', 'grid', 'var(--grid)', fmtW(bal.grid, l), `${t('grid')} · ${bal.grid > 5 ? t('import') : bal.grid < -5 ? t('export') : t('idle')}`, Math.abs(bal.grid) > 5);
    if (bal.hasBat) h += row('bat', 'battery', 'var(--bat)', bal.soc != null ? `${Math.round(bal.soc)} %` : fmtW(bal.bat, l), `${t('battery')} · ${bal.bat < -5 ? t('charging') : bal.bat > 5 ? t('discharging') : t('idle')}`, Math.abs(bal.bat) > 5);
    if (rail.innerHTML !== h) rail.innerHTML = h;
  }

  // --------------------------------------------------------------- menu
  _menuItems() {
    const m = this._config.menu;
    if (Array.isArray(m) && m.length) return m;
    return [...((this._config.rooms || []).length ? [{ type: 'rooms' }] : []), { type: 'energy' }];
  }
  _renderMenu() {
    if (!this.$) return;
    const t = this._t, items = this._menuItems();
    this.$('.menu').innerHTML = items.map((b, i) => {
      const type = b.type || 'custom', name = b.name || (type === 'rooms' ? t('rooms') : type === 'energy' ? t('energy') : '');
      const ic = b.icon ? anyIcon(b.icon) : svgIcon(type === 'rooms' ? 'rooms' : type === 'energy' ? 'bolt' : 'dot');
      return `<button data-i="${i}" class="${this._open === type ? 'sel' : ''}">${ic}<span>${esc(name)}</span></button>`;
    }).join('');
    this.$('.menu').hidden = !items.length;
  }
  _menuClick(e) {
    const b = e.target.closest('button'); if (!b) return;
    const item = this._menuItems()[+b.dataset.i]; if (!item) return;
    const type = item.type || 'custom';
    if (type === 'rooms' || type === 'energy') this._openPanel(this._open === type ? null : type);
    else { this._openPanel(null); handleAction(this, this._hass, item.tap_action || { action: 'none' }); }
  }
  _openPanel(p) {
    this._open = p; this._room = null;
    this.$('.sheet').classList.toggle('open', !!p);
    this._renderMenu();
    if (p) { this._renderSheet(); if (p === 'energy') this._loadHistory(); }
  }

  // --------------------------------------------------------------- panels
  _renderSheet() {
    const t = this._t;
    this.$('.sheet h2').textContent = this._open === 'rooms' ? (this._room != null ? (this._config.rooms[this._room]?.name || t('room')) : t('rooms')) : t('energy');
    const bd = this.$('.sheet .bd'), html = this._open === 'rooms' ? this._roomsHtml() : this._energyHtml();
    // don't rebuild while a slider is being dragged
    if (bd.contains(this.shadowRoot.activeElement) && this.shadowRoot.activeElement.type === 'range') return;
    if (bd.innerHTML !== html) bd.innerHTML = html;
  }
  _roomState(r) {
    const h = this._hass, s = id => h.states[id];
    const lights = [r.light, ...list(r.lights)].filter(Boolean), on = lights.filter(id => s(id)?.state === 'on');
    const cl = r.climate && s(r.climate), temp = r.temperature && s(r.temperature) ? num(s(r.temperature)) : cl ? cl.attributes.current_temperature : null;
    const win = list(r.windows).some(id => s(id)?.state === 'on'), heat = cl && (cl.attributes.hvac_action === 'heating');
    return { lights, on, cl, temp, win, heat };
  }
  _roomsHtml() {
    const t = this._t, rooms = this._config.rooms || [], h = this._hass;
    if (!h) return '';
    if (!rooms.length) return `<div class="empty">${esc(t('no_rooms'))}</div>`;
    if (this._room != null && rooms[this._room]) return this._roomDetail(rooms[this._room]);
    return `<div class="rooms">${rooms.map((r, i) => {
      const st = this._roomState(r), parts = [];
      if (st.on.length) parts.push(t('lights_on', st.on.length));
      if (st.heat) parts.push(t('heating'));
      if (st.win) parts.push(t('window_open'));
      return `<div class="room ${st.on.length ? 'lit' : ''}" data-room="${i}"><div class="h">${anyIcon(r.icon, 'home')}<span class="temp">${st.temp != null ? esc((+st.temp).toFixed(1)) + ' °' : ''}</span></div>
        <div class="n">${esc(r.name || t('room'))}</div><div class="st">${esc(parts.join(' · '))}</div><button class="x more" data-open="${i}" aria-label="more">${svgIcon('plus')}</button></div>`;
    }).join('')}</div>`;
  }
  _roomDetail(r) {
    const t = this._t, h = this._hass, st = this._roomState(r), parts = [`<button class="back" data-back="1">${svgIcon('back')} ${esc(t('rooms'))}</button>`];
    if (r.light && h.states[r.light]) {
      const L = h.states[r.light], bri = L.attributes.brightness != null ? Math.round(L.attributes.brightness / 2.55) : (L.state === 'on' ? 100 : 0);
      parts.push(`<div class="ctl"><label>${esc(L.attributes.friendly_name || t('light'))}</label><button class="btn" data-toggle="${esc(r.light)}">${svgIcon('bulb')}</button><input type="range" min="0" max="100" value="${bri}" data-bri="${esc(r.light)}"></div>`);
    }
    const more = list(r.lights).filter(id => h.states[id]);
    if (more.length) parts.push(`<div class="ctl"><label>${esc(t('lights').replace(/\s*\(.*\)/, ''))}</label>${more.map(id => `<button class="chip ${h.states[id].state === 'on' ? 'on' : ''}" data-toggle="${esc(id)}">${svgIcon('bulb')}${esc(h.states[id].attributes.friendly_name || id)}</button>`).join('')}</div>`);
    if (st.cl) {
      const tg = st.cl.attributes.temperature;
      parts.push(`<div class="ctl"><label>${esc(t('climate'))}</label><button class="btn" data-temp="-0.5">${svgIcon('minus')}</button><span class="big">${tg != null ? esc((+tg).toFixed(1)) + '°' : '–'}</span><button class="btn" data-temp="0.5">${svgIcon('plus')}</button>
        <span class="temp">${st.temp != null ? esc((+st.temp).toFixed(1)) + ' °' : ''} ${st.heat ? '· ' + esc(t('heating')) : ''}</span><button class="btn" data-more="${esc(r.climate)}">${svgIcon('thermo')}</button></div>`);
    }
    for (const id of list(r.covers).filter(id => h.states[id])) {
      const c = h.states[id], pos = c.attributes.current_position;
      parts.push(`<div class="ctl"><label>${esc(c.attributes.friendly_name || id)}</label><button class="btn" data-cover="open_cover" data-id="${esc(id)}">${svgIcon('up')}</button><button class="btn" data-cover="stop_cover" data-id="${esc(id)}">${svgIcon('stop')}</button><button class="btn" data-cover="close_cover" data-id="${esc(id)}">${svgIcon('down')}</button><span class="temp">${pos != null ? pos + ' %' : esc(c.state)}</span></div>`);
    }
    const wins = list(r.windows).filter(id => h.states[id]);
    if (wins.length) parts.push(`<div class="ctl"><label>${esc(t('windows_e').replace(/\s*\(.*\)/, ''))}</label>${wins.map(id => `<span class="chip ${h.states[id].state === 'on' ? 'on' : ''}">${svgIcon('window')}${esc(h.states[id].attributes.friendly_name || id)} · ${esc(h.states[id].state === 'on' ? t('open') : t('closed'))}</span>`).join('')}</div>`);
    return `<div class="detail">${parts.join('')}</div>`;
  }
  _sheetClick(e) {
    const el = e.target.closest('[data-room],[data-open],[data-back],[data-toggle],[data-temp],[data-cover],[data-more],[data-ent]'); if (!el) return;
    const h = this._hass, rooms = this._config.rooms || [];
    if (el.dataset.open != null) { e.stopPropagation(); this._room = +el.dataset.open; this._renderSheet(); return; }
    if (el.dataset.back) { this._room = null; this._renderSheet(); return; }
    if (el.dataset.room != null) {                                   // tap a room: everything off if anything is on, else main light on
      const st = this._roomState(rooms[+el.dataset.room]);
      if (st.on.length) h.callService('homeassistant', 'turn_off', { entity_id: st.on });
      else if (st.lights[0]) h.callService('homeassistant', 'turn_on', { entity_id: st.lights[0] });
      return;
    }
    if (el.dataset.toggle) { h.callService('homeassistant', 'toggle', { entity_id: el.dataset.toggle }); return; }
    if (el.dataset.more || el.dataset.ent) { fireEvent(this, 'hass-more-info', { entityId: el.dataset.more || el.dataset.ent }); return; }
    if (el.dataset.cover) { h.callService('cover', el.dataset.cover, { entity_id: el.dataset.id }); return; }
    if (el.dataset.temp) {
      const r = rooms[this._room], cl = r && h.states[r.climate]; if (!cl) return;
      const step = +el.dataset.temp, cur = this._pendingT ?? cl.attributes.temperature ?? 20;
      this._pendingT = Math.round((cur + step) * 2) / 2;
      this.$('.big').textContent = this._pendingT.toFixed(1) + '°';
      clearTimeout(this._tT);
      this._tT = setTimeout(() => { h.callService('climate', 'set_temperature', { entity_id: r.climate, temperature: this._pendingT }); this._pendingT = null; }, 900);
    }
  }
  _sheetChange(e) {
    const id = e.target.dataset.bri; if (!id) return;
    const v = +e.target.value;
    if (v <= 0) this._hass.callService('light', 'turn_off', { entity_id: id }); else this._hass.callService('light', 'turn_on', { entity_id: id, brightness_pct: v });
  }
  _energyHtml() {
    const t = this._t, l = this._l, objs = this._scene().objects, vals = this._vals || {}, bal = balance(objs, vals);
    const bound = objs.filter(o => FLOW_TYPES[o.type] && o.entity || o.type === 'house' && o.entity);
    if (!bound.length) return `<div class="empty">${esc(t('no_energy'))}</div>`;
    const stat = (c, name, val, sub) => `<div class="stat" style="--c:${c}"><span>${esc(name)}</span><b>${esc(val)}</b><i>${esc(sub || '')}</i></div>`;
    const self = bal.home > 5 ? Math.round((1 - Math.min(bal.home, Math.max(0, bal.grid)) / bal.home) * 100) : null;
    let h = `<div class="estats">${stat('var(--home)', t('home'), fmtW(bal.home, l), self != null ? `${self} % ${t('self')}` : '')}${stat('var(--pv)', t('pv'), fmtW(bal.pv, l), '')}`;
    if (bal.hasGrid) h += stat('var(--grid)', t('grid'), fmtW(bal.grid, l), bal.grid > 5 ? t('import') : bal.grid < -5 ? t('export') : t('idle'));
    if (bal.hasBat) h += stat('var(--bat)', t('battery'), bal.soc != null ? `${Math.round(bal.soc)} %` : fmtW(bal.bat, l), bal.bat < -5 ? `${t('charging')} ${fmtW(bal.bat, l)}` : bal.bat > 5 ? `${t('discharging')} ${fmtW(bal.bat, l)}` : t('idle'));
    h += `</div><div class="chart">${this._chartHtml()}</div><h3>${esc(t('sources'))}</h3><div class="list">`;
    for (const o of bound) {
      const v = vals[o.id] || {}, c = hex(FLOW_COLORS[o.type] || 0xe2e8f0);
      h += `<div class="it" data-ent="${esc(o.entity)}" style="--c:${c}"><span class="dotc"></span><span>${esc(o.name || t(o.type === 'house' ? 'home' : o.type))}</span><b>${v.power != null ? esc(fmtW(v.power, l)) : '–'}</b></div>`;
    }
    return h + '</div>';
  }

  // --------------------------------------------------------------- 24 h history (recorder)
  async _loadHistory() {
    const h = this._hass; if (!h || !h.callWS) return;
    if (this._hist && Date.now() - this._hist.at < 5 * 60e3) return;
    const objs = this._scene().objects.filter(o => (o.type === 'pv' || o.type === 'grid' || o.type === 'battery' || o.type === 'house') && o.entity);
    if (!objs.length) return;
    try {
      const start = new Date(Date.now() - 24 * 3600e3).toISOString();
      const res = await h.callWS({ type: 'history/history_during_period', start_time: start, entity_ids: objs.map(o => o.entity), minimal_response: true, no_attributes: true, significant_changes_only: false });
      const units = {}; objs.forEach(o => { units[o.entity] = String(h.states[o.entity]?.attributes?.unit_of_measurement || 'W'); });
      const series = { pv: new Float64Array(96), grid: new Float64Array(96), bat: new Float64Array(96), home: null }, t0 = Date.now() - 24 * 3600e3;
      const bucket = (ent, inv) => {
        const arr = res[ent] || [], out = new Float64Array(96), cnt = new Float64Array(96), k = units[ent] === 'kW' ? 1000 : 1;
        let last = null, li = 0;
        for (let b = 0; b < 96; b++) {
          const tb = t0 + (b + 1) * 15 * 60e3;
          while (li < arr.length && ((arr[li].lu ?? arr[li].last_updated_ts ?? Date.parse(arr[li].last_updated) / 1000) * 1000) <= tb) { const v = parseFloat(arr[li].s ?? arr[li].state); if (isFinite(v)) last = v * k * (inv ? -1 : 1); li++; }
          if (last != null) { out[b] += last; cnt[b]++; }
        }
        return out;
      };
      for (const o of objs) {
        const b = bucket(o.entity, o.invert);
        if (o.type === 'pv') b.forEach((v, i) => { series.pv[i] += Math.max(0, v); });
        else if (o.type === 'grid') b.forEach((v, i) => { series.grid[i] += v; });
        else if (o.type === 'battery') b.forEach((v, i) => { series.bat[i] += v; });
        else series.home = b;
      }
      if (!series.home) { series.home = new Float64Array(96); for (let i = 0; i < 96; i++) series.home[i] = Math.max(0, series.pv[i] + series.grid[i] + series.bat[i]); }
      this._hist = { at: Date.now(), series };
      if (this._open === 'energy') this._renderSheet();
    } catch (e) { console.warn('power-twin: history', e); this._hist = { at: Date.now(), series: null }; }
  }
  _chartHtml() {
    const t = this._t, s = this._hist && this._hist.series; if (!s) return '';
    const W = 600, H = 150, max = Math.max(500, ...s.pv, ...s.home, ...Array.from(s.grid, Math.abs)) * 1.1;
    const path = (arr, close) => { let d = ''; arr.forEach((v, i) => { const x = i / 95 * W, y = H - 16 - Math.max(0, v) / max * (H - 26); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }); return close ? d + `L${W} ${H - 16}L0 ${H - 16}Z` : d; };
    const now = new Date(), lbl = [0, 6, 12, 18, 24].map(k => { const d = new Date(now - (24 - k) * 3600e3); return `<text x="${k / 24 * W}" y="${H - 2}" fill="rgba(255,255,255,.5)" font-size="10" text-anchor="${k === 0 ? 'start' : k === 24 ? 'end' : 'middle'}">${String(d.getHours()).padStart(2, '0')}:00</text>`; }).join('');
    return `<h3>${esc(t('today'))}</h3><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${path(s.pv, true)}" fill="rgba(245,165,36,.25)"/><path d="${path(s.pv)}" fill="none" stroke="#f5a524" stroke-width="1.6"/>
      <path d="${path(s.home)}" fill="none" stroke="#e2e8f0" stroke-width="1.6"/><path d="${path(Array.from(s.grid, v => Math.max(0, v)))}" fill="none" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 3"/>${lbl}</svg>
      <div class="lg"><span style="--c:#f5a524"><i></i>${esc(t('pv'))}</span><span style="--c:#e2e8f0"><i></i>${esc(t('home'))}</span><span style="--c:#ef4444"><i></i>${esc(t('grid'))} (${esc(t('import'))})</span></div>`;
  }
}
