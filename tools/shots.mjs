// Takes the README screenshots from the demo page with the installed Chrome.
//   npm run build && python -m http.server 8772        (in another terminal)
//   node tools/shots.mjs            writes docs/card-day.jpg, card-night-snow.jpg, configurator.jpg, menu.jpg
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';

const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--window-size=1280,800', '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
const BARE = 'header{display:none!important} main{padding:0!important;height:100%!important} power-twin-card{--pt-height:100vh!important}';
const open = async (query, bare = true) => {
  await page.goto('http://localhost:8772/demo/index.html?' + query, { waitUntil: 'networkidle0' });
  if (bare) await page.addStyleTag({ content: BARE });
  await sleep(3500);
};
const shot = name => page.screenshot({ path: docs + name, type: 'jpeg', quality: 88 });

await open('hour=13&tour');
await shot('card-day.jpg');

await open('hour=22.5&weather=snowy&tour');
await page.evaluate(() => window.demo.setTime(22.5, 'snowy'));
await sleep(5000);
await shot('card-night-snow.jpg');

await open('hour=13&edit');
await page.evaluate(async () => {
  const se = window.demo.editor.shadowRoot.querySelector('pt-scene-editor');
  se.toggleFull(); await new Promise(r => setTimeout(r, 800));
  const hs = se.shadowRoot.querySelector('.hour'); hs.value = 13; hs.dispatchEvent(new Event('input'));
  se.select('house');
});
await sleep(3000);
await shot('configurator.jpg');

await open('hour=13&edit', false);
await page.addStyleTag({ content: 'header{display:none!important} main{height:100%!important} power-twin-card{--pt-height:calc(100vh - 24px)!important}' });
await page.evaluate(() => window.demo.editor.shadowRoot.querySelector('.tabs [data-tab="menu"]').click());
await sleep(2500);
await shot('menu.jpg');

await browser.close();
console.log('4 screenshots written to docs/');
