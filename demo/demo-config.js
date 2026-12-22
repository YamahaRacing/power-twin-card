// Card configuration for the demo: the invented sample property with simulated sensors bound to it.
import { sampleScene } from '../src/sample.js';

export function demoConfig(lang) {
  const de = lang === 'de', scene = sampleScene({ de, pv: 'sensor.demo_pv_roof', grid: 'sensor.demo_grid_power', bat: 'sensor.demo_battery_power', soc: 'sensor.demo_battery_soc' });
  const bind = (id, entity) => { const o = scene.objects.find(x => x.id === id); if (o) o.entity = entity; };
  bind('pv_carport', 'sensor.demo_pv_carport'); bind('pv_field', 'sensor.demo_pv_ground');
  bind('heatpump', 'sensor.demo_heatpump_power'); bind('wallbox', 'sensor.demo_wallbox_power');
  return {
    type: 'custom:power-twin-card', title: de ? 'Zuhause' : 'Home', weather: 'weather.demo', language: lang, header: { date: true, clock: true, weather: true },
    scene,
    // icons are built-in names here because the demo page has no <ha-icon>; in Home Assistant use mdi:… names
    menu: [
      { name: de ? 'Licht' : 'Lights', icon: 'bulb', color: '#fde68a', tap_action: { action: 'toggle', entity: 'light.demo_living' } },
      { name: de ? 'Heizung' : 'Heating', icon: 'thermo', color: '#fb923c', tap_action: { action: 'more-info', entity: 'climate.demo_living' } },
      { name: de ? 'Verlauf' : 'History', icon: 'chart', color: '#7dd3fc', tap_action: { action: 'navigate', navigation_path: '#history' } },
      { name: 'Popup', icon: 'info', color: '#c084fc', tap_action: { action: 'fire-dom-event', browser_mod: { service: 'browser_mod.popup', data: { title: 'Hello', content: 'browser_mod popup' } } } },
    ],
  };
}
