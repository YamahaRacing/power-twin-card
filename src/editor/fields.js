// Small form builder for the editor. Uses Home Assistant's pickers when they are loaded, plain inputs otherwise.
import { escapeHtml as esc } from '../icons.js';

export const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
export function setPath(o, p, v) {
  const ks = p.split('.'); let a = o;
  for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') a[ks[i]] = {}; a = a[ks[i]]; }
  const k = ks[ks.length - 1];
  if (v === '' || v == null || (typeof v === 'number' && isNaN(v))) delete a[k]; else a[k] = v;
}

/**
 * schema: [{ key, label, type: text|number|select|entity|color|bool|icon|textarea, options: [[value, label]], step, min, max, domains, hint, placeholder, def }]
 * onChange(key, value, field)
 */
export function renderFields(box, schema, obj, hass, onChange) {
  box.textContent = '';
  for (const f of schema) {
    if (f.type === 'heading') { const h = document.createElement('div'); h.className = 'f-head'; h.textContent = f.label; box.appendChild(h); continue; }
    const row = document.createElement('label'); row.className = 'f ' + (f.type === 'bool' ? 'f-bool' : '') + (f.half ? ' f-half' : '');
    const cur = getPath(obj, f.key), val = cur ?? f.def ?? '';
    const cap = document.createElement('span'); cap.className = 'f-cap'; cap.textContent = f.label;
    let input;
    const emit = v => onChange(f.key, v, f);
    if (f.type === 'entity' && customElements.get('ha-entity-picker') && hass) {
      input = document.createElement('ha-entity-picker');
      input.hass = hass; input.value = val || ''; input.label = f.label; input.allowCustomEntity = true;
      if (f.domains) input.includeDomains = f.domains;
      input.addEventListener('value-changed', e => emit(e.detail.value || ''));
      row.classList.add('f-ha'); row.appendChild(input);
    } else if (f.type === 'icon' && customElements.get('ha-icon-picker') && hass) {
      input = document.createElement('ha-icon-picker'); input.hass = hass; input.value = val || ''; input.label = f.label;
      input.addEventListener('value-changed', e => emit(e.detail.value || ''));
      row.classList.add('f-ha'); row.appendChild(input);
    } else {
      row.appendChild(cap);
      if (f.type === 'select') {
        input = document.createElement('select');
        input.innerHTML = f.options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('');
        input.addEventListener('change', () => emit(input.value));
      } else if (f.type === 'bool') {
        input = document.createElement('input'); input.type = 'checkbox'; input.checked = !!(cur ?? f.def);
        input.addEventListener('change', () => emit(input.checked));
        row.insertBefore(input, cap);
      } else if (f.type === 'textarea') {
        input = document.createElement('textarea'); input.rows = 3; input.value = typeof val === 'object' ? JSON.stringify(val) : val;
        input.addEventListener('change', () => emit(input.value));
      } else {
        input = document.createElement('input');
        input.type = f.type === 'number' ? 'number' : f.type === 'color' ? 'color' : 'text';
        if (f.type === 'number') { if (f.step) input.step = f.step; if (f.min != null) input.min = f.min; if (f.max != null) input.max = f.max; }
        if (f.placeholder) input.placeholder = f.placeholder;
        input.value = f.type === 'color' ? (val || f.def || '#ffffff') : val;
        if (f.type === 'entity' && hass) {
          const id = 'dl-' + Math.random().toString(36).slice(2);
          const dl = document.createElement('datalist'); dl.id = id;
          dl.innerHTML = Object.keys(hass.states).filter(e => !f.domains || f.domains.includes(e.split('.')[0])).sort().map(e => `<option value="${esc(e)}">`).join('');
          input.setAttribute('list', id); row.appendChild(dl);
        }
        input.addEventListener('change', () => emit(f.type === 'number' ? (input.value === '' ? '' : +input.value) : input.value.trim()));
        if (f.type === 'color') input.addEventListener('input', () => emit(input.value));
      }
      if (f.type !== 'bool') row.appendChild(input);
    }
    if (f.hint) { const h = document.createElement('span'); h.className = 'f-hint'; h.textContent = f.hint; row.appendChild(h); }
    box.appendChild(row);
  }
}

export const FIELD_CSS = `
.f { display: flex; flex-direction: column; gap: 4px; margin: 0 0 10px; font-size: 13px; }
.f-half { display: inline-flex; width: calc(50% - 6px); vertical-align: top; margin-right: 6px; }
.f-bool { flex-direction: row; align-items: center; gap: 8px; }
.f-cap { color: var(--secondary-text-color, #667); font-size: 12px; }
.f-hint { color: var(--secondary-text-color, #889); font-size: 11px; }
.f-head { font-weight: 600; margin: 14px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--secondary-text-color, #667); }
.f input:not([type=checkbox]), .f select, .f textarea { font: inherit; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--divider-color, #ccd); background: var(--card-background-color, #fff); color: var(--primary-text-color, #123); box-sizing: border-box; width: 100%; }
.f input[type=color] { padding: 2px; height: 36px; }
.f textarea { font-family: ui-monospace, monospace; font-size: 12px; }
`;
