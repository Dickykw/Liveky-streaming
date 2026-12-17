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
const CDN_BASE = (process.env.CDN_BASE_URL || '').replace(/\/$/, '');
const PUBLIC_RTMP = process.env.PUBLIC_RTMP_URL || `rtmp://localhost:${RTMP_PORT}/live`;
const HLS_DIR = path.join(DATA_DIR, 'hls');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const CATEGORIES = ['Just Chatting', 'IRL', 'GTA V', 'Free Fire', 'Mobile Legends', 'Musik', 'Kuliner', 'Game Lainnya'];

fs.mkdirSync(HLS_DIR, { recursive: true });

// ---------- database JSON entheng ----------
let db = { users: [], follows: [], sessions: [], memberships: [] }; if (!db.memberships) db.memberships = [];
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
    '-hls_segment_filename', path.join(dir, 'seg' + Date.now() + '-%05d.ts'),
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


// ---------- login sosial (Google/Facebook/X/TikTok) ----------
const PUBLIC_URL = (process.env.PUBLIC_URL || 'https://liveky-streaming.go.altare.global').replace(/\/$/, '');
const PROVIDERS = {
  google: { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET },
  facebook: { id: process.env.FACEBOOK_CLIENT_ID, secret: process.env.FACEBOOK_CLIENT_SECRET },
  x: { id: process.env.X_CLIENT_ID, secret: process.env.X_CLIENT_SECRET },
  tiktok: { id: process.env.TIKTOK_CLIENT_KEY, secret: process.env.TIKTOK_CLIENT_SECRET },
};
const oauthStates = new Map();
function redirect(res, to) { res.writeHead(302, { Location: to }); res.end(); }
function socialUser(provider, pid, display) {
  let u = db.users.find((x) => x.providers && x.providers[provider] === String(pid));
  if (u) return u;
  let base = String(display || provider).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20) || provider;
  if (base.length < 3) base = (base + '_' + provider).slice(0, 24);
  let name = base, i = 1;
  while (userByName(name)) name = (base.slice(0, 20) + '_' + (++i)).slice(0, 24);
  const { salt, hash } = hashPassword(crypto.randomBytes(24).toString('hex'));
  u = { username: name, salt, hash, streamKey: crypto.randomBytes(16).toString('hex'), title: `Live with ${name}`, category: 'Just Chatting', createdAt: Date.now(), providers: { [provider]: String(pid) } };
  db.users.push(u); saveDb();
  return u;
}
async function handleOAuth(req, res, url, p) {
  const m = /^\/auth\/(google|facebook|x|tiktok)(\/callback)?$/.exec(p);
  if (!m) return false;
  const provider = m[1], cfg = PROVIDERS[provider];
  const cb = `${PUBLIC_URL}/auth/${provider}/callback`;
  if (!cfg.id || !cfg.secret) { redirect(res, `/#/login?social=${provider}-off`); return true; }
  if (!m[2]) {
    const state = crypto.randomBytes(16).toString('hex');
    const verifier = crypto.randomBytes(32).toString('base64url');
    oauthStates.set(state, { provider, verifier, exp: Date.now() + 600000 });
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    let to = '';
    if (provider === 'google') to = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: cfg.id, redirect_uri: cb, response_type: 'code', scope: 'openid email profile', state });
    if (provider === 'facebook') to = 'https://www.facebook.com/v19.0/dialog/oauth?' + new URLSearchParams({ client_id: cfg.id, redirect_uri: cb, response_type: 'code', scope: 'public_profile,email', state });
    if (provider === 'x') to = 'https://twitter.com/i/oauth2/authorize?' + new URLSearchParams({ client_id: cfg.id, redirect_uri: cb, response_type: 'code', scope: 'tweet.read users.read', state, code_challenge: challenge, code_challenge_method: 'S256' });
    if (provider === 'tiktok') to = 'https://www.tiktok.com/v2/auth/authorize/?' + new URLSearchParams({ client_key: cfg.id, redirect_uri: cb, response_type: 'code', scope: 'user.info.basic', state });
    redirect(res, to); return true;
  }
  const code = url.searchParams.get('code'), state = url.searchParams.get('state');
  const st = oauthStates.get(state); oauthStates.delete(state);
  if (!code || !st || st.provider !== provider || st.exp < Date.now()) { redirect(res, '/#/login?social=failed'); return true; }
  try {
    let pid = null, display = provider;
    if (provider === 'google') {
      const tok = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: cfg.id, client_secret: cfg.secret, redirect_uri: cb, grant_type: 'authorization_code' }) })).json();
      const info = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json();
      pid = info.sub; display = (info.email || info.name || 'google').split('@')[0];
    } else if (provider === 'facebook') {
      const tok = await (await fetch('https://graph.facebook.com/v19.0/oauth/access_token?' + new URLSearchParams({ code, client_id: cfg.id, client_secret: cfg.secret, redirect_uri: cb }))).json();
      const info = await (await fetch('https://graph.facebook.com/v19.0/me?fields=id,name,email&access_token=' + encodeURIComponent(tok.access_token))).json();
      pid = info.id; display = (info.email || info.name || 'facebook').split('@')[0];
    } else if (provider === 'x') {
      const tok = await (await fetch('https://api.twitter.com/2/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(cfg.id + ':' + cfg.secret).toString('base64') }, body: new URLSearchParams({ code, grant_type: 'authorization_code', client_id: cfg.id, redirect_uri: cb, code_verifier: st.verifier }) })).json();
      const info = await (await fetch('https://api.twitter.com/2/users/me', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json();
      pid = info.data && info.data.id; display = info.data && info.data.username;
    } else if (provider === 'tiktok') {
      const tok = await (await fetch('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: cfg.id, client_secret: cfg.secret, code, grant_type: 'authorization_code', redirect_uri: cb }) })).json();
      const info = await (await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json();
      pid = info.data && info.data.user && info.data.user.open_id; display = info.data && info.data.user && info.data.user.display_name;
    }
    if (!pid) throw new Error('no id');
    const user = socialUser(provider, pid, display);
    res.writeHead(302, { Location: '/#/dashboard', 'Set-Cookie': `liveky=${makeSession(user.username)}; HttpOnly; Path=/; Max-Age=${30 * 86400}; SameSite=Lax` });
    res.end();
  } catch (e) { console.error('[oauth]', provider, e.message); redirect(res, '/#/login?social=failed'); }
  return true;
}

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
    members: db.memberships.filter((m) => m.channel === u.username).length,
    isMember: me ? db.memberships.some((m) => m.channel === u.username && m.user === me.username) : false,
    memberPrice: u.memberPrice || 0, memberLink: u.memberLink || '', memberOnlyChat: !!u.memberOnlyChat,
    hls: `${CDN_BASE}/hls/${u.username}/index.m3u8`,
  };
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const me = sessionUser(req);
  try {
    if (await handleOAuth(req, res, url, p)) return;
    if (p === '/api/auth/providers') return send(res, 200, { providers: Object.fromEntries(Object.entries(PROVIDERS).map(([k, v]) => [k, !!(v.id && v.secret)])) });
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
    const memMatch = /^\/api\/channels\/([a-z0-9_]+)\/membership$/.exec(p);
    if (memMatch && req.method === 'POST') {
      const target = userByName(memMatch[1]);
      if (!target) return send(res, 404, { error: 'Channel not found.' });
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      if (me.username === target.username) return send(res, 400, { error: 'Own channel.' });
      const i = db.memberships.findIndex((m) => m.channel === target.username && m.user === me.username);
      if (i >= 0) db.memberships.splice(i, 1); else db.memberships.push({ channel: target.username, user: me.username, since: Date.now() });
      saveDb();
      return send(res, 200, publicChannel(target, me));
    }
    if (p === '/api/me/channel' && req.method === 'PUT') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const { title, category, memberPrice, memberLink, memberOnlyChat } = await readBody(req);
      if (title != null) me.title = String(title).slice(0, 120) || me.title;
      if (category != null && CATEGORIES.includes(category)) me.category = category;
      if (memberPrice != null) me.memberPrice = +memberPrice > 0 ? Math.max(10000, Math.min(1000000, Math.round(+memberPrice))) : 0;
      if (memberLink != null) me.memberLink = /^https:\/\//.test(String(memberLink)) ? String(memberLink).slice(0, 300) : '';
      if (memberOnlyChat != null) me.memberOnlyChat = !!memberOnlyChat;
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
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': file.endsWith('.ts') ? 'public, max-age=31536000, immutable' : 'no-store', 'Access-Control-Allow-Origin': '*' });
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
    if (m.type !== 'chat' && m.type !== 'sticker') return;
    if (!me) return ws.send(JSON.stringify({ type: 'error', error: 'Log in to chat.' }));
    const owner = userByName(channel);
    const isMember = db.memberships.some((x) => x.channel === channel && x.user === me.username) || me.username === channel;
    if (owner && owner.memberOnlyChat && !isMember) return ws.send(JSON.stringify({ type: 'error', error: 'member-only' }));
    const text = m.type === 'sticker' ? String(m.text || '').trim().slice(0, 8) : String(m.text || '').trim().slice(0, 300);
    if (!text) return;
    const msg = { from: me.username, text, at: Date.now(), sticker: m.type === 'sticker', member: isMember };
    if (!history.has(channel)) history.set(channel, []);
    history.get(channel).push(msg);
    if (history.get(channel).length > 50) history.get(channel).shift();
    broadcast(channel, { type: 'chat', ...msg });
  });
  ws.on('close', () => { roomOf(channel).delete(ws); broadcast(channel, { type: 'viewers', viewers: viewers(channel) }); });
});

server.listen(WEB_PORT, () => console.log(`Liveky web http://0.0.0.0:${WEB_PORT} | RTMP port ${RTMP_PORT} | data ${DATA_DIR}`));
