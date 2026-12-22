// <power-twin-card-editor>: visual editor with the tabs General, Property (3D configurator) and Menu.
import './scene-editor.js';
import { lang, tr } from '../i18n.js';
import { escapeHtml as esc, svgIcon } from '../icons.js';
import { renderFields, setPath, FIELD_CSS } from './fields.js';

const clone = o => JSON.parse(JSON.stringify(o || {}));
const uncsv = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);

export class PowerTwinCardEditor extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }); this.tab = 'scene'; }
  setConfig(config) {
    const js = JSON.stringify(config);
    if (js === this._lastJson) return;
    this._lastJson = js; this._config = clone(config);
    this.render();
  }
  set hass(h) {
    const first = !this._hass; this._hass = h;
    if (this.sceneEd) this.sceneEd.hass = h;
    if (first) { this.loadPickers(); this.render(); }
  }
  get t() { return tr(lang(this._config, this._hass)); }
  /** Home Assistant loads its entity picker lazily; opening a core card editor once makes it available. */
  async loadPickers() {
    if (customElements.get('ha-entity-picker') || !window.loadCardHelpers) return;
    try { const h = await window.loadCardHelpers(); const c = await h.createCardElement({ type: 'entities', entities: [] }); await c.constructor.getConfigElement(); this.render(); } catch (e) { /* plain inputs stay */ }
  }
  emit() {
    const c = clone(this._config); this._lastJson = JSON.stringify(c);
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: c }, bubbles: true, composed: true }));
  }

  render() {
    if (!this._config) return;
    const t = this.t, r = this.shadowRoot;
    if (!this._shell) {
      r.innerHTML = `<style>${CSS}${FIELD_CSS}</style><div class="tabs"></div><div class="pane"></div>`;
      this._shell = true;
      r.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.tab; this.render(); } });
    }
    r.querySelector('.tabs').innerHTML = ['general', 'scene', 'menu'].map(k => `<button data-tab="${k}" class="${this.tab === k ? 'on' : ''}">${esc(t('tab_' + k))}</button>`).join('');
    const pane = r.querySelector('.pane');
    if (this.tab === 'scene') {
      if (!this.sceneEd) {
        this.sceneEd = document.createElement('pt-scene-editor');
        this.sceneEd.addEventListener('scene-changed', e => { e.stopPropagation(); this._config.scene = e.detail.scene; this.emit(); });
      }
      this.sceneEd.uiLang = lang(this._config, this._hass);
      if (this._hass) this.sceneEd.hass = this._hass;
      this.sceneEd.scene = this._config.scene || {};
      if (this.sceneEd.parentNode !== pane && !this.sceneEd.classList.contains('full')) { pane.textContent = ''; pane.appendChild(this.sceneEd); }
      return;
    }
    if (this.sceneEd && this.sceneEd.parentNode === pane) pane.removeChild(this.sceneEd);
    pane.textContent = '';
    if (this.tab === 'general') this.general(pane);
    else this.menu(pane);
  }
  general(pane) {
    const t = this.t, c = this._config, box = document.createElement('div'); pane.appendChild(box);
    renderFields(box, [
      { key: 'title', label: t('title'), type: 'text' },
      { key: 'weather', label: t('weather'), type: 'entity', domains: ['weather'] },
      { key: 'language', label: t('language'), type: 'select', options: [['auto', t('auto')], ['en', 'English'], ['de', 'Deutsch']], def: 'auto' },
      { key: 'quality', label: t('quality'), type: 'select', options: [['auto', t('q_auto')], ['low', t('q_low')], ['high', t('q_high')]], def: 'auto' },
      { key: 'height', label: t('height'), type: 'text', placeholder: 'calc(100vh - 72px)' },
      { type: 'heading', label: t('h_head') },
      { key: 'header.date', label: t('h_date'), type: 'bool' }, { key: 'header.clock', label: t('h_clock'), type: 'bool' }, { key: 'header.weather', label: t('h_weather'), type: 'bool' },
    ], c, this._hass, (k, v) => { setPath(c, k, v === false || (v === 'auto' && (k === 'language' || k === 'quality')) ? '' : v); if (c.header && !Object.keys(c.header).length) delete c.header; this.emit(); if (k === 'language') this.render(); });
  }
  listEditor(pane, key, item, schemaOf, newItem) {
    const t = this.t, c = this._config, arr = c[key] = Array.isArray(c[key]) ? c[key] : [];
    arr.forEach((it, i) => {
      const card = document.createElement('div'); card.className = 'item';
      card.innerHTML = `<div class="ih"><b>${esc(item(it, i))}</b><span class="sp"></span><button data-a="up" title="${esc(t('up'))}">${svgIcon('up')}</button><button data-a="down" title="${esc(t('down'))}">${svgIcon('down')}</button><button data-a="del" title="${esc(t('remove'))}">${svgIcon('trash')}</button></div><div class="ib"></div>`;
      card.querySelector('.ih').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'del') arr.splice(i, 1);
        if (b.dataset.a === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        if (b.dataset.a === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
        this.emit(); this.render();
      });
      renderFields(card.querySelector('.ib'), schemaOf(it), it, this._hass, (k, v, f) => {
        setPath(it, k, f.csv ? (uncsv(v).length ? uncsv(v) : '') : v);
        if (f.json) { try { setPath(it, k, v ? JSON.parse(v) : ''); } catch (e) { return; } }
        this.emit(); if (f.rebuild) this.render();
      });
      pane.appendChild(card);
    });
    const add = document.createElement('button'); add.className = 'add'; add.innerHTML = `${svgIcon('plus')} ${esc(t('add'))}`;
    add.onclick = () => { arr.push(newItem()); this.emit(); this.render(); };
    pane.appendChild(add);
  }
  menu(pane) {
    const t = this.t, c = this._config;
    const hint = document.createElement('p'); hint.className = 'hint'; hint.textContent = t('menu_hint'); pane.appendChild(hint);
    // entries of the former built-in panels are dropped
    c.menu = (Array.isArray(c.menu) ? c.menu : []).filter(b => b && (!b.type || b.type === 'custom'));
    for (const b of c.menu) delete b.type;
    const st = c.menu_style || {}, style = document.createElement('div'); style.className = 'item'; pane.appendChild(style);
    renderFields(style, [
      { key: 'position', label: t('m_pos'), type: 'seg', half: true, def: st.position || 'center', options: [['left', t('m_left')], ['center', t('m_center')], ['right', t('m_right')]] },
      { key: 'size', label: t('m_size'), type: 'seg', half: true, def: st.size || 'm', options: [['s', t('m_s')], ['m', t('m_m')], ['l', t('m_l')]] },
      { key: 'labels', label: t('m_labels'), type: 'bool', def: st.labels !== false },
    ], { position: st.position || 'center', size: st.size || 'm', labels: st.labels !== false }, this._hass, (k, v) => {
      const n = { ...(c.menu_style || {}), [k]: v };
      if (n.position === 'center') delete n.position; if (n.size === 'm') delete n.size; if (n.labels !== false) delete n.labels;
      if (Object.keys(n).length) c.menu_style = n; else delete c.menu_style;
      this.emit();
    });
    this.listEditor(pane, 'menu', (b, i) => b.name || `${t('b_custom')} ${i + 1}`, b => {
      const a = (b.tap_action && b.tap_action.action) || 'none';
      const s = [{ key: 'name', label: t('name'), type: 'text', half: true }, { key: 'icon', label: t('icon'), type: 'icon', half: true, placeholder: 'mdi:garage' },
        { key: 'color', label: t('b_color'), type: 'color', half: true, def: '#e2e8f0' }, { key: 'entity', label: t('b_state'), type: 'entity', half: true },
        { key: 'tap_action.action', label: t('action'), type: 'select', rebuild: true, def: a,
          options: [['none', t('a_none')], ['more-info', t('a_more')], ['toggle', t('a_toggle')], ['navigate', t('a_nav')], ['url', t('a_url')], ['perform-action', t('a_call')], ['fire-dom-event', t('a_dom')]] }];
      if (a === 'more-info' || a === 'toggle') s.push({ key: 'tap_action.entity', label: t('entity'), type: 'entity' });
      if (a === 'navigate') s.push({ key: 'tap_action.navigation_path', label: t('nav_path'), type: 'text' });
      if (a === 'url') s.push({ key: 'tap_action.url_path', label: t('url'), type: 'text' });
      if (a === 'perform-action') s.push({ key: 'tap_action.perform_action', label: t('service'), type: 'text' }, { key: 'tap_action.target.entity_id', label: t('target_e'), type: 'entity' }, { key: 'tap_action.data', label: t('data'), type: 'textarea', json: true, placeholder: '{}' });
      if (a === 'fire-dom-event') s.push({ key: 'tap_action.browser_mod', label: 'browser_mod (JSON)', type: 'textarea', json: true, placeholder: '{"service": "browser_mod.popup", "data": {"title": "Garage", "content": {"type": "entities", "entities": ["cover.garage"]}}}' });
      return s;
    }, () => ({ name: '', icon: 'mdi:gesture-tap', tap_action: { action: 'none' } }));
  }
}

