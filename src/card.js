// <power-twin-card>: full-height card with the live 3D twin, an energy rail and a bottom bar with the user's own buttons.
import { TwinScene } from './scene/twin-scene.js';
import { normScene, balance } from './scene/model.js';
import { FLOW_COLORS } from './scene/builder.js';
import { CARD_CSS } from './styles.js';
import { lang, tr, fmtW } from './i18n.js';
import { svgIcon, anyIcon, escapeHtml as esc } from './icons.js';
import { handleAction, fireEvent } from './actions.js';
import { sampleScene, guessEntities } from './sample.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
/** States that light a menu button up when it is bound to an entity. */
const ACTIVE = new Set(['on', 'open', 'opening', 'home', 'playing', 'unlocked', 'heat', 'cool', 'heating', 'cleaning', 'active']);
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
    return { ...(g.weather ? { weather: g.weather } : {}), scene: sampleScene({ de, pv: g.pv, grid: g.grid, bat: g.bat, soc: g.soc }), menu: [] };
  }

  constructor() { super(); this.attachShadow({ mode: 'open' }); }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    const prevScene = this._config && JSON.stringify(this._config.scene);
    this._config = { ...config };
    if (!this._built) this._build();
    this.style.setProperty('--pt-height', config.height || '');
    if (this._twin && prevScene !== JSON.stringify(config.scene)) { if (window.__ptCover && window.__ptCover.full > 0) this._lateScene = config.scene || {}; else this._twin.setConfig(config.scene || {}); }
    this._renderMenu(); this._update(true);
  }
  set hass(h) {
    const first = !this._hass; this._hass = h;
    if (!this._built) return;
    if (first && this._twin) this._twin.setLocation(h.config?.latitude, h.config?.longitude);
    this._update();
  }
  get hass() { return this._hass; }
  /** Set by Home Assistant while the dashboard is edited: the card gets shorter so the Edit bar below it stays in reach. */
  set editMode(v) { this._edit = !!v; this.toggleAttribute('edit', this._edit); }
  get editMode() { return !!this._edit; }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: 'full', rows: 8, min_rows: 6 }; }
  connectedCallback() {
    // inside Home Assistant's card dialog the preview pane is short: the card must not be taller than it
    let n = this, dlg = false;
    for (let i = 0; n && i < 40; i++) { if (n.localName === 'hui-dialog-edit-card' || n.localName === 'hui-card-preview') { dlg = true; break; } n = n.parentNode || n.host; }
    this.toggleAttribute('dialog', dlg);
    this._connected();
  }
  _connected() {
    this._onCover = () => this._run(); window.addEventListener('power-twin-cover', this._onCover);
    this._run(); this._tick = setInterval(() => this._clock(), 10000); this._clock();
  }
  disconnectedCallback() { window.removeEventListener('power-twin-cover', this._onCover); if (this._twin) this._twin.stop(); clearInterval(this._tick); }
  /** True while a configurator hides this card: in full screen every card, in Home Assistant's dialog the dashboard cards behind it. */
  get _covered() { const c = window.__ptCover; return !!c && (c.full > 0 || (c.dialog > 0 && !this.hasAttribute('dialog'))); }
  /** Renders only while connected, on screen and not covered; a scene change that came in while covered is built when the card shows again. */
  _run() {
    if (!this._twin) return;
    if (this.isConnected && this._seen !== false && !this._covered) {
      if (this._lateScene) { this._twin.setConfig(this._lateScene); this._lateScene = null; }
      this._twin.start();
    } else this._twin.stop();
  }

  get _l() { return lang(this._config, this._hass); }
  get _t() { return tr(this._l); }

  _build() {
    this._built = true;
    const r = this.shadowRoot;
    r.innerHTML = `<style>${CARD_CSS}</style><ha-card>
      <div class="pt-stage"></div>
      <div class="top"><div class="brand glass"><h1></h1><div class="sub"></div></div><div class="clock glass"><div class="t"></div><div class="w"></div></div></div>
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
    this._run();
    this.$('.rail').addEventListener('click', e => { const row = e.target.closest('.row[data-ent]'); if (row) fireEvent(this, 'hass-more-info', { entityId: row.dataset.ent }); });
    this.$('.menu').addEventListener('click', e => this._menuClick(e));
    // pause rendering while the card is off screen
    this._io = new IntersectionObserver(es => { for (const e of es) this._seen = e.isIntersecting; this._run(); });
    this._io.observe(this);
    // the rail of the narrow layout sits above the menu, whatever its height
    this._ro = new ResizeObserver(() => { const m = this.$('.menu'); this.style.setProperty('--pt-menu-h', (m.hidden ? 0 : m.offsetHeight) + 'px'); });
    this._ro.observe(this.$('.menu'));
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
    this._head(); this._rail(); this._renderMenu();
  }
  _label(o, v, bal) {
    if (o.label === false) return null;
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
    // title, date, clock and weather line are all optional; a box without content is not shown
    const hd = c.header || {}, d = new Date(), l = this._l === 'de' ? 'de-DE' : 'en-US';
    this.$('.brand h1').textContent = c.title || ''; this.$('.brand h1').hidden = !c.title;
    this.$('.brand .sub').textContent = hd.date ? d.toLocaleDateString(l, { weekday: 'long', day: 'numeric', month: 'long' }) : ''; this.$('.brand .sub').hidden = !hd.date;
    this._clock();
    const w = this._hass && c.weather && this._hass.states[c.weather];
    this.$('.clock .w').textContent = hd.weather && w ? `${w.attributes.temperature ?? ''}${w.attributes.temperature_unit || '°'}  ${this._hass.formatEntityState ? this._hass.formatEntityState(w) : w.state}` : '';
    this.$('.clock .w').hidden = !(hd.weather && w); this.$('.clock .t').hidden = !hd.clock;
    this.$('.brand').hidden = !c.title && !hd.date; this.$('.clock').hidden = !hd.clock && !(hd.weather && w);
    this.$('ha-card').classList.toggle('nobrand', this.$('.brand').hidden);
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
    const ent = { home: objs.find(o => o.type === 'house' && o.entity), pv: objs.find(o => o.type === 'pv' && o.entity), grid: objs.find(o => o.type === 'grid' && o.entity), bat: objs.find(o => o.type === 'battery' && (o.soc_entity || o.entity)) };
    const eid = k => (ent[k] ? (k === 'bat' && ent[k].soc_entity) || ent[k].entity : '');
    const row = (k, ic, c, val, sub, on) => `<div class="row ${on ? 'on' : ''}" data-k="${k}" ${eid(k) ? `data-ent="${esc(eid(k))}"` : ''} style="--c:${c}"><div class="ic">${svgIcon(ic)}</div><div class="tx"><b>${esc(val)}</b><span>${esc(sub)}</span></div></div>`;
    const self = bal.home > 5 ? Math.round((1 - fromGrid / bal.home) * 100) : null;
    let h = row('home', 'home', 'var(--home)', fmtW(bal.home, l), self != null ? `${t('home')} · ${self} % ${t('self')}` : t('home'), bal.home > 5);
    h += `<div class="share"><i style="background:var(--grid);flex-grow:${fromGrid}"></i><i style="background:var(--pv);flex-grow:${fromPv}"></i><i style="background:var(--bat);flex-grow:${fromBat}"></i></div>`;
    if (hasPv) h += row('pv', 'sun', 'var(--pv)', fmtW(bal.pv, l), t('pv'), bal.pv > 5);
    if (bal.hasGrid) h += row('grid', 'grid', 'var(--grid)', fmtW(bal.grid, l), `${t('grid')} · ${bal.grid > 5 ? t('import') : bal.grid < -5 ? t('export') : t('idle')}`, Math.abs(bal.grid) > 5);
    if (bal.hasBat) h += row('bat', 'battery', 'var(--bat)', bal.soc != null ? `${Math.round(bal.soc)} %` : fmtW(bal.bat, l), `${t('battery')} · ${bal.bat < -5 ? t('charging') : bal.bat > 5 ? t('discharging') : t('idle')}`, Math.abs(bal.bat) > 5);
    if (rail.innerHTML !== h) rail.innerHTML = h;
  }

  // --------------------------------------------------------------- menu: the user's own buttons, the card only runs their action
  _menuItems() { const m = this._config.menu; return (Array.isArray(m) ? m : []).filter(b => b && typeof b === 'object' && (!b.type || b.type === 'custom')); }
  _menuActive(b) {
    const id = b.entity || (b.tap_action && b.tap_action.action === 'toggle' && b.tap_action.entity), st = id && this._hass && this._hass.states[id];
    return !!st && ACTIVE.has(st.state);
  }
  _renderMenu() {
    if (!this.$) return;
    const items = this._menuItems(), st = this._config.menu_style || {}, el = this.$('.menu');
    const safe = c => (typeof c === 'string' && /^[#\w(),.%\s-]+$/.test(c) ? c : '');
    const html = items.map((b, i) => `<button data-i="${i}" class="${this._menuActive(b) ? 'sel' : ''}" ${safe(b.color) ? `style="--bc:${safe(b.color)}"` : ''} title="${esc(b.name || '')}" aria-label="${esc(b.name || '')}">${anyIcon(b.icon, 'dot')}${b.name && st.labels !== false ? `<span>${esc(b.name)}</span>` : ''}</button>`).join('');
    const cls = `menu glass pos-${['left', 'right'].includes(st.position) ? st.position : 'center'} size-${['s', 'l'].includes(st.size) ? st.size : 'm'}`;
    if (el.className !== cls) el.className = cls;
    if (this._menuHtml !== html) { this._menuHtml = html; el.innerHTML = html; }
    el.hidden = !items.length;
    this.$('ha-card').classList.toggle('nomenu', !items.length);
  }
  _menuClick(e) {
    const b = e.target.closest('button'); if (!b) return;
    const item = this._menuItems()[+b.dataset.i]; if (!item) return;
    handleAction(this, this._hass, item.tap_action || { action: 'none' });
  }
}
