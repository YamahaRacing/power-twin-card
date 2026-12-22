// Card configuration for the demo: the invented sample property with simulated sensors bound to it.
import { sampleScene } from '../src/sample.js';

export function demoConfig(lang) {
  const de = lang === 'de', scene = sampleScene({ de, pv: 'sensor.demo_pv_roof', grid: 'sensor.demo_grid_power', bat: 'sensor.demo_battery_power', soc: 'sensor.demo_battery_soc' });
  const bind = (id, entity) => { const o = scene.objects.find(x => x.id === id); if (o) o.entity = entity; };
  bind('pv_carport', 'sensor.demo_pv_carport'); bind('pv_field', 'sensor.demo_pv_ground');
  bind('heatpump', 'sensor.demo_heatpump_power'); bind('wallbox', 'sensor.demo_wallbox_power');
  const room = (k, name, icon, extra = {}) => ({ name, icon, light: `light.demo_${k}`, climate: `climate.demo_${k}`, ...extra });
  return {
    type: 'custom:power-twin-card', title: de ? 'Zuhause' : 'Home', weather: 'weather.demo', language: lang,
    scene,
    rooms: [
      room('living', de ? 'Wohnzimmer' : 'Living room', 'mdi:sofa', { lights: ['light.demo_living_floor', 'light.demo_living_shelf'], covers: ['cover.demo_living'] }),
      room('kitchen', de ? 'Küche' : 'Kitchen', 'mdi:silverware-fork-knife'),
      room('bedroom', de ? 'Schlafzimmer' : 'Bedroom', 'mdi:bed'),
      room('kids', de ? 'Kinderzimmer' : 'Kids room', 'mdi:teddy-bear'),
      room('office', de ? 'Büro' : 'Office', 'mdi:desk', { windows: ['binary_sensor.demo_office_window'] }),
      room('bath', de ? 'Bad' : 'Bathroom', 'mdi:shower'),
    ],
    menu: [
      { type: 'rooms' }, { type: 'energy' },
      { name: de ? 'Garage' : 'Garage', icon: 'mdi:garage', tap_action: { action: 'toggle', entity: 'cover.demo_garage' } },
      { name: 'Popup', icon: 'mdi:card-text', tap_action: { action: 'fire-dom-event', browser_mod: { service: 'browser_mod.popup', data: { title: 'Hello', content: 'browser_mod popup' } } } },
    ],
  };
}
