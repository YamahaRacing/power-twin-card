export const SCENE_CSS = `
.pt-stage { position: absolute; inset: 0; overflow: hidden; touch-action: none; }
.pt-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.pt-lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.pt-lines line { stroke: rgba(255,255,255,.7); stroke-width: 1; }
.pt-labels { position: absolute; inset: 0; pointer-events: none; }
/* values stand free over the picture: small caption, large light figure, a hairline to the object */
.pt-lab { position: absolute; left: 0; top: 0; pointer-events: auto; cursor: pointer; color: #fff; font: 500 11px/1.2 var(--pt-font); white-space: nowrap;
  text-shadow: 0 0 2px rgba(6,10,20,.9), 0 1px 3px rgba(6,10,20,.75), 0 0 12px rgba(6,10,20,.45); }
.pt-lab::before { content: ''; position: absolute; inset: -14px -26px -14px -20px; z-index: -1; pointer-events: none; border-radius: 50%;
  background: radial-gradient(ellipse closest-side, rgba(6,10,20,.62) 0%, rgba(6,10,20,.46) 45%, rgba(6,10,20,.2) 75%, rgba(6,10,20,0) 100%); }
.pt-lab .cap { display: block; font-size: 10px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; opacity: .78; }
.pt-lab .val { line-height: 1.05; margin-top: 1px; }
.pt-lab .val b { font-size: 26px; font-weight: 300; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
.pt-lab .val u { text-decoration: none; margin-left: 4px; font-size: 13px; opacity: .8; }
.pt-lab .val i { display: block; font-style: normal; font-size: 10.5px; opacity: .72; margin-top: 2px; } .pt-lab .val i:empty { display: none; }
.pt-lab.off { opacity: .6; }
.pt-lab.sel { outline: 2px solid #38bdf8; outline-offset: 5px; border-radius: 6px; }
.pt-fog, .pt-flash { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .6s; }
.pt-flash { background: #eef4ff; transition: none; }
`;

export const CARD_CSS = `
:host { display: block; --pt-font: var(--paper-font-body1_-_font-family, "Segoe UI", Roboto, system-ui, sans-serif);
  --glass: rgba(14,19,33,.5); --glass-2: rgba(22,28,46,.72); --line: rgba(255,255,255,.12); --txt: #f3f6fb; --dim: rgba(243,246,251,.66);
  --pv: #f5a524; --grid: #ef4444; --bat: #4ade80; --home: #e2e8f0; --acc: #38bdf8; }
ha-card { display: block; container-type: size; position: relative; overflow: hidden; height: var(--pt-height, calc(100vh - var(--header-height, 56px) - 16px)); min-height: 420px;
  background: #0b1020; color: var(--txt); font-family: var(--pt-font); border-radius: var(--ha-card-border-radius, 12px); }
.ico { width: 1.25em; height: 1.25em; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }
ha-icon.ico { --mdc-icon-size: 1.25em; display: inline-flex; stroke: none; }
:host([dialog]) ha-card { height: min(58vh, 560px); min-height: 300px; }
:host([edit]:not([dialog])) ha-card { height: calc(var(--pt-height, calc(100vh - var(--header-height, 56px) - 16px)) - 112px); }
${SCENE_CSS}
.glass { background: var(--glass); backdrop-filter: blur(14px) saturate(1.3); -webkit-backdrop-filter: blur(14px) saturate(1.3); border: 0; border-radius: 16px; box-shadow: 0 8px 26px rgba(4,8,18,.22); }
.top { position: absolute; left: 12px; right: 12px; top: 12px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; pointer-events: none; }
.top > * { pointer-events: auto; }
.brand { padding: 10px 14px; width: 188px; box-sizing: border-box; overflow: hidden; }
.brand h1, .brand .sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.brand h1 { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: .01em; }
.brand .sub { font-size: 12px; color: var(--dim); margin-top: 2px; }
.clock { padding: 8px 14px; text-align: right; }
.clock .t { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
.clock .w { font-size: 12px; color: var(--dim); }
.rail { position: absolute; left: 12px; top: 92px; width: 188px; box-sizing: border-box; padding: 6px; display: flex; flex-direction: column; gap: 4px; }
.row { display: flex; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 11px; cursor: pointer; color: var(--dim); }
.row:hover { background: rgba(255,255,255,.06); }
.row.on { color: var(--txt); }
.row .ic { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; background: rgba(255,255,255,.06); color: var(--dim); }
.row.on .ic { background: rgba(255,255,255,.12); color: var(--txt); }
.row .tx { display: flex; flex-direction: column; min-width: 0; }
.row .tx b { font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--txt); }
.row .tx span { font-size: 11px; }
.nobrand .rail { top: 12px; }
.share { display: flex; height: 4px; border-radius: 3px; overflow: hidden; margin: 2px 9px 6px; background: rgba(255,255,255,.08); }
.share i { display: block; transition: flex-grow .8s; }
.menu { position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); display: flex; gap: 4px; padding: 6px; max-width: calc(100% - 24px); overflow-x: auto; scrollbar-width: none; }
.menu.pos-left { left: 12px; transform: none; } .menu.pos-right { left: auto; right: 12px; transform: none; }
.menu button { all: unset; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 7px 12px; border-radius: 11px; color: var(--dim); font-size: 11px; min-width: 52px; white-space: nowrap; transition: background .15s, color .15s; }
.menu button .ico { width: 22px; height: 22px; --mdc-icon-size: 22px; color: var(--bc, currentColor); }
.menu button:hover { background: rgba(255,255,255,.1); color: var(--txt); }
.menu button:focus-visible { outline: 2px solid var(--acc); outline-offset: -2px; }
.menu button.sel { background: color-mix(in srgb, var(--bc, #fff) 24%, transparent); color: var(--txt); }
.menu.size-s button { padding: 5px 9px; font-size: 10px; min-width: 40px; } .menu.size-s button .ico { width: 18px; height: 18px; --mdc-icon-size: 18px; }
.menu.size-l button { padding: 10px 16px; font-size: 12.5px; min-width: 66px; gap: 5px; } .menu.size-l button .ico { width: 28px; height: 28px; --mdc-icon-size: 28px; }
[hidden] { display: none !important; }
.row:not([data-ent]) { cursor: default; } .row:not([data-ent]):hover { background: none; }
.hint { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 14px 18px; text-align: center; color: var(--dim); }
@container (max-width: 640px) {
  .rail { top: auto; bottom: calc(22px + var(--pt-menu-h, 62px)); left: 12px; right: 12px; width: auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 4px; padding: 4px; }
  .row .tx b, .row .tx span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rail .share { display: none; }
  .row { padding: 5px 7px; gap: 7px; min-width: 0; } .row .ic { width: 26px; height: 26px; }
  .brand h1 { font-size: 16px; } .clock .t { font-size: 18px; }
  .nomenu .rail { bottom: 12px; }
  .pt-lab .cap { font-size: 9px; letter-spacing: .12em; } .pt-lab .val b { font-size: 19px; } .pt-lab .val u { font-size: 11px; margin-left: 3px; } .pt-lab .val i { font-size: 9.5px; }
  .pt-lab::before { inset: -10px -18px -10px -14px; }
  .brand { width: auto; max-width: 60%; }
}
`;
