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
 * schema: [{ key, label, type: text|number|select|seg|entity|color|bool|icon|textarea|heading, options: [[value, label, iconHtml]],
 *            step, min, max, unit, domains, hint, placeholder, def, half, third, quarter }]
 * A number label that ends in a short unit, e.g. "Width (m)", shows the unit inside the field.
 * onChange(key, value, field)
 */
export function renderFields(box, schema, obj, hass, onChange) {
  box.textContent = ''; box.classList.add('f-grid');
  for (const f of schema) {
    if (f.type === 'heading') { const h = document.createElement('div'); h.className = 'f-head'; h.textContent = f.label; box.appendChild(h); continue; }
    let label = f.label, unit = f.unit;
    if (f.type === 'number' && !unit) { const m = /^(.*) \(([^)]{1,3})\)$/.exec(label); if (m) { label = m[1]; unit = m[2]; } }
    const row = document.createElement(f.type === 'seg' ? 'div' : 'label');
    row.className = 'f' + (f.type === 'bool' ? ' f-bool' : '') + (f.half ? ' f-half' : f.third ? ' f-third' : f.quarter ? ' f-quarter' : '');
    const cur = getPath(obj, f.key), val = cur ?? f.def ?? '';
    const cap = document.createElement('span'); cap.className = 'f-cap'; cap.textContent = label;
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
        row.appendChild(input);
      } else if (f.type === 'seg') {
        input = document.createElement('div'); input.className = 'f-seg' + (f.options.some(o => o[2]) ? ' f-seg-ico' : '') + (f.wrap ? ' f-wrap' : ''); input.setAttribute('role', 'radiogroup');
        input.innerHTML = f.options.map(([v, l, ico]) => `<button type="button" role="radio" data-v="${esc(v)}" class="${String(v) === String(val) ? 'on' : ''}" aria-checked="${String(v) === String(val)}">${ico || ''}<span>${esc(l)}</span></button>`).join('');
        input.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b || b.classList.contains('on')) return;
          input.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
          emit(b.dataset.v);
        });
        row.appendChild(input);
      } else if (f.type === 'bool') {
        input = document.createElement('input'); input.type = 'checkbox'; input.className = 'f-sw'; input.checked = !!(cur ?? f.def);
        input.addEventListener('change', () => emit(input.checked));
        row.appendChild(input);
      } else if (f.type === 'textarea') {
        input = document.createElement('textarea'); input.rows = 3; input.value = typeof val === 'object' ? JSON.stringify(val) : val;
        if (f.placeholder) input.placeholder = f.placeholder;
        input.addEventListener('change', () => emit(input.value));
        row.appendChild(input);
      } else if (f.type === 'color') {
        const wrap = document.createElement('span'); wrap.className = 'f-col';
        input = document.createElement('input'); input.type = 'color'; input.value = val || f.def || '#ffffff';
        const code = document.createElement('code'); code.textContent = input.value;
        input.addEventListener('input', () => { code.textContent = input.value; emit(input.value); });
        input.addEventListener('change', () => emit(input.value));
        wrap.append(input, code); row.appendChild(wrap);
      } else {
        input = document.createElement('input');
        input.type = f.type === 'number' ? 'number' : 'text';
        if (f.type === 'number') { if (f.step) input.step = f.step; if (f.min != null) input.min = f.min; if (f.max != null) input.max = f.max; }
        if (f.placeholder) input.placeholder = f.placeholder;
        input.value = val;
        if (f.type === 'entity' && hass) {
          const id = 'dl-' + Math.random().toString(36).slice(2);
          const dl = document.createElement('datalist'); dl.id = id;
          dl.innerHTML = Object.keys(hass.states).filter(e => !f.domains || f.domains.includes(e.split('.')[0])).sort().map(e => `<option value="${esc(e)}">`).join('');
          input.setAttribute('list', id); row.appendChild(dl);
        }
        input.addEventListener('change', () => emit(f.type === 'number' ? (input.value === '' ? '' : +input.value) : input.value.trim()));
        if (unit) { const w = document.createElement('span'); w.className = 'f-num'; const u = document.createElement('em'); u.textContent = unit; w.append(input, u); row.appendChild(w); }
        else row.appendChild(input);
      }
    }
    if (f.hint) { const h = document.createElement('span'); h.className = 'f-hint'; h.textContent = f.hint; row.appendChild(h); }
    box.appendChild(row);
  }
}

