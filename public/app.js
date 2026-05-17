// Minimal vanilla SPA client. No build step.
const $ = (id) => document.getElementById(id);
const state = {
  user: null,
  page: 'dashboard',
  projects: [],
  users: [],
  filter: { project: '', agent: '', stage: '' },
};

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'request failed' }));
    throw new Error(err.error || 'request failed');
  }
  return res.json();
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  t.classList.add('slide-in');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), 2400);
}

const STAGES = [
  { id: 'new',     label: 'New',            dot: 'bg-brand-500' },
  { id: 'contact', label: 'In Contact',     dot: 'bg-violet-500' },
  { id: 'active',  label: 'Active',         dot: 'bg-emerald-500' },
  { id: 'remind',  label: 'Needs Reminder', dot: 'bg-amber-500' },
  { id: 'done',    label: 'Completed',      dot: 'bg-slate-400' },
];

const STATUS_PILL = {
  new:      'bg-brand-50 text-brand-700 ring-brand-100',
  active:   'bg-emerald-50 text-emerald-700 ring-emerald-100',
  expiring: 'bg-amber-50 text-amber-700 ring-amber-100',
  expired:  'bg-rose-50 text-rose-700 ring-rose-100',
  done:     'bg-slate-100 text-slate-600 ring-slate-200',
};

function pill(status, label) {
  const cls = STATUS_PILL[status] || STATUS_PILL.new;
  return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ring-1 ${cls}">${label ?? status}</span>`;
}

