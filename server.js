// Liveky Streaming — platform multi-streamer entheng (siji proses Node.js).
// RTMP ingest: node-media-server. HLS: ffmpeg passthrough (-c copy), tanpa transcode.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { WebSocketServer } = require('ws');
const NodeMediaServer = require('node-media-server');

const WEB_PORT = +(process.env.WEB_PORT || process.env.PORT || 8080);
const RTMP_PORT = +(process.env.RTMP_PORT || 1935);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const CDN_BASE = (process.env.CDN_BASE_URL || '').replace(/\/$/, '');
const PUBLIC_RTMP = process.env.PUBLIC_RTMP_URL || `rtmp://localhost:${RTMP_PORT}/live`;
const HLS_DIR = path.join(DATA_DIR, 'hls');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const THUMB_DIR = path.join(DATA_DIR, 'thumbs');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const CATEGORIES = ['Just Chatting', 'IRL', 'GTA V', 'Free Fire', 'Mobile Legends', 'Musik', 'Kuliner', 'Game Lainnya'];

[HLS_DIR, UPLOAD_DIR, THUMB_DIR, MEDIA_DIR].forEach((d) => fs.mkdirSync(d, { recursive: true }));

// ---------- database JSON entheng ----------
let db = { users: [], follows: [], sessions: [], memberships: [], notifications: [], reports: [], donations: [], vods: [], clips: [], moderation: [], ads: [], promotions: [], payouts: [], polls: [], ledger: [], settings: {} };
if (fs.existsSync(DB_FILE)) { try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { /* mulai anyar */ } }
for (const k of ['users','follows','sessions','memberships','notifications','reports','donations','vods','clips','moderation','ads','promotions','payouts','polls','ledger']) if (!Array.isArray(db[k])) db[k] = [];
for (const u of db.users) { u.moderators ||= []; u.bannedWords ||= ''; u.slowMode ||= 0; if (u.antiBot == null) u.antiBot = true; u.views ||= 0; u.peakViewers ||= 0; u.totalLiveSec ||= 0; }
if (db.users.length && !db.users.some((u) => u.isAdmin)) db.users.slice().sort((a,b)=>(a.createdAt||0)-(b.createdAt||0))[0].isAdmin = true;
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || '').toLowerCase();
const isAdmin = (u) => !!u && (!!u.isAdmin || (ADMIN_USERNAME && u.username === ADMIN_USERNAME));
const activeMember = (channel, username) => db.memberships.some((m) => m.channel === channel && m.user === username && m.status !== 'pending' && (!m.expiresAt || m.expiresAt > Date.now()));
db.settings ||= {};
const cleanPaymentMethods = (v) => Array.isArray(v) ? v.slice(0, 12).map((m) => ({
  type: ['DANA','ShopeePay','GoPay','OVO','Bank','QRIS','Saweria','Trakteer','Lainnya'].includes(m.type) ? m.type : 'Lainnya',
  number: String(m.number || '').slice(0, 40), name: String(m.name || '').slice(0, 80), link: cleanUrl(m.link),
})).filter((m) => m.number || m.link) : [];
const cleanUrl = (v) => /^https:\/\//.test(String(v || '')) ? String(v).slice(0, 500) : '';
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
const b32 = (buf) => { const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits=0,val=0,out=''; for(const b of buf){val=(val<<8)|b;bits+=8;while(bits>=5){out+=A[(val>>>(bits-5))&31];bits-=5;}} if(bits>0)out+=A[(val<<(5-bits))&31]; return out; };
const totpCode = (secret, step) => { const key=Buffer.from(secret,'base64'); const msg=Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step)); const h=crypto.createHmac('sha1',key).update(msg).digest(); const o=h[h.length-1]&15; const n=((h[o]&127)<<24)|((h[o+1]&255)<<16)|((h[o+2]&255)<<8)|(h[o+3]&255); return String(n%1000000).padStart(6,'0'); };
const verifyTotp = (u, code) => { if(!u.totpSecret) return true; const step=Math.floor(Date.now()/30000); return [-1,0,1].some((d)=>totpCode(u.totpSecret,step+d)===String(code||'')); };
function backupDb() {
  try {
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const fn = path.join(dir, 'db-' + new Date().toISOString().slice(0,10) + '.json');
    fs.writeFileSync(fn, JSON.stringify(db));
    const files = fs.readdirSync(dir).sort(); while (files.length > 7) fs.unlinkSync(path.join(dir, files.shift()));
    return fn;
  } catch { return null; }
}
setInterval(backupDb, 864e5).unref?.();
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

const rateHits = new Map();
function rateLimited(key, limit, windowMs) {
  const now = Date.now();
  const arr = (rateHits.get(key) || []).filter((x) => now - x < windowMs);
  arr.push(now); rateHits.set(key, arr);
  return arr.length > limit;
}
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

