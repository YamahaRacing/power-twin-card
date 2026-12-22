// Small built-in line icons (own drawings, 24x24) so the card works without Home Assistant's icon set.
// Configured icons like "mdi:sofa" use <ha-icon> when available.
const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20',
  sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  grid: 'M8 21 12 3l4 18M6.5 8h11M5 13h14M9.5 15 16 21M14.5 15 8 21',
  battery: 'M9 3.5h6M7 5.5h10v15H7zM10 11h4M10 15h4',
  bolt: 'M13 2 4.5 13.5H12L10.5 22 19 10.5h-7.5z',
  rooms: 'M3.5 3.5h7v7h-7zM13.5 3.5h7v7h-7zM3.5 13.5h7v7h-7zM13.5 13.5h7v7h-7z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z',
  thermo: 'M12 3a2 2 0 0 0-2 2v9.3a4 4 0 1 0 4 0V5a2 2 0 0 0-2-2zM12 10v7',
  window: 'M5 3.5h14v17H5zM12 3.5v17M5 12h14',
  blind: 'M4 3.5h16M5.5 3.5v13h13v-13M5.5 7.5h13M5.5 11.5h13M12 16.5v4',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', stop: 'M7 7h10v10H7z',
  heat: 'M12 3c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-2 1-3 1.5-4 .5 1.5 1.5 2 2 2-.5-2 0-4.5.5-6.5z',
  chart: 'M4 20h16M6 16l4-5 3 3 5-7',
  dot: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  heatpump: 'M3.5 6h17v12h-17zM9.5 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM15.5 9.5h2.5M15.5 12h2.5M15.5 14.5h2.5',
  car: 'M4 16.5V12l2-5h12l2 5v4.5M4 16.5h16M7 16.5V19M17 16.5V19M4 12h16',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', back: 'M15 5l-7 7 7 7', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  copy: 'M8 8h11v12H8zM5 16V4h11',
};
export function svgIcon(name, cls = '') {
  const d = P[name] || P.dot;
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
}
/** Icon from configuration: mdi:... via ha-icon if present, else a built-in fallback. */
export function anyIcon(icon, fallback = 'dot') {
  if (icon && /^[a-z]+:/.test(icon) && customElements.get('ha-icon')) return `<ha-icon class="ico" icon="${escapeHtml(icon)}"></ha-icon>`;
  if (icon && P[icon]) return svgIcon(icon);
  return svgIcon(fallback);
}
export function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
