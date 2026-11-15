// Dev-only: evaluate an expression in the film page.  node tools/eval-film.mjs "fmt=land&s=0.25" "JSON.stringify(window.__marks)"
import { openTab, sleep } from './cdp.mjs';
const [query, expr] = process.argv.slice(2);
const tab = await openTab('about:blank'); await tab.send('Runtime.enable'); await tab.send('Page.enable');
await tab.send('Page.navigate', { url: `http://127.0.0.1:5250/film.html?${query}` });
for (let i = 0; i < 240; i++) { if (await tab.evaluate('!!window.__film')) break; await sleep(250); }
await tab.evaluate('window.__film.ready.then(() => 1)');
console.log(await tab.evaluate(expr)); await tab.close();
