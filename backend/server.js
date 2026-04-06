// ═══════════════════════════════════════════════════════════
//  PURA SONRISA — Backend Server v3.0
//  Node.js + Express + SQLite
//
//  INSTALACIÓN:
//    npm install express cors better-sqlite3 bcryptjs
//
//  CORRER (sin IA):
//    node server.js
//
//  CORRER (con IA activa):
//    set ANTHROPIC_API_KEY=sk-ant-TUKEY&& node server.js
//
//  Luego abre: http://localhost:3001
// ═══════════════════════════════════════════════════════════

const express  = require('express');
const cors     = require('cors');
const path     = require('path');
const https    = require('https');
const Database = require('better-sqlite3');

const app  = express();
const PORT = process.env.PORT || 3001;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '20mb' }));
app.use(express.static(path.join(__dirname)));

// ── BASE DE DATOS SQLITE ────────────────────────────────────
const db = new Database(path.join(__dirname, 'clinica.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre        TEXT NOT NULL,
    email         TEXT UNIQUE NOT NULL,
    password      TEXT NOT NULL,
    rol           TEXT DEFAULT 'recepcionista',
    especialidad  TEXT DEFAULT '',
    licencia      TEXT DEFAULT '',
    telefono      TEXT DEFAULT '',
    activo        INTEGER DEFAULT 1,
    es_admin_principal INTEGER DEFAULT 0,
    created_at    TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS pacientes (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre           TEXT NOT NULL,
    cedula           TEXT DEFAULT '',
    fecha_nacimiento TEXT DEFAULT '',
    sexo             TEXT DEFAULT '',
    telefono         TEXT NOT NULL,
    telefono2        TEXT DEFAULT '',
    email            TEXT DEFAULT '',
    direccion        TEXT DEFAULT '',
    ocupacion        TEXT DEFAULT '',
    alergias         TEXT DEFAULT 'Ninguna',
    medicamentos     TEXT DEFAULT '',
    hta              TEXT DEFAULT 'no',
    diabetes         TEXT DEFAULT 'no',
    fuma             TEXT DEFAULT 'no',
    metodo_pago      TEXT DEFAULT '',
    antecedentes     TEXT DEFAULT '',
    status           TEXT DEFAULT 'Nuevo',
    notas            TEXT DEFAULT '',
    created_at       TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS citas (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    paciente_id          INTEGER,
    paciente_nombre      TEXT NOT NULL,
    paciente_tel         TEXT DEFAULT '',
    paciente_email       TEXT DEFAULT '',
    paciente_alerg       TEXT DEFAULT '',
    fecha                TEXT NOT NULL,
    hora                 TEXT NOT NULL,
    tipo                 TEXT NOT NULL,
    dentista_id          INTEGER,
    dentista_nombre      TEXT DEFAULT '',
    prioridad            TEXT DEFAULT 'normal',
    duracion             TEXT DEFAULT '1 hora',
    notas                TEXT DEFAULT '',
    status               TEXT DEFAULT 'pendiente',
    recordatorio_enviado INTEGER DEFAULT 0,
    created_at           TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS tratamientos (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    paciente_id     INTEGER,
    paciente_nombre TEXT NOT NULL,
    tipo            TEXT NOT NULL,
    inicio          TEXT NOT NULL,
    sesiones_total  INTEGER DEFAULT 1,
    sesiones_actual INTEGER DEFAULT 0,
    costo           INTEGER DEFAULT 0,
    forma_pago      TEXT DEFAULT 'Contado',
    status          TEXT DEFAULT 'activo',
    dentista_id     INTEGER,
    dentista_nombre TEXT DEFAULT '',
    diagnostico     TEXT DEFAULT '',
    dientes         TEXT DEFAULT '',
    materiales      TEXT DEFAULT '',
    observaciones   TEXT DEFAULT '',
    created_at      TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS historial (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    paciente_id INTEGER NOT NULL,
    fecha       TEXT NOT NULL,
    tipo        TEXT NOT NULL,
    descripcion TEXT DEFAULT '',
    color       TEXT DEFAULT '#1AAFB9',
    created_at  TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS inventario (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre          TEXT NOT NULL,
    categoria       TEXT NOT NULL,
    descripcion     TEXT DEFAULT '',
    marca           TEXT DEFAULT '',
    stock           INTEGER DEFAULT 0,
    stock_minimo    INTEGER DEFAULT 5,
    unidad          TEXT DEFAULT 'unidades',
    vencimiento     TEXT DEFAULT '',
    precio_costo    INTEGER DEFAULT 0,
    precio_venta    INTEGER DEFAULT 0,
    proveedor       TEXT DEFAULT '',
    created_at      TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS facturas (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    numero          TEXT UNIQUE NOT NULL,
    paciente_id     INTEGER,
    paciente_nombre TEXT NOT NULL,
    paciente_cedula TEXT DEFAULT '',
    paciente_tel    TEXT DEFAULT '',
    paciente_email  TEXT DEFAULT '',
    dentista_id     INTEGER,
    dentista_nombre TEXT DEFAULT '',
    fecha           TEXT NOT NULL,
    metodo_pago     TEXT DEFAULT 'Efectivo',
    items           TEXT NOT NULL DEFAULT '[]',
    subtotal        INTEGER DEFAULT 0,
    iva             INTEGER DEFAULT 0,
    total           INTEGER DEFAULT 0,
    estado          TEXT DEFAULT 'pendiente',
    notas           TEXT DEFAULT '',
    created_at      TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS notificaciones (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo      TEXT NOT NULL,
    mensaje     TEXT DEFAULT '',
    tipo        TEXT DEFAULT 'info',
    prioridad   TEXT DEFAULT 'pendiente',
    paciente_id INTEGER,
    leida       INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT (datetime('now'))
  );
`);

// ── SEED DATOS DE EJEMPLO ───────────────────────────────────
const { c: userCount } = db.prepare('SELECT COUNT(*) as c FROM usuarios').get();
if (userCount === 0) {
  console.log('🌱 Creando datos de ejemplo...');

  db.prepare(`INSERT INTO usuarios (nombre,email,password,rol,especialidad,licencia,es_admin_principal) VALUES (?,?,?,?,?,?,?)`)
    .run('Slater Sánchez','slatersanchez2006@gmail.com','Slater2006','admin','Odontología General','LIC-001',1);
  db.prepare(`INSERT INTO usuarios (nombre,email,password,rol,especialidad,licencia) VALUES (?,?,?,?,?,?)`)
    .run('Dr. Andrés Castro','andres@clinica.cr','doctor123','doctor','Ortodoncia','LIC-002');

  const hoy = new Date().toISOString().split('T')[0];

  const p1 = db.prepare(`INSERT INTO pacientes (nombre,cedula,fecha_nacimiento,sexo,telefono,email,alergias,medicamentos,hta,diabetes,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run('Juan Pérez','1-0234-5678','1984-03-15','Masculino','8811-2233','juan@example.com','Penicilina','Ninguno','no','no','Activo').lastInsertRowid;
  const p2 = db.prepare(`INSERT INTO pacientes (nombre,cedula,fecha_nacimiento,sexo,telefono,email,alergias,medicamentos,hta,diabetes,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run('María Castro','1-0345-6789','1997-07-22','Femenino','8822-3344','maria@example.com','Ninguna','Ninguno','no','no','En tratamiento').lastInsertRowid;
  const p3 = db.prepare(`INSERT INTO pacientes (nombre,cedula,fecha_nacimiento,sexo,telefono,email,alergias,medicamentos,hta,diabetes,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run('Carlos Vega','1-0456-7890','1971-01-10','Masculino','8833-4455','','Ninguna','Atenolol 50mg','si','tipo2','Urgente').lastInsertRowid;

  db.prepare(`INSERT INTO citas (paciente_id,paciente_nombre,paciente_tel,fecha,hora,tipo,dentista_nombre,prioridad,status) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(p1,'Juan Pérez','8811-2233',hoy,'09:00','Limpieza dental','Dr. Andrés Castro','normal','pendiente');
  db.prepare(`INSERT INTO citas (paciente_id,paciente_nombre,paciente_tel,fecha,hora,tipo,dentista_nombre,prioridad,status) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(p2,'María Castro','8822-3344',hoy,'10:30','Ortodoncia','Dr. Andrés Castro','seguimiento','confirmada');
  db.prepare(`INSERT INTO citas (paciente_id,paciente_nombre,paciente_tel,fecha,hora,tipo,dentista_nombre,prioridad,status,notas) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(p3,'Carlos Vega','8833-4455',hoy,'14:00','Urgencia','Slater Sánchez','urgente','pendiente','Dolor agudo');

  db.prepare(`INSERT INTO tratamientos (paciente_id,paciente_nombre,tipo,inicio,sesiones_total,sesiones_actual,costo,forma_pago,dentista_nombre,diagnostico,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(p2,'María Castro','Ortodoncia completa','2025-01-15',24,8,850000,'Plan mensual','Dr. Andrés Castro','Maloclusión clase II','activo');
  db.prepare(`INSERT INTO tratamientos (paciente_id,paciente_nombre,tipo,inicio,sesiones_total,sesiones_actual,costo,forma_pago,dentista_nombre,diagnostico,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(p1,'Juan Pérez','Endodoncia','2025-03-01',3,3,180000,'Contado','Slater Sánchez','Lesión periapical 46','completado');

  db.prepare(`INSERT INTO inventario (nombre,categoria,stock,stock_minimo,unidad,vencimiento,proveedor) VALUES (?,?,?,?,?,?,?)`)
    .run('Lidocaína 2% c/epinefrina','Anestésico local',6,20,'cartuchos','2026-09-01','Dental Express');
  db.prepare(`INSERT INTO inventario (nombre,categoria,stock,stock_minimo,unidad,vencimiento,proveedor) VALUES (?,?,?,?,?,?,?)`)
    .run('Composite Filtek Z350','Material de restauración',18,5,'unidades','2028-03-01','Dental Supply');
  db.prepare(`INSERT INTO inventario (nombre,categoria,stock,stock_minimo,unidad,vencimiento,proveedor) VALUES (?,?,?,?,?,?,?)`)
    .run('Guantes de nitrilo M','Equipo de protección',3,5,'cajas','','Medico CR');

  const num = db.prepare('SELECT COUNT(*) as c FROM facturas').get().c;
  const numero = 'FAC-' + String(num + 1).padStart(4,'0');
  db.prepare(`INSERT INTO facturas (numero,paciente_id,paciente_nombre,paciente_cedula,dentista_nombre,fecha,metodo_pago,items,subtotal,iva,total,estado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(numero,p1,'Juan Pérez','1-0234-5678','Slater Sánchez',hoy,'Sinpe Móvil',JSON.stringify([{desc:'Endodoncia',qty:1,price:180000}]),180000,23400,203400,'pagada');

  db.prepare(`INSERT INTO notificaciones (titulo,mensaje,tipo,prioridad) VALUES (?,?,?,?)`)
    .run('Bienvenido a Pura Sonrisa','Sistema iniciado correctamente.','info','info');
  db.prepare(`INSERT INTO notificaciones (titulo,mensaje,tipo,prioridad) VALUES (?,?,?,?)`)
    .run('Stock bajo — Lidocaína','Solo 6 cartuchos disponibles. Mínimo: 20.','inventario','urgente');

  console.log('✅ Datos de ejemplo creados');
}

// ════════════════════════════════════════════════════════════
// API — USUARIOS
// ════════════════════════════════════════════════════════════

app.get('/api/usuarios', (req, res) => {
  res.json(db.prepare('SELECT id,nombre,email,rol,especialidad,licencia,telefono,activo,es_admin_principal,created_at FROM usuarios').all());
});

app.post('/api/usuarios', (req, res) => {
  const { nombre, email, password, rol, especialidad, licencia, telefono } = req.body;
  if (!nombre || !email || !password) return res.status(400).json({ error: 'Faltan campos' });
  const noAdmin = db.prepare('SELECT COUNT(*) as c FROM usuarios WHERE es_admin_principal=0').get().c;
  if (noAdmin >= 5) return res.status(400).json({ error: 'Límite de 5 usuarios adicionales alcanzado' });
  try {
    const r = db.prepare(`INSERT INTO usuarios (nombre,email,password,rol,especialidad,licencia,telefono) VALUES (?,?,?,?,?,?,?)`)
      .run(nombre, email.toLowerCase(), password, rol||'recepcionista', especialidad||'', licencia||'', telefono||'');
    res.json({ id: r.lastInsertRowid });
  } catch { res.status(400).json({ error: 'Email ya registrado' }); }
});

app.put('/api/usuarios/:id', (req, res) => {
  const { nombre, rol, especialidad, licencia, telefono, activo } = req.body;
  db.prepare(`UPDATE usuarios SET nombre=?,rol=?,especialidad=?,licencia=?,telefono=?,activo=? WHERE id=? AND es_admin_principal=0`)
    .run(nombre, rol, especialidad||'', licencia||'', telefono||'', activo??1, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/usuarios/:id', (req, res) => {
  const u = db.prepare('SELECT es_admin_principal FROM usuarios WHERE id=?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'No encontrado' });
  if (u.es_admin_principal) return res.status(403).json({ error: 'No se puede eliminar el admin principal' });
  db.prepare('DELETE FROM usuarios WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// ════════════════════════════════════════════════════════════
// API — AUTH LOGIN
// ════════════════════════════════════════════════════════════

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const u = db.prepare('SELECT * FROM usuarios WHERE email=? AND password=? AND activo=1').get(
    (email||'').toLowerCase(), password||''
  );
  if (!u) return res.status(401).json({ error: 'Credenciales incorrectas' });
  res.json({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, es_admin_principal: u.es_admin_principal });
});

// ════════════════════════════════════════════════════════════
// API — PACIENTES
// ════════════════════════════════════════════════════════════

app.get('/api/pacientes', (req, res) => {
  const { q } = req.query;
  let sql = 'SELECT * FROM pacientes WHERE 1=1';
  const p = [];
  if (q) { sql += ' AND (nombre LIKE ? OR cedula LIKE ? OR telefono LIKE ?)'; p.push(`%${q}%`,`%${q}%`,`%${q}%`); }
  sql += ' ORDER BY nombre ASC';
  res.json(db.prepare(sql).all(...p));
});

app.get('/api/pacientes/:id', (req, res) => {
  const pac = db.prepare('SELECT * FROM pacientes WHERE id=?').get(req.params.id);
  if (!pac) return res.status(404).json({ error: 'No encontrado' });
  pac.historial    = db.prepare('SELECT * FROM historial WHERE paciente_id=? ORDER BY created_at DESC').all(pac.id);
  pac.tratamientos = db.prepare('SELECT * FROM tratamientos WHERE paciente_id=? ORDER BY created_at DESC').all(pac.id);
  pac.citas        = db.prepare('SELECT * FROM citas WHERE paciente_id=? ORDER BY fecha DESC,hora DESC LIMIT 10').all(pac.id);
  res.json(pac);
});

app.post('/api/pacientes', (req, res) => {
  const f = req.body;
  const r = db.prepare(`INSERT INTO pacientes (nombre,cedula,fecha_nacimiento,sexo,telefono,telefono2,email,direccion,alergias,medicamentos,hta,diabetes,fuma,antecedentes,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(f.nombre,f.cedula||'',f.fecha_nacimiento||'',f.sexo||'',f.telefono,f.telefono2||'',f.email||'',f.direccion||'',f.alergias||'Ninguna',f.medicamentos||'',f.hta||'no',f.diabetes||'no',f.fuma||'no',f.antecedentes||'',f.status||'Nuevo');
  db.prepare(`INSERT INTO historial (paciente_id,fecha,tipo,descripcion,color) VALUES (?,date('now'),?,?,?)`)
    .run(r.lastInsertRowid,'Registro inicial',`Motivo: ${f.motivo||'Revisión general'}`,'#1AAFB9');
  res.json({ id: r.lastInsertRowid });
});

app.put('/api/pacientes/:id', (req, res) => {
  const f = req.body;
  db.prepare(`UPDATE pacientes SET nombre=?,cedula=?,telefono=?,telefono2=?,email=?,direccion=?,alergias=?,medicamentos=?,hta=?,diabetes=?,fuma=?,status=? WHERE id=?`)
    .run(f.nombre,f.cedula||'',f.telefono,f.telefono2||'',f.email||'',f.direccion||'',f.alergias||'Ninguna',f.medicamentos||'',f.hta||'no',f.diabetes||'no',f.fuma||'no',f.status||'Activo',req.params.id);
  if (f.nota) db.prepare(`INSERT INTO historial (paciente_id,fecha,tipo,descripcion,color) VALUES (?,date('now'),?,?,?)`)
    .run(req.params.id,'Actualización',f.nota,'#0D2B45');
  res.json({ ok: true });
});

// ════════════════════════════════════════════════════════════
// API — CITAS
// ════════════════════════════════════════════════════════════

app.get('/api/citas', (req, res) => {
  const { fecha, semana_inicio, semana_fin, status } = req.query;
  let sql = 'SELECT * FROM citas WHERE 1=1';
  const p = [];
  if (fecha) { sql += ' AND fecha=?'; p.push(fecha); }
  if (semana_inicio && semana_fin) { sql += ' AND fecha BETWEEN ? AND ?'; p.push(semana_inicio,semana_fin); }
  if (status) { sql += ' AND status=?'; p.push(status); }
  sql += ' ORDER BY fecha ASC,hora ASC';
  res.json(db.prepare(sql).all(...p));
});

app.post('/api/citas', (req, res) => {
  const f = req.body;
  if (!f.paciente_nombre||!f.fecha||!f.hora||!f.tipo) return res.status(400).json({ error: 'Faltan campos' });
  const r = db.prepare(`INSERT INTO citas (paciente_id,paciente_nombre,paciente_tel,paciente_email,paciente_alerg,fecha,hora,tipo,dentista_id,dentista_nombre,prioridad,notas,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(f.paciente_id||null,f.paciente_nombre,f.paciente_tel||'',f.paciente_email||'',f.paciente_alerg||'',f.fecha,f.hora,f.tipo,f.dentista_id||null,f.dentista_nombre||'',f.prioridad||'normal',f.notas||'','pendiente');
  db.prepare(`INSERT INTO notificaciones (titulo,mensaje,tipo,prioridad) VALUES (?,?,?,?)`)
    .run(`Nueva cita — ${f.paciente_nombre}`,`${f.tipo} el ${f.fecha} a las ${f.hora}`,'cita','pendiente');
  res.json({ id: r.lastInsertRowid });
});

app.patch('/api/citas/:id/status', (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE citas SET status=? WHERE id=?').run(status, req.params.id);
  if (status === 'completada') {
    const cita = db.prepare('SELECT * FROM citas WHERE id=?').get(req.params.id);
    if (cita?.paciente_id) db.prepare(`INSERT INTO historial (paciente_id,fecha,tipo,descripcion,color) VALUES (?,?,?,?,?)`)
      .run(cita.paciente_id,cita.fecha,cita.tipo,`Cita completada. ${cita.notas||''}`.trim(),'#2E9E6B');
  }
  res.json({ ok: true });
});

// ════════════════════════════════════════════════════════════
// API — TRATAMIENTOS
// ════════════════════════════════════════════════════════════

app.get('/api/tratamientos', (req, res) => {
  const { status, paciente_id } = req.query;
  let sql = 'SELECT * FROM tratamientos WHERE 1=1';
  const p = [];
  if (status && status !== 'todos') { sql += ' AND status=?'; p.push(status); }
  if (paciente_id) { sql += ' AND paciente_id=?'; p.push(paciente_id); }
  sql += ' ORDER BY created_at DESC';
  res.json(db.prepare(sql).all(...p));
});

app.post('/api/tratamientos', (req, res) => {
  const f = req.body;
  const r = db.prepare(`INSERT INTO tratamientos (paciente_id,paciente_nombre,tipo,inicio,sesiones_total,sesiones_actual,costo,forma_pago,dentista_id,dentista_nombre,diagnostico,materiales,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(f.paciente_id||null,f.paciente_nombre,f.tipo,f.inicio,f.sesiones_total||1,0,f.costo||0,f.forma_pago||'Contado',f.dentista_id||null,f.dentista_nombre||'',f.diagnostico||'',f.materiales||'','activo');
  res.json({ id: r.lastInsertRowid });
});

app.patch('/api/tratamientos/:id/sesion', (req, res) => {
  const tx = db.prepare('SELECT * FROM tratamientos WHERE id=?').get(req.params.id);
  if (!tx) return res.status(404).json({ error: 'No encontrado' });
  const nueva = Math.min(tx.sesiones_actual + 1, tx.sesiones_total);
  const nuevoStatus = nueva >= tx.sesiones_total ? 'completado' : 'activo';
  db.prepare('UPDATE tratamientos SET sesiones_actual=?,status=? WHERE id=?').run(nueva, nuevoStatus, req.params.id);
  if (tx.paciente_id) db.prepare(`INSERT INTO historial (paciente_id,fecha,tipo,descripcion,color) VALUES (?,date('now'),?,?,?)`)
    .run(tx.paciente_id,tx.tipo,`Sesión ${nueva}/${tx.sesiones_total} completada.`,nuevoStatus==='completado'?'#2E9E6B':'#1AAFB9');
  res.json({ sesiones_actual: nueva, status: nuevoStatus });
});

// ════════════════════════════════════════════════════════════
// API — INVENTARIO
// ════════════════════════════════════════════════════════════

app.get('/api/inventario', (req, res) => {
  const { q, estado } = req.query;
  let sql = 'SELECT * FROM inventario WHERE 1=1';
  const p = [];
  if (q) { sql += ' AND (nombre LIKE ? OR categoria LIKE ?)'; p.push(`%${q}%`,`%${q}%`); }
  if (estado === 'critico') sql += ' AND stock <= stock_minimo';
  else if (estado === 'ok') sql += ' AND stock >= stock_minimo * 1.5';
  sql += ' ORDER BY nombre ASC';
  res.json(db.prepare(sql).all(...p));
});

app.post('/api/inventario', (req, res) => {
  const f = req.body;
  const r = db.prepare(`INSERT INTO inventario (nombre,categoria,stock,stock_minimo,unidad,vencimiento,proveedor) VALUES (?,?,?,?,?,?,?)`)
    .run(f.nombre,f.categoria,f.stock||0,f.stock_minimo||5,f.unidad||'unidades',f.vencimiento||'',f.proveedor||'');
  res.json({ id: r.lastInsertRowid });
});

app.patch('/api/inventario/:id/stock', (req, res) => {
  const { operacion, cantidad } = req.body;
  const item = db.prepare('SELECT * FROM inventario WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'No encontrado' });
  let stock = item.stock;
  if (operacion === 'set') stock = cantidad;
  else if (operacion === 'add') stock += cantidad;
  else if (operacion === 'sub') stock = Math.max(0, stock - cantidad);
  db.prepare('UPDATE inventario SET stock=? WHERE id=?').run(stock, req.params.id);
  res.json({ stock });
});

// ════════════════════════════════════════════════════════════
// API — FACTURAS
// ════════════════════════════════════════════════════════════

app.get('/api/facturas', (req, res) => {
  const { q, estado } = req.query;
  let sql = 'SELECT * FROM facturas WHERE 1=1';
  const p = [];
  if (q) { sql += ' AND (numero LIKE ? OR paciente_nombre LIKE ?)'; p.push(`%${q}%`,`%${q}%`); }
  if (estado) { sql += ' AND estado=?'; p.push(estado); }
  sql += ' ORDER BY created_at DESC';
  res.json(db.prepare(sql).all(...p));
});

app.post('/api/facturas', (req, res) => {
  const f = req.body;
  const { c } = db.prepare('SELECT COUNT(*) as c FROM facturas').get();
  const numero = `FAC-${String(c + 1).padStart(4,'0')}`;
  const r = db.prepare(`INSERT INTO facturas (numero,paciente_id,paciente_nombre,paciente_cedula,paciente_tel,paciente_email,dentista_id,dentista_nombre,fecha,metodo_pago,items,subtotal,iva,total,estado,notas) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(numero,f.paciente_id||null,f.paciente_nombre,f.paciente_cedula||'',f.paciente_tel||'',f.paciente_email||'',f.dentista_id||null,f.dentista_nombre||'',f.fecha,f.metodo_pago||'Efectivo',JSON.stringify(f.items||[]),f.subtotal||0,f.iva||0,f.total||0,f.estado||'pendiente',f.notas||'');
  res.json({ id: r.lastInsertRowid, numero });
});

app.patch('/api/facturas/:id/estado', (req, res) => {
  db.prepare('UPDATE facturas SET estado=? WHERE id=?').run(req.body.estado, req.params.id);
  res.json({ ok: true });
});

// ════════════════════════════════════════════════════════════
// API — NOTIFICACIONES
// ════════════════════════════════════════════════════════════

app.get('/api/notificaciones', (req, res) => {
  res.json(db.prepare('SELECT * FROM notificaciones ORDER BY created_at DESC LIMIT 50').all());
});

app.post('/api/notificaciones', (req, res) => {
  const f = req.body;
  const r = db.prepare(`INSERT INTO notificaciones (titulo,mensaje,tipo,prioridad) VALUES (?,?,?,?)`)
    .run(f.titulo,f.mensaje||'',f.tipo||'info',f.prioridad||'pendiente');
  res.json({ id: r.lastInsertRowid });
});

app.patch('/api/notificaciones/:id/leer', (req, res) => {
  db.prepare('UPDATE notificaciones SET leida=1 WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

app.patch('/api/notificaciones/leer-todas', (req, res) => {
  db.prepare('UPDATE notificaciones SET leida=1').run();
  res.json({ ok: true });
});

// ════════════════════════════════════════════════════════════
// API — ESTADÍSTICAS DASHBOARD
// ════════════════════════════════════════════════════════════

app.get('/api/stats', (req, res) => {
  const hoy = new Date().toISOString().split('T')[0];
  const mesInicio = hoy.substring(0,7) + '-01';
  res.json({
    citasHoy:        db.prepare("SELECT COUNT(*) as c FROM citas WHERE fecha=? AND status!='cancelada'").get(hoy).c,
    citasPendientes: db.prepare("SELECT COUNT(*) as c FROM citas WHERE fecha=? AND status='pendiente'").get(hoy).c,
    totalPacientes:  db.prepare("SELECT COUNT(*) as c FROM pacientes WHERE status!='Inactivo'").get().c,
    tratActivos:     db.prepare("SELECT COUNT(*) as c FROM tratamientos WHERE status='activo'").get().c,
    stockCritico:    db.prepare('SELECT COUNT(*) as c FROM inventario WHERE stock <= stock_minimo').get().c,
    notifNoLeidas:   db.prepare('SELECT COUNT(*) as c FROM notificaciones WHERE leida=0').get().c,
    ingresosMes:     db.prepare("SELECT COALESCE(SUM(total),0) as t FROM facturas WHERE fecha BETWEEN ? AND ? AND estado='pagada'").get(mesInicio,hoy).t,
    facturasPend:    db.prepare("SELECT COUNT(*) as c FROM facturas WHERE estado='pendiente'").get().c
  });
});

// ════════════════════════════════════════════════════════════
// API — PROXY IA (evita CORS del browser)
// ════════════════════════════════════════════════════════════

app.post('/api/ia/chat', (req, res) => {
  if (!ANTHROPIC_API_KEY) {
    return res.status(500).json({
      error: 'Falta ANTHROPIC_API_KEY. Corre: set ANTHROPIC_API_KEY=sk-ant-xxx&& node server.js'
    });
  }
  const { system, messages } = req.body;
  if (!messages || !Array.isArray(messages)) return res.status(400).json({ error: 'Formato inválido' });

  const bodyData = JSON.stringify({
    model: 'claude-sonnet-4-6',
    max_tokens: 1500,
    system: system || 'Eres un asistente dental experto. Responde en español.',
    messages
  });

  const options = {
    hostname: 'api.anthropic.com',
    path: '/v1/messages',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'Content-Length': Buffer.byteLength(bodyData)
    }
  };

  const proxyReq = https.request(options, (proxyRes) => {
    let data = '';
    proxyRes.on('data', chunk => data += chunk);
    proxyRes.on('end', () => {
      try { res.status(proxyRes.statusCode).json(JSON.parse(data)); }
      catch (e) { res.status(500).json({ error: 'Respuesta inválida de Anthropic' }); }
    });
  });
  proxyReq.on('error', err => res.status(500).json({ error: err.message }));
  proxyReq.write(bodyData);
  proxyReq.end();
});

// ════════════════════════════════════════════════════════════
// API — HEALTH + CATCH-ALL
// ════════════════════════════════════════════════════════════

app.get('/api/health', (req, res) => res.json({ ok: true, version: '3.0', ia: !!ANTHROPIC_API_KEY }));

app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║  🦷  PURA SONRISA — Sistema Dental v3.0          ║');
  console.log(`║  URL:  http://localhost:${PORT}                      ║`);
  console.log(`║  DB:   clinica.db (SQLite)                        ║`);
  console.log(`║  IA:   ${ANTHROPIC_API_KEY ? '✅ Activa' : '❌ Sin API key (opcional)'}                        ║`);
  console.log('╚══════════════════════════════════════════════════╝\n');
  if (!ANTHROPIC_API_KEY) {
    console.log('  Para activar la IA:');
    console.log('  set ANTHROPIC_API_KEY=sk-ant-TUKEY&& node server.js\n');
  }
});