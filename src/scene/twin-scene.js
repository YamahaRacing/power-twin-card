// The live 3D scene: renderer, camera, light by real sun and moon position, weather, seasons, animated power flows
// and value labels. One instance per container; several can run side by side (card and editor preview).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from './builder.js';
import { normScene, balance } from './model.js';

const RAD = Math.PI / 180, WAVE = 2.6, TILT = .5;
const WHITE = new THREE.Color(0xf4f7fb), LED_OK = new THREE.Color(0x35e07a), LED_LOW = new THREE.Color(0xf59e0b);

// [cloud 0..1, rain 0..1, snow 0..1, fog 0..1, lightning] per Home Assistant weather state
const WEATHER = {
  sunny: [.05, 0, 0, 0, 0], 'clear-night': [.05, 0, 0, 0, 0], partlycloudy: [.45, 0, 0, 0, 0], cloudy: [.9, 0, 0, 0, 0],
  rainy: [.9, .5, 0, 0, 0], pouring: [1, 1, 0, 0, 0], lightning: [1, 0, 0, 0, 1], 'lightning-rainy': [1, .8, 0, 0, 1],
  snowy: [.9, 0, 1, 0, 0], 'snowy-rainy': [.9, .4, .6, 0, 0], fog: [.7, 0, 0, 1, 0], windy: [.55, 0, 0, 0, 0], 'windy-variant': [.8, 0, 0, 0, 0],
  hail: [1, .8, 0, 0, 0], exceptional: [.8, 0, 0, 0, 0],
};
function weatherOf(s, narrow) {
  const w = WEATHER[s.state] || WEATHER.sunny;
  // wind in km/h; without a value the state decides: "windy" is a storm, a thunderstorm is gusty
  const st = String(s.state), wind = s.wind == null ? (st.startsWith('windy') ? 75 : st.startsWith('lightning') ? 38 : st === 'pouring' || st === 'hail' ? 25 : 8) : s.wind;
  const k = Math.min(1, wind / 80), gust = k * k;
  const cloud = s.cloud == null ? w[0] : Math.max(w[1] || w[2] ? .7 : 0, Math.min(1, s.cloud / 100));
  return { cloud, rain: w[1] * (narrow ? .4 : 1), snow: w[2], fog: w[3], lightning: w[4], wind, sway: .012 + gust * .13, lean: gust * .1, swayF: .9 + k * 2.4 };
}
/** Sun and moon position (approximation, about one degree). az: 0 = north, pi/2 = east. */
export function ephem(ms, lat, lon) {
  const d = ms / 864e5 - 10957.5, e = (23.439 - 3.6e-7 * d) * RAD, lst = (280.46061837 + 360.98564736629 * d + lon) * RAD, p = lat * RAD;
  const altAz = (l, b) => {
    const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
    const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)), H = lst - ra;
    return { el: Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)), az: Math.PI + Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(p) - Math.tan(dec) * Math.cos(p)) };
  };
  const g = (357.529 + .98560028 * d) * RAD, ls = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD;
  const lm = (218.316 + 13.176396 * d + 6.289 * Math.sin((134.963 + 13.064993 * d) * RAD)) * RAD, bm = 5.128 * RAD * Math.sin((93.272 + 13.22935 * d) * RAD);
  const moon = altAz(lm, bm); moon.phase = (1 - Math.cos(lm - ls)) / 2;
  return { sun: altAz(ls, 0), moon };
}
// [day of year, leaf A, leaf B, crown 0..1, tone for grass]
const SEAS = [[1, 0x7a6a55, 0x7a6a55, 0, 0xb4ad88], [70, 0x7a6a55, 0x7a6a55, 0, 0xb4ad88], [95, 0xb5dc84, 0xa6d47a, .7, 0xe6f2c4], [110, 0xf6c9d8, 0xf7f1e6, 1, 0xf0ffd0],
  [128, 0xf6c9d8, 0xf7f1e6, 1, 0xf0ffd0], [142, 0x79c356, 0x86cc60, 1, 0xffffff], [165, 0x4f9d4a, 0x62ad55, 1, 0xffffff], [250, 0x4f9d4a, 0x62ad55, 1, 0xfff6d8],
  [278, 0xd9a02b, 0xc8582a, 1, 0xf2e2b0], [305, 0xd08a26, 0xb5472a, .95, 0xe2d09a], [322, 0x9a6a30, 0x8a5530, .45, 0xc9bd92], [332, 0x7a6a55, 0x7a6a55, 0, 0xb4ad88], [367, 0x7a6a55, 0x7a6a55, 0, 0xb4ad88]];
const dayOfYear = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 864e5) + 1;
const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const NIGHT = { sky: ['#0a0f24', '#050814'], hemi: [0x7b90cf, 0x2c3b58, 2.3], sun: [0x9db4ff, 1.3], exp: 1.3, floor: .6 };
const DAY = { sky: ['#3f9cf2', '#c4e6ff'], hemi: [0xcfe6ff, 0x55683f, 1.35], sun: [0xfff1d6, 2.9], exp: 1.18 };