function fmtDate(s) {
  return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function initials(name) {
  return name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase();
}

function avatar(name, size = 28) {
  return `<span class="av inline-flex items-center justify-center rounded-full text-white font-semibold" style="width:${size}px;height:${size}px;font-size:${Math.round(size*0.4)}px;">${initials(name)}</span>`;
}

// ─── Icons (inline SVG) ──────────────────────────────────────────────
const Icon = {
  dashboard: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>`,
  kanban: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="5" height="18" rx="1.5"/><rect x="10" y="3" width="5" height="12" rx="1.5"/><rect x="17" y="3" width="4" height="8" rx="1.5"/></svg>`,
  leads: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  reminders: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  analytics: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  sheets: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
  users: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  logout: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  plus: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  close: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  phone: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  clock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  send: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
};

// ─── Login page ──────────────────────────────────────────────────────
function renderLogin(error = '') {
  $('app').innerHTML = `
    <div class="min-h-screen w-full grid place-items-center bg-gradient-to-br from-brand-50 via-white to-brand-50 px-4">
      <div class="w-full max-w-md fade-up">
        <div class="text-center mb-8">
          <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-brand-600 text-white shadow-pop mb-3">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <h1 class="text-2xl font-semibold text-slate-900">Welcome to ActiCRM</h1>
          <p class="text-sm text-slate-500 mt-1">Sign in to your workspace</p>
        </div>
        <div class="bg-white rounded-2xl shadow-soft ring-1 ring-slate-100 p-7">
          <div class="space-y-4">
            <div>
              <label class="text-xs font-medium text-slate-600 mb-1.5 block">Email</label>
              <input id="email" type="email" value="sarvar@crmpro.uz" class="w-full h-11 px-3.5 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-sm ring-focus" />
            </div>
            <div>
              <label class="text-xs font-medium text-slate-600 mb-1.5 block">Password</label>
              <input id="password" type="password" value="demo123" class="w-full h-11 px-3.5 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-sm ring-focus" />
            </div>
            ${error ? `<div class="text-xs text-rose-600 bg-rose-50 ring-1 ring-rose-100 rounded-lg px-3 py-2">${error}</div>` : ''}
            <button id="loginBtn" class="w-full h-11 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors">Sign in</button>
          </div>
          <div class="mt-6 pt-5 border-t border-slate-100">
            <div class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-2.5">Demo accounts</div>
            <div class="space-y-1.5">
              ${[
                { e: 'sarvar@crmpro.uz', n: 'Sarvar Toshmatov', r: 'super', hint: 'Full access' },
                { e: 'barno@crmpro.uz', n: 'Barno Mirzayeva', r: 'manager', hint: 'Slim Tea + Vitamin' },
                { e: 'dilnoza@crmpro.uz', n: 'Dilnoza Ergasheva', r: 'agent', hint: 'Detox only' },
              ].map(d => `
                <button data-demo="${d.e}" class="demo-btn w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-50 text-left transition-colors">
                  ${avatar(d.n, 30)}
                  <div class="flex-1 min-w-0">
                    <div class="text-[13px] font-medium text-slate-800 truncate">${d.n}</div>
                    <div class="text-[11px] text-slate-500 truncate">${d.hint}</div>
                  </div>
                  <span class="text-[10px] font-semibold uppercase text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">${d.r}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>
        <div class="text-center text-[11.5px] text-slate-400 mt-5">© 2026 ActiCRM</div>
      </div>
    </div>
  `;
  $('loginBtn').onclick = doLogin;
  ['email','password'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); }));
  document.querySelectorAll('.demo-btn').forEach(b => b.onclick = () => { $('email').value = b.dataset.demo; $('password').value = 'demo123'; });
}

async function doLogin() {
  try {
    const { user } = await api('/auth/login', { method: 'POST', body: { email: $('email').value, password: $('password').value } });
    state.user = user;
    await loadAll();
    route('dashboard');
  } catch (e) {
    renderLogin(e.message);
  }
}

async function loadAll() {
  const [projectsR, usersR] = await Promise.all([
    api('/projects'),
    state.user.role !== 'agent' ? api('/users') : Promise.resolve({ users: [] }),
  ]);
  state.projects = projectsR.projects;
  state.users = usersR.users || [];
}

// ─── Shell w/ sidebar ────────────────────────────────────────────────
function shell(title, subtitle, content) {
  const nav = [
    { id: 'dashboard', label: 'Dashboard', icon: Icon.dashboard },
    { id: 'kanban',    label: 'Kanban',    icon: Icon.kanban },
    { id: 'leads',     label: 'Leads',     icon: Icon.leads },
    { id: 'reminders', label: 'Reminders', icon: Icon.reminders },
    { id: 'analytics', label: 'Analytics', icon: Icon.analytics },
  ];
  if (state.user.role !== 'agent') nav.push({ id: 'sheets', label: 'Sheets', icon: Icon.sheets });
  if (state.user.role === 'super') nav.push({ id: 'users', label: 'Users', icon: Icon.users });

  $('app').innerHTML = `
    <div class="min-h-screen">
      <aside class="fixed top-0 left-0 h-screen w-[220px] bg-white border-r border-slate-100 flex flex-col">
        <div class="px-5 py-5 flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-brand-600 text-white grid place-items-center shadow-soft">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div class="font-semibold text-slate-900 text-[15px] tracking-tight">ActiCRM</div>
        </div>
        <nav class="flex-1 px-3 py-2 space-y-0.5">
          ${nav.map(n => {
            const active = state.page === n.id;
            return `<a href="#" data-page="${n.id}" class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition-colors ${active ? 'bg-brand-50 text-brand-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}">
              ${n.icon}<span>${n.label}</span>
            </a>`;
          }).join('')}
        </nav>
        <div class="border-t border-slate-100 p-3">
          <div class="flex items-center gap-3 px-2 py-2 rounded-xl">
            ${avatar(state.user.name, 34)}
            <div class="flex-1 min-w-0">
              <div class="text-[13px] font-medium text-slate-800 truncate">${state.user.name}</div>
              <div class="text-[11px] text-slate-500 capitalize">${state.user.role}</div>
            </div>
            <button id="logout" class="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 transition-colors" title="Logout">${Icon.logout}</button>
          </div>
        </div>
      </aside>

      <div class="pl-[220px]">
        <header class="px-8 pt-8 pb-2">
          <h1 class="text-2xl font-semibold text-slate-900 tracking-tight">${title}</h1>
          ${subtitle ? `<p class="text-sm text-slate-500 mt-1">${subtitle}</p>` : ''}
        </header>
        <main class="px-8 pb-12 fade-up">${content}</main>
      </div>
    </div>
  `;
  document.querySelectorAll('aside a[data-page]').forEach(a => a.onclick = (e) => { e.preventDefault(); route(a.dataset.page); });
  $('logout').onclick = async () => {
    await api('/auth/logout', { method: 'POST' });
    state.user = null;
    renderLogin();
  };
}

async function route(page) {
  state.page = page;
  if (page === 'dashboard') return renderDashboard();
  if (page === 'kanban')    return renderKanban();
  if (page === 'leads')     return renderLeads();
  if (page === 'reminders') return renderReminders();
  if (page === 'analytics') return renderAnalytics();
  if (page === 'sheets')    return renderSheets();
  if (page === 'users')     return renderUsers();
}

// ─── Cards / UI bits ─────────────────────────────────────────────────
function metricCard(label, value, sub = '', tone = 'brand') {
  const toneCls = {
    brand: 'bg-brand-50 text-brand-700',
    amber: 'bg-amber-50 text-amber-700',
    rose:  'bg-rose-50 text-rose-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  }[tone];
  return `
    <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft p-5">
      <div class="text-xs font-medium text-slate-500 uppercase tracking-wider">${label}</div>
      <div class="mt-2 flex items-baseline gap-2">
        <span class="text-3xl font-semibold text-slate-900">${value}</span>
        ${sub ? `<span class="text-[11px] font-medium px-2 py-0.5 rounded-full ${toneCls}">${sub}</span>` : ''}
      </div>
    </div>
  `;
}

// ─── Pages ───────────────────────────────────────────────────────────
async function renderDashboard() {
  const { leads } = await api('/leads');
  const { reminders } = await api('/reminders');
  const { activity } = await api('/activity');
  const total = leads.length;
  const overdue = leads.filter(l => l.daysLeft < 0 && l.stage !== 'done').length;
  const dueSoon = reminders.length;
  const done = leads.filter(l => l.stage === 'done').length;

  const subtitle = state.user.role === 'agent' ? 'My leads & reminders' : 'Overview across all projects';
  shell('Dashboard', subtitle, `
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      ${metricCard('Total leads', total, '', 'brand')}
      ${metricCard('Overdue', overdue, overdue ? 'attention' : 'ok', overdue ? 'rose' : 'emerald')}
      ${metricCard('Due soon', dueSoon, '≤ 3 days', 'amber')}
      ${metricCard('Completed', done, '', 'emerald')}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft p-6">
        <div class="flex items-center justify-between mb-4">
          <h2 class="font-semibold text-slate-900">Top reminders</h2>
          <a href="#" data-page="reminders" class="text-xs text-brand-600 hover:text-brand-700 font-medium reminders-link">View all →</a>
        </div>
        <div class="divide-y divide-slate-100 -mx-2">
          ${reminders.slice(0, 7).map(r => `
            <div class="flex items-center gap-3 px-2 py-3">
              ${avatar(r.name, 32)}
              <div class="flex-1 min-w-0">
                <div class="text-sm font-medium text-slate-800 truncate">${r.name}</div>
                <div class="text-[11.5px] text-slate-500">${r.project}</div>
              </div>
              ${pill(r.status, r.daysLeft < 0 ? `${-r.daysLeft}d overdue` : `${r.daysLeft}d left`)}
            </div>
          `).join('') || '<div class="text-sm text-slate-400 py-8 text-center">No reminders 🎉</div>'}
        </div>
      </div>
      <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft p-6">
        <h2 class="font-semibold text-slate-900 mb-4">Recent activity</h2>
        <div class="space-y-3">
          ${activity.slice(0, 10).map(a => `
            <div class="flex items-start gap-3">
              ${avatar(a.user_name, 28)}
              <div class="text-[13px] text-slate-600 flex-1 leading-relaxed">
                <span class="font-medium text-slate-800">${a.user_name}</span> ${a.text} <span class="font-medium text-slate-700">${a.target || ''}</span> <span class="text-slate-500">${a.detail || ''}</span>
                <div class="text-[11px] text-slate-400 mt-0.5">${new Date(a.created_at).toLocaleString()}</div>
              </div>
            </div>
          `).join('') || '<div class="text-sm text-slate-400">No activity yet.</div>'}
        </div>
      </div>
    </div>
  `);
  document.querySelectorAll('.reminders-link').forEach(a => a.onclick = (e) => { e.preventDefault(); route('reminders'); });
}

async function renderKanban() {
  const { leads } = await api('/leads');
  const cols = STAGES.map(s => ({ ...s, items: leads.filter(l => l.stage === s.id) }));
  shell('Kanban', 'Drag leads through your sales pipeline', `
    <div class="flex items-center gap-3 mb-5">
      <span class="text-sm text-slate-500">${leads.length} leads</span>
      <button id="newLead" class="ml-auto inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-medium transition-colors shadow-soft">${Icon.plus} New Lead</button>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
      ${cols.map(c => `
        <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft flex flex-col min-h-[60vh]">
          <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full ${c.dot}"></span>
              <span class="text-[13px] font-semibold text-slate-800">${c.label}</span>
              <span class="text-[11px] font-medium bg-slate-100 text-slate-600 rounded-full px-2 py-0.5">${c.items.length}</span>
            </div>
          </div>
          <div class="p-3 space-y-2 flex-1 overflow-y-auto">
            ${c.items.map(l => `
              <div class="card-item bg-white border border-slate-100 hover:border-brand-200 hover:shadow-soft rounded-xl p-3 cursor-pointer transition-all" data-id="${l.id}">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-slate-800 truncate">${l.name}</div>
                    <div class="text-[11.5px] text-slate-500 mt-0.5">${l.phone}</div>
                  </div>
                  <span class="w-2 h-2 rounded-full mt-1.5 flex-none ${l.daysLeft < 0 ? 'bg-rose-500' : l.daysLeft <= 3 ? 'bg-amber-500' : 'bg-emerald-500'}"></span>
                </div>
                <div class="mt-2.5 flex items-center justify-between gap-2">
                  <span class="text-[10.5px] font-medium bg-slate-50 text-slate-600 rounded-md px-1.5 py-0.5 ring-1 ring-slate-100 truncate">${l.project}</span>
                  <span class="text-[11px] font-medium ${l.daysLeft < 0 ? 'text-rose-600' : l.daysLeft <= 3 ? 'text-amber-600' : 'text-slate-500'}">${l.daysLeft < 0 ? `${-l.daysLeft}d over` : `${l.daysLeft}d`}</span>
                </div>
              </div>
            `).join('') || '<div class="text-[11.5px] text-slate-400 text-center py-8 italic">Empty</div>'}
          </div>
        </div>
      `).join('')}
    </div>
  `);
  $('newLead').onclick = showNewLeadForm;
  document.querySelectorAll('.card-item').forEach(c => c.onclick = () => showLeadDetail(c.dataset.id));
}

async function renderLeads() {
  const qs = new URLSearchParams();
  if (state.filter.project) qs.set('project', state.filter.project);
  if (state.filter.agent)   qs.set('agent', state.filter.agent);
  if (state.filter.stage)   qs.set('stage', state.filter.stage);
  const { leads } = await api('/leads?' + qs);

  const selectCls = 'h-9 px-3 pr-8 text-[13px] rounded-xl bg-white ring-1 ring-slate-200 ring-focus appearance-none';

  shell('Leads', `${leads.length} customer${leads.length===1?'':'s'}`, `
    <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft p-4 mb-5 flex flex-wrap items-center gap-2">
      <select id="fProject" class="${selectCls}"><option value="">All products</option>${state.projects.map(p => `<option ${state.filter.project===p.name?'selected':''}>${p.name}</option>`).join('')}</select>
      <select id="fAgent" class="${selectCls}"><option value="">All agents</option>${state.users.filter(u=>u.role==='agent').map(u => `<option value="${u.id}" ${state.filter.agent===u.id?'selected':''}>${u.name}</option>`).join('')}</select>
      <select id="fStage" class="${selectCls}"><option value="">All stages</option>${STAGES.map(s => `<option value="${s.id}" ${state.filter.stage===s.id?'selected':''}>${s.label}</option>`).join('')}</select>
      <button id="apply" class="h-9 px-3.5 rounded-xl text-[13px] font-medium bg-brand-600 hover:bg-brand-700 text-white">Apply</button>
      <button id="clear" class="h-9 px-3.5 rounded-xl text-[13px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700">Clear</button>
      <button id="newLead" class="ml-auto inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-medium shadow-soft">${Icon.plus} New Lead</button>
    </div>
    <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 text-[11.5px] uppercase tracking-wider text-slate-500">
          <tr>
            <th class="text-left px-5 py-3 font-semibold">Customer</th>
            <th class="text-left px-5 py-3 font-semibold">Product</th>
            <th class="text-left px-5 py-3 font-semibold">Stage</th>
            <th class="text-left px-5 py-3 font-semibold">Status</th>
            <th class="text-left px-5 py-3 font-semibold">Expiry</th>
            <th class="text-left px-5 py-3 font-semibold">Agent</th>
            <th class="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${leads.map(l => {
            const agent = state.users.find(u => u.id === l.agent_id);
            return `
              <tr class="hover:bg-slate-50/60 transition-colors">
                <td class="px-5 py-3">
                  <div class="flex items-center gap-3">
                    ${avatar(l.name, 32)}
                    <div>
                      <div class="text-[13.5px] font-medium text-slate-800">${l.name}</div>
                      <div class="text-[11.5px] text-slate-500">${l.phone}</div>
                    </div>
                  </div>
                </td>
                <td class="px-5 py-3 text-[12.5px] text-slate-700">${l.project}</td>
                <td class="px-5 py-3"><span class="text-[12px] font-medium text-slate-700 capitalize">${l.stage}</span></td>
                <td class="px-5 py-3">${pill(l.status)}</td>
                <td class="px-5 py-3 text-[12.5px] text-slate-600">${fmtDate(l.expiry_date)} <span class="text-[11px] ${l.daysLeft<0?'text-rose-600':l.daysLeft<=7?'text-amber-600':'text-slate-400'}">(${l.daysLeft<0?-l.daysLeft+'d over':l.daysLeft+'d)'}</span></td>
                <td class="px-5 py-3">${agent ? `<div class="flex items-center gap-2">${avatar(agent.name, 24)}<span class="text-[12.5px] text-slate-700">${agent.name}</span></div>` : '<span class="text-[12px] text-slate-400 italic">Unassigned</span>'}</td>
                <td class="px-5 py-3 text-right"><button data-id="${l.id}" class="open text-[12px] font-medium text-brand-600 hover:text-brand-700">Open →</button></td>
              </tr>
            `;
          }).join('') || `<tr><td colspan="7" class="px-5 py-12 text-center text-sm text-slate-400">No leads match filters.</td></tr>`}
        </tbody>
      </table>
    </div>
  `);
  $('apply').onclick = () => {
    state.filter = { project: $('fProject').value, agent: $('fAgent').value, stage: $('fStage').value };
    renderLeads();
  };
  $('clear').onclick = () => { state.filter = { project: '', agent: '', stage: '' }; renderLeads(); };
  $('newLead').onclick = showNewLeadForm;
  document.querySelectorAll('button.open').forEach(b => b.onclick = () => showLeadDetail(b.dataset.id));
}

async function renderReminders() {
  const { reminders } = await api('/reminders');
  shell('Reminders', `${reminders.length} follow-up${reminders.length===1?'':'s'} needing attention`, `
    <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 text-[11.5px] uppercase tracking-wider text-slate-500">
          <tr>
            <th class="text-left px-5 py-3 font-semibold">Customer</th>
            <th class="text-left px-5 py-3 font-semibold">Product</th>
            <th class="text-left px-5 py-3 font-semibold">Status</th>
            <th class="text-left px-5 py-3 font-semibold">Phone</th>
            <th class="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${reminders.map(l => `
            <tr class="hover:bg-slate-50/60 transition-colors">
              <td class="px-5 py-3">
                <div class="flex items-center gap-3">
                  ${avatar(l.name, 32)}
                  <span class="text-[13.5px] font-medium text-slate-800">${l.name}</span>
                </div>
              </td>
              <td class="px-5 py-3 text-[12.5px] text-slate-700">${l.project}</td>
              <td class="px-5 py-3">${pill(l.status, l.daysLeft < 0 ? `${-l.daysLeft}d overdue` : `${l.daysLeft}d left`)}</td>
              <td class="px-5 py-3 text-[12.5px] text-slate-600">${l.phone}</td>
              <td class="px-5 py-3 text-right">
                <div class="inline-flex items-center gap-1.5">
                  <button class="call h-8 px-3 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11.5px] font-medium inline-flex items-center gap-1" data-id="${l.id}">${Icon.phone} Call</button>
                  <button class="snooze h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11.5px] font-medium" data-id="${l.id}" data-d="1">+1d</button>
                  <button class="snooze h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11.5px] font-medium" data-id="${l.id}" data-d="3">+3d</button>
                  <button class="snooze h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11.5px] font-medium" data-id="${l.id}" data-d="7">+7d</button>
                  <button class="open h-8 px-2.5 rounded-lg text-[11.5px] font-medium text-brand-600 hover:bg-brand-50" data-id="${l.id}">Open</button>
                </div>
              </td>
            </tr>
          `).join('') || `<tr><td colspan="5" class="px-5 py-12 text-center text-sm text-slate-400">All caught up 🎉</td></tr>`}
        </tbody>
      </table>
    </div>
  `);
  document.querySelectorAll('button.call').forEach(b => b.onclick = async () => { const r = await api('/leads/' + b.dataset.id + '/call', { method: 'POST' }); toast('Calling ' + r.phone); });
  document.querySelectorAll('button.snooze').forEach(b => b.onclick = async () => {
    await api('/leads/' + b.dataset.id + '/postpone', { method: 'POST', body: { days: +b.dataset.d } });
    toast('Postponed +' + b.dataset.d + 'd');
    renderReminders();
  });
  document.querySelectorAll('button.open').forEach(b => b.onclick = () => showLeadDetail(b.dataset.id));
}