export const FIELD_CSS = `
.f-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 10px 8px; align-items: end; }
.f { grid-column: span 12; display: flex; flex-direction: column; gap: 4px; font-size: 13px; min-width: 0; }
.f-half { grid-column: span 6; } .f-third { grid-column: span 4; } .f-quarter { grid-column: span 3; }
.f-bool { flex-direction: row; align-items: center; justify-content: space-between; gap: 10px; min-height: 34px; cursor: pointer; }
.f-cap { color: var(--secondary-text-color, #64708a); font-size: 11.5px; line-height: 1.25; }
.f-bool .f-cap { font-size: 13px; color: var(--primary-text-color, #17202e); }
.f-hint { color: var(--secondary-text-color, #7b8499); font-size: 11px; }
.f-head { grid-column: span 12; font-weight: 600; margin: 6px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--secondary-text-color, #64708a); }
.f input:not([type=checkbox]):not([type=color]), .f select, .f textarea {
  font: inherit; height: 34px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--divider-color, #d9dee7);
  background: var(--card-background-color, #fff); color: var(--primary-text-color, #17202e); box-sizing: border-box; width: 100%; min-width: 0;
  transition: border-color .15s, box-shadow .15s; }
.f textarea { height: auto; padding: 8px 10px; font-family: ui-monospace, monospace; font-size: 12px; resize: vertical; }
.f input:not([type=checkbox]):not([type=color]):hover, .f select:hover, .f textarea:hover { border-color: color-mix(in srgb, var(--primary-color, #0284c7) 55%, transparent); }
.f input:focus, .f select:focus, .f textarea:focus { outline: none; border-color: var(--primary-color, #0284c7); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-color, #0284c7) 20%, transparent); }
.f-num { position: relative; display: block; } .f-num input { padding-right: 26px !important; }
.f-num em { position: absolute; right: 9px; top: 0; line-height: 34px; font-style: normal; font-size: 11.5px; color: var(--secondary-text-color, #7b8499); pointer-events: none; }
.f-num input::-webkit-inner-spin-button { opacity: 0; } .f-num:hover input::-webkit-inner-spin-button { opacity: 1; } .f-num:hover em { opacity: 0; }
.f-col { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px 0 4px; border-radius: 9px; border: 1px solid var(--divider-color, #d9dee7); background: var(--card-background-color, #fff); box-sizing: border-box; cursor: pointer; }
.f-col input { appearance: none; -webkit-appearance: none; width: 26px; height: 26px; padding: 0; border: 0; background: none; cursor: pointer; flex: none; }
.f-col input::-webkit-color-swatch-wrapper { padding: 0; } .f-col input::-webkit-color-swatch { border: 1px solid rgba(0,0,0,.15); border-radius: 7px; }
.f-col input::-moz-color-swatch { border: 1px solid rgba(0,0,0,.15); border-radius: 7px; }
.f-col code { font: 11.5px ui-monospace, monospace; color: var(--secondary-text-color, #64708a); text-transform: uppercase; }
.f-sw { appearance: none; -webkit-appearance: none; flex: none; width: 36px; height: 20px; border-radius: 20px; margin: 0; cursor: pointer; position: relative;
  background: color-mix(in srgb, var(--primary-text-color, #17202e) 22%, transparent); transition: background .15s; }
.f-sw::after { content: ''; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .15s; }
.f-sw:checked { background: var(--primary-color, #0284c7); } .f-sw:checked::after { transform: translateX(16px); }
.f-sw:focus-visible { outline: 2px solid var(--primary-color, #0284c7); outline-offset: 2px; }
.f-seg { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 3px; padding: 3px; border-radius: 10px; background: color-mix(in srgb, var(--primary-text-color, #17202e) 7%, transparent); }
.f-seg.f-wrap { grid-auto-flow: row; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.f-seg button { font: inherit; font-size: 12px; border: 0; background: transparent; color: var(--secondary-text-color, #64708a); border-radius: 8px; min-height: 28px; padding: 4px 4px; cursor: pointer;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-width: 0; transition: background .15s, color .15s; }
.f-seg button span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.f-seg-ico button { font-size: 10.5px; padding: 6px 2px 5px; }
.f-seg button:hover { color: var(--primary-text-color, #17202e); }
.f-seg button.on { background: var(--card-background-color, #fff); color: var(--primary-color, #0284c7); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,.16); }
.f-seg button:focus-visible { outline: 2px solid var(--primary-color, #0284c7); outline-offset: 1px; }
.f-seg svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.f-seg i { width: 16px; height: 16px; border-radius: 5px; border: 1px solid rgba(0,0,0,.15); box-sizing: border-box; }
`;
