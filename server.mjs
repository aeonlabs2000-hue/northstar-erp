import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(root, '.runtime');
const dataFile = path.join(dataDir, 'erp-data.json');
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
const MAX_BODY = 16 * 1024;

const initialState = {
  approvals: [
    { ref: 'PO-2841', title: 'Packaging materials', vendor: 'Apex Packaging', amount: '$4,280', owner: 'ML', status: 'Needs review', age: '2h ago' },
    { ref: 'EXP-1192', title: 'Regional travel', vendor: 'Sam Patel', amount: '$1,240', owner: 'JD', status: 'Needs review', age: '5h ago' },
    { ref: 'PO-2838', title: 'Replacement motor', vendor: 'MotionWorks', amount: '$8,960', owner: 'RK', status: 'At risk', age: '1d ago' }
  ],
  tasks: [
    { title: 'Confirm delivery window', team: 'Sales', due: 'Today', status: 'In progress' },
    { title: 'Reconcile supplier invoice', team: 'Finance', due: 'Today', status: 'Waiting' },
    { title: 'Cycle count: aisle B', team: 'Operations', due: 'Tomorrow', status: 'In progress' }
  ],
  activity: [
    ['✓', 'Order SO-4418 fulfilled', 'Warehouse · 12 min ago'],
    ['↗', 'Invoice INV-908 sent to customer', 'Finance · 38 min ago'],
    ['+', 'Purchase request PR-612 submitted', 'Jordan Davis · 1 hr ago'],
    ['!', 'Stock alert: 2 items below reorder point', 'Inventory · 2 hr ago']
  ],
  stock: [
    ['Industrial adhesive · ADH-04', 18, 50],
    ['Shipping cartons · PKG-12', 34, 80],
    ['Drive belt · MRO-33', 7, 40],
    ['Safety gloves · PPE-02', 61, 50]
  ],
  decisions: []
};

let state;
let saveQueue = Promise.resolve();

async function loadState() {
  await mkdir(dataDir, { recursive: true });
  try {
    const stored = JSON.parse(await readFile(dataFile, 'utf8'));
    return { ...structuredClone(initialState), ...stored };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await writeFile(dataFile, JSON.stringify(initialState, null, 2), 'utf8');
    return structuredClone(initialState);
  }
}

function persist() {
  const snapshot = JSON.stringify(state, null, 2);
  saveQueue = saveQueue.then(async () => {
    const tempFile = `${dataFile}.tmp`;
    await writeFile(tempFile, snapshot, 'utf8');
    await rename(tempFile, dataFile);
  });
  return saveQueue;
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(value));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY) {
        reject(Object.assign(new Error('Request body is too large.'), { status: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(Object.assign(new Error('Send valid JSON.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function cleanText(value, max = 140) {
  return typeof value === 'string' ? value.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max) : '';
}

async function handle(req, res) {
  const url = new URL(req.url, `http://${host}:${port}`);
  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, service: 'northstar-erp-demo' });
  }
  if (req.method === 'GET' && url.pathname === '/api/state') {
    return sendJson(res, 200, state);
  }
  if (req.method === 'POST' && url.pathname === '/api/requests') {
    const body = await readJson(req);
    const title = cleanText(body.title, 120);
    const type = cleanText(body.type, 50) || 'General task';
    const team = cleanText(body.team, 50) || 'Manager approval';
    const amount = cleanText(body.amount, 30) || '—';
    if (!title) return sendJson(res, 400, { error: 'Add a short description for the request.' });
    if (/[<>]/.test(title) || /[<>]/.test(team) || /[<>]/.test(amount)) {
      return sendJson(res, 400, { error: 'Remove markup characters from the request fields.' });
    }
    const ref = `REQ-${randomUUID().slice(0, 8).toUpperCase()}`;
    const record = { ref, title, vendor: team, amount, owner: 'JD', status: 'Needs review', age: 'just now', type, createdAt: new Date().toISOString() };
    state.approvals.unshift(record);
    state.activity.unshift(['+', `${type} submitted: ${title}`, 'Jordan Davis · just now']);
    await persist();
    return sendJson(res, 201, record);
  }
  const decisionMatch = url.pathname.match(/^\/api\/requests\/([A-Za-z0-9-]+)\/decision$/);
  if (req.method === 'POST' && decisionMatch) {
    const ref = decisionMatch[1];
    const body = await readJson(req);
    const status = cleanText(body.status, 20);
    const reason = cleanText(body.reason, 240);
    if (!['Approved', 'Returned'].includes(status)) return sendJson(res, 400, { error: 'Choose Approved or Returned.' });
    const index = state.approvals.findIndex(item => item.ref === ref);
    if (index < 0) return sendJson(res, 404, { error: 'This request is no longer awaiting a decision.' });
    const [record] = state.approvals.splice(index, 1);
    const decision = { ref, status, reason, actor: 'Jordan Davis', decidedAt: new Date().toISOString() };
    state.decisions.unshift(decision);
    state.activity.unshift([status === 'Approved' ? '✓' : '↩', `${ref} ${status.toLowerCase()}${reason ? `: ${reason}` : ''}`, 'Jordan Davis · just now']);
    await persist();
    return sendJson(res, 200, { request: record, decision });
  }

  const files = new Map([
    ['/', ['index.html', 'text/html; charset=utf-8']],
    ['/index.html', ['index.html', 'text/html; charset=utf-8']],
    ['/app.js', ['app.js', 'text/javascript; charset=utf-8']]
  ]);
  if (req.method === 'GET' && files.has(url.pathname)) {
    const [name, contentType] = files.get(url.pathname);
    const content = await readFile(path.join(root, name));
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    });
    return res.end(content);
  }
  sendJson(res, 404, { error: 'Not found.' });
}

state = await loadState();
const server = http.createServer((req, res) => {
  handle(req, res).catch(error => {
    if (!res.headersSent) sendJson(res, error.status || 500, { error: error.status ? error.message : 'The server could not complete that request.' });
    else res.destroy();
  });
});
server.listen(port, host, () => console.log(`Northstar ERP demo listening on ${host}:${port}`));
