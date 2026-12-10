const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
// async xətaları serveri çökdürməsin
['get', 'post', 'delete'].forEach((m) => {
  const orig = app[m].bind(app);
  app[m] = (p, ...h) => orig(p, ...h.map((f) => (req, res, next) =>
    Promise.resolve(f(req, res, next)).catch((e) => {
      console.error(p, e.message);
      if (!res.headersSent) res.status(500).json({ error: 'Server xətası, yenidən cəhd edin.' });
    })));
});
process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e && e.message));
app.use(express.json({ limit: '2mb' }));
const PUB = path.join(__dirname, 'public');
app.use(express.static(PUB));
app.get('/', (req, res) => res.sendFile(path.join(PUB, 'index.html')));

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3, connectionTimeoutMillis: 15000, idleTimeoutMillis: 10000 });
pool.on('error', (e) => console.error('pool xətası:', e.message));
// qoşulma yarımçıq kəsilərsə bir dəfə təkrar yoxla
const rawQuery = pool.query.bind(pool);
pool.query = async (...a) => {
  try { return await rawQuery(...a); }
  catch (e) {
    if (/terminated|ECONNRESET|timeout|closed/i.test(e.message)) return await rawQuery(...a);
    throw e;
  }
};
const SECRET = process.env.JWT_SECRET || 'deyishdir-bunu';
const ADMIN = (process.env.ADMIN_EMAIL || '').toLowerCase();
const CATS = ['ps5', 'ps4', 'ps3', 'android', 'ios'];

async function init() {
  await pool.query('create table if not exists users(email text primary key, hash text not null)');
  await pool.query(`create table if not exists games(
    id serial primary key, cat text not null, title text not null, descr text default '',
    img text default '', url text not null, unlock_at timestamptz, created timestamptz default now())`);
  await pool.query('create table if not exists banners(id serial primary key, img text not null, url text not null, end_at timestamptz, created timestamptz default now())');
  if (ADMIN && process.env.ADMIN_PASSWORD) {
    const h = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
    await pool.query('insert into users(email,hash) values($1,$2) on conflict(email) do update set hash=$2', [ADMIN, h]);
  }
}

function auth(req, res, next) {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  try { req.user = jwt.verify(t, SECRET); } catch (e) { req.user = null; }
  next();
}
app.use(auth);
app.use(async (q, s, n) => {
  try { await ready; return n(); } catch (e) { console.error('DB xətası:', e.message); }
  ready = init();
  try { await ready; n(); } catch (e) { console.error('DB xətası (təkrar):', e.message); s.status(500).json({ error: 'DB xətası' }); }
});
const isAdmin = (req) => req.user && req.user.email === ADMIN;
const mkToken = (email) => jwt.sign({ email }, SECRET, { expiresIn: '30d' });

app.post('/api/signup', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const pass = String(req.body.password || '');
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'E-poçt düzgün deyil.' });
  if (pass.length < 6) return res.status(400).json({ error: 'Şifrə ən azı 6 simvol olmalıdır.' });
  if (email === ADMIN) return res.status(400).json({ error: 'Bu e-poçt qeydiyyat üçün bağlıdır.' });
  const ex = await pool.query('select 1 from users where email=$1', [email]);
  if (ex.rowCount) return res.status(400).json({ error: 'Bu e-poçt artıq qeydiyyatdadır.' });
  await pool.query('insert into users(email,hash) values($1,$2)', [email, await bcrypt.hash(pass, 10)]);
  res.json({ token: mkToken(email), email, admin: false });
});

app.post('/api/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const r = await pool.query('select hash from users where email=$1', [email]);
  if (!r.rowCount || !(await bcrypt.compare(String(req.body.password || ''), r.rows[0].hash)))
    return res.status(400).json({ error: 'E-poçt və ya şifrə səhvdir.' });
  res.json({ token: mkToken(email), email, admin: email === ADMIN });
});

app.get('/api/me', (req, res) => {
  if (!req.user) return res.json({ email: null });
  res.json({ email: req.user.email, admin: isAdmin(req) });
});

app.get('/api/games', async (req, res) => {
  const r = await pool.query('select * from games order by id desc');
  const now = Date.now();
  res.json(r.rows.map((g) => {
    const locked = g.unlock_at && new Date(g.unlock_at).getTime() > now && !isAdmin(req);
    const canSee = req.user && !locked;
    return { id: g.id, cat: g.cat, title: g.title, descr: g.descr, img: g.img,
      unlock_at: g.unlock_at, url: canSee || isAdmin(req) ? g.url : null };
  }));
});

app.post('/api/games', async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: 'İcazə yoxdur.' });
  const b = req.body;
  if (!CATS.includes(b.cat)) return res.status(400).json({ error: 'Kateqoriya səhvdir.' });
  if (!b.title || !/^https?:\/\//.test(b.url || '')) return res.status(400).json({ error: 'Ad və düzgün link lazımdır.' });
  if (b.img && !/^data:image\//.test(b.img)) return res.status(400).json({ error: 'Şəkil səhvdir.' });
  await pool.query('insert into games(cat,title,descr,img,url,unlock_at) values($1,$2,$3,$4,$5,$6)',
    [b.cat, b.title.slice(0, 120), (b.descr || '').slice(0, 500), b.img || '', b.url, b.unlock_at || null]);
  res.json({ ok: true });
});

app.delete('/api/games/:id', async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: 'İcazə yoxdur.' });
  await pool.query('delete from games where id=$1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/banners', async (req, res) => {
  const r = await pool.query('select id,img,url,end_at from banners where end_at is null or end_at>now() order by id desc');
  res.json(r.rows);
});

app.post('/api/banners', async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: 'İcazə yoxdur.' });
  const b = req.body;
  if (!/^data:image\//.test(b.img || '')) return res.status(400).json({ error: 'Şəkil seçin.' });
  if (!/^https?:\/\//.test(b.url || '')) return res.status(400).json({ error: 'Düzgün link yazın (https://...).' });
  await pool.query('insert into banners(img,url,end_at) values($1,$2,$3)', [b.img, b.url, b.end_at || null]);
  res.json({ ok: true });
});

app.delete('/api/banners/:id', async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: 'İcazə yoxdur.' });
  await pool.query('delete from banners where id=$1', [req.params.id]);
  res.json({ ok: true });
});

let ready = init();
ready.catch(() => {});
if (process.env.VERCEL) {
  module.exports = app;
} else {
  ready.then(() => app.listen(process.env.PORT || 3000, () => console.log('İşləyir')))
    .catch((e) => { console.error('Başlama xətası:', e.message); process.exit(1); });
}
