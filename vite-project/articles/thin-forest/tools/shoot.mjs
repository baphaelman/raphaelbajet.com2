// Real-time screenshots of a page in headless Brave (no virtual time, no reduced motion), with the Slop-o-meter's colors off:
//   node tools/shoot.mjs URL OUTPREFIX "JS to run once loaded" "ms,ms,..." [W,H]
// writes OUTPREFIX_<ms>.png at each time after the JS runs. The page starts its own animations as it loads, about 2.5 s before t = 0.
// URL: file:// of a page from tools/render.sh (shots/t_<step>.html keeps only that screen), e.g. file://$PWD/shots/t_misses.html
import {spawn} from 'node:child_process';
import {writeFileSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const [url, out, js, times, size = '1400,900'] = process.argv.slice(2);
const port = 9300 + Math.floor(Math.random() * 500);
const dir = mkdtempSync(join(tmpdir(), 'tf-brave-'));
const br = spawn('/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${size}`, '--hide-scrollbars', 'about:blank'], {stdio: 'ignore'});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs;
for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some(t => t.type === 'page')) break; } catch {} await sleep(200); }   // until Brave has a page up
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const wait = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
const [W, H] = size.split(',').map(Number);
await send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: 1, mobile: false});
await send('Page.enable'); await send('Runtime.enable');
await send('Page.navigate', {url}); await sleep(1500);
await send('Runtime.evaluate', {expression: "localStorage.setItem('slop-o-meter','off')"});
await send('Page.navigate', {url}); await sleep(2500);
const t0 = Date.now();
await send('Runtime.evaluate', {expression: js});
for (const t of times.split(',').map(Number)) {
  const d = t - (Date.now() - t0); if (d > 0) await sleep(d);
  const r = await send('Page.captureScreenshot', {format: 'png'});
  writeFileSync(`${out}_${t}.png`, Buffer.from(r.result.data, 'base64'));
}
const err = await send('Runtime.evaluate', {expression: 'document.title'}); console.log('title:', err.result.result.value);
br.kill(); process.exit(0);