const CSS = `
:host { display: block; }
.tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--divider-color, #d5d9e0); margin-bottom: 12px; }
.tabs button { font: inherit; font-size: 14px; border: 0; background: transparent; padding: 9px 12px; cursor: pointer; color: var(--secondary-text-color, #667); border-bottom: 2px solid transparent; margin-bottom: -1px; }
.tabs button.on { color: var(--primary-color, #0284c7); border-bottom-color: var(--primary-color, #0284c7); font-weight: 600; }
.item { border: 1px solid var(--divider-color, #d5d9e0); border-radius: 12px; padding: 8px 12px 12px; margin-bottom: 10px; }
.ih { display: flex; align-items: center; gap: 4px; margin-bottom: 8px; } .ih .sp { flex: 1; }
.ih button, .add { border: 0; background: transparent; cursor: pointer; padding: 5px; border-radius: 7px; color: inherit; font: inherit; display: inline-flex; align-items: center; gap: 4px; }
.ih button:hover, .add:hover { background: rgba(0,0,0,.07); }
.add { border: 1px dashed var(--divider-color, #c5cad3); padding: 8px 12px; width: 100%; justify-content: center; }
.ico { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.hint { font-size: 12.5px; color: var(--secondary-text-color, #667); margin: 0 0 12px; }
`;