// ---------- status live + ffmpeg HLS passthrough ----------
const live = new Map(); // username -> { startedAt, ffmpeg }
function startHls(user, browserInput = false) {
  stopHls(user.username, false);
  const dir = path.join(HLS_DIR, user.username);
  fs.rmSync(dir, { recursive: true, force: true });
  const qualities = [
    { name: 'q720', h: 720, bw: 2600000, vb: '2500k' },
    { name: 'q480', h: 480, bw: 1300000, vb: '1200k' },
    { name: 'q360', h: 360, bw: 700000, vb: '600k' },
  ];
  for (const q of qualities) fs.mkdirSync(path.join(dir, q.name), { recursive: true });
  const session = Date.now();
  const vodId = crypto.randomBytes(8).toString('hex');
  const recording = path.join(MEDIA_DIR, 'vod-' + vodId + '.mp4');
  const scale = (h) => `scale=w='trunc(min(${Math.round(h * 16 / 9)},iw*${h}/ih)/2)*2':h='trunc(min(${h},ih)/2)*2':flags=bilinear,fps=30`;
  const args = ['-hide_banner', '-loglevel', 'error', ...(browserInput ? ['-f','webm','-i','pipe:0'] : ['-i', `rtmp://127.0.0.1:${RTMP_PORT}/live/${user.streamKey}`]),
    '-filter_complex', `[0:v]split=4[v720][v480][v360][vrec];[v720]${scale(720)}[o720];[v480]${scale(480)}[o480];[v360]${scale(360)}[o360];[vrec]${scale(720)}[orec]`];
  for (const q of qualities) {
    args.push('-map', `[o${q.h}]`, '-map', '0:a?', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', q.vb, '-maxrate', q.vb, '-bufsize', q.vb,
      '-g', '30', '-keyint_min', '30', '-sc_threshold', '0', '-c:a', 'aac', '-b:a', '96k', '-f', 'hls', '-hls_time', '1', '-hls_list_size', '4',
      '-hls_flags', 'delete_segments+independent_segments', '-hls_segment_filename', path.join(dir, q.name, 'seg' + session + '-%05d.ts'), path.join(dir, q.name, 'index.m3u8'));
  }
  args.push('-map', '[orec]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '2500k', '-c:a', 'aac', '-b:a', '96k', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', recording);
  const ff = spawn('ffmpeg', args, { stdio: [browserInput ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
  ff.stderr.on('data', (d) => process.stderr.write(`[ffmpeg ${user.username}] ${d}`));
  const state = { startedAt: Date.now(), ffmpeg: ff, vodId, recording, title: user.title, category: user.category };
  ff.on('exit', () => {
    if (live.get(user.username)?.ffmpeg === ff) live.delete(user.username);
    try {
      const size = fs.statSync(recording).size;
      if (size > 100000 && !db.vods.some((v) => v.id === vodId)) {
        db.vods.unshift({ id: vodId, channel: user.username, title: state.title, category: state.category, startedAt: state.startedAt, endedAt: Date.now(), size });
        db.vods = db.vods.slice(0, 200); saveDb();
      }
    } catch {}
  });
  live.set(user.username, state);
  const snap = () => execFile('ffmpeg', ['-hide_banner','-loglevel','error','-y','-i',path.join(dir,'q480','index.m3u8'),'-frames:v','1','-vf','scale=640:-2','-q:v','5',path.join(THUMB_DIR,user.username+'.jpg')], () => {});
  state.thumbTimer = setInterval(snap, 15000); setTimeout(snap, 5000);
  const master = '#EXTM3U\n#EXT-X-VERSION:3\n' + qualities.map((q) => `#EXT-X-STREAM-INF:BANDWIDTH=${q.bw},NAME="${q.h}p"\n${q.name}/index.m3u8`).join('\n') + '\n';
  fs.writeFileSync(path.join(dir, 'index.m3u8'), master);
  for (const f of db.follows.filter((x) => x.channel === user.username)) {
    db.notifications.unshift({ id: crypto.randomBytes(6).toString('hex'), user: f.user, channel: user.username, text: `${user.username} is live: ${user.title}`, at: Date.now(), read: false });
  }
  db.notifications = db.notifications.slice(0, 1000); saveDb();
  return state;
}
function stopHls(username, finalize = true) {
  const s = live.get(username);
  if (s) {
    if (s.thumbTimer) clearInterval(s.thumbTimer);
    if (finalize) { const u = userByName(username); if (u) { u.totalLiveSec = (u.totalLiveSec || 0) + Math.round((Date.now() - s.startedAt) / 1000); saveDb(); } }
    try { s.ffmpeg.kill(finalize ? 'SIGINT' : 'SIGTERM'); } catch {}
    if (finalize) setTimeout(() => {
      try {
        const size = fs.statSync(s.recording).size;
        if (size > 100000 && !db.vods.some((v) => v.id === s.vodId)) {
          db.vods.unshift({ id: s.vodId, channel: username, title: s.title, category: s.category, startedAt: s.startedAt, endedAt: Date.now(), size });
          db.vods = db.vods.slice(0, 200); saveDb();
        }
      } catch {}
      if (live.get(username) === s) live.delete(username);
    }, 2500);
    if (!finalize) live.delete(username);
  }
}
function isLive(username) {
  if (!live.has(username)) return false;
  try { return Date.now() - fs.statSync(path.join(HLS_DIR, username, 'q720', 'index.m3u8')).mtimeMs < 12000; }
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
  if (!user || user.suspended || !session.streamPath.startsWith('/live/')) {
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
  if (!db.users.some((x) => x.isAdmin)) u.isAdmin = true;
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
    req.on('data', (c) => { b += c; if (b.length > 4e6) req.destroy(); });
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
    members: db.memberships.filter((m) => m.channel === u.username && m.status !== 'pending' && (!m.expiresAt || m.expiresAt > Date.now())).length,
    isMember: me ? activeMember(u.username, me.username) : false,
    memberPending: me ? db.memberships.some((m) => m.channel === u.username && m.user === me.username && m.status === 'pending') : false,
    memberExpiresAt: me ? (db.memberships.find((m) => m.channel === u.username && m.user === me.username) || {}).expiresAt || null : null,
    memberPrice: u.memberPrice || 0, memberLink: u.memberLink || '', memberOnlyChat: !!u.memberOnlyChat,
    hls: `${CDN_BASE}/hls/${u.username}/index.m3u8`,
    displayName: u.displayName || u.username, bio: u.bio || '', avatar: u.avatar || '', banner: u.banner || '',
    socialLinks: u.socialLinks || '', socials: u.socials || {}, donationLinks: u.donationLinks || {}, donationLink: u.donationLink || '', paymentMethods: u.paymentMethods || [], qrisImage: u.qrisImage || '', customEmotes: u.customEmotes || [], membershipTiers: u.membershipTiers || [], raidTarget: u.raidTarget || '', emailVerified: !!u.emailVerified, thumbnail: isLive(u.username) ? `/thumb/${u.username}.jpg?t=${Math.floor(Date.now()/15000)}` : (u.banner || ''),
    nextLiveAt: u.nextLiveAt || '', nextLiveTitle: u.nextLiveTitle || '', views: u.views || 0, peakViewers: u.peakViewers || 0,
    role: u.role || 'streamer', promoted: !!(u.promotedUntil && u.promotedUntil > Date.now()), promotedUntil: u.promotedUntil || null,
    isModerator: !!me && (me.username === u.username || (u.moderators || []).includes(me.username)), suspended: !!u.suspended,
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
      if (rateLimited('register:' + clientIp(req), 5, 3600000)) return send(res, 429, { error: 'Too many registrations. Try again later.' });
      const body = await readBody(req); const { username, password } = body;
      const name = String(username || '').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(name)) return send(res, 400, { error: 'Username must be 3-24 characters: lowercase letters, numbers, underscore.' });
      if (String(password || '').length < 6) return send(res, 400, { error: 'Password must be at least 6 characters.' });
      if (userByName(name)) return send(res, 409, { error: 'Username is already taken.' });
      const { salt, hash } = hashPassword(String(password));
      const user = { role: body.role === 'viewer' ? 'viewer' : 'streamer', username: name, email: String(body.email || '').slice(0,120), emailVerified: false, verifyToken: crypto.randomBytes(16).toString('hex'), salt, hash, streamKey: crypto.randomBytes(16).toString('hex'), title: `Live with ${name}`, category: 'Just Chatting', createdAt: Date.now() };
      if (!db.users.some((x) => x.isAdmin)) user.isAdmin = true;
      db.users.push(user); saveDb();
      res.setHeader('Set-Cookie', `liveky=${makeSession(name)}; HttpOnly; Path=/; Max-Age=${30 * 86400}; SameSite=Lax`);
      return send(res, 201, { ok: true, username: name });
    }
    if (p === '/api/login' && req.method === 'POST') {
      const body = await readBody(req); const { username, password } = body;
      const loginName = String(username || '').trim().toLowerCase();
      const lockKey = 'loginfail:' + clientIp(req) + ':' + loginName;
      const fails = (rateHits.get(lockKey) || []).filter((x) => Date.now() - x < 3600000);
      rateHits.set(lockKey, fails);
      if (fails.length >= 3) return send(res, 429, { error: 'Login locked for 1 hour after 3 failed attempts.' });
      const user = userByName(loginName);
      if (!user || !checkPassword(String(password || ''), user) || !verifyTotp(user, body.totp)) {
        fails.push(Date.now()); rateHits.set(lockKey, fails);
        return send(res, 401, { error: fails.length >= 3 ? 'Wrong username or password. Login locked for 1 hour.' : 'Wrong username or password.' });
      }
      rateHits.delete(lockKey);
      res.setHeader('Set-Cookie', `liveky=${makeSession(user.username)}; HttpOnly; Path=/; Max-Age=${30 * 86400}; SameSite=Lax`);
      return send(res, 200, { ok: true, username: user.username });
    }
    if (p === '/api/logout' && req.method === 'POST') {
      res.setHeader('Set-Cookie', 'liveky=; HttpOnly; Path=/; Max-Age=0');
      return send(res, 200, { ok: true });
    }
    if (p === '/api/me') {
      if (!me) return send(res, 200, { user: null });
      return send(res, 200, { user: { ...publicChannel(me, me), streamKey: me.streamKey, rtmpUrl: PUBLIC_RTMP, isAdmin: isAdmin(me), alertToken: me.alertToken || '', moderators: me.moderators || [], bannedWords: me.bannedWords || '', slowMode: me.slowMode || 0, antiBot: me.antiBot !== false, totalLiveSec: me.totalLiveSec || 0, unread: db.notifications.filter((n) => n.user === me.username && !n.read).length } });
    }
    if (p === '/api/me/username' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req);
      const name = String(body.username || '').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(name)) return send(res, 400, { error: 'Username must be 3-24 characters: lowercase letters, numbers, underscore.' });
      if (name === me.username) return send(res, 200, { ok: true, username: name });
      if (userByName(name)) return send(res, 409, { error: 'Username is already taken.' });
      if (isLive(me.username)) return send(res, 409, { error: 'Stop your live stream before changing username.' });
      const old = me.username;
      const swap = (arr, fields) => { for (const r of arr || []) for (const f of fields) if (r[f] === old) r[f] = name; };
      swap(db.sessions, ['username']);
      swap(db.follows, ['channel', 'user']);
      swap(db.memberships, ['channel', 'user']);
      swap(db.donations, ['channel', 'from']);
      swap(db.vods, ['channel']); swap(db.clips, ['channel', 'by']);
      swap(db.notifications, ['user', 'channel']);
      swap(db.reports, ['channel', 'by']);
      swap(db.promotions, ['channel']); swap(db.payouts, ['channel']);
      swap(db.polls, ['channel']); swap(db.ledger, ['channel']);
      swap(db.moderation, ['channel', 'user', 'by', 'target']);
      for (const u of db.users) {
        if (Array.isArray(u.moderators)) u.moderators = u.moderators.map((x) => x === old ? name : x);
        if (u.raidTarget === old) u.raidTarget = name;
      }
      for (const kind of ['avatar', 'banner', 'qris']) {
        const cur = me[kind === 'qris' ? 'qrisImage' : kind] || '';
        const m = new RegExp('^/uploads/' + old + '-' + kind + '\\.(jpg|png|webp)').exec(cur);
        if (m) {
          try { fs.renameSync(path.join(UPLOAD_DIR, `${old}-${kind}.${m[1]}`), path.join(UPLOAD_DIR, `${name}-${kind}.${m[1]}`)); } catch {}
          me[kind === 'qris' ? 'qrisImage' : kind] = `/uploads/${name}-${kind}.${m[1]}?t=${Date.now()}`;
        }
      }
      try { fs.renameSync(path.join(THUMB_DIR, old + '.jpg'), path.join(THUMB_DIR, name + '.jpg')); } catch {}
      me.username = name;
      saveDb();
      return send(res, 200, { ok: true, username: name });
    }
    if (p === '/api/me/become-streamer' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      if (me.suspended) return send(res, 403, { error: 'Account suspended.' });
      me.role = 'streamer';
      if (!me.streamKey) me.streamKey = crypto.randomBytes(16).toString('hex');
      if (!me.title) me.title = `Live with ${me.displayName || me.username}`;
      if (!me.category || !CATEGORIES.includes(me.category)) me.category = 'Just Chatting';
      saveDb();
      return send(res, 200, { ok: true, username: me.username, role: me.role });
    }
    if (p === '/api/categories') return send(res, 200, { categories: CATEGORIES });
    if (p === '/api/channels') {
      const cat = url.searchParams.get('category');
      const q = (url.searchParams.get('q') || '').toLowerCase();
      let list = db.users.filter((u) => (u.role || 'streamer') === 'streamer' && (!u.suspended || isAdmin(me) || (me && me.username === u.username))).map((u) => publicChannel(u, me));
      if (cat) list = list.filter((c) => c.category === cat);
      if (q) list = list.filter((c) => [c.username, c.displayName, c.title, c.bio, c.category].join(' ').toLowerCase().includes(q));
      list.sort((a, b) => (b.promoted - a.promoted) || (b.live - a.live) || (b.viewers - a.viewers) || (b.followers - a.followers));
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
      if (req.method === 'GET' && (!me || me.username !== target.username)) { target.views = (target.views || 0) + 1; saveDb(); }
      return send(res, 200, publicChannel(target, me));
    }
    const memMatch = /^\/api\/channels\/([a-z0-9_]+)\/membership$/.exec(p);
    if (memMatch && req.method === 'POST') {
      const target = userByName(memMatch[1]);
      if (!target) return send(res, 404, { error: 'Channel not found.' });
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      if (me.username === target.username) return send(res, 400, { error: 'Own channel.' });
      const i = db.memberships.findIndex((m) => m.channel === target.username && m.user === me.username);
      if (i >= 0 && db.memberships[i].status !== 'pending' && (!db.memberships[i].expiresAt || db.memberships[i].expiresAt > Date.now())) db.memberships.splice(i, 1);
      else if (i >= 0 && db.memberships[i].status === 'pending') db.memberships.splice(i, 1);
      else {
        const paid = (target.memberPrice || 0) > 0;
        const rec = { channel: target.username, user: me.username, since: Date.now(), status: paid ? 'pending' : 'active', price: target.memberPrice || 0, expiresAt: paid ? null : Date.now() + 30 * 864e5 };
        if (i >= 0) db.memberships[i] = rec; else db.memberships.push(rec);
        db.notifications.unshift({ id: crypto.randomBytes(6).toString('hex'), user: target.username, channel: target.username, text: paid ? `${me.username} requested paid membership` : `${me.username} joined membership`, at: Date.now(), read: false });
      }
      saveDb();
      return send(res, 200, publicChannel(target, me));
    }
    if (p === '/api/me/channel' && req.method === 'PUT') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req); const { title, category, memberPrice, memberLink, memberOnlyChat } = body;
      if (title != null) me.title = String(title).slice(0, 120) || me.title;
      if (category != null && CATEGORIES.includes(category)) me.category = category;
      if (memberPrice != null) me.memberPrice = +memberPrice > 0 ? Math.max(10000, Math.min(1000000, Math.round(+memberPrice))) : 0;
      if (memberLink != null) me.memberLink = /^https:\/\//.test(String(memberLink)) ? String(memberLink).slice(0, 300) : '';
      if (memberOnlyChat != null) me.memberOnlyChat = !!memberOnlyChat;
      for (const [k, max] of [['displayName',40],['bio',500],['socialLinks',500],['nextLiveTitle',120],['bannedWords',500]]) if (body[k] != null) me[k] = String(body[k]).slice(0, max);
      if (body.donationLink != null) me.donationLink = cleanUrl(body.donationLink);
      if (body.socials && typeof body.socials === 'object') { me.socials = {}; for (const k of ['youtube','x','tiktok','facebook','instagram']) me.socials[k] = cleanUrl(body.socials[k] || ''); }
      if (body.donationLinks && typeof body.donationLinks === 'object') { me.donationLinks = {}; for (const k of ['saweria','trakteer','bagibagi','sociabuzz','qris']) me.donationLinks[k] = cleanUrl(body.donationLinks[k] || ''); }
      if (body.paymentMethods != null) me.paymentMethods = cleanPaymentMethods(body.paymentMethods);
      if (body.customEmotes != null) me.customEmotes = String(body.customEmotes).split(',').map((x)=>x.trim().slice(0,24)).filter(Boolean).slice(0,30);
      if (body.membershipTiers != null) me.membershipTiers = String(body.membershipTiers).split('\n').map((line)=>{const [name,price]=line.split('|').map((x)=>(x||'').trim());return{name:(name||'').slice(0,40),price:Math.max(0,Math.round(+price||0))};}).filter((x)=>x.name).slice(0,5);
      if (body.raidTarget != null) me.raidTarget = String(body.raidTarget).toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,24);
      if (body.email != null) { me.email = String(body.email).slice(0,120); me.emailVerified = false; me.verifyToken = crypto.randomBytes(16).toString('hex'); }
      if (body.nextLiveAt != null) me.nextLiveAt = String(body.nextLiveAt).slice(0, 40);
      if (body.antiBot != null) me.antiBot = !!body.antiBot;
      if (body.slowMode != null) me.slowMode = Math.max(0, Math.min(120, +body.slowMode || 0));
      if (body.moderators != null) me.moderators = String(body.moderators).split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[a-z0-9_]{3,24}$/.test(x)).slice(0, 50);
      for (const kind of ['avatar', 'banner']) {
        const data = body[kind + 'Data'];
        if (data) {
          const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(data));
          if (!m || m[2].length > 2500000) return send(res, 400, { error: 'Image too large or invalid.' });
          const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
          const fn = `${me.username}-${kind}.${ext}`;
          fs.writeFileSync(path.join(UPLOAD_DIR, fn), Buffer.from(m[2], 'base64'));
          me[kind] = '/uploads/' + fn + '?t=' + Date.now();
        } else if (body[kind] != null) me[kind] = cleanUrl(body[kind]);
      }
      if (body.qrisData) {
        const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.qrisData));
        if (!m || m[2].length > 2500000) return send(res, 400, { error: 'QRIS image too large or invalid.' });
        const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
        const fn = `${me.username}-qris.${ext}`;
        fs.writeFileSync(path.join(UPLOAD_DIR, fn), Buffer.from(m[2], 'base64'));
        me.qrisImage = '/uploads/' + fn + '?t=' + Date.now();
      }
      saveDb();
      return send(res, 200, { ...publicChannel(me, me), streamKey: me.streamKey, rtmpUrl: PUBLIC_RTMP, isAdmin: isAdmin(me), alertToken: me.alertToken || '', moderators: me.moderators || [], bannedWords: me.bannedWords || '', slowMode: me.slowMode || 0, antiBot: me.antiBot !== false, totalLiveSec: me.totalLiveSec || 0 });
    }

    if (p === '/api/notifications' && req.method === 'GET') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      return send(res, 200, { notifications: db.notifications.filter((n) => n.user === me.username).slice(0, 100) });
    }
    if (p === '/api/notifications/read' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      db.notifications.forEach((n) => { if (n.user === me.username) n.read = true; }); saveDb();
      return send(res, 200, { ok: true });
    }
    const actionMatch = /^\/api\/channels\/([a-z0-9_]+)\/(report|donate|clip|media)$/.exec(p);
    if (actionMatch) {
      const target = userByName(actionMatch[1]);
      if (!target) return send(res, 404, { error: 'Channel not found.' });
      if (actionMatch[2] === 'media') return send(res, 200, { vods: db.vods.filter((v) => v.channel === target.username).slice(0, 30), clips: db.clips.filter((v) => v.channel === target.username).slice(0, 30) });
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req);
      if (actionMatch[2] === 'report') {
        db.reports.unshift({ id: crypto.randomBytes(6).toString('hex'), channel: target.username, by: me.username, reason: String(body.reason || '').slice(0, 500), at: Date.now(), status: 'open' });
        saveDb(); return send(res, 201, { ok: true });
      }
      if (actionMatch[2] === 'donate') {
        const amount = Math.max(1000, Math.min(100000000, Math.round(+body.amount || 0)));
        const rec = { id: crypto.randomBytes(6).toString('hex'), channel: target.username, from: me.username, amount, message: String(body.message || '').slice(0, 200), mediaUrl: cleanUrl(body.mediaUrl), at: Date.now(), status: 'pending' };
        db.donations.unshift(rec);
        db.notifications.unshift({ id: crypto.randomBytes(6).toString('hex'), user: target.username, channel: target.username, text: `Donation claim Rp${amount.toLocaleString('id-ID')} from ${me.username}`, at: Date.now(), read: false });
        saveDb(); return send(res, 201, { ok: true, donation: rec });
      }
      if (actionMatch[2] === 'clip') {
        const state = live.get(target.username);
        if (!state || !isLive(target.username)) return send(res, 400, { error: 'Channel is not live.' });
        const duration = Math.max(10, Math.min(60, +body.duration || 30));
        const id = crypto.randomBytes(8).toString('hex');
        const out = path.join(MEDIA_DIR, 'clip-' + id + '.mp4');
        await new Promise((resolve, reject) => execFile('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-sseof', '-' + duration, '-i', state.recording, '-c', 'copy', '-movflags', '+faststart', out], (e) => e ? reject(e) : resolve()));
        const rec = { id, channel: target.username, title: String(body.title || target.title).slice(0, 120), by: me.username, duration, at: Date.now() };
        db.clips.unshift(rec); saveDb();
        return send(res, 201, { ok: true, clip: rec });
      }
    }
    if (p === '/api/media/clip' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req);
      const vod = db.vods.find((v) => v.id === body.vodId);
      if (!vod) return send(res, 404, { error: 'VOD not found.' });
      const startAt = Math.max(0, +body.start || 0), duration = Math.max(10, Math.min(60, +body.duration || 30));
      const id = crypto.randomBytes(8).toString('hex');
      const out = path.join(MEDIA_DIR, 'clip-' + id + '.mp4');
      await new Promise((resolve, reject) => execFile('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(startAt), '-i', path.join(MEDIA_DIR, 'vod-' + vod.id + '.mp4'), '-t', String(duration), '-c', 'copy', '-movflags', '+faststart', out], (e) => e ? reject(e) : resolve()));
      const rec = { id, channel: vod.channel, title: String(body.title || vod.title).slice(0, 120), by: me.username, duration, at: Date.now() };
      db.clips.unshift(rec); saveDb(); return send(res, 201, { ok: true, clip: rec });
    }
    const mediaDelete = /^\/api\/media\/(vod|clip)\/([a-z0-9]+)$/.exec(p);
    if (mediaDelete && req.method === 'DELETE') {
      if (!me) return send(res, 401, { error: 'Login required.' });
      const kind = mediaDelete[1], id = mediaDelete[2];
      const list = kind === 'vod' ? db.vods : db.clips;
      const idx = list.findIndex((x) => x.id === id);
      if (idx < 0) return send(res, 404, { error: 'Not found.' });
      const rec = list[idx];
      if (rec.channel !== me.username && rec.by !== me.username && !isAdmin(me)) return send(res, 403, { error: 'Owner only.' });
      list.splice(idx, 1); saveDb();
      try { fs.unlinkSync(path.join(MEDIA_DIR, `${kind}-${id}.mp4`)); } catch {}
      return send(res, 200, { ok: true });
    }
    if (p === '/api/me/manage' && req.method === 'GET') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      if (!me.alertToken) { me.alertToken = crypto.randomBytes(16).toString('hex'); saveDb(); }
      return send(res, 200, {
        pendingMembers: db.memberships.filter((m) => m.channel === me.username && m.status === 'pending'),
        members: db.memberships.filter((m) => m.channel === me.username && m.status !== 'pending'),
        pendingDonations: db.donations.filter((d) => d.channel === me.username && d.status === 'pending'),
        donations: db.donations.filter((d) => d.channel === me.username).slice(0, 50),
        alertToken: me.alertToken,
      });
    }
    const manageMatch = /^\/api\/me\/(memberships|donations)\/([a-z0-9_]+)\/(approve|reject)$/.exec(p);
    if (manageMatch && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      if (manageMatch[1] === 'memberships') {
        const i = db.memberships.findIndex((m) => m.channel === me.username && m.user === manageMatch[2] && m.status === 'pending');
        if (i < 0) return send(res, 404, { error: 'Not found.' });
        if (manageMatch[3] === 'approve') { db.memberships[i].status = 'active'; db.memberships[i].expiresAt = Date.now() + 30 * 864e5; }
        else db.memberships.splice(i, 1);
      } else {
        const d = db.donations.find((x) => x.channel === me.username && x.id === manageMatch[2] && x.status === 'pending');
        if (!d) return send(res, 404, { error: 'Not found.' });
        d.status = manageMatch[3] === 'approve' ? 'approved' : 'rejected';
        if (d.status === 'approved') broadcast(me.username, { type: 'donation', from: d.from, amount: d.amount, message: d.message, mediaUrl: d.mediaUrl || '' });
      }
      saveDb(); return send(res, 200, { ok: true });
    }
    const alertMatch = /^\/api\/alerts\/([a-z0-9_]+)$/.exec(p);
    if (alertMatch && req.method === 'POST') {
      const target = userByName(alertMatch[1]);
      const body = await readBody(req);
      const token = req.headers['x-alert-token'] || body.token || url.searchParams.get('token');
      if (!target || !target.alertToken || token !== target.alertToken) return send(res, 401, { error: 'Invalid alert token.' });
      const rec = { id: crypto.randomBytes(6).toString('hex'), channel: target.username, from: String(body.from || body.name || 'Anonymous').slice(0, 40), amount: Math.max(0, Math.round(+body.amount || 0)), message: String(body.message || '').slice(0, 200), at: Date.now(), status: 'approved' };
      db.donations.unshift(rec); saveDb();
      broadcast(target.username, { type: 'donation', from: rec.from, amount: rec.amount, message: rec.message, mediaUrl: cleanUrl(body.mediaUrl) });
      return send(res, 201, { ok: true });
    }


    if (p === '/api/auth/verify' && req.method === 'GET') {
      const u = db.users.find((x) => x.verifyToken && x.verifyToken === url.searchParams.get('token'));
      if (!u) return send(res, 404, { error: 'Invalid token.' });
      u.emailVerified = true; u.verifyToken = ''; saveDb(); return send(res, 200, { ok: true });
    }
    if (p === '/api/auth/reset-request' && req.method === 'POST') {
      const body = await readBody(req);
      const u = userByName(String(body.username || '').toLowerCase());
      if (u) { u.resetToken = crypto.randomBytes(16).toString('hex'); u.resetExpires = Date.now() + 3600e3; saveDb(); }
      return send(res, 200, { ok: true, message: 'If the account exists, ask admin for the reset link or check email when SMTP is configured.' });
    }
    if (p === '/api/auth/reset' && req.method === 'POST') {
      const body = await readBody(req);
      const u = db.users.find((x) => x.resetToken && x.resetToken === body.token && x.resetExpires > Date.now());
      if (!u || String(body.password || '').length < 6) return send(res, 400, { error: 'Invalid token or password too short.' });
      Object.assign(u, hashPassword(String(body.password))); u.resetToken = ''; saveDb(); return send(res, 200, { ok: true });
    }
    if (p === '/api/me/2fa/setup' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      me.totpSecret = crypto.randomBytes(20).toString('base64'); saveDb();
      return send(res, 200, { ok: true, secret: b32(Buffer.from(me.totpSecret,'base64')), otpauth: `otpauth://totp/Liveky:${me.username}?secret=${b32(Buffer.from(me.totpSecret,'base64'))}&issuer=Liveky` });
    }
    if (p === '/api/me/2fa/disable' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req);
      if (!verifyTotp(me, body.totp)) return send(res, 400, { error: 'Wrong 2FA code.' });
      me.totpSecret = ''; saveDb(); return send(res, 200, { ok: true });
    }
    if (p === '/api/payments/webhook' && req.method === 'POST') {
      if (!process.env.PAYMENT_WEBHOOK_SECRET || req.headers['x-webhook-secret'] !== process.env.PAYMENT_WEBHOOK_SECRET) return send(res, 403, { error: 'Invalid webhook secret.' });
      const body = await readBody(req);
      const amount = Math.round(+body.amount || 0);
      const streamer = userByName(String(body.channel || '').toLowerCase());
      if (!streamer || amount <= 0) return send(res, 400, { error: 'Invalid channel or amount.' });
      const feePct = Math.max(0, Math.min(50, +(db.settings.platformFeePct ?? 10)));
      const fee = Math.round(amount * feePct / 100);
      streamer.balance = (streamer.balance || 0) + amount - fee;
      db.ledger.unshift({ id: crypto.randomBytes(6).toString('hex'), type: String(body.type || 'donation'), channel: streamer.username, amount, fee, net: amount - fee, at: Date.now() });
      saveDb(); return send(res, 200, { ok: true, fee, net: amount - fee });
    }
    const pollMatch = /^\/api\/channels\/([a-z0-9_]+)\/poll$/.exec(p);
    if (pollMatch && req.method === 'GET') return send(res, 200, { poll: db.polls.find((x) => x.channel === pollMatch[1] && x.active) || null });
    if (pollMatch && req.method === 'POST') {
      if (!me || me.username !== pollMatch[1]) return send(res, 403, { error: 'Streamer only.' });
      const body = await readBody(req);
      db.polls.forEach((x) => { if (x.channel === me.username) x.active = false; });
      const options = (Array.isArray(body.options) ? body.options : []).map((x)=>String(x).slice(0,60)).filter(Boolean).slice(0,6);
      if (!body.question || options.length < 2) return send(res, 400, { error: 'Question and at least 2 options required.' });
      const poll = { id: crypto.randomBytes(6).toString('hex'), channel: me.username, question: String(body.question).slice(0,140), options, votes: {}, active: true, at: Date.now() };
      db.polls.unshift(poll); saveDb(); return send(res, 201, { ok: true, poll });
    }
    const voteMatch = /^\/api\/polls\/([a-z0-9]+)\/vote$/.exec(p);
    if (voteMatch && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req);
      const poll = db.polls.find((x) => x.id === voteMatch[1] && x.active);
      if (!poll || !(+body.option >= 0 && +body.option < poll.options.length)) return send(res, 400, { error: 'Invalid vote.' });
      poll.votes[me.username] = +body.option; saveDb(); return send(res, 200, { ok: true, poll });
    }
    if (p === '/api/ads' && req.method === 'GET') {
      const placement = url.searchParams.get('placement') || 'home';
      const now = Date.now();
      return send(res, 200, { ads: db.ads.filter((a) => a.active && a.placement === placement && (!a.endsAt || a.endsAt > now)).slice(0, 3) });
    }

    if (p === '/api/me/payout' && req.method === 'GET') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      return send(res, 200, { balance: me.balance || 0, payouts: db.payouts.filter((x) => x.channel === me.username).slice(0, 50), paymentMethods: me.paymentMethods || [] });
    }
    if (p === '/api/me/payout' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req);
      const amount = Math.round(+body.amount || 0);
      if (amount < 50000) return send(res, 400, { error: 'Minimum payout Rp50.000.' });
      if (amount > (me.balance || 0)) return send(res, 400, { error: 'Insufficient balance.' });
      if (!(me.paymentMethods || []).length) return send(res, 400, { error: 'Add a payout method first.' });
      if (db.payouts.some((x) => x.channel === me.username && x.status === 'pending')) return send(res, 400, { error: 'A payout request is already pending.' });
      const rec = { id: crypto.randomBytes(6).toString('hex'), channel: me.username, amount, method: me.paymentMethods[0], status: 'pending', at: Date.now() };
      db.payouts.unshift(rec); saveDb();
      return send(res, 201, { ok: true, payout: rec });
    }
    if (p === '/api/me/promotion' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      const body = await readBody(req);
      const packages = { 1: 10000, 3: 25000, 7: 50000, 30: 150000 };
      const days = [1,3,7,30].includes(+body.days) ? +body.days : 7;
      const rec = { id: crypto.randomBytes(6).toString('hex'), channel: me.username, days, price: packages[days], status: 'pending', at: Date.now() };
      db.promotions.unshift(rec); saveDb();
      return send(res, 201, { ok: true, promotion: rec, paymentLink: db.settings.promotionPaymentLink || '', paymentMethods: db.settings.paymentMethods || [], qrisImage: db.settings.qrisImage || '' });
    }
    if (p === '/api/me/promotion' && req.method === 'GET') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      return send(res, 200, { promotions: db.promotions.filter((x) => x.channel === me.username).slice(0, 20), paymentLink: db.settings.promotionPaymentLink || '', paymentMethods: db.settings.paymentMethods || [], promotedUntil: me.promotedUntil || null });
    }
    if (p === '/api/admin' && req.method === 'GET') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      return send(res, 200, { stats: { users: db.users.length, live: db.users.filter((u) => isLive(u.username)).length, reports: db.reports.filter((r) => r.status === 'open').length, members: db.memberships.length, donations: db.donations.length },
        users: db.users.map((u) => ({ ...publicChannel(u, me), createdAt: u.createdAt, isAdmin: isAdmin(u) })), reports: db.reports.slice(0, 100),
        ads: db.ads, promotions: db.promotions.slice(0, 100), payouts: db.payouts.slice(0, 100), settings: db.settings,
        ledger: db.ledger.slice(0,100), config: { cdn: !!process.env.CDN_BASE_URL, paymentWebhook: !!process.env.PAYMENT_WEBHOOK_SECRET, aiModeration: !!process.env.AI_MODERATION_URL, publicUrl: process.env.PUBLIC_URL || '' }, revenue: { ads: db.ads.reduce((n,a)=>n+(a.price||0),0), promotions: db.promotions.filter((x)=>x.status==='approved').reduce((n,x)=>n+(x.price||0),0) } });
    }

    if (p === '/api/admin/ads' && req.method === 'POST') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const body = await readBody(req);
      const days = Math.max(1, Math.min(365, +body.days || 30));
      const ad = { id: crypto.randomBytes(6).toString('hex'), title: String(body.title || 'Sponsored').slice(0,120), imageUrl: cleanUrl(body.imageUrl), linkUrl: cleanUrl(body.linkUrl), placement: body.placement === 'channel' ? 'channel' : 'home', price: Math.max(0, Math.round(+body.price || 0)), active: true, startsAt: Date.now(), endsAt: Date.now() + days * 864e5 };
      db.ads.unshift(ad); saveDb(); return send(res, 201, { ok: true, ad });
    }
    const adMatch = /^\/api\/admin\/ads\/([a-z0-9]+)\/(toggle|delete)$/.exec(p);
    if (adMatch && req.method === 'POST') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const i = db.ads.findIndex((a) => a.id === adMatch[1]);
      if (i < 0) return send(res, 404, { error: 'Not found.' });
      if (adMatch[2] === 'toggle') db.ads[i].active = !db.ads[i].active; else db.ads.splice(i, 1);
      saveDb(); return send(res, 200, { ok: true });
    }
    if (p === '/api/admin/settings' && req.method === 'PUT') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const body = await readBody(req);
      if (body.platformFeePct != null) db.settings.platformFeePct = Math.max(0, Math.min(50, +body.platformFeePct || 0));
      if (body.promotionPaymentLink != null) db.settings.promotionPaymentLink = cleanUrl(body.promotionPaymentLink);
      if (body.paymentMethods != null) db.settings.paymentMethods = cleanPaymentMethods(body.paymentMethods);
      if (body.qrisData) {
        const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.qrisData));
        if (!m || m[2].length > 2500000) return send(res, 400, { error: 'QRIS image too large or invalid.' });
        const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
        const fn = 'owner-qris.' + ext;
        fs.writeFileSync(path.join(UPLOAD_DIR, fn), Buffer.from(m[2], 'base64'));
        db.settings.qrisImage = '/uploads/' + fn + '?t=' + Date.now();
      }
      saveDb(); return send(res, 200, { ok: true, settings: db.settings });
    }
    const promoMatch = /^\/api\/admin\/promotions\/([a-z0-9]+)\/(approve|reject)$/.exec(p);
    if (promoMatch && req.method === 'POST') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const rec = db.promotions.find((x) => x.id === promoMatch[1] && x.status === 'pending');
      if (!rec) return send(res, 404, { error: 'Not found.' });
      rec.status = promoMatch[2] === 'approve' ? 'approved' : 'rejected';
      if (rec.status === 'approved') {
        const u = userByName(rec.channel);
        if (u) u.promotedUntil = Math.max(Date.now(), u.promotedUntil || 0) + rec.days * 864e5;
        db.notifications.unshift({ id: crypto.randomBytes(6).toString('hex'), user: rec.channel, channel: rec.channel, text: `Channel promotion approved for ${rec.days} days`, at: Date.now(), read: false });
      }
      saveDb(); return send(res, 200, { ok: true });
    }

    if (p === '/api/admin/credit' && req.method === 'POST') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const body = await readBody(req);
      const u = userByName(String(body.username || '').toLowerCase());
      const amount = Math.round(+body.amount || 0);
      if (!u || amount <= 0) return send(res, 400, { error: 'Invalid user or amount.' });
      u.balance = (u.balance || 0) + amount; saveDb();
      return send(res, 200, { ok: true, balance: u.balance });
    }
    const payoutMatch = /^\/api\/admin\/payouts\/([a-z0-9]+)\/(paid|reject)$/.exec(p);
    if (payoutMatch && req.method === 'POST') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const rec = db.payouts.find((x) => x.id === payoutMatch[1] && x.status === 'pending');
      if (!rec) return send(res, 404, { error: 'Not found.' });
      if (payoutMatch[2] === 'paid') {
        const u = userByName(rec.channel);
        if (!u || (u.balance || 0) < rec.amount) return send(res, 400, { error: 'Insufficient balance.' });
        u.balance -= rec.amount; rec.status = 'paid'; rec.paidAt = Date.now();
      } else rec.status = 'rejected';
      db.notifications.unshift({ id: crypto.randomBytes(6).toString('hex'), user: rec.channel, channel: rec.channel, text: `Payout Rp${rec.amount.toLocaleString('id-ID')} ${rec.status}`, at: Date.now(), read: false });
      saveDb(); return send(res, 200, { ok: true });
    }

    if (p === '/api/admin/backup' && req.method === 'POST') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const fn = backupDb(); return send(res, 200, { ok: !!fn, file: fn ? path.basename(fn) : '' });
    }
    if (p === '/api/admin/backup/download' && req.method === 'GET') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      const fn = backupDb(); if (!fn) return send(res, 500, { error: 'Backup failed.' });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="liveky-backup.json"' });
      return res.end(fs.readFileSync(fn));
    }
    const adminMatch = /^\/api\/admin\/(users|reports)\/([a-z0-9_]+)\/(suspend|resolve)$/.exec(p);
    if (adminMatch && req.method === 'POST') {
      if (!isAdmin(me)) return send(res, 403, { error: 'Admin only.' });
      if (adminMatch[1] === 'users') { const u = userByName(adminMatch[2]); if (!u) return send(res, 404, { error: 'Not found.' }); u.suspended = !u.suspended; if (u.suspended) stopHls(u.username); }
      else { const r = db.reports.find((x) => x.id === adminMatch[2]); if (!r) return send(res, 404, { error: 'Not found.' }); r.status = 'resolved'; }
      saveDb(); return send(res, 200, { ok: true });
    }
    if (p === '/api/me/streamkey/regenerate' && req.method === 'POST') {
      if (!me) return send(res, 401, { error: 'Please log in first.' });
      me.streamKey = crypto.randomBytes(16).toString('hex');
      saveDb(); stopHls(me.username);
      return send(res, 200, { streamKey: me.streamKey });
    }

    if (p.startsWith('/uploads/') || p.startsWith('/thumb/') || p.startsWith('/media/')) {
      const base = p.startsWith('/uploads/') ? UPLOAD_DIR : p.startsWith('/thumb/') ? THUMB_DIR : MEDIA_DIR;
      const name = path.basename(p);
      const file = path.join(base, name);
      if (!fs.existsSync(file)) return send(res, 404, { error: 'Not found.' });
      const size = fs.statSync(file).size;
      const type = name.endsWith('.mp4') ? 'video/mp4' : (MIME[path.extname(name)] || 'application/octet-stream');
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (range && name.endsWith('.mp4')) {
        const start = +range[1], end = range[2] ? Math.min(+range[2], size - 1) : size - 1;
        res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes', 'Cache-Control': p.startsWith('/thumb/') ? 'no-store' : 'public, max-age=86400' });
      return fs.createReadStream(file).pipe(res);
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

const wss = new WebSocketServer({ noServer: true });
const liveWss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const pathname = new URL(req.url, 'http://x').pathname;
  if (pathname === '/ws') wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  else if (pathname === '/live-ws') liveWss.handleUpgrade(req, socket, head, (ws) => liveWss.emit('connection', ws, req));
  else socket.destroy();
});
liveWss.on('connection', (ws, req) => {
  const me = sessionUser(req);
  if (!me || me.suspended) return ws.close();
  let state = null;
  ws.on('message', (data, isBinary) => {
    if (!isBinary) {
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m.type === 'start') {
        if (m.title) me.title = String(m.title).slice(0, 120);
        if (m.category) me.category = String(m.category).slice(0, 60);
        saveDb();
        state = startHls(me, true);
        broadcast(me.username, { type: 'live', live: true });
        ws.send(JSON.stringify({ type: 'started', channel: me.username }));
      } else if (m.type === 'stop') {
        try { state?.ffmpeg.stdin.end(); } catch {}
        setTimeout(() => stopHls(me.username), 800);
        broadcast(me.username, { type: 'live', live: false });
        ws.close();
      }
      return;
    }
    if (state?.ffmpeg.stdin.writable) state.ffmpeg.stdin.write(data);
  });
  ws.on('close', () => {
    if (state && live.get(me.username) === state) {
      try { state.ffmpeg.stdin.end(); } catch {}
      setTimeout(() => stopHls(me.username), 800);
      broadcast(me.username, { type: 'live', live: false });
    }
  });
});
wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://x');
  const channel = url.searchParams.get('channel') || '';
  if (!userByName(channel)) return ws.close();
  const me = sessionUser(req);
  roomOf(channel).add(ws);
  const owner0 = userByName(channel); if (owner0) { owner0.peakViewers = Math.max(owner0.peakViewers || 0, viewers(channel)); }
  ws.send(JSON.stringify({ type: 'history', messages: history.get(channel) || [], viewers: viewers(channel), live: isLive(channel) }));
  broadcast(channel, { type: 'viewers', viewers: viewers(channel) });
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.type !== 'chat' && m.type !== 'sticker') return;
    if (!me) return ws.send(JSON.stringify({ type: 'error', error: 'Log in to chat.' }));
    const owner = userByName(channel);
    const isMember = activeMember(channel, me.username) || me.username === channel;
    const isMod = me.username === channel || (owner.moderators || []).includes(me.username) || isAdmin(me);
    const rawText = String(m.text || '').trim();
    if (rawText.startsWith('/') && isMod) {
      const [cmd, arg, arg2] = rawText.slice(1).split(/\s+/);
      const targetName = String(arg || '').toLowerCase();
      if (cmd === 'ban' && targetName) db.moderation.push({ channel, user: targetName, type: 'ban', until: null });
      else if (cmd === 'unban' && targetName) db.moderation = db.moderation.filter((x) => !(x.channel === channel && x.user === targetName && x.type === 'ban'));
      else if (cmd === 'timeout' && targetName) db.moderation.push({ channel, user: targetName, type: 'timeout', until: Date.now() + Math.max(1, +arg2 || 10) * 60000 });
      else if (cmd === 'slow') owner.slowMode = Math.max(0, Math.min(120, +arg || 0));
      else if (cmd === 'mod' && targetName && !owner.moderators.includes(targetName)) owner.moderators.push(targetName);
      else if (cmd === 'unmod' && targetName) owner.moderators = owner.moderators.filter((x) => x !== targetName);
      else if (cmd === 'clear') { history.set(channel, []); broadcast(channel, { type: 'history', messages: [], viewers: viewers(channel), live: isLive(channel) }); }
      else return ws.send(JSON.stringify({ type: 'error', error: 'Unknown command.' }));
      saveDb();
      return broadcast(channel, { type: 'chat', from: 'system', text: `${me.username}: /${cmd} ${targetName || arg || ''}`.trim(), at: Date.now() });
    }
    if (me.suspended) return ws.send(JSON.stringify({ type: 'error', error: 'Account suspended.' }));
    if (!isMod && db.moderation.some((x) => x.channel === channel && x.user === me.username && (x.type === 'ban' || (x.type === 'timeout' && x.until > Date.now())))) return ws.send(JSON.stringify({ type: 'error', error: 'You are muted in this chat.' }));
    if (!isMod && owner.slowMode && ws.lastChatAt && Date.now() - ws.lastChatAt < owner.slowMode * 1000) return ws.send(JSON.stringify({ type: 'error', error: 'Slow mode is on.' }));
    if (!isMod && owner.antiBot !== false) {
      const now = Date.now();
      ws.chatTimes = (ws.chatTimes || []).filter((x) => now - x < 10000); ws.chatTimes.push(now);
      ws.chatTexts = (ws.chatTexts || []).slice(-4); ws.chatTexts.push(rawText.toLowerCase());
      const duplicate = ws.chatTexts.filter((x) => x === rawText.toLowerCase()).length >= 3;
      const linkSpam = /(https?:\/\/|www\.|\.com|\.net|\.xyz|t\.me\/|wa\.me\/)/i.test(rawText) && !isMember;
      if (ws.chatTimes.length > 6 || duplicate) {
        db.moderation.push({ channel, user: me.username, type: 'timeout', until: now + 5 * 60000, reason: 'auto-bot-spam' }); saveDb();
        broadcast(channel, { type: 'chat', from: 'system', text: `${me.username} timeout 5 menit (anti-bot)`, at: now });
        return ws.send(JSON.stringify({ type: 'error', error: 'Anti-bot: chat spam detected. Timeout 5 minutes.' }));
      }
      if (linkSpam) return ws.send(JSON.stringify({ type: 'error', error: 'Anti-bot: links are blocked for non-members.' }));
    }
    const banned = String(owner.bannedWords || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!isMod && banned.some((w) => rawText.toLowerCase().includes(w))) return ws.send(JSON.stringify({ type: 'error', error: 'Message blocked by chat filter.' }));
    if (owner && owner.memberOnlyChat && !isMember) return ws.send(JSON.stringify({ type: 'error', error: 'member-only' }));
    const text = m.type === 'sticker' ? String(m.text || '').trim().slice(0, 8) : String(m.text || '').trim().slice(0, 300);
    if (!text) return;
    ws.lastChatAt = Date.now();
    const msg = { from: me.username, text, at: Date.now(), sticker: m.type === 'sticker', member: isMember };
    if (!history.has(channel)) history.set(channel, []);
    history.get(channel).push(msg);
    if (history.get(channel).length > 50) history.get(channel).shift();
    broadcast(channel, { type: 'chat', ...msg });
  });
  ws.on('close', () => { roomOf(channel).delete(ws); broadcast(channel, { type: 'viewers', viewers: viewers(channel) }); });
});

server.listen(WEB_PORT, () => console.log(`Liveky web http://0.0.0.0:${WEB_PORT} | RTMP port ${RTMP_PORT} | data ${DATA_DIR}`));
