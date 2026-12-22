import { PowerTwinCard } from './card.js';
import { PowerTwinCardEditor } from './editor/editor.js';

/* global __VERSION__ */
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
if (!customElements.get('power-twin-card')) customElements.define('power-twin-card', PowerTwinCard);
if (!customElements.get('power-twin-card-editor')) customElements.define('power-twin-card-editor', PowerTwinCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === 'power-twin-card')) {
  window.customCards.push({
    type: 'power-twin-card', name: 'Power Twin', preview: false,
    description: 'Live 3D digital twin of your house and property with animated power flows, your own menu buttons and a visual configurator.',
    documentationURL: 'https://github.com/YamahaRacing/power-twin-card',
  });
}
console.info(`%c POWER TWIN %c ${VERSION} `, 'background:#f5a524;color:#111;border-radius:4px 0 0 4px;padding:2px 6px;font-weight:700', 'background:#12172d;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px');
