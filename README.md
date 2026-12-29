# Power Twin

[![GitHub release](https://img.shields.io/github/v/release/YamahaRacing/power-twin-card?style=flat-square)](https://github.com/YamahaRacing/power-twin-card/releases)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=flat-square)](https://github.com/hacs/integration)
[![HACS validation](https://img.shields.io/github/actions/workflow/status/YamahaRacing/power-twin-card/validate.yml?label=HACS&style=flat-square)](https://github.com/YamahaRacing/power-twin-card/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

A **live digital twin of your house and property** for Home Assistant. A
three.js scene shows your buildings, PV arrays, battery, heat pump, wallbox and
grid connection, with animated power flow between them. Sun, moon, seasons and
weather come from Home Assistant.

Your own property is drawn in a **visual configurator** inside the card editor.
Drag buildings, rotate them, edit the lot outline and add trees, hedges, paths
and surfaces. You never write any code; the scene is stored as plain card YAML.

![45 second tour: live power flow, day and night, weather, the configurator and your own menu buttons](docs/tour.gif)

The same tour as a [sharper video](docs/tour.mp4) (6.5 MB).

### How the configurator works

Place, drag, resize and rotate objects, put PV on a roof and pick its sensor, arrange windows, shape the lot and preview time and weather:

![Tour of the configurator: placing a building, handles, inspector, PV with a sensor, windows, lot outline, time and weather, 3D view](docs/tour-editor.gif)

Also as a [sharper video](docs/tour-editor.mp4).

![Power Twin at daytime: house, garage, carport, three PV arrays and live power flow](docs/card-day.jpg)

<details>
<summary>More screenshots: night and snow, configurator, menu buttons</summary>

**Night and snow**: the moon follows its real position, and lights and the door lamp switch on.

![The same property at night with snow](docs/card-night-snow.jpg)

**Configurator**: palette, plan view with handles, inspector for the selected object and a live 3D preview.

![Scene configurator in full screen mode](docs/configurator.jpg)

**Menu buttons**: your own buttons with icon, colour and action; position and size of the bar are adjustable.

![Menu tab of the card editor with four custom buttons](docs/menu.jpg)

</details>

> This is a **custom dashboard card** (frontend plugin). It is not an integration and not a Supervisor add-on.

## Features

- 🏡 **Configurable 3D scene**: houses and outbuildings with gable, hip, shed, flat or pyramid roofs; windows per side; doors and garage doors; carports.
- ☀️ **PV arrays** on any roof face, on flat roofs (tilted rows) or on ground mounts.
- 🔋 **Battery** with state of charge, **heat pump**, **wallbox** with car, **grid** as mast or meter box.
- ⚡ **Animated power flow**: lines to and from the house; direction and speed follow the live values.
- 🌗 **Real sun and moon position** from your HA location, **seasons** (grass, snow) and **weather** (clouds, rain, snow, fog, lightning, wind) from a `weather.*` entity.
- 🧭 **Visual configurator** in the card editor: object palette (pick, then click in the plan), handles to move, size and rotate, lot polygon, inspector with grouped settings, undo and redo, 3D preview with time and weather simulation, full screen mode.
- 🔘 **Bottom menu with your own buttons**: pick name, icon and colour, and bind any action (more-info, toggle, navigate, URL, perform-action or `fire-dom-event`, for example to open a browser_mod popup). The card ships no panels of its own; where a button leads is up to you.
- 🌍 English and German, picked from the HA language.
- 📦 A single self-contained JS file (three.js is bundled).

## Installation

### HACS

1. Open **HACS** and search for **Power Twin**.
2. Download it and reload the browser.

If the card is not listed there yet, add it as a custom repository first:
**HACS → ⋮ → Custom repositories**, URL
`https://github.com/YamahaRacing/power-twin-card`, category **Dashboard**.

HACS adds the resource automatically. If it does not, add it under
**Settings → Dashboards → ⋮ → Resources**:
URL `/hacsfiles/power-twin-card/power-twin-card.js`, type **JavaScript Module**.

### Marketplace (custom repository)

On Home Assistant installations that have the built-in **Marketplace** instead
of HACS, the steps are the same: add
`https://github.com/YamahaRacing/power-twin-card` as a custom repository with
the category for dashboard plugins, then install **Power Twin** and reload the
browser. The Marketplace stores the file under
`config/www/community/power-twin-card/` and adds the resource
`/local/community/power-twin-card/power-twin-card.js` itself. Tested with
Home Assistant 2026.12.3 and release v0.1.1.

### Manual

1. Download `power-twin-card.js` from the [latest release](https://github.com/YamahaRacing/power-twin-card/releases) and copy it to `config/www/`.
2. Add the resource `/local/power-twin-card.js` (type **JavaScript Module**).

## Quick start

Add a card and pick **Power Twin** from the card picker. The card starts with a
sample property and tries to match your power sensors. Then open the **Scene**
tab of the editor and draw your own property.

The card works best on its own dashboard view in **panel** mode. By default it
fills the screen height; set `height` to change that.

## Configuration

```yaml
type: custom:power-twin-card
title: Home              # optional, shown top left
header:                  # all optional and off by default
  date: true             # date under the title
  clock: true            # clock top right
  weather: true          # temperature and weather under the clock
weather: weather.home    # optional: clouds, rain, snow, temperature
language: en             # en | de (default: HA language)
quality: auto            # auto | low | high
height: 600px            # any CSS height
scene:
  north: 0               # compass direction of the plan's "up", degrees
  lot: [[-20, -15], [20, -15], [20, 15], [-20, 15]]
  objects:
    - type: house
      id: house
      name: House
      entity: sensor.house_power   # optional; otherwise PV + grid + battery
      x: 0
      z: 0
      rot: 0
      w: 11
      d: 8.5
      floors: 2
      roof: gable
    - type: pv
      id: pv_roof
      entity: sensor.pv_power
      mount: roof
      "on": house
      face: front
      rows: 2
      cols: 7
    - type: battery
      id: battery
      entity: sensor.battery_power
      soc_entity: sensor.battery_soc
      x: 7
      z: 2
    - type: grid
      id: grid
      entity: sensor.grid_power
      x: -14
      z: 12
menu:
  - name: Garage
    icon: mdi:garage
    color: '#f5a524'
    tap_action:
      action: toggle
      entity: cover.garage
```

Quote the key `"on"` in YAML. Unquoted, YAML reads it as `true`. The
configurator writes it correctly for you.

### Coordinates

All sizes are in **metres**. On the plan, `x` points right and `z` points down.
`rot` turns an object clockwise in degrees. The **front** of a building faces
`+z` before it is rotated. `north` sets which compass direction the plan's
up-axis points to (0 = north, 90 = east). Sun and shadows depend on it.

### Power sign conventions

| Object   | Positive value means | Use `invert: true` if your sensor… |
|----------|----------------------|------------------------------------|
| `pv`     | production           | –                                  |
| `grid`   | import from the grid | reports export as positive         |
| `battery`| discharging          | reports charging as positive       |
| `heatpump`, `wallbox` | consumption | –                            |

Units W, kW and MW are converted automatically.

### Scene objects

Every object has `type`, `id` (unique) and, except polylines, `x`, `z` and `rot`. Objects that show a value also take `label: false`, which hides their label in the picture (handy for house and grid when the balance rail already shows them).

| Type | Main options |
|------|--------------|
| `house` | `name`, `entity` (house consumption), `w`, `d`, `floors` (1–4), `roof` (`gable`, `hip`, `shed`, `flat`, `pyramid`), `pitch`, `overhang`, `wall_color`, `roof_color`, `windows: {front, back, left, right}`, `door` (`front`/`back`/`left`/`right`/`none`), `door_type` (`door`/`garage`) |
| `building` | as `house`, without `entity`. Garages, sheds, workshops |
| `carport` | `w`, `d`, `h`, `roof` (`flat`, `shed`, `gable`), `pitch`, `color`, `roof_color` |
| `pv` | `entity`, `mount` (`roof`/`ground`), `rows`, `cols`, `tilt`, `portrait`. Roof: `on` (id of a house, building or carport), `face` (`front`/`back`/`top`), `offset_u`, `offset_v`. Ground: `x`, `z`, `rot`, `stack`, `row_gap`, `height` |
| `battery` | `entity`, `soc_entity`, `invert` |
| `grid` | `entity`, `invert`, `style`: `mast` (pole with overhead line) or `box` (house connection box; within 2 m of a house or building wall it mounts on that wall) |
| `heatpump` | `entity` |
| `wallbox` | `entity`, `car` (bool), `car_color` |
| `tree` | `kind` (`deciduous`, `conifer`, `blue`, `slim`), `size` |
| `hedge` | `points: [[x, z], …]`, `height`, `width` |
| `path` | `points`, `width`, `surface` (`gravel`, `paving`, `asphalt`, `sand`) |
| `area` | `points` (polygon), `surface` (`paving`, `gravel`, `asphalt`, `sand`, `deck`, `water`, `meadow`) |

### Windows and doors

By default a building spreads its windows evenly from `windows: {front, back, left, right}` and puts one door on the `door` side.
To arrange them freely, drag them in the facade drawing of the configurator. That stores an `openings` list, which then replaces the automatic layout:

```yaml
openings:
  - { side: front, kind: door, type: door, u: -1.4, y: 0, w: 1.05, h: 2.1 }
  - { side: front, kind: window, type: double, u: 2.5, y: 0.9, w: 1.8, h: 1.25 }
```

`u` is the horizontal position seen from outside (0 = middle of the facade), `y` the bottom edge above the ground floor, both in metres.
Window types: `single`, `double`, `pano`, `round`. Door types: `door`, `patio`, `garage`.
Other types fall back to `single` and `door`, and values that are not numbers fall back to the default size.

### Menu

`menu` is a list of your own buttons at the bottom of the card. The card has no
built-in panels: each button runs the `tap_action` you give it, so navigation,
popups and switching are entirely yours.

| Option | Description |
|--------|-------------|
| `name`, `icon` | Label and icon (`mdi:…`) |
| `color` | Icon colour, any CSS colour |
| `entity` | Optional. The button lights up while this entity is active (`on`, `open`, `home`, `playing` …). A `toggle` action lights up with its own entity |
| `tap_action` | What a tap does, same keys as in core cards |

`menu_style` changes the bar as a whole:

| Option | Description |
|--------|-------------|
| `position` | `left`, `center` (default) or `right` |
| `size` | `s`, `m` (default) or `l` |
| `labels` | `false` hides the labels and shows icons only |

```yaml
menu_style:
  position: right
  size: l
menu:
  - name: Cameras
    icon: mdi:cctv
    color: '#7dd3fc'
    tap_action:
      action: navigate
      navigation_path: /dashboard-cams
  - name: Lights
    icon: mdi:lightbulb-group
    color: '#fde68a'
    entity: light.living
    tap_action:
      action: fire-dom-event
      browser_mod:
        service: browser_mod.popup
        data:
          title: Lights
          content:
            type: entities
            entities: [light.living, light.kitchen]
```

Supported actions: `more-info`, `toggle`, `navigate`, `url`, `perform-action`
(also `call-service`) and `fire-dom-event`. The `fire-dom-event` action works
with [browser_mod](https://github.com/thomasloven/hass-browser_mod), so you can
open your own popups.

## Development

```bash
npm install
npm run build      # -> dist/power-twin-card.js
npm run watch      # rebuild on change
```

A demo with invented entities runs without Home Assistant:

```bash
python -m http.server 8772
# open http://localhost:8772/demo/
```

Demo URL parameters: `?lang=de`, `?edit` (opens the editor), `?hour=21`,
`?weather=snowy` (also `rainy`, `fog`, `windy` for a storm, `lightning-rainy` for a thunderstorm, `cloudy`, …).

The screenshots and the tour in `docs/` are recorded from that demo with the
installed Chrome (set `CHROME` to its path if it is not in the default place):

```bash
node tools/shots.mjs               # docs/*.jpg
node tools/record.mjs out 1280 720 30 card      # out/tour.webm from tools/tour.js
node tools/record.mjs out 1280 800 30 editor    # out/tour.webm from tools/tour-editor.mjs
ffmpeg -i out/tour.webm -c:v libx264 -pix_fmt yuv420p -crf 25 docs/tour.mp4
```

## License

MIT © 2026 YamahaRacing. Bundles [three.js](https://threejs.org) (MIT).
