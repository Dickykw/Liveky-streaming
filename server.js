// Liveky Streaming — platform multi-streamer entheng (siji proses Node.js).
// RTMP ingest: node-media-server. HLS: ffmpeg passthrough (-c copy), tanpa transcode.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { WebSocketServer } = require('ws');
const NodeMediaServer = require('node-media-server');

const WEB_PORT = +(process.env.WEB_PORT || process.env.PORT || 8080);
const RTMP_PORT = +(process.env.RTMP_PORT || 1935);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_RTMP = process.env.PUBLIC_RTMP_URL || `rtmp://localhost:${RTMP_PORT}/live`;
const HLS_DIR = path.join(DATA_DIR, 'hls');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const CATEGORIES = ['Just Chatting', 'IRL', 'GTA V', 'Free Fire', 'Mobile Legends', 'Musik', 'Kuliner', 'Game Lainnya'];

fs.mkdirSync(HLS_DIR, { recursive: true });

// ---------- database JSON entheng ----------
let db = { users: [], follows: [], sessions: [] };
if (fs.existsSync(DB_FILE)) { try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { /* mulai anyar */ } }
let saveTimer = null;
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
    fs.renameSync(tmp, DB_FILE);
  }, 100);
}
const userByName = (n) => db.users.find((u) => u.username === n);
const userByKey = (k) => db.users.find((u) => u.streamKey === k);

// ---------- password + sesi ----------
function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(pw, salt, 64).toString('hex') };
}
function checkPassword(pw, u) {
  const h = crypto.scryptSync(pw, u.salt, 64);
  return crypto.timingSafeEqual(h, Buffer.from(u.hash, 'hex'));
}
function makeSession(username) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions.push({ tokenHash: crypto.createHash('sha256').update(token).digest('hex'), username, exp: Date.now() + 30 * 864e5 });
  saveDb();
  return token;
}
function sessionUser(req) {
  const m = /(?:^|;\s*)liveky=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  if (!m) return null;
  const th = crypto.createHash('sha256').update(m[1]).digest('hex');
  const s = db.sessions.find((x) => x.tokenHash === th && x.exp > Date.now());
  return s ? userByName(s.username) : null;
}

// ---------- status live + ffmpeg HLS passthrough ----------
const live = new Map(); // username -> { startedAt, ffmpeg }
function startHls(user) {
  stopHls(user.username);
  const dir = path.join(HLS_DIR, user.username);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const ff = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error',
    '-i', `rtmp://127.0.0.1:${RTMP_PORT}/live/${user.streamKey}`,
    '-c', 'copy',
    '-f', 'hls', '-hls_time', '2', '-hls_list_size', '6',
    '-hls_flags', 'delete_segments+independent_segments',
    '-hls_segment_filename', path.join(dir, 'seg%05d.ts'),
    path.join(dir, 'index.m3u8'),
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  ff.stderr.on('data', (d) => process.stderr.write(`[ffmpeg ${user.username}] ${d}`));
  ff.on('exit', () => { if (live.get(user.username)?.ffmpeg === ff) live.delete(user.username); });
  live.set(user.username, { startedAt: Date.now(), ffmpeg: ff });
}
function stopHls(username) {
  const s = live.get(username);
  if (s) { try { s.ffmpeg.kill('SIGTERM'); } catch {} live.delete(username); }
}
function isLive(username) {
  if (!live.has(username)) return false;
  try { return Date.now() - fs.statSync(path.join(HLS_DIR, username, 'index.m3u8')).mtimeMs < 12000; }
  catch { return false; }
}

// ---------- RTMP server ----------
const nms = new NodeMediaServer({
  bind: '0.0.0.0',
  rtmp: { port: RTMP_PORT },
  http: { port: +(process.env.NMS_HTTP_PORT || 18081) },
  webadmin: { enable: false },
  auth: { play: false, publish: false, secret: '' },
  record: { auto: false, path: path.join(DATA_DIR, 'record') },
  store: { path: path.join(DATA_DIR, 'nms-store') },
});
nms.on('prePublish', (session) => {
  const key = (session.streamPath || '').split('/').pop();
  const user = userByKey(key);
  if (!user || !session.streamPath.startsWith('/live/')) {
    console.log(`[rtmp] ditolak, stream key ora dikenal: ${session.streamPath}`);
    session.close();
    return;
  }
  session.livekyUser = user.username;
});
nms.on('postPublish', (session) => {
  const user = session.livekyUser && userByName(session.livekyUser);
  if (user) { console.log(`[rtmp] LIVE: ${user.username}`); startHls(user); broadcast(user.username, { type: 'live', live: true }); }
});
nms.on('donePublish', (session) => {
  if (session.livekyUser) { console.log(`[rtmp] rampung: ${session.livekyUser}`); stopHls(session.livekyUser); broadcast(session.livekyUser, { type: 'live', live: false }); }
});
nms.run();

// ---------- chat WebSocket ----------
const rooms = new Map(); // username -> Set<ws>
const history = new Map(); // username -> [{from,text,at}]
function roomOf(name) { if (!rooms.has(name)) rooms.set(name, new Set()); return rooms.get(name); }
function broadcast(channel, obj) {
  const msg = JSON.stringify(obj);
  for (const ws of roomOf(channel)) if (ws.readyState === 1) ws.send(msg);
}
function viewers(channel) { return roomOf(channel).size; }

