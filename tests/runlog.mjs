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
// Which blocks to run.
//   node tests/runlog.mjs T1,T78        runs the blocks whose names start with those entries
//   node tests/runlog.mjs --slice 1:13  runs blocks 1..13 in file order, by exact name, so slices cover
//                                       the whole file between them and a block cannot be skipped by a prefix
//   RUNLOG_MAX_POLLS (default 360) and RUNLOG_POLL_MS (default 500) bound how long we wait for the page. The
//   last slice now runs 16 blocks and needed ~117s of the old 120s budget, so a green run must not hinge on a few
//   hundred milliseconds.
//   RUNLOG_COUNT_FILE, when set, receives the number of blocks this run selected.
const args = process.argv.slice(2);
const sliceArg = (() => { const i = args.indexOf('--slice'); if (i < 0) return null; const v = args[i + 1] || ''; args.splice(i, 2); return v; })();
const blockNames = (() => {
  try { return [...fs.readFileSync(path.join(root, 'tests', 'index.html'), 'utf8').matchAll(/await T\('([^']+)'/g)].map(m => m[1]); }
  catch (e) { return []; }
})();
const uniquePrefix = name => {
  const base = name.split(',')[0].trim();
  for (let L = 2; L <= base.length; L++) {
    const p = base.slice(0, L);
    if (p.endsWith(' ')) continue;
    if (blockNames.filter(n => n.startsWith(p)).length === 1) return p;
  }
  return base;
};
let selected;
if (sliceArg) {
  const m = /^(\d+):(\d+)$/.exec(sliceArg.trim());
  if (!m) { console.error('--slice needs A:B, e.g. --slice 1:13'); process.exit(2); }
  const from = Number(m[1]), to = Number(m[2]);
  if (!(from >= 1 && to >= from && to <= blockNames.length)) { console.error(`--slice ${sliceArg} is outside 1..${blockNames.length}`); process.exit(2); }
  selected = blockNames.slice(from - 1, to).map(uniquePrefix);
} else {
  selected = args.join(',').split(',').map(x => x.trim()).filter(Boolean);
}
const only = selected.join(',');
if (process.env.RUNLOG_COUNT_FILE) { try { fs.writeFileSync(process.env.RUNLOG_COUNT_FILE, String(selected.length)); } catch (e) { } }
console.log(`blocks selected: ${selected.length}${sliceArg ? ' (slice ' + sliceArg + ')' : ''} of ${blockNames.length} in tests/index.html`);
const target = `http://127.0.0.1:${port}/tests/` + (only ? '?only=' + encodeURIComponent(only) : '');
// A runner can take longer than ten seconds to open Chrome's debug port, and a run that gave up there failed on the
// harness rather than on a block. The deadline is wall clock, not a count of tries, and each try is bounded too, so a
// request that hangs cannot outlast it. Then say which it was.
let targets; const portDeadline = Date.now() + 60000;
while (!targets && Date.now() < portDeadline) {
  try { targets = await (await fetch(`http://127.0.0.1:${dbg}/json/new?` + encodeURIComponent(target), { method: 'PUT', signal: AbortSignal.timeout(5000) })).json(); } catch { await sleep(200); }
}
if (!targets || !targets.webSocketDebuggerUrl) { console.error(`Chrome did not open its debug port on ${dbg} within 60s, so no block ran.`); proc.kill(); server.close(); process.exit(3); }
const ws = new WebSocket(targets.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) pending.get(d.id)(d); };
const ev = expr => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } })); });
let title = ''; const pfs = await import('node:fs');
const maxPolls = Number(process.env.RUNLOG_MAX_POLLS || 360), pollMs = Number(process.env.RUNLOG_POLL_MS || 500);
for (let i = 0; i < maxPolls; i++) { title = (await ev('document.title')).result.result.value; try { const o = await ev('(document.getElementById("out")||{}).innerText||""'); pfs.writeFileSync('/tmp/progress.log', o.result.result.value || ''); } catch (e) {} if (/^(ALL PASSED|FAILED|SKIPPED)/.test(title)) break; await sleep(pollMs); }
console.log((await ev('document.getElementById("out").innerText')).result.result.value);
console.log(title);
ws.close(); proc.kill(); server.close();
process.exit(/^ALL PASSED/.test(title) ? 0 : 1);
