// Youth for Change - Executive Branch site. No dependencies; Node 18+.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const DATA = process.env.DATA_FILE || path.join(__dirname, 'data', 'db.json');
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const H = {
  'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY'
};
const hash = (p, s) => crypto.scryptSync(p, s, 64).toString('hex');
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const save = d => { fs.mkdirSync(path.dirname(DATA), { recursive: true }); fs.writeFileSync(DATA + '.tmp', JSON.stringify(d, null, 1)); fs.renameSync(DATA + '.tmp', DATA); };
function load() {
  try { return JSON.parse(fs.readFileSync(DATA)); } catch {}
  const salt = crypto.randomBytes(16).toString('hex');
  const u = process.env.ADMIN_USER || 'admin', p = process.env.ADMIN_PASS || 'ChangeMe123!';
  if (!process.env.ADMIN_PASS) console.warn('WARNING: using default admin password. Set ADMIN_PASS or change it after signing in.');
  const d = { secret: crypto.randomBytes(32).toString('hex'), users: [{ u, salt, hash: hash(p, salt) }], content: require('./seed.json') };
  save(d); return d;
}
let db = load();
const sign = s => crypto.createHmac('sha256', db.secret).update(s).digest('base64url');
const mint = u => { const b = Buffer.from(JSON.stringify({ u, exp: Date.now() + 864e5 })).toString('base64url'); return b + '.' + sign(b); };
const cookie = (v, age, req) => `s=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}` + (req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '');
function who(req) {
  const m = /(?:^|; )s=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return null;
  const [b, g] = m[1].split('.'); if (!b || !g || !safeEq(sign(b), g)) return null;
  try { const o = JSON.parse(Buffer.from(b, 'base64url')); return o.exp > Date.now() && db.users.some(x => x.u === o.u) ? o.u : null; } catch { return null; }
}
const s = (v, n) => String(v ?? '').slice(0, n);
const clean = c => ({
  officials: (c.officials || []).slice(0, 100).map(o => ({ id: s(o.id, 40), tier: ['premier', 'vice', 'cabinet', 'other'].includes(o.tier) ? o.tier : 'other', role: s(o.role, 80), name: s(o.name, 80), dept: s(o.dept, 100) })),
  announcements: (c.announcements || []).slice(0, 200).map(a => ({ id: s(a.id, 40), date: s(a.date, 10), title: s(a.title, 150), body: s(a.body, 3000) })),
  provisions: (c.provisions || []).slice(0, 100).map(p => ({ id: s(p.id, 40), title: s(p.title, 120), text: s(p.text, 6000) }))
});
const readBody = req => new Promise((ok, no) => {
  let n = 0; const ch = [];
  req.on('data', c => { n += c.length; if (n > 1e6) { no(new Error('big')); req.destroy(); } else ch.push(c); });
  req.on('end', () => { try { ok(ch.length ? JSON.parse(Buffer.concat(ch)) : {}); } catch (e) { no(e); } });
  req.on('error', no);
});
const tries = new Map();

http.createServer(async (req, res) => {
  const send = (c, o, h = {}) => { res.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...H, ...h }); res.end(JSON.stringify(o)); };
  try {
    const url = new URL(req.url, 'http://x').pathname;
    if (url.startsWith('/api/')) {
      if (req.method !== 'GET' && !(req.headers['content-type'] || '').includes('application/json')) return send(415, { error: 'JSON required' });
      const body = req.method === 'GET' ? {} : await readBody(req);
      const user = who(req);
      if (url === '/api/content' && req.method === 'GET') return send(200, db.content);
      if (url === '/api/me') return user ? send(200, { user }) : send(401, { error: 'Not signed in' });
      if (url === '/api/logout' && req.method === 'POST') return send(200, { ok: true }, { 'Set-Cookie': cookie('', 0, req) });
      if (url === '/api/login' && req.method === 'POST') {
        const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
        const t = tries.get(ip) || { n: 0, t: Date.now() };
        if (Date.now() - t.t > 9e5) { t.n = 0; t.t = Date.now(); }
        if (t.n >= 8) return send(429, { error: 'Too many attempts. Try again in 15 minutes.' });
        const u = db.users.find(x => x.u === body.username);
        if (!u || !safeEq(hash(String(body.password || ''), u.salt), u.hash)) { t.n++; tries.set(ip, t); return send(401, { error: 'Incorrect username or password.' }); }
        tries.delete(ip);
        return send(200, { user: u.u }, { 'Set-Cookie': cookie(mint(u.u), 86400, req) });
      }
      if (!user) return send(401, { error: 'Sign in required.' });
      if (url === '/api/content' && req.method === 'PUT') { db.content = clean(body); save(db); return send(200, db.content); }
      if (url === '/api/password' && req.method === 'POST') {
        const u = db.users.find(x => x.u === user), np = String(body.newPassword || '');
        if (!safeEq(hash(String(body.currentPassword || ''), u.salt), u.hash)) return send(403, { error: 'Current password is incorrect.' });
        if (np.length < 10) return send(400, { error: 'New password must be at least 10 characters.' });
        u.salt = crypto.randomBytes(16).toString('hex'); u.hash = hash(np, u.salt);
        db.secret = crypto.randomBytes(32).toString('hex'); save(db); // signs out every other session
        return send(200, { ok: true }, { 'Set-Cookie': cookie(mint(user), 86400, req) });
      }
      return send(404, { error: 'Not found' });
    }
    const f = url === '/' ? '/index.html' : url === '/admin' ? '/admin.html' : url;
    const full = path.join(PUB, path.normalize(f));
    if (!full.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(full, (e, d) => {
      if (e) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', ...H });
      res.end(d);
    });
  } catch { send(400, { error: 'Bad request' }); }
}).listen(PORT, () => console.log('YFC Executive Branch site on port ' + PORT));
