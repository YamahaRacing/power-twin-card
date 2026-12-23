// Scripted tour of the demo page for the README clip. Injected by tools/record.mjs; runs in the browser.
// It drives the real card and editor through their own functions and clicks, nothing is faked on screen
// except the pointer and the captions.
window.runTour = async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ease = k => k * k * (3 - 2 * k);
  const tween = (ms, fn) => new Promise(res => { const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); fn(ease(k), k); k < 1 ? requestAnimationFrame(step) : res(); }; step(); });
  const card = window.demo.card, tw = card._twin, RAD = Math.PI / 180;

  // overlay with captions and a pointer; a popover, so it also sits above the full screen editor
  const ov = document.createElement('div'); ov.setAttribute('popover', 'manual');
  ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;margin:0;padding:0;border:0;background:none;pointer-events:none;overflow:hidden;font-family:"Segoe UI",system-ui,sans-serif';
  ov.innerHTML = `<div id="cap" style="position:absolute;left:50%;top:22px;transform:translateX(-50%);padding:11px 22px 12px;border-radius:16px;background:rgba(10,14,26,.78);backdrop-filter:blur(10px);color:#fff;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.3);opacity:0;transition:opacity .35s;white-space:nowrap">
      <div id="c1" style="font-size:22px;font-weight:700;letter-spacing:.01em"></div><div id="c2" style="font-size:14px;opacity:.78;margin-top:3px"></div></div>
    <div id="cur" style="position:absolute;left:0;top:0;transform:translate(640px,420px);transition:transform .55s cubic-bezier(.3,.7,.2,1);opacity:0">
      <svg width="26" height="26" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))"><path d="M5 3l14 7.5-6 1.6-2.3 6.4z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>
      <i id="rip" style="position:absolute;left:-13px;top:-13px;width:36px;height:36px;border-radius:50%;border:2px solid #38bdf8;opacity:0"></i></div>`;
  document.body.appendChild(ov);
  const top = () => { try { if (ov.matches(':popover-open')) ov.hidePopover(); ov.showPopover(); } catch (e) { /* stays in the page */ } };
  top();
  const q = s => ov.querySelector(s);
  const cap = async (a, b) => { q('#cap').style.opacity = 0; await sleep(280); q('#c1').textContent = a; q('#c2').textContent = b || ''; q('#cap').style.opacity = 1; };
  const moveTo = async (x, y) => { q('#cur').style.opacity = 1; q('#cur').style.transform = `translate(${x}px,${y}px)`; await sleep(620); };
  const click = async () => { q('#rip').animate([{ opacity: .9, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 420 }); await sleep(180); };
  const at = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const press = async el => { await moveTo(...at(el)); await click(); el.click(); await sleep(350); };

  const view = (az, pol = 58, fit = .94) => tw.flyTo({ ...tw.homeView(), az: az * RAD, pol: pol * RAD, fit }, true);
  let hour = 12.5; const time = (h, w) => { hour = h; window.demo.setTime(h, w); };

  // 1 — the live twin
  time(12.5, 'sunny'); view(20); await sleep(900);
  await cap('Your home as a live 3D twin', 'Animated power flows from your Home Assistant sensors');
  await tween(5200, k => view(20 + 55 * k));
  // 2 — sun, dusk, night
  await cap('Real sun and moon', 'Light and shadows follow the time of day at your location');
  await tween(6500, k => { time(12.5 + 9.5 * k); view(75 - 40 * k); });
  await sleep(1200);
  // 3 — weather
  await cap('Weather and seasons', 'Clouds, rain, thunder, snow, fog and wind from your weather entity');
  time(15, 'rainy'); await tween(2600, k => view(35 + 12 * k));
  time(15, 'lightning-rainy'); await tween(2800, k => view(47 + 12 * k));
  time(15, 'snowy'); await tween(3200, k => view(59 + 14 * k));
  time(13, 'sunny'); await tween(1200, k => view(73 - 38 * k));
  // 4 — the configurator
  await cap('Build your own property', 'Visual configurator in the card editor, no YAML needed');
  await press(document.getElementById('edit')); await sleep(500);
  const se = window.demo.editor.shadowRoot.querySelector('pt-scene-editor');
  se.toggleFull(); top(); await sleep(900);
  const hs = se.shadowRoot.querySelector('.hour'); hs.value = 13; hs.dispatchEvent(new Event('input'));
  const plan = (x, z) => { const p = se.svg.createSVGPoint(); p.x = x; p.y = z; const r = p.matrixTransform(se.svg.getScreenCTM()); return [r.x, r.y]; };
  const pal = k => se.shadowRoot.querySelector(`.pt[data-add="${k}"]`);
  const put = async (type, x, z) => { await press(pal(type)); await moveTo(...plan(x, z)); await click(); se.place(type, x, z); await sleep(900); };
  await put('building', 1.5, 8.6);
  await put('pv', 1.5, 9.6);                                         // lands on the roof of the new building
  await put('tree', 12.5, 11.5);
  await put('tree', -14.5, 0.5);
  // change the roof of the house in the inspector
  await moveTo(...plan(-4, -5)); await click(); se.select('house'); await sleep(700);
  const hip = [...se.shadowRoot.querySelectorAll('.f-seg button')].find(b => b.dataset.v === 'hip');
  if (hip) { hip.scrollIntoView({ block: 'center' }); await sleep(200); await press(hip); await sleep(1100); }
  await cap('Windows, doors, roofs, colours', 'Every object has its own settings and a live 3D preview');
  const view3d = se.shadowRoot.querySelector('.views [data-view="3d"]'); await press(view3d);
  se.twin.focusOn('house'); await sleep(2600);
  se.select(null); await sleep(500);
  se.toggleFull(); await sleep(300);
  document.getElementById('edit').click(); q('#cur').style.opacity = 0; await sleep(900);
  // 5 — own buttons
  await cap('Your own menu buttons', 'Name, icon, colour and any Home Assistant action');
  view(35); time(20.5, 'sunny'); await sleep(900);
  const btn = card.shadowRoot.querySelector('.menu button');
  if (btn) { await press(btn); await sleep(900); await press(btn); await sleep(500); }
  q('#cur').style.opacity = 0;
  // 6 — closing shot
  await cap('Power Twin', 'A custom dashboard card for Home Assistant · install with HACS');
  await tween(4200, k => { time(20.5 - 3 * k); view(35 + 40 * k); });
  await sleep(600);
  window.tourDone = true;
};
