// Offline, frame-stepped render of the film. Each frame: set film time, draw, read the canvas back, write a JPEG.
// This is NOT a real-time capture: a frame takes about a second or more on a software renderer.
//   node tools/render-film.mjs <land|port> <outDir> [scale=1] [firstFrame=0] [lastFrame=end] [extraQuery] [stride=1]
import fs from 'node:fs';
import { openTab, sleep } from './cdp.mjs';
const [fmt = 'land', dir = 'frames/land', scale = '1', f0 = '0', f1 = '-1', extra = '', strideArg = '1'] = process.argv.slice(2);
const stride = Math.max(1, Number(strideArg));
fs.mkdirSync(dir, { recursive: true });
const tab = await openTab('about:blank'); await tab.send('Runtime.enable'); await tab.send('Page.enable');
await tab.send('Page.navigate', { url: `http://127.0.0.1:${process.env.PORT ?? 5250}/film.html?fmt=${fmt}&s=${scale}${extra ? '&' + extra : ''}` });
for (let i = 0; i < 400; i++) { if (await tab.evaluate('!!window.__film')) break; await sleep(250); }
await tab.evaluate('window.__film.ready.then(() => 1)');
const fps = await tab.evaluate('window.__film.fps'), duration = await tab.evaluate('window.__film.duration');
const last = Number(f1) < 0 ? Math.round(duration * fps) - 1 : Number(f1), t0 = Date.now();
let outputFrame = 0;
for (let f = Number(f0); f <= last; f += stride, outputFrame++) {
  const index = stride === 1 ? f : outputFrame;
  const file = `${dir}/f${String(index).padStart(5, '0')}.jpg`;
  if (fs.existsSync(file)) continue;
  const data = await tab.evaluate(`(window.__film.frame(${f} / ${fps}), window.__film.data(0.97))`);
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  if ((f - Number(f0)) % 30 === 0) console.log(fmt, f, '/', last, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
console.log('done', fmt, f0, last, ((Date.now() - t0) / 1000).toFixed(0) + 's');
await tab.close();
