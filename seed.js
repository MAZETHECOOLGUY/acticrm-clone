import { db, addDays } from './db.js';

db.exec('DELETE FROM notes; DELETE FROM activity; DELETE FROM import_log; DELETE FROM leads; DELETE FROM user_projects; DELETE FROM users; DELETE FROM projects;');

const projects = [
  { id: 'p1', name: 'Slim Tea Pro', color: '#10b981' },
  { id: 'p2', name: 'Detox Plus',   color: '#f59e0b' },
  { id: 'p3', name: 'Vitamin Kurs', color: '#8b5cf6' },
  { id: 'p4', name: 'Collagen',     color: '#ec4899' },
];
const insertProject = db.prepare('INSERT INTO projects (id,name,color) VALUES (?,?,?)');
projects.forEach(p => insertProject.run(p.id, p.name, p.color));

const users = [
  { id: 'u1', name: 'Sarvar Toshmatov',   email: 'sarvar@crmpro.uz',   role: 'super',   projects: ['p1','p2','p3','p4'], joined: '2024-09-12' },
  { id: 'u2', name: 'Barno Mirzayeva',    email: 'barno@crmpro.uz',    role: 'manager', projects: ['p1','p3'],            joined: '2024-11-04' },
  { id: 'u3', name: 'Dilnoza Ergasheva',  email: 'dilnoza@crmpro.uz',  role: 'agent',   projects: ['p2'],                 joined: '2025-01-22' },
  { id: 'u4', name: 'Javlon Aliyev',      email: 'javlon@crmpro.uz',   role: 'agent',   projects: ['p3','p4'],            joined: '2025-02-15' },
  { id: 'u5', name: 'Sarvar Agent',       email: 'sarvar.a@crmpro.uz', role: 'agent',   projects: ['p1'],                 joined: '2025-03-01' },
];
const insertUser = db.prepare('INSERT INTO users (id,name,email,password,role,status,joined) VALUES (?,?,?,?,?,?,?)');
const insertUP = db.prepare('INSERT INTO user_projects (user_id, project_id) VALUES (?,?)');
users.forEach(u => {
  insertUser.run(u.id, u.name, u.email, 'demo123', u.role, 'active', u.joined);
  u.projects.forEach(pid => insertUP.run(u.id, pid));
});

const insertLead = db.prepare(`
  INSERT INTO leads (id,name,phone,project,packages,cycle_months,start_date,expiry_date,agent_id,stage)
  VALUES (?,?,?,?,?,?,?,?,?,?)
`);
const insertNote = db.prepare('INSERT INTO notes (lead_id, user_id, text) VALUES (?,?,?)');

const TODAY = new Date();
const iso = d => d.toISOString();

function mkLead(id, name, phone, project, packages, cycle, startOffset, agentId, stage, notes = []) {
  const start = addDays(TODAY, startOffset);
  const expiry = addDays(start, packages * cycle * 30);
  insertLead.run(id, name, phone, project, packages, cycle, iso(start), iso(expiry), agentId, stage);
  notes.forEach(n => insertNote.run(id, n.uid, n.text));
}

mkLead('l1','Aziza Rahimova','+998 90 123 4567','Slim Tea Pro',3,1,-90,'u5','remind',[
  { uid: 'u5', text: 'Called twice yesterday — no answer.' },
  { uid: 'u1', text: 'Try WhatsApp, she responds faster.' },
]);
mkLead('l2','Bobur Yusupov','+998 91 234 5678','Detox Plus',1,2,-57,'u3','active',[
  { uid: 'u3', text: 'Customer reported good results.' },
]);
mkLead('l3','Gulnora Abdullayeva','+998 97 678 9012','Slim Tea Pro',2,1,-42,'u5','active');
mkLead('l4','Kamola Mirzayeva','+998 90 123 4568','Slim Tea Pro',2,1,0,null,'new');
mkLead('l5','Sherzod Rakhimov','+998 93 456 7890','Vitamin Kurs',2,2,-110,'u4','remind');
mkLead('l6','Nilufar Saidova','+998 99 111 2233','Detox Plus',1,2,-55,'u3','contact');
mkLead('l7','Otabek Karimov','+998 97 555 6677','Vitamin Kurs',1,2,-10,'u4','active');
mkLead('l8','Zarina Yusupova','+998 90 222 3344','Collagen',2,1,-25,'u4','remind');
mkLead('l9','Sardor Tursunov','+998 91 444 5566','Slim Tea Pro',1,1,-25,'u5','remind');
mkLead('l10','Madina Ismoilova','+998 95 777 8899','Detox Plus',3,1,-30,'u3','active');
mkLead('l11','Akmal Nazarov','+998 93 888 9900','Slim Tea Pro',1,1,0,null,'new');
mkLead('l12','Dilshod Bekov','+998 90 333 7755','Collagen',1,2,-180,'u4','done');

// Seed import logs
const insertLog = db.prepare('INSERT INTO import_log (count,errors,status,error_rows) VALUES (?,?,?,?)');
insertLog.run(24, 0, 'ok', null);
insertLog.run(48, 2, 'partial', JSON.stringify([
  { row: 14, field: 'phone', msg: 'Invalid phone format' },
  { row: 27, field: 'product', msg: 'Unknown product: Detox Pro' },
]));
insertLog.run(0, 1, 'failed', JSON.stringify([{ row: 0, field: 'connection', msg: 'Sheet permissions revoked' }]));

console.log('seeded.');
