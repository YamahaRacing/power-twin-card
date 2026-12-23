// Captions and a visible pointer for the recorded tours. The pointer follows the real mouse events,
// so what the clip shows is what the page received. A popover, so it also sits above the full screen editor.
(() => {
  const ov = document.createElement('div'); ov.setAttribute('popover', 'manual');
  ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;margin:0;padding:0;border:0;background:none;pointer-events:none;overflow:hidden;font-family:"Segoe UI",system-ui,sans-serif';
  ov.innerHTML = `<div id="cap" style="position:absolute;left:50%;bottom:26px;transform:translateX(-50%);padding:11px 22px 12px;border-radius:16px;background:rgba(10,14,26,.86);backdrop-filter:blur(10px);color:#fff;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.35);opacity:0;transition:opacity .3s;white-space:nowrap">
      <div id="c1" style="font-size:21px;font-weight:700;letter-spacing:.01em"></div><div id="c2" style="font-size:14px;opacity:.8;margin-top:3px"></div></div>
    <div id="cur" style="position:absolute;left:0;top:0;transform:translate(640px,400px)">
      <svg width="26" height="26" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))"><path d="M5 3l14 7.5-6 1.6-2.3 6.4z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>
      <i id="rip" style="position:absolute;left:-13px;top:-13px;width:36px;height:36px;border-radius:50%;border:2px solid #38bdf8;opacity:0"></i></div>`;
  document.body.appendChild(ov);
  const q = s => ov.querySelector(s);
  window.tourTop = () => { try { if (ov.matches(':popover-open')) ov.hidePopover(); ov.showPopover(); } catch (e) { /* stays in the page */ } };
  window.tourCap = (a, b, top) => { q('#cap').style.opacity = 0; setTimeout(() => { q('#cap').style.bottom = top ? 'auto' : '26px'; q('#cap').style.top = top ? '64px' : 'auto'; q('#c1').textContent = a; q('#c2').textContent = b || ''; q('#cap').style.opacity = a ? 1 : 0; }, 260); };
  window.addEventListener('mousemove', e => { q('#cur').style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
  window.addEventListener('mousedown', () => q('#rip').animate([{ opacity: .9, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 420 }), true);
  window.tourTop();
})();
