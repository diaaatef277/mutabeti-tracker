// Run the browser tests headless:  node tests/run.mjs   (needs Chrome/Chromium and Node 22+)
// Serves the repo on localhost, opens /tests/ in headless Chrome and prints the results. Exit code 1 on failures.
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chrome = process.env.CHROME || ['google-chrome', 'chromium', 'chromium-browser'].find(c => { try { return fs.existsSync('/usr/bin/' + c); } catch { return false; } }) || 'google-chrome';
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain' }); res.end(fs.readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
const port = server.address().port, dbg = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=' + dbg, '--user-data-dir=/tmp/sabeeli-test-' + dbg, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Optional filter: node tests/runlog.mjs T1,T78 runs only those blocks (see the ?only= note in tests/index.html).
const only = process.argv.slice(2).join(',');
const target = `http://127.0.0.1:${port}/tests/` + (only ? '?only=' + encodeURIComponent(only) : '');
let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${dbg}/json/new?` + encodeURIComponent(target), { method: 'PUT' })).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) pending.get(d.id)(d); };
const ev = expr => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } })); });
let title = ''; const pfs = await import('node:fs');
for (let i = 0; i < 240; i++) { title = (await ev('document.title')).result.result.value; try { const o = await ev('(document.getElementById("out")||{}).innerText||""'); pfs.writeFileSync('/tmp/progress.log', o.result.result.value || ''); } catch (e) {} if (/^(ALL PASSED|FAILED|SKIPPED)/.test(title)) break; await sleep(500); }
console.log((await ev('document.getElementById("out").innerText')).result.result.value);
console.log(title);
ws.close(); proc.kill(); server.close();
process.exit(/^ALL PASSED/.test(title) ? 0 : 1);
