// Second clip: how the configurator is used. Driven from Node with real mouse and keyboard input,
// so placing, dragging and typing go through the editor exactly as a user's would.
export const url = 'http://localhost:8772/demo/index.html?hour=13&edit';
export const css = 'header{display:none!important} main{height:100%!important} power-twin-card{--pt-height:calc(100vh - 24px)!important}';

export async function run(page) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cap = (a, b, top = false) => page.evaluate((a, b, top) => window.tourCap(a, b, top), a, b, top);
  let mx = 640, my = 400;
  const mv = async (x, y, ms = 650) => {
    const n = Math.max(6, Math.round(ms / 22)), x0 = mx, y0 = my;
    for (let i = 1; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); await page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e); await sleep(14); }
    mx = x; my = y;
  };
  const click = async (x, y) => { await mv(x, y); await sleep(120); await page.mouse.down(); await sleep(70); await page.mouse.up(); await sleep(350); };
  const drag = async (a, b, ms = 1100) => { await mv(...a); await sleep(150); await page.mouse.down(); await sleep(120); await mv(...b, ms); await sleep(200); await page.mouse.up(); await sleep(450); };
  // helpers inside the page: the scene editor, its shadow root, and element centres
  await page.evaluate(() => {
    const ed = () => window.demo.editor, se = () => ed().shadowRoot.querySelector('pt-scene-editor'), S = () => se().shadowRoot;
    const mid = el => { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    window.T = {
      se, sel: s => mid(S().querySelector(s)), top: s => mid(ed().shadowRoot.querySelector(s)),
      text: (s, txt) => mid([...S().querySelectorAll(s)].find(e => e.textContent.trim().startsWith(txt))),
      field: label => { const l = [...S().querySelectorAll('.props label, .props .f')].find(e => e.textContent.trim().startsWith(label)); const i = (l.closest('.f') || l.parentElement).querySelector('input'); return mid(i); },
      plan: (x, z) => { const svg = se().svg, p = svg.createSVGPoint(); p.x = x; p.y = z; const r = p.matrixTransform(svg.getScreenCTM()); return [r.x, r.y]; },
      last: () => se()._scene.objects.at(-1),
    };
  });
  const sel = s => page.evaluate(s => window.T.sel(s), s), text = (s, t) => page.evaluate((s, t) => window.T.text(s, t), s, t);
  const plan = (x, z) => page.evaluate((x, z) => window.T.plan(x, z), x, z);
  const last = () => page.evaluate(() => window.T.last());

  // 1 — open
  await cap('The configurator lives in the card editor', 'Tab "Property" · full screen gives you room to work');
  await sleep(1800);
  await click(...await sel('[data-act="full"]'));
  await page.evaluate(() => { window.tourTop(); const h = window.T.se().shadowRoot.querySelector('.hour'); h.value = 13; h.dispatchEvent(new Event('input')); });
  await sleep(1600);

  // 2 — place
  await cap('Pick an object, click the plan to place it', 'Buildings, PV, battery, heat pump, wallbox, trees, hedges, paths, areas');
  await click(...await sel('.pt[data-add="building"]'));
  await click(...await plan(2, 9));
  await sleep(900);

  // 3 — move, resize, rotate
  await cap('Drag to move · handles resize and rotate', 'Snaps to a 0.25 m grid, with undo and redo');
  let o = await last();
  await drag(await plan(o.x, o.z), await plan(o.x + 1.5, o.z + 1));
  await drag(await sel('.plan svg [data-h="size"]'), await plan(o.x + 1.5 + 4.2, o.z + 1 + 3.2));
  o = await last();
  await drag(await sel('.plan svg [data-h="rot"]'), await plan(o.x + 6, o.z), 1300);
  await sleep(700);

  // 4 — inspector
  await cap('Every object has its own settings', 'Roof shape and pitch, floors, colours, name, label');
  await click(...await text('.props .f-seg button', 'Shed')); await sleep(900);
  await click(...await text('.props .f-seg button', 'Flat')); await sleep(900);
  await click(...await text('.props .f-seg button', 'Gable')); await sleep(700);

  // 5 — PV on the new roof, with a sensor
  await cap('PV on any roof or on the ground', 'Choose a power sensor and the live value appears in the scene');
  await click(...await sel('.pt[data-add="pv"]'));
  o = (await page.evaluate(() => window.T.se()._scene.objects.find(q => q.type === 'building' && q.id !== 'garage')));
  await click(...await plan(o.x, o.z)); await sleep(700);
  const f = await page.evaluate(() => window.T.field('Power sensor'));
  await click(...f);
  await page.keyboard.type('sensor.demo_pv_carport', { delay: 28 }); await page.keyboard.press('Tab');
  await sleep(1600);

  // 6 — windows and doors
  await cap('Windows and doors on every facade', 'Add one, pick a type, drag it where it belongs');
  await click(...await plan(-4, -3.2)); await sleep(600);
  await click(...await sel('.props [data-b="window"]')); await sleep(600);
  const w = await sel('.props svg g.sel, .props svg [data-i].sel');
  await drag(w, [w[0] + 46, w[1] - 4], 900);
  await click(...await text('.props .f-seg button', 'Double')).catch(() => {});
  await sleep(900);

  // 7 — lot outline
  await cap('Shape the lot outline', 'Drag corners, click an edge to add one');
  await click(...await plan(-19.5, 9)); await sleep(500);
  if (!await page.evaluate(() => !!window.T.se().shadowRoot.querySelector('.plan svg [data-h="lotpt"]'))) { await click(...await sel('.props [data-b="edit"]')); await sleep(500); }
  const c = await sel('.plan svg [data-h="lotpt"][data-i="2"]');
  await drag(c, [c[0] + 30, c[1] + 22], 1000);
  await sleep(600);

  // 8 — time and weather
  await cap('Preview any time of day and weather', 'The 3D preview updates while you work', true);
  const s = await sel('.hour'), box = await page.evaluate(() => { const r = window.T.se().shadowRoot.querySelector('.hour').getBoundingClientRect(); return [r.left, r.width]; });
  await drag([box[0] + box[1] * 13 / 24, s[1]], [box[0] + box[1] * 21.5 / 24, s[1]], 2200);
  await click(...await sel('[data-wx="snowy"]')); await sleep(2200);
  await click(...await sel('[data-wx="live"]'));
  await drag([box[0] + box[1] * 21.5 / 24, s[1]], [box[0] + box[1] * 14 / 24, s[1]], 1200);

  // 9 — 3D
  await cap('Check the result in 3D', 'Rotate with the mouse, zoom with the wheel');
  await click(...await sel('.views [data-view="3d"]')); await sleep(900);
  const p = await sel('.prev');
  await drag([p[0] - 160, p[1]], [p[0] + 200, p[1] - 30], 2600);
  await sleep(600);

  // 10 — done
  await cap('Done · save the card as usual', 'The scene is stored as plain card YAML');
  await click(...await sel('[data-act="full"]')); await sleep(2200);
}
