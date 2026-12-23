// Records the README clip: opens the demo in the installed Chrome, runs tools/tour.js and saves numbered frames.
//   npm run build && python -m http.server 8772        (in another terminal)
//   node tools/record.mjs out-dir [width height fps tour]      tour: card (default) or editor
// Then turn the frames into docs/tour.mp4 and docs/tour.gif with ffmpeg (see README, Development).
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [out = 'frames', W = '1280', H = '720', FPS = '12', TOUR = 'card'] = process.argv.slice(2);
const read = f => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8');
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', `--window-size=${W},${H}`, '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: +W, height: +H, deviceScaleFactor: 1 });
page.on('console', m => { if (m.type() === 'error') console.log('page error:', m.text()); });
let done = false;
if (TOUR === 'editor') {
  // driven from here with real mouse and keyboard input
  const tour = await import('./tour-editor.mjs');
  await page.goto(tour.url, { waitUntil: 'networkidle0' });
  await page.addStyleTag({ content: tour.css });
  await page.addScriptTag({ content: read('./overlay.js') });
  await new Promise(r => setTimeout(r, 2500));
  tour.run(page).then(() => { done = true; }, e => { console.log('tour failed:', e.message); done = true; });
} else {
  await page.goto('http://localhost:8772/demo/index.html?hour=12.5&tour', { waitUntil: 'networkidle0' });
  // clean frame: no demo header, the card fills the window
  await page.addStyleTag({ content: 'header{display:none!important} main{padding:0!important;height:100%!important} power-twin-card{--pt-height:100vh!important}' });
  await page.addScriptTag({ content: read('./tour.js') });
  await new Promise(r => setTimeout(r, 2500));
  page.evaluate(() => window.runTour()).then(() => { done = true; });
}
const t0 = Date.now(), times = []; let n = 0;
while (!done) {
  const due = t0 + n * 1000 / +FPS, wait = due - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
  await page.screenshot({ path: `${out}/f${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  times.push(Date.now() - t0); n++;
  if (n > 2000) break;
}
writeFileSync(`${out}/times.json`, JSON.stringify(times));
console.log(`${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s, mean ${(n / ((Date.now() - t0) / 1000)).toFixed(1)} fps`);
await browser.close();
