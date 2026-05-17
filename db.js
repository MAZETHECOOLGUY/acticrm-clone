import Database from 'better-sqlite3';

export const db = new Database('data.db');
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  color TEXT
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('super','manager','agent')),
  status TEXT NOT NULL DEFAULT 'active',
  joined TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_projects (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, project_id)
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  project TEXT NOT NULL,
  packages INTEGER NOT NULL,
  cycle_months INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  agent_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  stage TEXT NOT NULL CHECK(stage IN ('new','contact','active','remind','done')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS import_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  count INTEGER NOT NULL,
  errors INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('ok','partial','failed')),
  error_rows TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// ── Derived helpers ────────────────────────────────────────────────────
export const today = () => new Date();

export function daysBetween(a, b) {
  return Math.round((new Date(a) - new Date(b)) / 86400000);
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function deriveStatus(lead) {
  const daysLeft = daysBetween(lead.expiry_date, today());
  if (lead.stage === 'done') return { status: 'done', daysLeft };
  if (daysLeft < 0) return { status: 'expired', daysLeft };
  if (daysLeft <= 7) return { status: 'expiring', daysLeft };
  if (lead.stage === 'new') return { status: 'new', daysLeft };
  return { status: 'active', daysLeft };
}

export function userProjects(userId) {
  return db.prepare(`
    SELECT p.* FROM projects p
    JOIN user_projects up ON up.project_id = p.id
    WHERE up.user_id = ?
  `).all(userId);
}

// Apply RBAC to a list of leads
export function filterLeadsForUser(leads, user) {
  if (user.role === 'super') return leads;
  if (user.role === 'manager') {
    const names = userProjects(user.id).map(p => p.name);
    return leads.filter(l => names.includes(l.project));
  }
  return leads.filter(l => l.agent_id === user.id);
}

export function hydrateLead(lead) {
  const { status, daysLeft } = deriveStatus(lead);
  const notes = db.prepare('SELECT n.*, u.name as user_name FROM notes n JOIN users u ON u.id = n.user_id WHERE lead_id = ? ORDER BY created_at').all(lead.id);
  return { ...lead, status, daysLeft, notes };
}
