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
  building: 'M3.5 20V9.5L12 5l8.5 4.5V20M7 20v-7h10v7M7 16.5h10',
  carport: 'M2.5 9.5 21.5 6.5M5 9.2V20M19 7V20M8.5 20v-3l1-2.5h5l1 2.5v3M8.5 17h7',
  pv: 'M5.5 5h13L21 18H3zM9.5 5 8.5 18M14.5 5l1 13M4.2 11.5h15.6',
  wallbox: 'M5.5 3.5h8v17h-8zM8 7.5h3M13.5 12h1.5a2 2 0 0 1 2 2v3.3a1.6 1.6 0 0 0 3.2 0V9l-2-2',
  tree: 'M12 21v-5M12 3a5 5 0 0 0-4.7 6.7A3.6 3.6 0 0 0 9 16h6a3.6 3.6 0 0 0 1.7-6.3A5 5 0 0 0 12 3z',
  hedge: 'M3 19v-7a3 3 0 0 1 6-.5 3 3 0 0 1 6 0 3 3 0 0 1 6 .5v7zM9 14v5M15 14v5',
  path: 'M8.5 3c-3.5 5 5.5 8 2 13-1 1.5-1.8 3-2 5M15.5 3c-3.5 5 5.5 8 2 13-1 1.5-1.8 3-2 5',
  area: 'M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM9 10.5h.01M15 10.5h.01M12 14h.01',
  lot: 'M4 6.5 14 4l6 4.5L18 19 6 20z',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  magnet: 'M6 3.5v8.5a6 6 0 0 0 12 0V3.5h-4V12a2 2 0 0 1-4 0V3.5zM6 7.5h4M14 7.5h4',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9.5 9.5h5v5h-5z',
  collapse: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  cube: 'M12 3 4 7.5v9L12 21l8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  plan: 'M4 4h16v16H4zM4 10.5h7V4M11 14.5V20M15 10.5h5',
  split: 'M4 4h16v16H4zM4 12h16',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5.5M12 7.6v.2',
  chev: 'M9 6l6 6-6 6',
  o_single: 'M6.5 4.5h11v15h-11zM5 19.5h14', o_double: 'M4 5h16v14H4zM12 5v14', o_pano: 'M3 4.5h18v15H3zM7.5 14.5l3.5-3.5M12.5 16l4.5-4.5',
  o_round: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM5 12h14M12 5v14', o_door: 'M7 3.5h10v17H7zM9.5 6.5h5v4h-5zM14.6 13v.6',
  o_patio: 'M4 3.5h16v17H4zM12 3.5v17M9.6 12v1.2M14.4 12v1.2', o_garage: 'M3.5 5.5h17v15h-17zM3.5 9.5h17M3.5 13.2h17M3.5 16.9h17',
  r_gable: 'M3 12.5 12 5l9 7.5M5.5 12v7.5h13V12', r_hip: 'M3 12.5 7.5 6h9l4.5 6.5M5.5 12.5v7h13v-7',
  r_shed: 'M3 12 21 6.5M5.5 11.5v8h13V7.5', r_flat: 'M3 9h18M5.5 9v10.5h13V9', r_pyramid: 'M3 12.5 12 4l9 8.5M12 4v8.5M5.5 12.5v7h13v-7',
};
export const iconPath = name => P[name] || P.dot;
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
