// UI texts in English and German. Language: config.language, else Home Assistant's language, else English.
const T = {
  en: {
    home: 'Home', pv: 'Solar', grid: 'Grid', battery: 'Battery', heatpump: 'Heat pump', wallbox: 'Wallbox',
    import: 'import', export: 'export', idle: 'idle', charging: 'charging', discharging: 'discharging', self: 'self-sufficient',
    rooms: 'Rooms', energy: 'Energy', close: 'Close', no_rooms: 'No rooms configured yet. Add them in the card editor under “Rooms”.',
    lights_on: n => (n === 1 ? '1 light on' : `${n} lights on`), all_off: 'all off', heating: 'heating', window_open: 'window open',
    open: 'open', closed: 'closed', target: 'target', scenes: 'Scenes', today: 'Last 24 hours', live: 'Live', sources: 'Devices',
    no_energy: 'Bind PV, grid or battery sensors to objects in the scene to see power flows here.', configure: 'Edit the card to build your property.',
    // editor
    tab_general: 'General', tab_scene: 'Property', tab_rooms: 'Rooms', tab_menu: 'Menu',
    title: 'Title', weather: 'Weather entity', language: 'Language', auto: 'Automatic', quality: 'Graphics quality', q_auto: 'Automatic', q_low: 'Battery saver', q_high: 'High',
    height: 'Height (CSS, e.g. 600px or 80vh)', add: 'Add', remove: 'Remove', duplicate: 'Duplicate', up: 'Up', down: 'Down', name: 'Name', icon: 'Icon',
    light: 'Main light', lights: 'More lights (comma separated)', climate: 'Thermostat', temperature: 'Temperature sensor', humidity: 'Humidity sensor',
    covers: 'Covers / blinds (comma separated)', windows_e: 'Window contacts (comma separated)', room: 'Room',
    menu_hint: 'Buttons in the bar at the bottom. “Rooms” and “Energy” open the built-in panels; your own buttons run any Home Assistant action, e.g. open a browser_mod popup.',
    builtin: 'Type', b_rooms: 'Rooms panel', b_energy: 'Energy panel', b_custom: 'Own action', action: 'Action',
    a_none: 'Nothing', a_more: 'More info', a_toggle: 'Toggle', a_nav: 'Navigate', a_url: 'Open URL', a_call: 'Perform action', a_dom: 'Fire DOM event (browser_mod)',
    entity: 'Entity', nav_path: 'Path (e.g. /lovelace/1)', url: 'URL', service: 'Action (e.g. script.turn_on)', data: 'Data (JSON)', target_e: 'Target entity',
    // scene editor
    lot: 'Property', north: 'North (degrees from plan top, clockwise)', ground_color: 'Lawn colour', fullscreen: 'Full screen', exit_full: 'Back to the dialog',
    t_house: 'House', t_building: 'Building', t_carport: 'Carport', t_pv: 'PV', t_battery: 'Battery', t_grid: 'Grid', t_heatpump: 'Heat pump', t_wallbox: 'Wallbox',
    t_tree: 'Tree', t_hedge: 'Hedge', t_path: 'Path', t_area: 'Area',
    x: 'X (m)', z: 'Z (m)', rot: 'Rotation (°)', w: 'Width (m)', d: 'Depth (m)', h: 'Height (m)', floors: 'Floors', roof: 'Roof', pitch: 'Roof pitch (°)', overhang: 'Overhang (m)',
    wall_color: 'Wall colour', roof_color: 'Roof colour', color: 'Colour', win_front: 'Windows front', win_back: 'Windows back', win_left: 'Windows left', win_right: 'Windows right',
    door: 'Door', door_type: 'Door type', d_door: 'Door', d_garage: 'Garage door', none: 'none', front: 'front', back: 'back', left: 'left', right: 'right', top: 'top',
    r_gable: 'Gable', r_hip: 'Hip', r_shed: 'Shed (mono-pitch)', r_flat: 'Flat', r_pyramid: 'Pyramid',
    mount: 'Mounting', m_roof: 'On a roof', m_ground: 'Ground', on: 'Roof of', face: 'Roof side', rows: 'Rows', cols: 'Modules per row', portrait: 'Portrait modules', tilt: 'Tilt (°)',
    offset_u: 'Shift along roof (m)', offset_v: 'Shift up the roof (m)', stack: 'Modules stacked per table', row_gap: 'Gap between tables (m)', mheight: 'Front edge height (m)',
    power_entity: 'Power sensor (W or kW)', soc_entity: 'State of charge sensor (%)', invert: 'Invert sign', grid_hint: 'positive = import from grid', bat_hint: 'positive = discharging',
    style: 'Style', s_mast: 'Pole', s_box: 'Meter cabinet', car: 'Car parked', car_color: 'Car colour', size: 'Size', kind: 'Kind',
    k_deciduous: 'Deciduous', k_conifer: 'Conifer', k_blue: 'Blue spruce', k_slim: 'Slim conifer', width: 'Width (m)', surface: 'Surface',
    s_gravel: 'Gravel', s_paving: 'Paving', s_asphalt: 'Asphalt', s_sand: 'Sand', s_deck: 'Wooden deck', s_water: 'Water', s_meadow: 'Meadow',
    house_entity: 'Consumption sensor (optional, else calculated)',
    plan_hint: 'Drag to move · corner handle = size · round handle = rotate · drag the background to pan, wheel to zoom. Points: drag, + inserts, double-click deletes.',
    lot_hint: 'Click the lawn to edit the property border.', reset_lot: 'Rectangle', objects: 'Objects', preview: '3D preview', sim_time: 'Time of day', sim_weather: 'Weather',
    w_live: 'Live', w_sunny: 'Sun', w_cloudy: 'Clouds', w_rainy: 'Rain', w_snowy: 'Snow', w_fog: 'Fog', w_lightning: 'Storm', now: 'now',
  },
  de: {
    home: 'Haus', pv: 'Solar', grid: 'Netz', battery: 'Speicher', heatpump: 'Wärmepumpe', wallbox: 'Wallbox',
    import: 'Bezug', export: 'Einspeisung', idle: 'Ruhe', charging: 'lädt', discharging: 'entlädt', self: 'eigen',
    rooms: 'Räume', energy: 'Energie', close: 'Schließen', no_rooms: 'Noch keine Räume. Im Karteneditor unter „Räume“ anlegen.',
    lights_on: n => (n === 1 ? '1 Licht an' : `${n} Lichter an`), all_off: 'alles aus', heating: 'heizt', window_open: 'Fenster offen',
    open: 'offen', closed: 'zu', target: 'Soll', scenes: 'Szenen', today: 'Letzte 24 Stunden', live: 'Live', sources: 'Geräte',
    no_energy: 'PV-, Netz- oder Speicher-Sensoren an Objekte der Szene binden, dann erscheinen hier die Leistungsflüsse.', configure: 'Karte bearbeiten, um das eigene Grundstück zu bauen.',
    tab_general: 'Allgemein', tab_scene: 'Grundstück', tab_rooms: 'Räume', tab_menu: 'Menü',
    title: 'Titel', weather: 'Wetter-Entität', language: 'Sprache', auto: 'Automatisch', quality: 'Grafikqualität', q_auto: 'Automatisch', q_low: 'Sparmodus', q_high: 'Hoch',
    height: 'Höhe (CSS, z. B. 600px oder 80vh)', add: 'Hinzufügen', remove: 'Entfernen', duplicate: 'Duplizieren', up: 'Hoch', down: 'Runter', name: 'Name', icon: 'Icon',
    light: 'Hauptlicht', lights: 'Weitere Lampen (mit Komma getrennt)', climate: 'Thermostat', temperature: 'Temperatursensor', humidity: 'Feuchtesensor',
    covers: 'Rollläden / Jalousien (mit Komma getrennt)', windows_e: 'Fensterkontakte (mit Komma getrennt)', room: 'Raum',
    menu_hint: 'Knöpfe in der Leiste unten. „Räume“ und „Energie“ öffnen die eingebauten Bereiche; eigene Knöpfe führen eine beliebige Home-Assistant-Aktion aus, z. B. ein browser_mod-Popup.',
    builtin: 'Art', b_rooms: 'Bereich Räume', b_energy: 'Bereich Energie', b_custom: 'Eigene Aktion', action: 'Aktion',
    a_none: 'Nichts', a_more: 'Details', a_toggle: 'Umschalten', a_nav: 'Navigieren', a_url: 'Adresse öffnen', a_call: 'Aktion ausführen', a_dom: 'DOM-Ereignis (browser_mod)',
    entity: 'Entität', nav_path: 'Pfad (z. B. /lovelace/1)', url: 'Adresse', service: 'Aktion (z. B. script.turn_on)', data: 'Daten (JSON)', target_e: 'Ziel-Entität',
    lot: 'Grundstück', north: 'Norden (Grad von Plan-oben im Uhrzeigersinn)', ground_color: 'Rasenfarbe', fullscreen: 'Vollbild', exit_full: 'Zurück zum Dialog',
    t_house: 'Haus', t_building: 'Gebäude', t_carport: 'Carport', t_pv: 'PV', t_battery: 'Speicher', t_grid: 'Netz', t_heatpump: 'Wärmepumpe', t_wallbox: 'Wallbox',
    t_tree: 'Baum', t_hedge: 'Hecke', t_path: 'Weg', t_area: 'Fläche',
    x: 'X (m)', z: 'Z (m)', rot: 'Drehung (°)', w: 'Breite (m)', d: 'Tiefe (m)', h: 'Höhe (m)', floors: 'Geschosse', roof: 'Dach', pitch: 'Dachneigung (°)', overhang: 'Überstand (m)',
    wall_color: 'Wandfarbe', roof_color: 'Dachfarbe', color: 'Farbe', win_front: 'Fenster vorn', win_back: 'Fenster hinten', win_left: 'Fenster links', win_right: 'Fenster rechts',
    door: 'Tür', door_type: 'Türart', d_door: 'Tür', d_garage: 'Garagentor', none: 'keine', front: 'vorn', back: 'hinten', left: 'links', right: 'rechts', top: 'oben',
    r_gable: 'Satteldach', r_hip: 'Walmdach', r_shed: 'Pultdach', r_flat: 'Flachdach', r_pyramid: 'Zeltdach',
    mount: 'Montage', m_roof: 'Auf einem Dach', m_ground: 'Freifläche', on: 'Dach von', face: 'Dachseite', rows: 'Reihen', cols: 'Module je Reihe', portrait: 'Module hochkant', tilt: 'Neigung (°)',
    offset_u: 'Verschieben entlang des Dachs (m)', offset_v: 'Verschieben dachaufwärts (m)', stack: 'Module übereinander je Tisch', row_gap: 'Abstand der Tische (m)', mheight: 'Höhe der Vorderkante (m)',
    power_entity: 'Leistungssensor (W oder kW)', soc_entity: 'Ladestand-Sensor (%)', invert: 'Vorzeichen umkehren', grid_hint: 'positiv = Bezug aus dem Netz', bat_hint: 'positiv = Entladen',
    style: 'Bauart', s_mast: 'Strommast', s_box: 'Zählerschrank', car: 'Auto steht da', car_color: 'Autofarbe', size: 'Größe', kind: 'Art',
    k_deciduous: 'Laubbaum', k_conifer: 'Nadelbaum', k_blue: 'Blaufichte', k_slim: 'Schmale Konifere', width: 'Breite (m)', surface: 'Belag',
    s_gravel: 'Kies', s_paving: 'Pflaster', s_asphalt: 'Asphalt', s_sand: 'Sand', s_deck: 'Holzdeck', s_water: 'Wasser', s_meadow: 'Wiese',
    house_entity: 'Verbrauchssensor (optional, sonst berechnet)',
    plan_hint: 'Ziehen = verschieben · Eckgriff = Größe · runder Griff = drehen · Hintergrund ziehen = verschieben, Mausrad = zoomen. Punkte: ziehen, + fügt ein, Doppelklick löscht.',
    lot_hint: 'Auf den Rasen klicken, um die Grundstücksgrenze zu bearbeiten.', reset_lot: 'Rechteck', objects: 'Objekte', preview: '3D-Vorschau', sim_time: 'Tageszeit', sim_weather: 'Wetter',
    w_live: 'Live', w_sunny: 'Sonne', w_cloudy: 'Wolken', w_rainy: 'Regen', w_snowy: 'Schnee', w_fog: 'Nebel', w_lightning: 'Gewitter', now: 'jetzt',
  },
};

export function lang(config, hass) {
  const l = (config && config.language && config.language !== 'auto' ? config.language : (hass && (hass.locale?.language || hass.language))) || navigator.language || 'en';
  return String(l).toLowerCase().startsWith('de') ? 'de' : 'en';
}
export function tr(l) { const t = T[l] || T.en; return (k, ...a) => { const v = t[k] ?? T.en[k] ?? k; return typeof v === 'function' ? v(...a) : v; }; }

export function fmtW(w, l) {
  const a = Math.abs(w || 0), n = (v, d) => v.toLocaleString(l === 'de' ? 'de-DE' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  return a < 1000 ? `${n(Math.round(a), 0)} W` : `${n(a / 1000, a < 10000 ? 2 : 1)} kW`;
}
