import { Router } from 'express';
import { db, userProjects } from '../db.js';

export const auth = Router();

// sessionId -> userId (in-memory, mock auth)
const sessions = new Map();

function randomId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function requireAuth(req, res, next) {
  const sid = req.cookies?.sid;
  const uid = sid && sessions.get(sid);
  if (!uid) return res.status(401).json({ error: 'unauthenticated' });
  const user = db.prepare('SELECT id,name,email,role,status FROM users WHERE id = ?').get(uid);
  if (!user) return res.status(401).json({ error: 'unauthenticated' });
  req.user = { ...user, projects: userProjects(uid).map(p => p.id) };
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'forbidden' });
    next();
  };
}

auth.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'missing fields' });
  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email.trim());
  if (!user || user.password !== password) return res.status(401).json({ error: 'invalid credentials' });
  if (user.status !== 'active') return res.status(403).json({ error: 'inactive account' });
  const sid = randomId();
  sessions.set(sid, user.id);
  res.cookie('sid', sid, { httpOnly: true, sameSite: 'lax' });
  const { password: _, ...safe } = user;
  res.json({ user: { ...safe, projects: userProjects(user.id).map(p => p.id) } });
});

auth.post('/logout', (req, res) => {
  const sid = req.cookies?.sid;
  if (sid) sessions.delete(sid);
  res.clearCookie('sid');
  res.json({ ok: true });
});

auth.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