// ---------- HTTP ----------
function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (c) => { b += c; if (b.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}
function publicChannel(u, me) {
  return {
    username: u.username, title: u.title, category: u.category,
    live: isLive(u.username), startedAt: isLive(u.username) ? live.get(u.username).startedAt : null,
    viewers: viewers(u.username),
    followers: db.follows.filter((f) => f.channel === u.username).length,
    following: me ? db.follows.some((f) => f.channel === u.username && f.user === me.username) : false,
    hls: `/hls/${u.username}/index.m3u8`,
  };
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const me = sessionUser(req);
  try {
    if (p === '/api/register' && req.method === 'POST') {
      const { username, password } = await readBody(req);
      const name = String(username || '').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(name)) return send(res, 400, { error: 'Username must be 3-24 characters: lowercase letters, numbers, underscore.' });
      if (String(password || '').length < 6) return send(res, 400, { error: 'Password must be at least 6 characters.' });
      if (userByName(name)) return send(res, 409, { error: 'Username is already taken.' });
      const { salt, hash } = hashPassword(String(password));
      const user = { username: name, salt, hash, streamKey: crypto.randomBytes(16).toString('hex'), title: `Live with ${name}`, category: 'Just Chatting', createdAt: Date.now() };
      db.users.push(user); saveDb();
      res.setHeader('Set-Cookie', `liveky=${makeSession(name)}; HttpOnly; Path=/; Max-Age=${30 * 86400}; SameSite=Lax`);
      return send(res, 201, { ok: true, username: name });
    }
    if (p === '/api/login' && req.method === 'POST') {
      const { username, password } = await readBody(req);
      const user = userByName(String(username || '').trim().toLowerCase());
      if (!user || !checkPassword(String(password || ''), user)) return send(res, 401, { error: 'Wrong username or password.' });
      res.setHeader('Set-Cookie', `liveky=${makeSession(user.username)}; HttpOnly; Path=/; Max-Age=${30 * 86400}; SameSite=Lax`);
      return send(res, 200, { ok: true, username: user.username });
    }
    if (p === '/api/logout' && req.method === 'POST') {
      res.setHeader('Set-Cookie', 'liveky=; HttpOnly; Path=/; Max-Age=0');
      return send(res, 200, { ok: true });
    }
    if (p === '/api/me') {
      if (!me) return send(res, 200, { user: null });
      return send(res, 200, { user: { ...publicChannel(me, me), streamKey: me.streamKey, rtmpUrl: PUBLIC_RTMP } });
    }
    if (p === '/api/categories') return send(res, 200, { categories: CATEGORIES });
    if (p === '/api/channels') {
      const cat = url.searchParams.get('category');
      let list = db.users.map((u) => publicChannel(u, me));
      if (cat) list = list.filter((c) => c.category === cat);
      list.sort((a, b) => (b.live - a.live) || (b.viewers - a.viewers) || (b.followers - a.followers));
      return send(res, 200, { channels: list });
    }
    const chMatch = /^\/api\/channels\/([a-z0-9_]+)(\/follow)?$/.exec(p);
    if (chMatch) {
      const target = userByName(chMatch[1]);
      if (!target) return send(res, 404, { error: 'Channel not found.' });
      if (chMatch[2] && req.method === 'POST') {
        if (!me) return send(res, 401, { error: 'Please log in first.' });
        if (me.username === target.username) return send(res, 400, { error: 'You cannot follow your own channel.' });
        const i = db.follows.findIndex((f) => f.channel === target.username && f.user === me.username);
        if (i >= 0) db.follows.splice(i, 1); else db.follows.push({ channel: target.username, user: me.username });
        saveDb();
        return send(res, 200, publicChannel(target, me));
      }
      return send(res, 200, publicChannel(target, me));
    }
    if (p === '/api/me/channel' && req.method === 'PUT') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const { title, category } = await readBody(req);
      if (title != null) me.title = String(title).slice(0, 120) || me.title;
      if (category != null && CATEGORIES.includes(category)) me.category = category;
      saveDb();
      return send(res, 200, { ...publicChannel(me, me), streamKey: me.streamKey, rtmpUrl: PUBLIC_RTMP });
    }
    if (p === '/api/me/streamkey/regenerate' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      me.streamKey = crypto.randomBytes(16).toString('hex');
      saveDb(); stopHls(me.username);
      return send(res, 200, { streamKey: me.streamKey });
    }
    if (p.startsWith('/hls/')) {
      const file = path.join(HLS_DIR, p.slice(5));
      if (!file.startsWith(HLS_DIR) || !fs.existsSync(file)) return send(res, 404, { error: 'No stream.' });
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      return fs.createReadStream(file).pipe(res);
    }
    // statis + SPA fallback
    let file = path.join(__dirname, 'public', p === '/' ? 'index.html' : p);
    if (!file.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(__dirname, 'public', 'index.html');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'text/html' });
    return fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'Server error.' });
  }
});

const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://x');
  const channel = url.searchParams.get('channel') || '';
  if (!userByName(channel)) return ws.close();
  const me = sessionUser(req);
  roomOf(channel).add(ws);
  ws.send(JSON.stringify({ type: 'history', messages: history.get(channel) || [], viewers: viewers(channel), live: isLive(channel) }));
  broadcast(channel, { type: 'viewers', viewers: viewers(channel) });
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.type !== 'chat') return;
    if (!me) return ws.send(JSON.stringify({ type: 'error', error: 'Log in to chat.' }));
    const text = String(m.text || '').trim().slice(0, 300);
    if (!text) return;
    const msg = { from: me.username, text, at: Date.now() };
    if (!history.has(channel)) history.set(channel, []);
    history.get(channel).push(msg);
    if (history.get(channel).length > 50) history.get(channel).shift();
    broadcast(channel, { type: 'chat', ...msg });
  });
  ws.on('close', () => { roomOf(channel).delete(ws); broadcast(channel, { type: 'viewers', viewers: viewers(channel) }); });
});

server.listen(WEB_PORT, () => console.log(`Liveky web http://0.0.0.0:${WEB_PORT} | RTMP port ${RTMP_PORT} | data ${DATA_DIR}`));