async function renderAnalytics() {
  const a = await api('/analytics');
  const max = Math.max(...a.funnel.map(f => f.count), 1);
  shell('Analytics', 'Performance and trends', `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      ${metricCard('Total', a.total, '', 'brand')}
      ${metricCard('Overdue', a.overdue, '', a.overdue ? 'rose' : 'emerald')}
      ${metricCard('Due soon', a.dueSoon, '≤ 3 days', 'amber')}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft p-6">
        <h2 class="font-semibold text-slate-900 mb-5">Pipeline funnel</h2>
        <div class="space-y-3">
          ${a.funnel.map(f => `
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-[12.5px] font-medium text-slate-700 capitalize">${f.stage}</span>
                <span class="text-[12px] text-slate-500">${f.count}</span>
              </div>
              <div class="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full bg-gradient-to-r from-brand-400 to-brand-600 rounded-full" style="width: ${(f.count / max) * 100}%"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft p-6">
        <h2 class="font-semibold text-slate-900 mb-5">Per agent</h2>
        <table class="w-full text-sm">
          <thead class="text-[11.5px] uppercase tracking-wider text-slate-500">
            <tr><th class="text-left pb-3 font-semibold">Agent</th><th class="text-right pb-3 font-semibold">Total</th><th class="text-right pb-3 font-semibold">Done</th><th class="text-right pb-3 font-semibold">Overdue</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${a.perAgent.map(p => `
              <tr>
                <td class="py-2.5"><div class="flex items-center gap-2.5">${avatar(p.name, 26)}<span class="text-[13px] text-slate-800">${p.name}</span></div></td>
                <td class="py-2.5 text-right text-[13px] text-slate-700 font-medium">${p.total}</td>
                <td class="py-2.5 text-right text-[13px] text-emerald-600 font-medium">${p.done}</td>
                <td class="py-2.5 text-right text-[13px] ${p.overdue ? 'text-rose-600 font-medium' : 'text-slate-400'}">${p.overdue}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `);
}

async function renderSheets() {
  const { logs } = await api('/sheets/log');
  shell('Google Sheets', 'Import & sync customer lists', `
    <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft p-6 mb-5 flex items-center justify-between">
      <div>
        <div class="font-semibold text-slate-900">Manual import</div>
        <div class="text-[12.5px] text-slate-500 mt-1">Pull new rows from connected sheet (mock).</div>
      </div>
      <button id="runImport" class="h-10 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-medium shadow-soft">Run import now</button>
    </div>
    <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 text-[11.5px] uppercase tracking-wider text-slate-500">
          <tr>
            <th class="text-left px-5 py-3 font-semibold">When</th>
            <th class="text-left px-5 py-3 font-semibold">Rows</th>
            <th class="text-left px-5 py-3 font-semibold">Errors</th>
            <th class="text-left px-5 py-3 font-semibold">Status</th>
            <th class="text-left px-5 py-3 font-semibold">Details</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${logs.map(l => {
            const sCls = l.status === 'ok' ? 'active' : l.status === 'partial' ? 'expiring' : 'expired';
            return `
              <tr>
                <td class="px-5 py-3 text-[12.5px] text-slate-700">${fmtDate(l.created_at)}</td>
                <td class="px-5 py-3 text-[12.5px] text-slate-700 font-medium">${l.count}</td>
                <td class="px-5 py-3 text-[12.5px] ${l.errors ? 'text-rose-600' : 'text-slate-400'}">${l.errors}</td>
                <td class="px-5 py-3">${pill(sCls, l.status)}</td>
                <td class="px-5 py-3 text-[12px]">${l.error_rows.length ? `<details><summary class="cursor-pointer text-brand-600">${l.error_rows.length} row(s)</summary><pre class="mt-2 text-[11px] bg-slate-50 rounded-lg p-3 overflow-auto">${JSON.stringify(l.error_rows, null, 2)}</pre></details>` : '<span class="text-slate-300">—</span>'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `);
  $('runImport').onclick = async () => {
    const r = await api('/sheets/import', { method: 'POST' });
    toast(`Imported ${r.count} rows (${r.errors} errors)`);
    renderSheets();
  };
}

async function renderUsers() {
  const { users } = await api('/users');
  shell('Users', 'Manage your team and permissions', `
    <div class="bg-white rounded-2xl ring-1 ring-slate-100 shadow-soft overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 text-[11.5px] uppercase tracking-wider text-slate-500">
          <tr>
            <th class="text-left px-5 py-3 font-semibold">User</th>
            <th class="text-left px-5 py-3 font-semibold">Email</th>
            <th class="text-left px-5 py-3 font-semibold">Role</th>
            <th class="text-left px-5 py-3 font-semibold">Projects</th>
            <th class="text-left px-5 py-3 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${users.map(u => `
            <tr class="hover:bg-slate-50/60">
              <td class="px-5 py-3"><div class="flex items-center gap-3">${avatar(u.name, 32)}<span class="text-[13.5px] font-medium text-slate-800">${u.name}</span></div></td>
              <td class="px-5 py-3 text-[12.5px] text-slate-600">${u.email}</td>
              <td class="px-5 py-3"><span class="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">${u.role}</span></td>
              <td class="px-5 py-3 text-[12.5px] text-slate-600">${u.projects.map(p => state.projects.find(x => x.id===p)?.name).filter(Boolean).join(', ') || '<span class="text-slate-300">—</span>'}</td>
              <td class="px-5 py-3"><span class="text-[12px] ${u.status==='active' ? 'text-emerald-600' : 'text-amber-600'}">${u.status}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `);
}

// ─── Slide-over panels ───────────────────────────────────────────────
function openPanel(innerHtml, onMount) {
  const wrap = document.createElement('div');
  wrap.className = 'fixed inset-0 z-50 flex justify-end';
  wrap.innerHTML = `
    <div class="absolute inset-0 bg-slate-900/30 backdrop-blur-sm panel-bg"></div>
    <div class="relative w-[480px] max-w-[92vw] h-full bg-white shadow-pop overflow-y-auto slide-in panel-body">
      ${innerHtml}
    </div>
  `;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.querySelector('.panel-bg').onclick = close;
  wrap.querySelectorAll('.panel-close').forEach(b => b.onclick = close);
  if (onMount) onMount(wrap, close);
}

async function showLeadDetail(id) {
  const { lead } = await api('/leads/' + id);
  const agent = state.users.find(u => u.id === lead.agent_id);
  const body = `
    <div class="px-6 py-5 border-b border-slate-100 flex items-start justify-between">
      <div class="flex items-center gap-3">
        ${avatar(lead.name, 48)}
        <div>
          <div class="text-base font-semibold text-slate-900">${lead.name}</div>
          <div class="text-[12.5px] text-slate-500">${lead.phone}</div>
        </div>
      </div>
      <button class="panel-close p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">${Icon.close}</button>
    </div>
    <div class="px-6 py-5 space-y-5">
      <div class="flex items-center gap-2">
        ${pill(lead.status)}
        <span class="text-[12px] text-slate-500">·</span>
        <span class="text-[12px] font-medium ${lead.daysLeft < 0 ? 'text-rose-600' : lead.daysLeft <= 7 ? 'text-amber-600' : 'text-slate-600'}">${lead.daysLeft < 0 ? `${-lead.daysLeft}d overdue` : `${lead.daysLeft}d left`}</span>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button id="callBtn" class="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-medium">${Icon.phone} Call now</button>
        <div class="relative group">
          <button class="w-full h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13px] font-medium inline-flex items-center justify-center gap-1.5">${Icon.clock} Postpone ▾</button>
          <div class="absolute right-0 top-full mt-1 w-32 bg-white rounded-xl shadow-pop ring-1 ring-slate-100 p-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
            ${[1,3,7].map(d => `<button class="postpone-btn w-full text-left px-3 py-1.5 text-[13px] hover:bg-slate-50 rounded-lg" data-d="${d}">+${d} day${d>1?'s':''}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="rounded-xl ring-1 ring-slate-100 divide-y divide-slate-100 text-[13px]">
        ${[
          ['Product', lead.project],
          ['Packages', `${lead.packages} × ${lead.cycle_months} mo`],
          ['Start date', fmtDate(lead.start_date)],
          ['Expiry', fmtDate(lead.expiry_date)],
          ['Assigned', agent ? `<span class="inline-flex items-center gap-1.5">${avatar(agent.name, 20)} ${agent.name}</span>` : '<span class="italic text-slate-400">Unassigned</span>'],
        ].map(([k, v]) => `<div class="px-4 py-2.5 flex items-center justify-between"><span class="text-slate-500">${k}</span><span class="text-slate-800 font-medium">${v}</span></div>`).join('')}
      </div>

      <div>
        <div class="text-[12px] font-semibold text-slate-700 mb-2">Move to stage</div>
        <div class="flex flex-wrap gap-1.5">
          ${STAGES.map(s => {
            const on = lead.stage === s.id;
            return `<button data-s="${s.id}" class="stage-btn h-8 px-3 rounded-lg text-[12px] font-medium ring-1 transition-colors inline-flex items-center gap-1.5 ${on ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}"><span class="w-1.5 h-1.5 rounded-full ${s.dot}"></span>${s.label}</button>`;
          }).join('')}
        </div>
      </div>

      <div>
        <div class="text-[12px] font-semibold text-slate-700 mb-2">Notes (${lead.notes.length})</div>
        <div class="space-y-2 mb-3 max-h-60 overflow-y-auto pr-1">
          ${lead.notes.length === 0
            ? '<div class="text-[12px] text-slate-400 italic">No notes yet — add one below.</div>'
            : lead.notes.map(n => `
              <div class="bg-slate-50 rounded-xl p-3">
                <div class="flex items-center gap-2 mb-1">
                  ${avatar(n.user_name, 22)}
                  <span class="text-[11.5px] font-medium text-slate-700">${n.user_name}</span>
                  <span class="text-[10.5px] text-slate-400">${new Date(n.created_at).toLocaleDateString()}</span>
                </div>
                <div class="text-[12.5px] text-slate-700">${n.text}</div>
              </div>
            `).join('')}
        </div>
        <div class="flex gap-2">
          <input id="noteInput" placeholder="Write a note…" class="flex-1 h-10 px-3.5 text-[13px] rounded-xl bg-slate-50 ring-1 ring-slate-200 ring-focus" />
          <button id="saveNote" class="h-10 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-medium inline-flex items-center gap-1.5">${Icon.send} Save</button>
        </div>
      </div>
    </div>
  `;
  openPanel(body, (wrap, close) => {
    wrap.querySelector('#callBtn').onclick = async () => { const r = await api('/leads/' + id + '/call', { method: 'POST' }); toast('Calling ' + r.phone); };
    wrap.querySelectorAll('.postpone-btn').forEach(b => b.onclick = async () => {
      await api('/leads/' + id + '/postpone', { method: 'POST', body: { days: +b.dataset.d } });
      toast('Postponed +' + b.dataset.d + 'd');
      close();
      route(state.page);
    });
    wrap.querySelectorAll('.stage-btn').forEach(b => b.onclick = async () => {
      await api('/leads/' + id, { method: 'PATCH', body: { stage: b.dataset.s } });
      toast('Stage updated');
      close();
      route(state.page);
    });
    wrap.querySelector('#saveNote').onclick = async () => {
      const text = wrap.querySelector('#noteInput').value.trim();
      if (!text) return;
      await api('/leads/' + id + '/notes', { method: 'POST', body: { text } });
      toast('Note saved');
      close();
      showLeadDetail(id);
    };
  });
}

function showNewLeadForm() {
  const body = `
    <div class="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
      <div>
        <div class="text-base font-semibold text-slate-900">New lead</div>
        <div class="text-[12px] text-slate-500 mt-0.5">Manually add a customer to the CRM</div>
      </div>
      <button class="panel-close p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">${Icon.close}</button>
    </div>
    <div class="px-6 py-5 space-y-4">
      <div>
        <label class="text-[12px] font-medium text-slate-600 mb-1.5 block">Customer name</label>
        <input id="nName" class="w-full h-10 px-3.5 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-[13.5px] ring-focus" placeholder="Aziza Rahimova" />
      </div>
      <div>
        <label class="text-[12px] font-medium text-slate-600 mb-1.5 block">Phone</label>
        <input id="nPhone" class="w-full h-10 px-3.5 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-[13.5px] ring-focus" placeholder="+998 90 123 4567" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="text-[12px] font-medium text-slate-600 mb-1.5 block">Product</label>
          <select id="nProject" class="w-full h-10 px-3 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-[13.5px] ring-focus">${state.projects.map(p => `<option>${p.name}</option>`).join('')}</select>
        </div>
        <div>
          <label class="text-[12px] font-medium text-slate-600 mb-1.5 block">Agent</label>
          <select id="nAgent" class="w-full h-10 px-3 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-[13.5px] ring-focus"><option value="">Unassigned</option>${state.users.filter(u=>u.role==='agent').map(u => `<option value="${u.id}">${u.name}</option>`).join('')}</select>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div>
          <label class="text-[12px] font-medium text-slate-600 mb-1.5 block">Packages</label>
          <input id="nPackages" type="number" min="1" value="1" class="w-full h-10 px-3 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-[13.5px] ring-focus" />
        </div>
        <div>
          <label class="text-[12px] font-medium text-slate-600 mb-1.5 block">Cycle (mo)</label>
          <input id="nCycle" type="number" min="1" value="1" class="w-full h-10 px-3 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-[13.5px] ring-focus" />
        </div>
        <div>
          <label class="text-[12px] font-medium text-slate-600 mb-1.5 block">Start</label>
          <input id="nStart" type="date" value="${new Date().toISOString().slice(0,10)}" class="w-full h-10 px-3 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-[13.5px] ring-focus" />
        </div>
      </div>
      <div id="formErr" class="text-[12px] text-rose-600"></div>
      <div class="flex gap-2 pt-1">
        <button id="createBtn" class="flex-1 h-10 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[13.5px] font-medium">Create lead</button>
        <button class="panel-close h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13.5px] font-medium">Cancel</button>
      </div>
    </div>
  `;
  openPanel(body, (wrap, close) => {
    wrap.querySelector('#createBtn').onclick = async () => {
      try {
        await api('/leads', { method: 'POST', body: {
          name: wrap.querySelector('#nName').value,
          phone: wrap.querySelector('#nPhone').value,
          project: wrap.querySelector('#nProject').value,
          packages: +wrap.querySelector('#nPackages').value,
          cycleMonths: +wrap.querySelector('#nCycle').value,
          startDate: wrap.querySelector('#nStart').value,
          agentId: wrap.querySelector('#nAgent').value || null,
        }});
        toast('Lead created');
        close();
        route(state.page);
      } catch (e) {
        wrap.querySelector('#formErr').textContent = e.message;
      }
    };
  });
}

// ─── Boot ────────────────────────────────────────────────────────────
(async () => {
  try {
    const { user } = await api('/auth/me');
    state.user = user;
    await loadAll();
    route('dashboard');
  } catch {
    renderLogin();
  }
})();