const lineShader = {
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  // soft dashes that travel along the cable; between them only a faint trace stays
  fragmentShader: `uniform vec3 uColor; uniform float uReps, uPhase, uW, uGain; varying vec2 vUv;
    void main() {
      float x = fract(vUv.x * uReps - uPhase), pulse = smoothstep(0.0, .3, x) * (1.0 - smoothstep(.5, .95, x));
      float d = abs(vUv.y * 2.0 - 1.0), body = 1.0 - smoothstep(uW * .35, uW, d);
      gl_FragColor = vec4(uColor * (1.0 + uGain * pulse), body * (.1 + .9 * pulse));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
function bandGeo(curve, width, seg) {
  const pos = [], uv = [], idx = [], up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0), q = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, q); curve.getTangentAt(i / seg, t);
    c.crossVectors(t, up); if (c.lengthSq() > 1e-3) side.copy(c.normalize());
    pos.push(q.x + side.x * width / 2, q.y + side.y * width / 2, q.z + side.z * width / 2, q.x - side.x * width / 2, q.y - side.y * width / 2, q.z - side.z * width / 2);
    uv.push(i / seg, 0, i / seg, 1);
    if (i < seg) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

export class TwinScene {
  /**
   * @param {HTMLElement} host  element to draw into (a canvas and a label layer are added)
   * @param {object} opt  quality: 'auto'|'low'|'high', labels: bool, interactive: bool, idleSway: bool,
   *                      onPick(id), formatLabel(obj, value) -> {name, value, sub, off}
   */
  constructor(host, opt = {}) {
    this.host = host; this.opt = opt;
    this.lat = 50; this.lon = 10; this.values = {}; this.weatherState = { state: 'sunny' }; this.sim = { hour: null, doy: null, weather: null };
    this.low = opt.quality === 'low' || (opt.quality !== 'high' && /Android|iPad|iPhone|Mobile/i.test(navigator.userAgent) && Math.min(screen.width, screen.height) < 900);
    const canvas = this.canvas = document.createElement('canvas'); canvas.className = 'pt-canvas';
    this.labelBox = document.createElement('div'); this.labelBox.className = 'pt-labels';
    this.lineBox = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.lineBox.setAttribute('class', 'pt-lines');
    host.append(canvas, this.lineBox, this.labelBox);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(this.low ? 1 : Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = this.low ? THREE.PCFSoftShadowMap : THREE.VSMShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-30, 30, 20, -20, .1, 800);
    this.controls = new OrbitControls(this.cam, canvas);
    Object.assign(this.controls, { enableDamping: true, enablePan: true, screenSpacePanning: false, panSpeed: 1.1, minPolarAngle: .35, maxPolarAngle: 1.3, minZoom: .35, maxZoom: 6 });
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.addEventListener('start', () => { this.lastTouch = performance.now(); this.userView = true; if (this.fly && this.fly.t > .05) this.fly = null; });
    this.controls.addEventListener('change', () => this.clampTarget());
    this.lastTouch = -1e9;
    this.hemi = new THREE.HemisphereLight(0xcfe6ff, 0x4a5a3a, 1);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048); this.sun.shadow.radius = 4; this.sun.shadow.blurSamples = 10;
    this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .04;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.envTex = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture;
    const skyC = this.skyC = document.createElement('canvas'); skyC.width = skyC.height = 256; this.skyX = skyC.getContext('2d');
    this.skyTex = new THREE.CanvasTexture(skyC); this.skyTex.colorSpace = THREE.SRGBColorSpace; this.scene.background = this.skyTex;
    this.stars = Array.from({ length: 110 }, () => [Math.random() * 256, Math.random() * 256, Math.random() * .8 + .3, Math.random()]);
    this.fogEl = document.createElement('div'); this.fogEl.className = 'pt-fog'; this.flashEl = document.createElement('div'); this.flashEl.className = 'pt-flash';
    host.append(this.fogEl, this.flashEl);
    this.makeWeather();
    if (!this.low) this.makeComposer();
    this.clock = new THREE.Clock(); this.paused = true; this.tick = this.tick.bind(this);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.bindPick();
  }

  // ------------------------------------------------------------- configuration
  setConfig(sceneCfg) {
    const cfg = this.cfg = normScene(sceneCfg);
    if (this.built) this.disposeWorld();
    const b = this.built = buildWorld(cfg, { quality: this.low ? 'low' : 'normal', envTex: this.envTex });
    this.scene.add(b.world);
    this.world = b.world;
    this.flows = {};
    for (const [id, f] of Object.entries(b.flows)) this.addFlow(id, f);
    for (const c of this.clouds) this.world.add(c);
    this.world.add(this.rain, this.snow, this.bolt);
    // shadows and camera sized to the lot
    const lb = b.lotBounds, span = Math.max(lb.w, lb.d) * .75 + 12;
    Object.assign(this.sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 600 }); this.sun.shadow.camera.updateProjectionMatrix();
    this.target = new THREE.Vector3(lb.cx, 1, lb.cz);
    this.spread = { x0: lb.x0 - 8, x1: lb.x1 + 8, z0: lb.z0 - 8, z1: lb.z1 + 8, w: lb.w, d: lb.d };
    this.makeLabels();
    this.resize();
    if (!this.userView || this.opt.resetView) this.home(true);
    this.apply();
  }
  setLocation(lat, lon) { if (lat != null && lon != null && isFinite(lat) && isFinite(lon)) { this.lat = +lat; this.lon = +lon; this.apply(); } }
  /** values: { [objectId]: { power: W, soc: %, state } } */
  setValues(values) { this.values = values || {}; this.apply(); }
  setWeather(w) { this.weatherState = w || { state: 'sunny' }; this.apply(); }
  setSim(sim) { Object.assign(this.sim, sim); this.apply(); }
  setSelected(id) { this.selected = id; this.updateSelection(); }

  // ------------------------------------------------------------- camera
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.size = [w, h]; const a = w / h, sp = this.spread ? Math.max(this.spread.w, this.spread.d) : 40;
    const halfH = Math.max(sp * .45, sp * .62 / a);
    Object.assign(this.cam, { left: -halfH * a, right: halfH * a, top: halfH, bottom: -halfH }); this.cam.updateProjectionMatrix();
    // opt.maxPixels keeps the drawing buffer affordable on very large screens (the editor preview on a 4K display)
    if (this.opt.maxPixels && !this.low) { const base = Math.min(devicePixelRatio, 2), pr = Math.max(.6, Math.min(base, Math.sqrt(this.opt.maxPixels / (w * h)))); if (Math.abs(pr - this.renderer.getPixelRatio()) > .02) { this.renderer.setPixelRatio(pr); if (this.composer) this.composer.setPixelRatio(pr); } }
    this.renderer.setSize(w, h, false); if (this.composer) this.composer.setSize(w, h);
    if (this.tiltH) { this.tiltH.uniforms.h.value = TILT / w; this.tiltV.uniforms.v.value = TILT / h; }
    for (const l of this.labels || []) { l.w = 0; l.h = 0; l.sig = ''; }
    if (!this.userView && !this.focus && this.target) this.home(true);
  }
  clampTarget() {
    if (!this.spread) return;
    const t = this.controls.target, s = this.spread, x = Math.min(s.x1, Math.max(s.x0, t.x)), z = Math.min(s.z1, Math.max(s.z0, t.z));
    if (x !== t.x || z !== t.z) { this.cam.position.x += x - t.x; this.cam.position.z += z - t.z; t.x = x; t.z = z; }
  }
  fitZoom(v) {
    const c = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 800), p = new THREE.Vector3();
    c.position.setFromSphericalCoords(150, v.pol, v.az).add(v.target); c.lookAt(v.target); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    let mx = 1, my = 1;
    for (const [x, z] of this.cfg.lot) for (const y of [0, 4]) { p.set(x, y, z).applyMatrix4(c.matrixWorldInverse); mx = Math.max(mx, Math.abs(p.x)); my = Math.max(my, Math.abs(p.y)); }
    return Math.min(this.controls.maxZoom, Math.max(this.controls.minZoom, Math.min(this.cam.right / mx, this.cam.top / my) * (v.fit || 1.02)));
  }
  homeView() { return { target: this.target, az: (this.opt.az ?? 35) * RAD, pol: (this.opt.pol ?? 58) * RAD, fit: .94 }; }
  home(jump) { this.focus = null; this.userView = false; this.flyTo(this.homeView(), jump); }
  flyTo(v, jump) {
    const sph = new THREE.Spherical().setFromVector3(new THREE.Vector3().copy(this.cam.position).sub(this.controls.target));
    if (!isFinite(sph.radius) || sph.radius < 1) sph.set(150, v.pol, v.az);
    let az = v.az; while (az - sph.theta > Math.PI) az -= Math.PI * 2; while (az - sph.theta < -Math.PI) az += Math.PI * 2;
    const z1 = v.zoom || this.fitZoom(v);
    this.fly = { t: 0, dur: 1.5, from: this.controls.target.clone(), to: v.target.clone(), az0: sph.theta, az1: az, pol0: sph.phi, pol1: v.pol, z0: this.cam.zoom, z1, r: 150 };
    if (jump) { this.fly.t = 1 - 1e-6; this.flyStep(.01); }
  }
  flyStep(dt) {
    const f = this.fly; if (!f) return;
    f.t = Math.min(1, f.t + dt / f.dur);
    const k = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10), lift = 1 - .14 * Math.sin(Math.PI * k);
    this.controls.target.lerpVectors(f.from, f.to, k);
    this.cam.position.setFromSphericalCoords(f.r, f.pol0 + (f.pol1 - f.pol0) * k, f.az0 + (f.az1 - f.az0) * k).add(this.controls.target);
    this.cam.zoom = Math.exp(Math.log(f.z0) + (Math.log(f.z1) - Math.log(f.z0)) * k) * lift; this.cam.updateProjectionMatrix();
    if (f.t >= 1) this.fly = null;
  }
  focusOn(id) {
    const bx = this.built && this.built.picks[id]; if (!bx) return;
    const c = bx.getCenter(new THREE.Vector3()), s = bx.getSize(new THREE.Vector3()), span = Math.max(6, s.x, s.z) * 1.9;
    const sph = new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(this.controls.target));
    this.focus = id; this.flyTo({ target: c, az: sph.theta, pol: 62 * RAD, zoom: Math.min(this.controls.maxZoom, (this.cam.right - this.cam.left) / span) });
  }
  bindPick() {
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4(), hit = new THREE.Vector3();
    let down = null, fingers = 0;
    this.pick = (x, y) => {
      if (!this.built) return null;
      for (const l of this.labels) { const r = l.el.getBoundingClientRect(); if (l.vis !== 'none' && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) return l.id; }
      const r0 = this.canvas.getBoundingClientRect(); ndc.set((x - r0.left) / r0.width * 2 - 1, -(y - r0.top) / r0.height * 2 + 1);
      ray.setFromCamera(ndc, this.cam); ray.ray.applyMatrix4(inv.copy(this.world.matrixWorld).invert());
      let best = null, bestD = Infinity, bestV = Infinity;
      for (const [id, bx] of Object.entries(this.built.picks)) {
        if (!ray.ray.intersectBox(bx, hit)) continue;
        const d = hit.distanceTo(ray.ray.origin), s = bx.getSize(new THREE.Vector3()), vol = s.x * s.y * s.z;
        if (d < bestD - .5 || (Math.abs(d - bestD) <= .5 && vol < bestV)) { bestD = d; best = id; bestV = vol; }
      }
      return best;
    };
    const c = this.canvas;
    c.addEventListener('pointerdown', e => { fingers++; down = fingers === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
    const up = e => {
      fingers = Math.max(0, fingers - 1);
      if (!down || e.type !== 'pointerup') { down = null; return; }
      const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9 && performance.now() - down.t < 450; down = null;
      if (!tap) return;
      const id = this.pick(e.clientX, e.clientY);
      if (this.opt.onPick) this.opt.onPick(id);
      if (this.opt.focusOnTap !== false) { if (id && id !== this.focus) this.focusOn(id); else if (this.focus) this.home(); }
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    this.labelBox.addEventListener('click', e => {
      const el = e.target.closest('.pt-lab'); if (!el) return;
      if (this.opt.onLabel) this.opt.onLabel(el.dataset.id);
    });
  }

  // ------------------------------------------------------------- flows
  addFlow(id, f) {
    const len = f.curve.getLength(), seg = Math.max(60, Math.round(len * 8));
    const edge = new THREE.Mesh(bandGeo(f.curve, .17, seg), new THREE.MeshBasicMaterial({ color: 0x0d111c, side: THREE.DoubleSide, transparent: true, opacity: .55, depthWrite: false }));
    edge.renderOrder = 1;
    const core = new THREE.Mesh(bandGeo(f.curve, .075, seg), new THREE.MeshBasicMaterial({ color: f.color, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    core.position.y = .012; core.renderOrder = 2;
    const mat = new THREE.ShaderMaterial({ ...lineShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(f.color) }, uReps: { value: Math.max(1, len / WAVE) }, uPhase: { value: 0 }, uW: { value: .5 }, uGain: { value: .3 } } });
    const glow = new THREE.Mesh(bandGeo(f.curve, .24, seg), mat); glow.position.y = .024; glow.renderOrder = 3; glow.visible = false;
    this.world.add(edge, core, glow);
    this.flows[id] = { ...f, glow, core, mat, phase: 0, colorC: new THREE.Color(f.color), power: 0 };
  }

  // ------------------------------------------------------------- labels
  makeLabels() {
    this.labelBox.textContent = ''; this.lineBox.textContent = '';
    this.labels = [];
    if (this.opt.labels === false) return;
    const SVG = 'http://www.w3.org/2000/svg';
    for (const l of this.built.labels) {
      const el = document.createElement('div'); el.className = 'pt-lab'; el.dataset.id = l.id;
      el.innerHTML = '<span class="cap"></span><div class="val"><b></b><u></u><i></i></div>'; this.labelBox.appendChild(el);
      const line = this.lineBox.appendChild(document.createElementNS(SVG, 'line')), dot = this.lineBox.appendChild(document.createElementNS(SVG, 'circle'));
      dot.setAttribute('r', 2.4);
      const o = this.cfg.objects.find(x => x.id === l.id);
      const dy = o && (o.type === 'house') ? -52 : -30;
      this.labels.push({ ...l, el, line, dot, dx: 0, dy, cap: el.querySelector('.cap'), b: el.querySelector('b'), u: el.querySelector('u'), i: el.querySelector('i') });
    }
  }
  updateLabels() {
    if (!this.labels) return;
    const fmt = this.opt.formatLabel;
    for (const l of this.labels) {
      const o = this.cfg.objects.find(x => x.id === l.id); if (!o) continue;
      const t = fmt ? fmt(o, this.values[o.id], this.bal) : { name: o.name || o.id, value: '' };
      if (!t) { l.el.style.display = 'none'; l.hidden = true; continue; }
      l.hidden = false;
      const [nb, un] = split(t.value || '');
      if (l.cap.textContent !== (t.name || '') || l.b.textContent !== nb || l.u.textContent !== un || l.i.textContent !== (t.sub || '')) { l.w = 0; l.h = 0; l.sig = ''; }
      l.cap.textContent = t.name || ''; l.b.textContent = nb; l.u.textContent = un; l.i.textContent = t.sub || '';
      l.el.classList.toggle('off', !!t.off); l.el.style.setProperty('--c', t.color || '#fff'); l.dot.style.fill = t.color || '#fff';
      l.el.classList.toggle('sel', this.selected === l.id);
    }
  }
  updateSelection() {
    if (this.selBox) { this.world.remove(this.selBox); this.selBox.geometry.dispose(); this.selBox = null; }
    const bx = this.selected && this.built && this.built.picks[this.selected];
    if (bx) { this.selBox = new THREE.Box3Helper(bx.clone().expandByScalar(.15), 0x38bdf8); this.world.add(this.selBox); }
    this.updateLabels();
  }

  // ------------------------------------------------------------- weather objects
  makeWeather() {
    const rnd = Math.random;
    this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, transparent: true, opacity: .6 });
    this.clouds = [];
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Group(), n = 3 + (rnd() * 3 | 0);
      for (let k = 0; k < n; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), this.cloudMat); b.position.set((k - n / 2) * 2.1 + rnd(), rnd() * .8, rnd() * 1.6 - .8); b.scale.set(2 + rnd() * 1.4, 1.1 + rnd() * .7, 1.7 + rnd()); b.castShadow = true; c.add(b); }
      c.userData = { v: .6 + rnd() * .6, i }; c.visible = false; this.clouds.push(c);
    }
    const RN = this.RAIN_N = this.low ? 500 : 1100; this.rainPos = new Float32Array(RN * 6); this.rainP = new Float32Array(RN * 3);
    for (let i = 0; i < RN; i++) { this.rainP[i * 3] = rnd(); this.rainP[i * 3 + 1] = rnd() * 28; this.rainP[i * 3 + 2] = rnd(); }
    this.rainGeo = new THREE.BufferGeometry(); this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(this.rainGeo, new THREE.LineBasicMaterial({ color: 0xb8ccff, transparent: true, opacity: .5 })); this.rain.frustumCulled = false; this.rain.visible = false;
    const SN = this.SNOW_N = this.low ? 400 : 800; this.snowPos = new Float32Array(SN * 3); this.snowPh = new Float32Array(SN); this.snowSize = new Float32Array(SN); this.snowXZ = new Float32Array(SN * 2);
    for (let i = 0; i < SN; i++) { this.snowXZ[i * 2] = rnd(); this.snowXZ[i * 2 + 1] = rnd(); this.snowPos[i * 3 + 1] = rnd() * 28; this.snowPh[i] = rnd() * 6.3; const r = rnd(); this.snowSize[i] = 2.2 + r * r * r * 9; }
    this.snowGeo = new THREE.BufferGeometry(); this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    this.snowGeo.setAttribute('size', new THREE.BufferAttribute(this.snowSize, 1)); this.snowGeo.setAttribute('ph', new THREE.BufferAttribute(this.snowPh, 1));
    this.snow = new THREE.Points(this.snowGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { px: { value: 1 }, t: { value: 0 }, dim: { value: 1 } },
      vertexShader: `attribute float size; attribute float ph; uniform float px, t; varying float vSoft, vA;
        void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size * px; vSoft = smoothstep(3., 10., size); vA = mix(.95, .42, vSoft) * (.8 + .2 * sin(t * 2.3 + ph * 7.)); }`,
      fragmentShader: `uniform float dim; varying float vSoft, vA; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = 1. - smoothstep(mix(.55, .05, vSoft), 1., d); if (a < .01) discard; gl_FragColor = vec4(vec3(dim), a * vA); }`,
    }));
    this.snow.frustumCulled = false; this.snow.visible = false;
    this.boltPos = new Float32Array(90 * 18); this.boltGeo = new THREE.BufferGeometry(); this.boltGeo.setAttribute('position', new THREE.BufferAttribute(this.boltPos, 3));
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xeef4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.bolt = new THREE.Mesh(this.boltGeo, this.boltMat); this.bolt.frustumCulled = false; this.bolt.visible = false;
    this.flashT = -9; this.nextFlash = 0; this.wth = weatherOf({}, false);
  }
  strike() {
    const view = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(); this.cam.getWorldDirection(view);
    let n = 0; const P = this.boltPos;
    const seg = (p, q, w) => { if (n >= 90) return; D.subVectors(q, p); S.crossVectors(D, view).normalize().multiplyScalar(w);
      P.set([p.x - S.x, p.y - S.y, p.z - S.z, p.x + S.x, p.y + S.y, p.z + S.z, q.x + S.x, q.y + S.y, q.z + S.z, p.x - S.x, p.y - S.y, p.z - S.z, q.x + S.x, q.y + S.y, q.z + S.z, q.x - S.x, q.y - S.y, q.z - S.z], n * 18); n++; };
    const path = (from, to, steps, w, jit) => { let p = from;
      for (let i = 1; i <= steps; i++) { const q = from.clone().lerp(to, i / steps); if (i < steps) { q.x += (Math.random() - .5) * jit; q.z += (Math.random() - .5) * jit; }
        seg(p, q, w * (1 - .35 * i / steps)); if (w > .12 && i > 2 && i < steps - 2 && Math.random() < .3) path(q, q.clone().add(new THREE.Vector3((Math.random() - .5) * 12, -4 - Math.random() * 6, (Math.random() - .5) * 12)), 5, w * .45, jit * .6); p = q; } };
    const s = this.spread, gx = s.x0 + Math.random() * (s.x1 - s.x0), gz = s.z0 + Math.random() * (s.z1 - s.z0);
    path(new THREE.Vector3(gx + (Math.random() - .5) * 14, 34, gz), new THREE.Vector3(gx, 0, gz), 16, .2, 3.2);
    this.boltGeo.setDrawRange(0, n * 6); this.boltGeo.attributes.position.needsUpdate = true;
  }

  // ------------------------------------------------------------- apply state: light, sky, weather, season, values
  sceneTime() {
    const n = new Date(), s = this.sim;
    if (s.hour == null && s.doy == null) return n;
    const hr = s.hour == null ? n.getHours() + n.getMinutes() / 60 : s.hour;
    return new Date(n.getFullYear(), 0, s.doy == null ? dayOfYear(n) : s.doy, 0, 0, Math.round(hr * 3600));
  }
  skyDir(b, minEl = 0) { const el = Math.max(b.el, minEl), az = b.az - (this.cfg ? this.cfg.north : 0) * RAD; return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); }
  apply() {
    if (!this.built) return;
    this.lastApply = performance.now();
    const b = this.built, ws = this.sim.weather ? { state: this.sim.weather } : this.weatherState;   // a simulated state brings its own wind
    const bal = this.bal = balance(this.cfg.objects, this.values);
    for (const [id, f] of Object.entries(this.flows)) { const v = this.values[id]; f.power = v && v.power != null && !isNaN(v.power) ? v.power * f.dir : 0; }
    const t = this.sceneTime(), eph = ephem(t.getTime(), this.lat, this.lon), elD = eph.sun.el / RAD, day = THREE.MathUtils.smoothstep(elD, -6, 8);
    const nightF = this.nightF = 1 - day, dusk = elD > -9 ? Math.max(0, 1 - Math.abs(elD - 1) / 10) : 0, high = THREE.MathUtils.smoothstep(elD, 0, 35), moonUp = THREE.MathUtils.smoothstep(eph.moon.el / RAD, -2, 10);
    const T = this.target, sun = this.sun, hemi = this.hemi;
    if (day > .02) sun.position.copy(this.skyDir({ az: eph.sun.az, el: 20 * RAD + Math.max(0, eph.sun.el) * .62 })).multiplyScalar(160).add(T);
    else if (moonUp > 0) sun.position.copy(this.skyDir(eph.moon, 14 * RAD)).multiplyScalar(160).add(T);
    else sun.position.set(-30, 70, 25).add(T);
    sun.target.position.copy(T);
    sun.color.set(NIGHT.sun[0]).lerp(new THREE.Color(DAY.sun[0]), day).lerp(new THREE.Color(0xff9a52), dusk * .6);
    sun.intensity = THREE.MathUtils.lerp(NIGHT.sun[1] * (NIGHT.floor + (1 - NIGHT.floor) * moonUp * (.25 + .75 * eph.moon.phase)), DAY.sun[1] * (.62 + .38 * high), day);
    hemi.color.set(NIGHT.hemi[0]).lerp(new THREE.Color(DAY.hemi[0]), day); hemi.groundColor.set(NIGHT.hemi[1]).lerp(new THREE.Color(DAY.hemi[1]), day);
    hemi.intensity = THREE.MathUtils.lerp(NIGHT.hemi[2], DAY.hemi[2], day);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(NIGHT.exp, DAY.exp, day);
    const wth = this.wth = weatherOf(ws, (this.size || [999])[0] < 520), c = wth.cloud;
    const top = mixHex(mixHex(NIGHT.sky[0], DAY.sky[0], day), '#3b3a6e', dusk * .7), bot = mixHex(mixHex(NIGHT.sky[1], DAY.sky[1], day), '#ff9d5c', dusk * .85);
    this.paintSky(mixHex(top, mixHex('#10141f', '#7f8b9b', day), c * .85), mixHex(bot, mixHex('#1a2030', '#c3cbd4', day), c * .85), nightF * (1 - c));
    sun.intensity *= 1 - c * (.25 + .45 * day); hemi.intensity *= 1 - c * .2 * day; this.hemiBase = hemi.intensity;
    this.fogEl.style.background = day > .5 ? 'rgba(204,210,219,.6)' : 'rgba(46,52,68,.62)'; this.fogEl.style.opacity = wth.fog;
    b.snowCover.visible = wth.snow > 0; b.snowCover.material.opacity = Math.min(1, wth.snow * 1.25); b.snowCover.material.emissiveIntensity = .1 + .24 * day;
    let doy = dayOfYear(t); if (this.lat < 0) doy = (doy + 182) % 365 + 1;
    this.applySeason(doy);
    b.meadow.forEach(m => { m.visible = wth.snow < .3 && !m.userData.off; });
    b.snowMats.forEach(([m, base, k]) => { m.color.copy(base).lerp(WHITE, Math.min(1, k * wth.snow)); });
    this.rain.visible = wth.rain > 0; this.rain.material.opacity = .2 + .3 * day; this.rainGeo.setDrawRange(0, Math.round(wth.rain * this.RAIN_N) * 2);
    this.snow.visible = wth.snow > 0; this.snowGeo.setDrawRange(0, Math.round(this.SNOW_N * Math.min(1, .35 + wth.snow * .65))); this.snow.material.uniforms.dim.value = .62 + .38 * day;
    this.cloudMat.color.set(wth.rain || wth.lightning ? 0x8a94a3 : 0xffffff).multiplyScalar(.3 + .7 * day); this.cloudMat.opacity = .5 + .3 * c;
    const s = this.spread;
    this.clouds.forEach((cl, i) => { cl.visible = i < Math.round(c * this.clouds.length); if (cl.userData.y == null) { cl.userData.y = 17 + Math.random() * 6; cl.position.set(s.x0 + Math.random() * (s.x1 - s.x0), cl.userData.y, s.z0 - 6 + ((i * 5) % 9) / 9 * (s.z1 - s.z0) * .35); } });
    const lit = nightF * (.85 + Math.min(1.1, bal.home / 2600));
    b.lamps.forEach(l => { if (l.light) l.light.intensity = nightF * l.power * .4; l.glow.material.opacity = nightF; });
    if (this.bloom) this.bloom.strength = .3 + nightF * .3;
    b.winMats.forEach(([m, k]) => { m.emissiveIntensity = lit * k; m.envMapIntensity = (.1 + .9 * day) * (1 - c * .5); });
    b.pvMats.forEach(([id, m]) => { const v = this.values[id]; m.emissiveIntensity = Math.min(.9, (v && v.power > 0 ? v.power : 0) / 2500); m.envMapIntensity = (.1 + .9 * day) * (1 - c * .5); });
    this.updateLabels();
  }
  paintSky(top, bot, night) {
    const x = this.skyX, g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, top); g.addColorStop(1, bot);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    if (night > .05) for (const [sx, sy, r, a] of this.stars) { x.fillStyle = `rgba(226,234,255,${(.35 + a * .65) * night})`; x.beginPath(); x.arc(sx, sy, r, 0, 6.3); x.fill(); }
    this.skyTex.needsUpdate = true;
  }
  applySeason(doy) {
    const sz = this.built.seasonal, tmp = new THREE.Color(), A = new THREE.Color(), B = new THREE.Color(), tone = new THREE.Color();
    let i = 1; while (i < SEAS.length - 1 && SEAS[i][0] <= doy) i++;
    const a = SEAS[i - 1], b = SEAS[i], k = THREE.MathUtils.clamp((doy - a[0]) / (b[0] - a[0]), 0, 1), crown = a[3] + (b[3] - a[3]) * k;
    A.set(a[1]).lerp(tmp.set(b[1]), k); B.set(a[2]).lerp(tmp.set(b[2]), k); tone.set(a[4]).lerp(tmp.set(b[4]), k);
    sz.leaf.forEach(([e], n) => { if (e) e[1].copy(n ? B : A); });
    sz.bush.forEach(([e, base]) => { if (e) e[1].copy(base).lerp(tmp.copy(base).multiply(tone), .7); });
    for (const { ball, tw } of sz.crowns) { ball.visible = crown > .05; tw.visible = crown < .75; const sc = .5 + .5 * crown; ball.scale.set(1.9 * sc, 1.8 * sc, 1.9 * sc); }
    if (sz.grass) sz.grass[0].color.copy(sz.grass[1]).multiply(tone);
    if (this.built.meadow[0]) this.built.meadow[0].material.color.copy(tone);
  }

  // ------------------------------------------------------------- render loop
  makeComposer() {
    const r = this.renderer, w = Math.max(2, this.host.clientWidth), h = Math.max(2, this.host.clientHeight);
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .35, .55, 1.0); this.composer.addPass(this.bloom);
    if (this.opt.tilt !== false) {
      this.tiltH = new ShaderPass(HorizontalTiltShiftShader); this.tiltV = new ShaderPass(VerticalTiltShiftShader);
      this.tiltH.uniforms.r.value = this.tiltV.uniforms.r.value = .52; this.composer.addPass(this.tiltH); this.composer.addPass(this.tiltV);
    }
    this.composer.addPass(new OutputPass());
  }
  start() { if (!this.paused) return; this.paused = false; this.clock.getDelta(); this.fpsT = this.fpsN = this.slow = 0; requestAnimationFrame(this.tick); }
  stop() { this.paused = true; }
  tick(now) {
    if (this.paused || this.disposed) return;
    requestAnimationFrame(this.tick);
    if (!this.built) return;
    if (this.low) { if (now - (this.lastDraw || 0) < 32) return; this.lastDraw = now; }
    const dt = Math.min(.05, this.clock.getDelta()), t = this.clock.elapsedTime, wth = this.wth;
    // self-tuning: three slow measurements in a row drop the post effects
    const real = performance.now(), gap = real - (this.fpsLast || real); this.fpsLast = real;
    if (gap > 250 || document.hidden) { this.fpsT = this.fpsN = 0; } else { this.fpsT += gap / 1000; this.fpsN++;
      if (this.fpsT > 4) { const fps = this.fpsN / this.fpsT; this.slow = real > 15000 && fps < 24 ? this.slow + 1 : 0; if (this.slow >= 3 && this.composer) { this.composer = null; this.bloom = null; this.renderer.setPixelRatio(1); this.resize(); } this.fpsT = this.fpsN = 0; } }
    const idle = this.opt.idleSway !== false && performance.now() - this.lastTouch > 6000 && !this.focus && !this.fly;
    this.flyStep(dt);
    if (performance.now() - this.lastApply > 30000) this.apply();
    this.world.rotation.y += ((idle ? Math.sin(t * .18) * .06 : 0) - this.world.rotation.y) * .03;
    this.controls.update();
    for (const f of Object.values(this.flows)) {
      const p = Math.abs(f.power), on = p >= 10, k = Math.min(1, p / 3000), u = f.mat.uniforms;
      f.glow.visible = on; f.core.material.color.copy(f.colorC).multiplyScalar(on ? .9 : .42); f.core.material.opacity = on ? 1 : .6;
      if (!on) continue;
      f.phase = (f.phase + Math.sign(f.power) * dt * (1.2 + 3.2 * k) / WAVE) % 1000;
      u.uPhase.value = f.phase; u.uW.value = .7 + .3 * k; u.uGain.value = .5 + .9 * k; u.uColor.value.copy(f.colorC).lerp(WHITE, .12);
    }
    for (const bt of this.built.batteries) {
      // light bar: lit segments = charge level; a running light shows charging (up) or discharging (down)
      const v = this.values[bt.id] || {}, soc = v.soc == null ? 50 : Math.max(0, Math.min(100, v.soc)), pw = v.power || 0, dir = pw < -5 ? 1 : pw > 5 ? -1 : 0;
      const N = bt.leds.length, lit = Math.max(1, Math.ceil(soc / 100 * N - .001)), base = soc < 20 ? LED_LOW : LED_OK, gain = 1.1 + .9 * this.nightF;
      bt.leds.forEach((m, i) => {
        let k = i < lit ? 1 : .07;
        if (dir && i < lit) k = .45 + .55 * Math.max(0, Math.sin(t * 5 * dir - i * .9));
        if (dir > 0 && i === lit && lit < N) k = .15 + .5 * (.5 + .5 * Math.sin(t * 5));
        m.color.copy(base).multiplyScalar(k * gain);
      });
    }
    for (const { id, fan } of this.built.fans) { const v = this.values[id]; if (v && v.power > 50) fan.rotation.z -= dt * (4 + Math.min(14, v.power / 150)); }
    for (const tr of this.built.trees) {
      const ph = tr.userData.ph, g = .65 + .35 * Math.sin(t * .6 + ph * .5);              // gusts come and go
      tr.rotation.z = -wth.lean * g + Math.sin(t * wth.swayF + ph) * wth.sway * g; tr.rotation.x = Math.sin(t * wth.swayF * .8 + ph * 2) * wth.sway * .45 * g;
    }
    const s = this.spread;
    for (const cl of this.clouds) { if (!cl.visible) continue; cl.position.x += dt * cl.userData.v * (.5 + wth.wind / 10); if (cl.position.x > s.x1 + 10) cl.position.x = s.x0 - 10; }
    if (this.rain.visible) {
      const n = Math.round(wth.rain * this.RAIN_N), slant = wth.wind * .03, v = 40 + wth.rain * 14, P = this.rainP, R = this.rainPos, W = s.x1 - s.x0, D = s.z1 - s.z0;
      for (let i = 0; i < n; i++) {
        let y = P[i * 3 + 1] - v * dt * (.8 + (i % 7) * .06); if (y < 0) { y = 28; P[i * 3] = Math.random(); P[i * 3 + 2] = Math.random(); } P[i * 3 + 1] = y;
        const x = s.x0 + P[i * 3] * W + (28 - y) * slant * .04, z = s.z0 + P[i * 3 + 2] * D, o = i * 6;
        R[o] = x; R[o + 1] = y; R[o + 2] = z; R[o + 3] = x - slant * .05; R[o + 4] = y + 1.3; R[o + 5] = z;
      }
      this.rainGeo.attributes.position.needsUpdate = true;
    }
    if (this.snow.visible) {
      const u = this.snow.material.uniforms; u.t.value = t; u.px.value = this.renderer.getPixelRatio();
      const P = this.snowPos, W = s.x1 - s.x0, D = s.z1 - s.z0;
      for (let i = 0; i < this.SNOW_N; i++) {
        const o = i * 3; P[o + 1] -= dt * (1.1 + this.snowSize[i] * .16 + (i % 5) * .12);
        this.snowXZ[i * 2] += ((Math.sin(t * .7 + this.snowPh[i]) * .7) * dt + wth.wind * dt * .03) / W;
        if (P[o + 1] < 0) { P[o + 1] = 28; this.snowXZ[i * 2] = Math.random(); }
        P[o] = s.x0 + (((this.snowXZ[i * 2] % 1) + 1) % 1) * W; P[o + 2] = s.z0 + this.snowXZ[i * 2 + 1] * D + Math.cos(t * .55 + this.snowPh[i] * 1.7) * .3;
      }
      this.snowGeo.attributes.position.needsUpdate = true;
    }
    if (wth.lightning) {
      if (t > this.nextFlash) { this.flashT = t; this.nextFlash = t + 2.5 + Math.random() * 6; this.strike(); }
      const k = t - this.flashT, fl = k < .08 ? 1 : (k > .16 && k < .25 ? .7 : 0);
      this.hemi.intensity = this.hemiBase * (1 + fl * 5); this.flashEl.style.opacity = fl * .16; this.bolt.visible = fl > 0; this.boltMat.opacity = fl;
    } else if (this.bolt.visible || this.flashEl.style.opacity !== '0') { this.flashEl.style.opacity = '0'; this.hemi.intensity = this.hemiBase; this.bolt.visible = false; }
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.cam);
    this.placeLabels();
  }
  placeLabels() {
    if (!this.labels || !this.size) return;
    const [w, h] = this.size, tmp = new THREE.Vector3(), k = w < 520 ? .7 : 1, placed = [];
    // nearer labels first; a label that would cover one already placed moves up (or down at the top edge)
    const order = this.labels.filter(l => !l.hidden).map(l => { tmp.copy(l.pos).applyMatrix4(this.world.matrixWorld).project(this.cam); return { l, ax: (tmp.x * .5 + .5) * w, ay: (-tmp.y * .5 + .5) * h, z: tmp.z }; }).sort((a, b) => a.z - b.z);
    for (const { l, ax, ay } of order) {
      const hw = (l.w || (l.w = l.el.offsetWidth)) / 2 + 4, hh = (l.h || (l.h = l.el.offsetHeight)) / 2 + 7, lx = Math.min(w - hw, Math.max(hw, ax + (22 + hw) * k));
      const free = y => !placed.some(r => Math.abs(r.x - lx) < r.hw + hw && Math.abs(r.y - y) < r.hh + hh);
      const y0 = Math.max(hh + 4, ay + l.dy * k), hit = placed.find(r => Math.abs(r.x - lx) < r.hw + hw && Math.abs(r.y - y0) < r.hh + hh);
      // the wanted place, else just above or below the label in the way; with no room the label waits for a better view
      const ly = !hit ? y0 : [hit.y - hit.hh - hh, hit.y + hit.hh + hh].find(y => y > hh + 4 && y < h - hh && free(y));
      const room = ly != null;
      if (room) placed.push({ x: lx, y: ly, hw, hh });
      const vis = room && ax > -10 && ax < w + 10 && ay > -10 && ay < h + 10 ? '' : 'none';
      if (l.vis !== vis) { l.vis = vis; l.el.style.display = l.line.style.display = l.dot.style.display = vis; }
      if (!room) continue;
      const sig = Math.round(ax * 2) + '|' + Math.round(ay * 2) + '|' + Math.round(lx * 2) + '|' + Math.round(ly * 2);
      if (l.sig === sig) continue; l.sig = sig;
      l.el.style.transform = `translate(${Math.round(lx - (l.w || 0) / 2)}px, ${Math.round(ly - (l.h || (l.h = l.el.offsetHeight)) / 2)}px)`;
      l.line.setAttribute('x1', ax); l.line.setAttribute('y1', ay); l.line.setAttribute('x2', lx - hw + 1); l.line.setAttribute('y2', ly - hh + 13); l.dot.setAttribute('cx', ax); l.dot.setAttribute('cy', ay);
    }
  }

  // ------------------------------------------------------------- cleanup
  disposeWorld() {
    const w = this.built.world; this.scene.remove(w);
    for (const c of this.clouds) w.remove(c);
    w.remove(this.rain, this.snow, this.bolt);
    if (this.selBox) this.selBox = null;
    w.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { if (x.map && x.map !== this.envTex) x.map.dispose(); x.dispose(); }); });
    this.built = null;
  }
  dispose() {
    this.disposed = true; this.paused = true; this.ro.disconnect();
    if (this.built) this.disposeWorld();
    this.controls.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss?.();
    this.host.textContent = '';
  }
}
const split = t => { const i = String(t).lastIndexOf(' '); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 1)]; };
