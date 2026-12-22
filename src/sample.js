// An invented sample property, used for new cards and the demo. Not a real place.
export function sampleScene(e = {}) {
  return {
    north: 0,
    lot: [[-23, -16], [20, -18], [24, 14], [-22, 17]],
    objects: [
      { type: 'house', id: 'house', name: e.de ? 'Haus' : 'House', x: -4, z: -3, w: 11, d: 9, floors: 2, roof: 'gable', pitch: 40, windows: { front: 4, back: 3, left: 2, right: 2 }, door: 'front', ...(e.home ? { entity: e.home } : {}) },
      { type: 'building', id: 'garage', name: e.de ? 'Garage' : 'Garage', x: 9.5, z: -7, w: 6.5, d: 6, floors: 1, roof: 'shed', pitch: 8, wall_color: '#cfc8bd', roof_color: '#55595f', windows: { front: 1, back: 0, left: 1, right: 0 }, door: 'front', door_type: 'garage' },
      { type: 'carport', id: 'carport', name: 'Carport', x: 9.5, z: 3.5, w: 6, d: 5.6, h: 2.5, roof: 'flat' },
      { type: 'pv', id: 'pv_roof', name: e.de ? 'Dach-PV' : 'Roof PV', mount: 'roof', on: 'house', face: 'front', rows: 2, cols: 7, ...(e.pv ? { entity: e.pv } : {}) },
      { type: 'pv', id: 'pv_carport', name: 'Carport PV', mount: 'roof', on: 'carport', face: 'top', rows: 2, cols: 4, tilt: 12 },
      { type: 'pv', id: 'pv_field', name: e.de ? 'Freiflächen-PV' : 'Ground PV', mount: 'ground', x: -11, z: 10.5, rows: 1, cols: 8, stack: 2, tilt: 25 },
      { type: 'battery', id: 'battery', name: e.de ? 'Speicher' : 'Battery', x: 3, z: 2.2, ...(e.bat ? { entity: e.bat } : {}), ...(e.soc ? { soc_entity: e.soc } : {}) },
      { type: 'heatpump', id: 'heatpump', name: e.de ? 'Wärmepumpe' : 'Heat pump', x: -10.6, z: -2, rot: 90 },
      { type: 'wallbox', id: 'wallbox', name: 'Wallbox', x: 9.5, z: 3.8, car: true },
      { type: 'grid', id: 'grid', name: e.de ? 'Netz' : 'Grid', x: -19, z: -12.5, style: 'mast', ...(e.grid ? { entity: e.grid } : {}) },
      { type: 'path', id: 'drive', surface: 'gravel', width: 3.4, points: [[9.5, -10.5], [9.5, -17.5]] },
      { type: 'path', id: 'walk', surface: 'paving', width: 1.2, points: [[-5, 1.8], [-5.5, 7], [-2, 13], [0, 16.5]] },
      { type: 'area', id: 'terrace', surface: 'deck', points: [[-9.5, 1.6], [-6.5, 1.6], [-6.5, 5], [-9.5, 5]] },
      { type: 'area', id: 'pond', surface: 'water', points: [[-17, -9], [-13, -10], [-12, -6.5], [-15.5, -5.5]] },
      { type: 'hedge', id: 'hedge_s', height: 1.5, width: .9, points: [[-21, 15.5], [-3, 15.8]] },
      { type: 'hedge', id: 'hedge_e', height: 1.8, width: 1, points: [[22.4, 12], [19.2, -15.5]] },
      ...[[-19, 4, 1.2, 'deciduous'], [-16, 12, 1, 'conifer'], [16, 9, 1.1, 'deciduous'], [15.5, -13, 1.2, 'conifer'], [-8, -13, 1, 'blue'], [3, -14, 1.3, 'deciduous'], [18, 2, .8, 'slim'], [-20, -4, 1.1, 'conifer'], [6, 12, .9, 'deciduous']]
        .map(([x, z, size, kind], i) => ({ type: 'tree', id: `tree_${i + 1}`, x, z, size, kind })),
    ],
  };
}

/** Guess entities in a Home Assistant instance for a new card (getStubConfig). */
export function guessEntities(hass) {
  const st = hass && hass.states ? Object.values(hass.states) : [];
  const power = st.filter(s => s.entity_id.startsWith('sensor.') && (s.attributes.device_class === 'power' || /^(k?W)$/.test(s.attributes.unit_of_measurement || '')));
  const find = (list, re) => (list.find(s => re.test(s.entity_id + ' ' + (s.attributes.friendly_name || ''))) || {}).entity_id;
  return {
    weather: (st.find(s => s.entity_id.startsWith('weather.')) || {}).entity_id,
    pv: find(power, /solar|pv|photovolt/i),
    grid: find(power, /grid|netz|meter|zähler/i),
    bat: find(power, /batter|speicher|akku/i),
    soc: find(st.filter(s => s.attributes.device_class === 'battery' && s.entity_id.startsWith('sensor.')), /batter|speicher|akku|soc/i),
  };
}
