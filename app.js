const $ = (selector, root = document) => root.querySelector(selector);
let db = { approvals: [], tasks: [], activity: [], stock: [], decisions: [] };
let current = 'Overview';
let query = '';

const pages = {
  'Sales & orders': ['Revenue operations', 'Track the path from quote to cash.', 'Order SO-4421|Cedar & Stone|$12,840|Picking', 'Order SO-4418|Northpoint Labs|$8,420|Fulfilled', 'Quote QT-918|Harbor Supply|$5,600|Awaiting response', 'Invoice INV-908|Northpoint Labs|$8,420|Sent'],
  Purchasing: ['Procurement', 'Manage requests, supplier records, purchase orders, and invoices.', 'PO-2841|Apex Packaging|$4,280|Needs review', 'PO-2840|MotionWorks|$8,960|Ordered', 'PR-612|Jordan Davis|$2,150|Submitted', 'Invoice AP-117|Apex Packaging|$4,280|Matching'],
  Inventory: ['Inventory control', 'Keep stock, locations, replenishment, and movements in sync.', 'ADH-04|Industrial adhesive|18 units|Reorder', 'PKG-12|Shipping cartons|34 units|Healthy', 'MRO-33|Drive belt|7 units|Reorder', 'PPE-02|Safety gloves|61 units|Healthy'],
  Finance: ['Finance', 'A connected view of payables, receivables, cash, and close tasks.', 'INV-908|Northpoint Labs|$8,420|Due in 14 days', 'AP-117|Apex Packaging|$4,280|Needs matching', 'INV-902|Cedar & Stone|$12,840|Paid', 'JE-118|Month-end accrual|$3,200|Draft'],
  People: ['People operations', 'Coordinate onboarding, time off, expenses, and employee records.', 'ONB-204|New hire onboarding|People team|In progress', 'EXP-1192|Regional travel|Sam Patel|Needs review', 'PTO-811|Time off request|Maya Lin|Approved', 'TRN-402|Safety training|Warehouse|Due soon'],
  Reports: ['Reports & audit', 'Review operational health with a traceable history of decisions.', 'Order to cash|86% on time|128 active orders|Healthy', 'Procure to pay|72% on time|14 approvals pending|Watch', 'Replenishment|91% on time|2 stock alerts|Healthy', 'Month-end close|Day 4 of 6|3 tasks open|On track']
};

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function tag(status) {
  const safe = esc(status);
  const cls = status === 'At risk' || status === 'Overdue' ? 'red' : status === 'Waiting' ? 'blue' : '';
  return `<span class="tag ${cls}">${safe}</span>`;
}
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.add('hidden'), 2800);
}
function setConnection(ok, message) {
  const el = $('#connection');
  if (!el) return;
  el.classList.toggle('offline', !ok);
  $('span', el).textContent = message;
}
async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
async function refresh() {
  try {
    db = await api('/api/state');
    setConnection(true, 'Connected');
    render();
  } catch (error) {
    setConnection(false, 'Server unavailable');
    toast(error.message);
  }
}

