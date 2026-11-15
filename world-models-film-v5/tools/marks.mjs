// Dev-only: print the film's shot table and story marks.  node tools/marks.mjs [fmt]
import { writeFile } from 'node:fs/promises';
import { openTab, sleep } from './cdp.mjs';
const args = process.argv.slice(2), fmt = args.find((arg) => arg === 'land' || arg === 'port') ?? 'land';
const tab = await openTab('about:blank'); await tab.send('Runtime.enable'); await tab.send('Page.enable');
await tab.send('Page.navigate', { url: `http://127.0.0.1:${process.env.PORT ?? 5250}/film.html?fmt=${fmt}&s=0.1` });
for (let i = 0; i < 240; i++) { if (await tab.evaluate('!!window.__film')) break; await sleep(250); }
await tab.evaluate('window.__film.ready.then(() => 1)');
const data = JSON.parse(await tab.evaluate('JSON.stringify({ duration: window.__film.duration, shots: window.__film.shots, marks: window.__marks })'));
await tab.close();
if (args.includes('--write')) await writeFile(new URL('../review/timing.json', import.meta.url), `${JSON.stringify(data, null, 2)}\n`);
else console.log(JSON.stringify(data));
