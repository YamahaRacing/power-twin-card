export const SCENE_CSS = `
.pt-stage { position: absolute; inset: 0; overflow: hidden; touch-action: none; }
.pt-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.pt-lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.pt-lines line { stroke: rgba(255,255,255,.55); stroke-width: 1; }
.pt-labels { position: absolute; inset: 0; pointer-events: none; }
.pt-lab { position: absolute; left: 0; top: 0; pointer-events: auto; cursor: pointer; padding: 5px 9px 6px; border-radius: 10px;
  background: rgba(12,16,28,.62); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); color: #fff; font: 500 11px/1.2 var(--pt-font);
  border: 1px solid rgba(255,255,255,.12); box-shadow: 0 4px 14px rgba(0,0,0,.25); white-space: nowrap; border-left: 3px solid var(--c, #fff); }
.pt-lab .cap { display: block; opacity: .7; font-size: 10px; letter-spacing: .02em; }
.pt-lab .val b { font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
.pt-lab .val u { text-decoration: none; margin-left: 2px; opacity: .8; }
.pt-lab .val i { font-style: normal; margin-left: 6px; opacity: .7; }
.pt-lab.off { opacity: .55; }
.pt-lab.sel { outline: 2px solid #38bdf8; }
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
ha-icon.ico { --mdc-icon-size: 1.25em; display: inline-flex; }
${SCENE_CSS}
.glass { background: var(--glass); backdrop-filter: blur(14px) saturate(1.3); -webkit-backdrop-filter: blur(14px) saturate(1.3); border: 1px solid var(--line); border-radius: 16px; }
.top { position: absolute; left: 12px; right: 12px; top: 12px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; pointer-events: none; }
.top > * { pointer-events: auto; }
.brand { padding: 10px 14px; }
.brand h1 { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: .01em; }
.brand .sub { font-size: 12px; color: var(--dim); margin-top: 2px; }
.clock { padding: 8px 14px; text-align: right; }
.clock .t { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
.clock .w { font-size: 12px; color: var(--dim); }
.rail { position: absolute; left: 12px; top: 84px; width: 188px; padding: 6px; display: flex; flex-direction: column; gap: 4px; }
.row { display: flex; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 11px; cursor: pointer; color: var(--dim); }
.row:hover { background: rgba(255,255,255,.06); }
.row.on { color: var(--txt); }
.row .ic { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; background: rgba(255,255,255,.07); color: var(--c); }
.row.on .ic { background: color-mix(in srgb, var(--c) 22%, transparent); }
.row .tx { display: flex; flex-direction: column; min-width: 0; }
.row .tx b { font-size: 15px; font-variant-numeric: tabular-nums; color: var(--txt); }
.row .tx span { font-size: 11px; }
.share { display: flex; height: 5px; border-radius: 3px; overflow: hidden; margin: 2px 9px 6px; background: rgba(255,255,255,.08); }
.share i { display: block; transition: flex-grow .8s; }
.menu { position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); display: flex; gap: 4px; padding: 6px; max-width: calc(100% - 24px); overflow-x: auto; scrollbar-width: none; }
.menu button { all: unset; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 7px 12px; border-radius: 11px; color: var(--dim); font-size: 11px; min-width: 52px; }
.menu button .ico { width: 22px; height: 22px; }
.menu button:hover, .menu button.sel { background: rgba(255,255,255,.1); color: var(--txt); }
.sheet { position: absolute; left: 12px; right: 12px; bottom: 84px; max-height: calc(100% - 180px); display: flex; flex-direction: column; transform: translateY(16px); opacity: 0; pointer-events: none;
  transition: transform .28s cubic-bezier(.2,.8,.2,1), opacity .2s; background: var(--glass-2); }
.sheet.open { transform: none; opacity: 1; pointer-events: auto; }
.sheet.open ~ .rail { opacity: 0; pointer-events: none; }
.rail { transition: opacity .2s; }
.sheet .hd { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px 6px; }
.sheet .hd h2 { margin: 0; font-size: 16px; }
.sheet .bd { overflow: auto; padding: 6px 14px 14px; }
.x { all: unset; cursor: pointer; width: 32px; height: 32px; display: grid; place-items: center; border-radius: 10px; color: var(--dim); }
.x:hover { background: rgba(255,255,255,.1); color: var(--txt); }
.rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }
.room { position: relative; padding: 12px; border-radius: 14px; background: rgba(255,255,255,.06); border: 1px solid var(--line); cursor: pointer; user-select: none; transition: background .2s; }
.room:hover { background: rgba(255,255,255,.1); }
.room.lit { background: linear-gradient(160deg, rgba(255,196,107,.28), rgba(255,255,255,.06)); border-color: rgba(255,196,107,.35); }
.room .h { display: flex; justify-content: space-between; align-items: center; }
.room .h .ico { width: 22px; height: 22px; }
.room .temp { font-size: 13px; font-variant-numeric: tabular-nums; color: var(--dim); }
.room .n { font-weight: 650; margin-top: 10px; }
.room .st { font-size: 11.5px; color: var(--dim); margin-top: 3px; min-height: 14px; }
.room .more { position: absolute; right: 6px; bottom: 6px; }
.detail { display: flex; flex-direction: column; gap: 14px; }
.detail .back { all: unset; cursor: pointer; color: var(--dim); display: inline-flex; align-items: center; gap: 4px; font-size: 13px; }
.ctl { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ctl label { min-width: 110px; color: var(--dim); font-size: 13px; }
.chip { all: unset; cursor: pointer; padding: 7px 11px; border-radius: 999px; background: rgba(255,255,255,.08); border: 1px solid var(--line); font-size: 12.5px; display: inline-flex; align-items: center; gap: 6px; }
.chip.on { background: rgba(255,196,107,.25); border-color: rgba(255,196,107,.45); }
.btn { all: unset; cursor: pointer; width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; background: rgba(255,255,255,.08); border: 1px solid var(--line); }
.btn:hover { background: rgba(255,255,255,.14); }
input[type=range] { accent-color: #ffc46b; flex: 1; min-width: 140px; }
.big { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; min-width: 70px; text-align: center; }
.estats { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
.stat { padding: 10px 12px; border-radius: 13px; background: rgba(255,255,255,.06); border: 1px solid var(--line); border-top: 3px solid var(--c); }
.stat span { font-size: 11.5px; color: var(--dim); } .stat b { display: block; font-size: 20px; font-variant-numeric: tabular-nums; margin-top: 3px; } .stat i { font-style: normal; font-size: 11.5px; color: var(--dim); }
.list { display: flex; flex-direction: column; gap: 4px; margin-top: 12px; }
.list .it { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 11px; background: rgba(255,255,255,.04); cursor: pointer; }
.list .it:hover { background: rgba(255,255,255,.09); }
.list .it .dotc { width: 9px; height: 9px; border-radius: 50%; background: var(--c); }
.list .it b { margin-left: auto; font-variant-numeric: tabular-nums; }
h3 { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--dim); margin: 16px 0 6px; font-weight: 600; }
.chart svg { width: 100%; height: 150px; display: block; }
.chart .lg { display: flex; gap: 14px; font-size: 11.5px; color: var(--dim); margin-top: 4px; }
.chart .lg i { display: inline-block; width: 10px; height: 3px; border-radius: 2px; margin-right: 5px; vertical-align: middle; background: var(--c); }
.empty { color: var(--dim); font-size: 13px; padding: 8px 2px; }
.hint { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 14px 18px; text-align: center; color: var(--dim); }
@container (max-width: 640px) {
  .rail { top: auto; bottom: 84px; left: 12px; right: 12px; width: auto; flex-direction: row; overflow-x: auto; padding: 4px; scrollbar-width: none; }
  .rail .share { display: none; }
  .row { padding: 5px 7px; gap: 7px; flex: none; } .row .ic { width: 26px; height: 26px; }
  .brand h1 { font-size: 16px; } .clock .t { font-size: 18px; }
  .sheet { bottom: 84px; max-height: calc(100% - 150px); }
}
`;