function renderOverview() {
  const pending = db.approvals.length;
  const rows = db.approvals.filter(item => `${item.ref} ${item.title} ${item.vendor}`.toLowerCase().includes(query));
  return `<div class="heading"><div><div class="eyebrow">${new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase()}</div><h1>Good morning, Jordan</h1><p>Here’s what needs attention across your ${esc($('#industry').value.toLowerCase())} workspace.</p></div><div class="actions"><button class="btn" data-action="export">↓ Export</button><button class="btn primary" data-action="new-request">＋ Create request</button></div></div>
  <div class="kpis"><div class="card kpi"><div class="klabel">Open orders <span>↗</span></div><div class="kval">128</div><div class="trend">↑ 8.2% <span class="muted">vs last month</span></div></div><div class="card kpi"><div class="klabel">Awaiting approval <span>◷</span></div><div class="kval">${pending + 9}</div><div class="trend warn">${pending} need your attention</div></div><div class="card kpi"><div class="klabel">Stock alerts <span>▤</span></div><div class="kval">${db.stock.filter(item => item[1] < item[2] * .4).length + 2}</div><div class="trend warn">2 items below reorder point</div></div><div class="card kpi"><div class="klabel">Cash position <span>◈</span></div><div class="kval">$284.6k</div><div class="trend">↑ 3.4% <span class="muted">this quarter</span></div></div></div>
  <div class="grid"><section class="card panel"><div class="panelhead"><div><h2>Needs your attention</h2><div class="sub">Requests waiting for a decision</div></div><button class="link" data-page="Workflows">View all →</button></div><div class="tablewrap"><table><thead><tr><th>Request</th><th>Submitted by</th><th>Amount</th><th>Status</th><th>Age</th><th></th></tr></thead><tbody>${rows.map(item => `<tr><td><span class="ref">${esc(item.ref)}</span><br><span class="muted">${esc(item.title)}</span></td><td><div class="person"><span class="mini">${esc(item.owner)}</span>${esc(item.vendor)}</div></td><td>${esc(item.amount)}</td><td>${tag(item.status)}</td><td class="muted">${esc(item.age)}</td><td><div class="rowactions"><button class="iconbtn" data-action="decision" data-ref="${esc(item.ref)}" data-status="Approved">Approve</button><button class="iconbtn" data-action="decision" data-ref="${esc(item.ref)}" data-status="Returned">Return</button></div></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No matching requests.</td></tr>'}</tbody></table></div></section>
  <div class="sidepanels"><section class="card panel"><div class="panelhead"><div><h2>Workflow health</h2><div class="sub">Work moving across teams</div></div><button class="link" data-page="Workflows">Details →</button></div><div class="workflow"><div class="wfrow"><strong>Order to cash</strong><span>86% on time</span><div class="bar"><i style="width:86%"></i></div></div><div class="wfrow"><strong>Procure to pay</strong><span>72% on time</span><div class="bar warn"><i style="width:72%"></i></div></div><div class="wfrow"><strong>Replenishment</strong><span>91% on time</span><div class="bar"><i style="width:91%"></i></div></div><div class="wfrow"><strong>Employee onboarding</strong><span>68% on time</span><div class="bar red"><i style="width:68%"></i></div></div></div></section>
  <section class="card panel"><div class="panelhead"><div><h2>Recent activity</h2><div class="sub">A shared audit trail</div></div><button class="link" data-page="Reports">See log →</button></div><div class="activity">${db.activity.slice(0, 4).map(event => `<div class="event"><div class="dot">${esc(event[0])}</div><p>${esc(event[1])}<small>${esc(event[2])}</small></p></div>`).join('')}</div></section></div></div>
  <div class="bottomgrid"><section class="card panel"><div class="panelhead"><div><h2>Inventory watch</h2><div class="sub">Items approaching reorder point</div></div><button class="link" data-page="Inventory">Open inventory →</button></div>${db.stock.slice(0, 4).map(item => `<div class="stockrow"><span>${esc(item[0])}</span><div class="stockline ${item[1] < item[2] * .25 ? 'low' : ''}"><i style="width:${Math.min(100, item[1] / item[2] * 100)}%"></i></div><b>${item[1]} <span class="muted" style="font-weight:400">/ ${item[2]}</span></b></div>`).join('')}</section>
  <section class="card panel"><div class="panelhead"><div><h2>My work</h2><div class="sub">Tasks assigned to your teams</div></div><button class="link" data-page="Workflows">Task board →</button></div><div class="focuslist">${db.tasks.map(task => `<div class="focusitem"><span><b>${esc(task.title)}</b><br><span class="muted">${esc(task.team)} · ${esc(task.due)}</span></span>${tag(task.status)}</div>`).join('')}</div></section></div>`;
}

function processText(page) {
  return ({
    'Sales & orders': 'Quote → order → fulfillment → invoice → payment. Exceptions and delivery status stay visible to Sales, Operations, and Finance.',
    Purchasing: 'Request → budget check → approval → purchase order → receipt → invoice match → payment.',
    Inventory: 'Receive → locate → reserve → pick → ship → count → replenish. Low stock can trigger a purchase request.',
    Finance: 'Capture → match → approve → post → reconcile → close. Keep a clear link from each journal entry to its source.',
    People: 'Request → manager approval → People operations → provisioning → training → completion. Employee data is access controlled.',
    Reports: 'Combine operational metrics with event history. Every decision records actor, time, and reason.'
  })[page] || 'Intake → validation → review → execution → close, with an owner and audit trail at every step.';
}

function renderWorkflows() {
  return `<div class="heading"><div><div class="eyebrow">PROCESS CONTROL</div><h1>Workflows</h1><p>Every request has an owner, next step, due date, and audit history.</p></div><button class="btn primary" data-action="new-request">＋ New request</button></div>
  <div class="kpis"><div class="card kpi"><div class="klabel">Needs action</div><div class="kval">${db.approvals.length + 11}</div><div class="trend warn">3 overdue</div></div><div class="card kpi"><div class="klabel">In progress</div><div class="kval">34</div><div class="trend">Across 8 teams</div></div><div class="card kpi"><div class="klabel">Median approval</div><div class="kval">6.2h</div><div class="trend">↓ 18% this month</div></div><div class="card kpi"><div class="klabel">SLA met</div><div class="kval">84%</div><div class="trend warn">Target: 90%</div></div></div>
  <section class="card panel"><div class="panelhead"><div><h2>Approval queue</h2><div class="sub">Review, approve, or return with a reason</div></div></div><div class="tablewrap"><table><thead><tr><th>Request</th><th>Owner / supplier</th><th>Amount</th><th>Status</th><th>Age</th><th>Decision</th></tr></thead><tbody>${db.approvals.map(item => `<tr><td><b>${esc(item.ref)}</b><br><span class="muted">${esc(item.title)}</span></td><td>${esc(item.vendor)}</td><td>${esc(item.amount)}</td><td>${tag(item.status)}</td><td>${esc(item.age)}</td><td><button class="iconbtn" data-action="decision" data-ref="${esc(item.ref)}" data-status="Approved">Approve</button> <button class="iconbtn" data-action="decision" data-ref="${esc(item.ref)}" data-status="Returned">Return</button></td></tr>`).join('') || '<tr><td colspan="6">Queue clear. Nice work.</td></tr>'}</tbody></table></div></section>`;
}

function renderGeneric(page) {
  if (page === 'Workflows') return renderWorkflows();
  const data = pages[page] || pages.Reports;
  return `<div class="heading"><div><div class="eyebrow">CONNECTED OPERATIONS</div><h1>${esc(data[0])}</h1><p>${esc(data[1])}</p></div><div class="actions"><button class="btn" data-action="export">↓ Export</button><button class="btn primary" data-action="new-request">＋ Create</button></div></div>
  <section class="card panel pagecard"><div class="panelhead"><div><h2>${esc(page)} workspace</h2><div class="sub">Demo records · workflow actions use the connected API</div></div><input class="search" placeholder="⌕  Filter records" oninput="filterTable(this.value)"></div><div class="tablewrap"><table class="genericTable"><thead><tr><th>Record</th><th>Name / description</th><th>Owner / value</th><th>Status</th><th>Action</th></tr></thead><tbody id="genericrows">${data.slice(2).map(row => { const cells = row.split('|'); return `<tr><td><b>${esc(cells[0])}</b></td><td>${esc(cells[1])}</td><td>${esc(cells[2])}</td><td>${tag(cells[3])}</td><td><button class="iconbtn" data-action="open-record">Open →</button></td></tr>`; }).join('')}</tbody></table></div></section>
  <div class="bottomgrid"><section class="card panel"><h2 style="font-size:15px">Connected process</h2><p class="muted">${esc(processText(page))}</p><div class="workflow"><div class="wfrow"><strong>Intake & validation</strong><span>Automated checks</span><div class="bar"><i style="width:100%"></i></div></div><div class="wfrow"><strong>Owner review</strong><span>Clear assignment</span><div class="bar"><i style="width:78%"></i></div></div><div class="wfrow"><strong>Completion & audit</strong><span>Tracked end to end</span><div class="bar warn"><i style="width:66%"></i></div></div></div></section><section class="card panel"><h2 style="font-size:15px">Designed to prevent handoff gaps</h2><p class="muted">Requests, documents, decisions, and related records stay linked. Teams can see who owns the next step and when it is due.</p><button class="link" data-page="Workflows">Go to workflow queue →</button></section></div>`;
}

function render() {
  $('#crumb').textContent = current;
  $('#content').innerHTML = current === 'Overview' ? renderOverview() : renderGeneric(current);
}
function navigate(page) {
  current = page;
  document.querySelectorAll('.nav button').forEach(button => button.classList.toggle('active', button.dataset.page === page));
  render();
}
function filterTable(value) {
  document.querySelectorAll('#genericrows tr').forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(value.toLowerCase()) ? '' : 'none';
  });
}
function openModal() {
  $('#modalroot').innerHTML = `<div class="modalback" id="modalback"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">Create a request</h2><p>Start a trackable workflow. Your team can route it for review next.</p><div class="field"><label for="rtype">Request type</label><select id="rtype"><option>Purchase request</option><option>Expense reimbursement</option><option>Time off</option><option>Inventory adjustment</option><option>Customer order</option><option>General task</option></select></div><div class="field"><label for="rtitle">What do you need?</label><input id="rtitle" maxlength="120" placeholder="e.g. Replacement laptop"></div><div class="field"><label for="ramount">Amount (optional)</label><input id="ramount" maxlength="30" placeholder="$0.00"></div><div class="field"><label for="rteam">Assign to</label><select id="rteam"><option>Manager approval</option><option>Finance</option><option>Operations</option><option>People team</option><option>Sales</option></select></div><div class="modalfoot"><button class="btn" data-action="close-modal">Cancel</button><button class="btn primary" data-action="submit-request">Submit request</button></div></div></div>`;
  $('#rtitle').focus();
}
function closeModal() { $('#modalroot').innerHTML = ''; }
async function createRequest() {
  const title = $('#rtitle').value.trim();
  if (!title) { $('#rtitle').focus(); return; }
  try {
    await api('/api/requests', { method: 'POST', body: JSON.stringify({ type: $('#rtype').value, title, amount: $('#ramount').value.trim(), team: $('#rteam').value }) });
    closeModal();
    await refresh();
    toast('Request submitted and assigned.');
  } catch (error) { toast(error.message); }
}
async function decide(ref, status) {
  const reason = status === 'Returned' ? prompt('Add a reason for returning this request:') : '';
  if (status === 'Returned' && reason === null) return;
  try {
    await api(`/api/requests/${encodeURIComponent(ref)}/decision`, { method: 'POST', body: JSON.stringify({ status, reason: reason || '' }) });
    await refresh();
    toast(`${ref} ${status.toLowerCase()}.`);
  } catch (error) { toast(error.message); }
}
function exportData() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'northstar-erp-data.json';
  link.click();
  URL.revokeObjectURL(link.href);
  toast('Workspace data exported.');
}

$('#nav').addEventListener('click', event => {
  const button = event.target.closest('[data-page]');
  if (button) navigate(button.dataset.page);
});
$('#content').addEventListener('click', async event => {
  const pageButton = event.target.closest('[data-page]');
  if (pageButton) return navigate(pageButton.dataset.page);
  const button = event.target.closest('[data-action]');
  if (!button) return;
  if (button.dataset.action === 'new-request') openModal();
  if (button.dataset.action === 'close-modal') closeModal();
  if (button.dataset.action === 'submit-request') await createRequest();
  if (button.dataset.action === 'decision') await decide(button.dataset.ref, button.dataset.status);
  if (button.dataset.action === 'export') exportData();
  if (button.dataset.action === 'open-record') toast('Record opened in demo workspace.');
});
$('#modalroot').addEventListener('click', event => { if (event.target.id === 'modalback') closeModal(); });
$('#search').addEventListener('input', event => { query = event.target.value.toLowerCase(); if (current === 'Overview') render(); });
$('#content').addEventListener('input', event => { if (event.target.matches('.panelhead .search')) filterTable(event.target.value); });
$('#industry').addEventListener('change', render);
$('#bell').addEventListener('click', () => toast(`${db.approvals.length + 2} items need attention.`));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
refresh();
