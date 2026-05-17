import { Router } from 'express';
import { db, filterLeadsForUser, hydrateLead, userProjects } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

export const misc = Router();
misc.use(requireAuth);

// GET /api/projects
misc.get('/projects', (req, res) => {
  const rows = db.prepare('SELECT * FROM projects').all();
  // count leads per project
  const counts = db.prepare('SELECT project, COUNT(*) as c FROM leads GROUP BY project').all()
    .reduce((acc, r) => (acc[r.project] = r.c, acc), {});
  res.json({ projects: rows.map(p => ({ ...p, leads: counts[p.name] || 0 })) });
});

// GET /api/reminders — leads needing follow-up
misc.get('/reminders', (req, res) => {
  let rows = db.prepare("SELECT * FROM leads WHERE stage != 'done'").all();
  rows = filterLeadsForUser(rows, req.user).map(hydrateLead);
  rows = rows.filter(l => l.daysLeft <= 3).sort((a, b) => a.daysLeft - b.daysLeft);
  res.json({ reminders: rows });
});

// GET /api/activity — feed
misc.get('/activity', (req, res) => {
  const rows = db.prepare(`
    SELECT a.*, u.name as user_name FROM activity a
    JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at DESC LIMIT 50
  `).all();
  res.json({ activity: rows });
});

// GET /api/users — list users (super sees all; manager sees agents in shared projects)
misc.get('/users', (req, res) => {
  if (req.user.role === 'agent') return res.status(403).json({ error: 'forbidden' });
  const rows = db.prepare('SELECT id,name,email,role,status,joined FROM users').all();
  const enriched = rows.map(u => ({ ...u, projects: userProjects(u.id).map(p => p.id) }));
  if (req.user.role === 'super') return res.json({ users: enriched });
  // manager: only users sharing at least one project
  const my = new Set(req.user.projects);
  res.json({ users: enriched.filter(u => u.projects.some(p => my.has(p))) });
});

// POST /api/users — create (super only)
misc.post('/users', requireRole('super'), (req, res) => {
  const { name, email, password, role, projects = [] } = req.body || {};
  if (!name || !email || !password || !role) return res.status(400).json({ error: 'missing fields' });
  if (!['super','manager','agent'].includes(role)) return res.status(400).json({ error: 'invalid role' });
  const id = 'u' + Date.now().toString(36);
  try {
    db.prepare('INSERT INTO users (id,name,email,password,role,status,joined) VALUES (?,?,?,?,?,?, date(\'now\'))')
      .run(id, name, email, password, role, 'active');
  } catch (e) {
    return res.status(409).json({ error: 'email taken' });
  }
  const ins = db.prepare('INSERT OR IGNORE INTO user_projects (user_id, project_id) VALUES (?,?)');
  projects.forEach(pid => ins.run(id, pid));
  res.status(201).json({ id });
});

// PATCH /api/users/:id — update role / projects / status (super only)
misc.patch('/users/:id', requireRole('super'), (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'not found' });
  const fields = {};
  if (req.body.role) fields.role = req.body.role;
  if (req.body.status) fields.status = req.body.status;
  if (req.body.name) fields.name = req.body.name;
  const keys = Object.keys(fields);
  if (keys.length) {
    const set = keys.map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE users SET ${set} WHERE id = ?`).run(...keys.map(k => fields[k]), u.id);
  }
  if (Array.isArray(req.body.projects)) {
    db.prepare('DELETE FROM user_projects WHERE user_id = ?').run(u.id);
    const ins = db.prepare('INSERT OR IGNORE INTO user_projects (user_id, project_id) VALUES (?,?)');
    req.body.projects.forEach(pid => ins.run(u.id, pid));
  }
  res.json({ ok: true });
});

// ─── Sheets import (mock) ──────────────────────────────────────────────
misc.get('/sheets/log', (req, res) => {
  if (req.user.role === 'agent') return res.status(403).json({ error: 'forbidden' });
  const rows = db.prepare('SELECT * FROM import_log ORDER BY created_at DESC LIMIT 20').all();
  res.json({ logs: rows.map(r => ({ ...r, error_rows: r.error_rows ? JSON.parse(r.error_rows) : [] })) });
});

misc.post('/sheets/import', (req, res) => {
  if (req.user.role === 'agent') return res.status(403).json({ error: 'forbidden' });
  // mock: pretend we pulled N rows, maybe fail some
  const count = Math.floor(Math.random() * 40) + 5;
  const errors = Math.random() < 0.3 ? Math.floor(Math.random() * 3) : 0;
  const status = errors === 0 ? 'ok' : 'partial';
  const errorRows = errors > 0
    ? Array.from({ length: errors }, (_, i) => ({ row: i + 1, field: 'phone', msg: 'Invalid phone format' }))
    : null;
  const r = db.prepare('INSERT INTO import_log (count,errors,status,error_rows) VALUES (?,?,?,?)')
    .run(count, errors, status, errorRows ? JSON.stringify(errorRows) : null);
  db.prepare('INSERT INTO activity (user_id,kind,text,target,detail) VALUES (?,?,?,?,?)')
    .run(req.user.id, 'sync', 'imported', `${count} leads`, 'from Google Sheets (mock)');
  res.json({ id: r.lastInsertRowid, count, errors, status, errorRows: errorRows || [] });
});

// ─── Analytics ─────────────────────────────────────────────────────────
misc.get('/analytics', (req, res) => {
  const all = db.prepare('SELECT * FROM leads').all();
  const visible = filterLeadsForUser(all, req.user).map(hydrateLead);

  const total = visible.length;
  const byStage = visible.reduce((acc, l) => (acc[l.stage] = (acc[l.stage] || 0) + 1, acc), {});
  const byStatus = visible.reduce((acc, l) => (acc[l.status] = (acc[l.status] || 0) + 1, acc), {});
  const overdue = visible.filter(l => l.daysLeft < 0 && l.stage !== 'done').length;
  const dueSoon = visible.filter(l => l.daysLeft >= 0 && l.daysLeft <= 3 && l.stage !== 'done').length;

  // Funnel: counts per stage in pipeline order
  const stages = ['new','contact','active','remind','done'];
  const funnel = stages.map(s => ({ stage: s, count: byStage[s] || 0 }));

  // Per-agent breakdown
  const agentRows = db.prepare("SELECT id,name FROM users WHERE role = 'agent'").all();
  const perAgent = agentRows.map(a => {
    const leads = visible.filter(l => l.agent_id === a.id);
    return {
      id: a.id, name: a.name, total: leads.length,
      done: leads.filter(l => l.stage === 'done').length,
      overdue: leads.filter(l => l.daysLeft < 0 && l.stage !== 'done').length,
    };
  });

  res.json({ total, byStage, byStatus, overdue, dueSoon, funnel, perAgent });
});
