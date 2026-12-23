// Records the README clips: opens the demo in the installed Chrome, runs a tour and saves it as out-dir/tour.webm (needs ffmpeg on the PATH).
//   npm run build && python -m http.server 8772        (in another terminal)
//   node tools/record.mjs out-dir [width height fps tour]      tour: card (default) or editor
// Then turn the recording into docs/*.mp4 and docs/*.gif with ffmpeg (see README, Development).
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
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
// the browser's own screencast: every composited frame, so motion is as smooth as it was on screen
const rec = await page.screencast({ path: `${out}/tour.webm` });
const t0 = Date.now();
while (!done) await new Promise(r => setTimeout(r, 200));
await rec.stop();
console.log(`recorded ${((Date.now() - t0) / 1000).toFixed(1)} s to ${out}/tour.webm`);
await browser.close();
