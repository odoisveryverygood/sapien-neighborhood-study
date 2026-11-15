// Dev-only helper: drive the already-running Chrome over CDP (no extra dependencies).
const BASE = process.env.CDP_URL || 'http://localhost:29229';

export async function openTab(url) {
  const res = await fetch(`${BASE}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const info = await res.json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((ok, err) => { ws.onopen = ok; ws.onerror = err; });
  let id = 0; const pending = new Map(); const listeners = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { const { ok, err } = pending.get(msg.id); pending.delete(msg.id); msg.error ? err(new Error(JSON.stringify(msg.error))) : ok(msg.result); }
    else for (const l of listeners) l(msg);
  };
  const send = (method, params = {}) => new Promise((ok, err) => { const i = ++id; pending.set(i, { ok, err }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const close = async () => { ws.close(); await fetch(`${BASE}/json/close/${info.id}`); };
  return { send, evaluate, close, on: (l) => listeners.push(l), id: info.id };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
