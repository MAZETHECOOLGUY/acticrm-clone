import { Router } from 'express';
import { db, addDays, daysBetween, filterLeadsForUser, hydrateLead, userProjects } from '../db.js';
import { requireAuth } from './auth.js';

export const leads = Router();
leads.use(requireAuth);

const VALID_STAGES = ['new','contact','active','remind','done'];

function logActivity(userId, kind, text, target, detail) {
  db.prepare('INSERT INTO activity (user_id,kind,text,target,detail) VALUES (?,?,?,?,?)').run(userId, kind, text, target, detail);
}

function canTouchLead(user, lead) {
  if (user.role === 'super') return true;
  if (user.role === 'manager') {
    const names = userProjects(user.id).map(p => p.name);
    return names.includes(lead.project);
  }
  return lead.agent_id === user.id;
}

// GET /api/leads — list (with RBAC + filters)
leads.get('/', (req, res) => {
  const { project, agent, stage, status } = req.query;
  let rows = db.prepare('SELECT * FROM leads ORDER BY created_at DESC').all();
  rows = filterLeadsForUser(rows, req.user);
  if (project) rows = rows.filter(l => l.project === project);
  if (agent) rows = rows.filter(l => l.agent_id === agent);
  if (stage) rows = rows.filter(l => l.stage === stage);
  const hydrated = rows.map(hydrateLead);
  const filtered = status ? hydrated.filter(l => l.status === status) : hydrated;
  res.json({ leads: filtered });
});

// GET /api/leads/:id
leads.get('/:id', (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'not found' });
  if (!canTouchLead(req.user, lead)) return res.status(403).json({ error: 'forbidden' });
  res.json({ lead: hydrateLead(lead) });
});

// POST /api/leads — create
leads.post('/', (req, res) => {
  const { name, phone, project, packages, cycleMonths, startDate, agentId } = req.body || {};
  if (!name || !phone || !project || !packages || !cycleMonths || !startDate) {
    return res.status(400).json({ error: 'missing fields' });
  }
  const productExists = db.prepare('SELECT 1 FROM projects WHERE name = ?').get(project);
  if (!productExists) return res.status(400).json({ error: 'unknown product' });

  const start = new Date(startDate);
  if (isNaN(start)) return res.status(400).json({ error: 'invalid startDate' });
  const expiry = addDays(start, Number(packages) * Number(cycleMonths) * 30);
  const id = 'l' + Date.now().toString(36) + Math.floor(Math.random() * 999);

  db.prepare(`
    INSERT INTO leads (id,name,phone,project,packages,cycle_months,start_date,expiry_date,agent_id,stage)
    VALUES (?,?,?,?,?,?,?,?,?, 'new')
  `).run(id, name, phone, project, Number(packages), Number(cycleMonths), start.toISOString(), expiry.toISOString(), agentId || null);

  logActivity(req.user.id, 'create', 'created', name, `in ${project}`);
  res.status(201).json({ lead: hydrateLead(db.prepare('SELECT * FROM leads WHERE id = ?').get(id)) });
});

// PATCH /api/leads/:id — partial update (stage, agent, etc.)
leads.patch('/:id', (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'not found' });
  if (!canTouchLead(req.user, lead)) return res.status(403).json({ error: 'forbidden' });

  const fields = {};
  if (req.body.stage !== undefined) {
    if (!VALID_STAGES.includes(req.body.stage)) return res.status(400).json({ error: 'invalid stage' });
    fields.stage = req.body.stage;
  }
  if (req.body.agentId !== undefined) fields.agent_id = req.body.agentId || null;
  if (req.body.name !== undefined) fields.name = req.body.name;
  if (req.body.phone !== undefined) fields.phone = req.body.phone;

  const keys = Object.keys(fields);
  if (keys.length === 0) return res.status(400).json({ error: 'nothing to update' });
  const set = keys.map(k => `${k} = ?`).join(', ');
  db.prepare(`UPDATE leads SET ${set} WHERE id = ?`).run(...keys.map(k => fields[k]), lead.id);

  if (fields.stage) logActivity(req.user.id, 'stage', 'moved', lead.name, `to ${fields.stage}`);
  res.json({ lead: hydrateLead(db.prepare('SELECT * FROM leads WHERE id = ?').get(lead.id)) });
});

// POST /api/leads/:id/postpone — extend expiry by N days
leads.post('/:id/postpone', (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'not found' });
  if (!canTouchLead(req.user, lead)) return res.status(403).json({ error: 'forbidden' });
  const days = Number(req.body?.days);
  if (!Number.isFinite(days) || days <= 0) return res.status(400).json({ error: 'invalid days' });

  const newExpiry = addDays(lead.expiry_date, days);
  db.prepare('UPDATE leads SET expiry_date = ? WHERE id = ?').run(newExpiry.toISOString(), lead.id);
  logActivity(req.user.id, 'snooze', 'postponed', lead.name, `by ${days} day(s)`);
  res.json({ lead: hydrateLead(db.prepare('SELECT * FROM leads WHERE id = ?').get(lead.id)) });
});

// POST /api/leads/:id/notes — add note
leads.post('/:id/notes', (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'not found' });
  if (!canTouchLead(req.user, lead)) return res.status(403).json({ error: 'forbidden' });
  const text = (req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'empty note' });
  db.prepare('INSERT INTO notes (lead_id, user_id, text) VALUES (?,?,?)').run(lead.id, req.user.id, text);
  logActivity(req.user.id, 'note', 'added a note on', lead.name, null);
  res.status(201).json({ lead: hydrateLead(db.prepare('SELECT * FROM leads WHERE id = ?').get(lead.id)) });
});

// POST /api/leads/:id/call — log a call (no real telephony)
leads.post('/:id/call', (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'not found' });
  if (!canTouchLead(req.user, lead)) return res.status(403).json({ error: 'forbidden' });
  logActivity(req.user.id, 'call', 'called', lead.name, null);
  res.json({ ok: true, phone: lead.phone });
});

// GET /api/leads/_/reminders — leads where daysLeft <= 3 and not done
leads.get('/_/reminders', (req, res) => {
  // Path-based filter trick — but cleaner: separate route
  res.json({ error: 'use /api/reminders' });
});
