// A pretend Home Assistant for the demo page: invented entities whose values follow the time of day.
// Nothing here comes from a real installation.
const S = {};
const set = (id, state, attributes = {}) => { S[id] = { entity_id: id, state: String(state), attributes, last_updated: new Date().toISOString() }; };

function solar(h) { return Math.max(0, Math.sin((h - 6.2) / 13.6 * Math.PI)) ** 1.3; }
export function simulate(now = new Date()) {
  const h = now.getHours() + now.getMinutes() / 60, sun = solar(h), wob = Math.sin(now.getTime() / 9000) * .06;
  const pvRoof = 6200 * sun * (1 + wob), pvCar = 1900 * sun * (1 - wob), pvField = 4300 * sun;
  const hp = 600 + 900 * (h < 7 || h > 18 ? 1 : .4) + 120 * Math.sin(now.getTime() / 20000);
  const ev = h > 10 && h < 15 && sun > .55 ? 7200 : 0;
  const base = 420 + (h > 6.5 && h < 8.5 ? 1100 : 0) + (h > 17.5 && h < 21 ? 900 : 0);
  const home = base + hp + ev, pv = pvRoof + pvCar + pvField;
  let soc = +(S['sensor.demo_battery_soc']?.state ?? 58), bat = 0;   // + = discharging
  const surplus = pv - home;
  if (surplus > 0 && soc < 100) bat = -Math.min(surplus, 5000); else if (surplus < 0 && soc > 8) bat = Math.min(-surplus, 4600);
  soc = Math.max(5, Math.min(100, soc - bat / 10000 * .02));
  const grid = home - pv - bat;
  set('sensor.demo_pv_roof', pvRoof.toFixed(0), { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Roof PV' });
  set('sensor.demo_pv_carport', (pvCar / 1000).toFixed(3), { unit_of_measurement: 'kW', device_class: 'power', friendly_name: 'Carport PV' });
  set('sensor.demo_pv_ground', pvField.toFixed(0), { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Ground PV' });
  set('sensor.demo_grid_power', grid.toFixed(0), { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Grid' });
  set('sensor.demo_battery_power', bat.toFixed(0), { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Battery power' });
  set('sensor.demo_battery_soc', soc.toFixed(1), { unit_of_measurement: '%', device_class: 'battery', friendly_name: 'Battery' });
  set('sensor.demo_heatpump_power', hp.toFixed(0), { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Heat pump' });
  set('sensor.demo_wallbox_power', ev.toFixed(0), { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Wallbox' });
  return S;
}

export function createHass(lang = 'en') {
  set('weather.demo', 'partlycloudy', { temperature: 7.5, temperature_unit: '°C', cloud_coverage: 35, wind_speed: 12, friendly_name: 'Demo weather' });
  const rooms = { living: 'Living room', kitchen: 'Kitchen', bedroom: 'Bedroom', kids: 'Kids room', office: 'Office', bath: 'Bathroom' };
  for (const [k, n] of Object.entries(rooms)) {
    set(`light.demo_${k}`, k === 'living' || k === 'kitchen' ? 'on' : 'off', { friendly_name: `${n} ceiling`, brightness: 180 });
    set(`climate.demo_${k}`, 'heat', { friendly_name: n, current_temperature: 20 + Math.random() * 2, temperature: 21, hvac_action: k === 'bath' ? 'heating' : 'idle' });
  }
  set('light.demo_living_floor', 'on', { friendly_name: 'Floor lamp', brightness: 120 });
  set('light.demo_living_shelf', 'off', { friendly_name: 'Shelf LEDs' });
  set('cover.demo_living', 'open', { friendly_name: 'Terrace blind', current_position: 100 });
  set('binary_sensor.demo_office_window', 'on', { friendly_name: 'Office window', device_class: 'window' });
  set('cover.demo_garage', 'closed', { friendly_name: 'Garage door' });
  simulate();
  const listeners = new Set();
  const hass = {
    states: S, language: lang, locale: { language: lang }, config: { latitude: 47.5, longitude: 8.5, time_zone: 'Europe/Zurich' },
    themes: { darkMode: false }, user: { name: 'Demo' },
    formatEntityState: st => ({ partlycloudy: lang === 'de' ? 'Leicht bewölkt' : 'Partly cloudy' }[st.state] || st.state),
    callService: async (domain, service, data = {}) => {
      const ids = [].concat(data.entity_id || []);
      for (const id of ids) {
        const st = S[id]; if (!st) continue;
        if (service === 'toggle') st.state = st.state === 'on' ? 'off' : 'on';
        else if (service === 'turn_on') { st.state = 'on'; if (data.brightness_pct != null) st.attributes = { ...st.attributes, brightness: Math.round(data.brightness_pct * 2.55) }; }
        else if (service === 'turn_off') st.state = 'off';
        else if (service === 'set_temperature') st.attributes = { ...st.attributes, temperature: data.temperature };
        else if (service === 'open_cover') st.attributes = { ...st.attributes, current_position: 100 };
        else if (service === 'close_cover') st.attributes = { ...st.attributes, current_position: 0 };
      }
      console.log('[demo] service', domain + '.' + service, data);
      hass._bump();
    },
    callWS: async msg => {
      if (msg.type !== 'history/history_during_period') return {};
      const out = {}, t0 = Date.parse(msg.start_time), backup = JSON.stringify(S);
      for (const id of msg.entity_ids) out[id] = [];
      for (let t = t0; t < Date.now(); t += 10 * 60e3) {
        const snap = simulate(new Date(t));
        for (const id of msg.entity_ids) out[id].push({ s: snap[id].state, lu: t / 1000 });
      }
      Object.assign(S, JSON.parse(backup));
      return out;
    },
    _bump() { const next = { ...hass, states: { ...S } }; Object.setPrototypeOf(next, Object.getPrototypeOf(hass)); listeners.forEach(f => f(next)); },
    _on(f) { listeners.add(f); },
  };
  return hass;
}
