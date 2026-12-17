const app = document.getElementById('app');
let me = null, ws = null, hlsTimer = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const go = (h) => { location.hash = h; };
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Gagal');
  return d;
}
async function loadMe() {
  me = (await api('/api/me')).user;
  document.getElementById('who').textContent = me ? '@' + me.username : '';
  document.getElementById('btnAuth').classList.toggle('hidden', !!me);
  document.getElementById('btnOut').classList.toggle('hidden', !me);
  document.getElementById('btnDash').classList.toggle('hidden', !me);
}
async function logout() { await api('/api/logout', { method: 'POST' }); await loadMe(); go('#/'); route(); }

async function home(cat = '') {
  const [{ channels }, { categories }] = await Promise.all([
    api('/api/channels' + (cat ? '?category=' + encodeURIComponent(cat) : '')),
    api('/api/categories'),
  ]);
  app.innerHTML = `
    <div class="cats">
      <button class="${!cat ? 'on' : ''}" onclick="home('')">Semua</button>
      ${categories.map((c) => `<button class="${cat === c ? 'on' : ''}" onclick="home('${esc(c)}')">${esc(c)}</button>`).join('')}
    </div>
    <h2>${cat ? esc(cat) : 'Channel'} ${channels.some((c) => c.live) ? '— lagi live' : ''}</h2>
    <div class="grid">
      ${channels.map((c) => `
        <div class="card" onclick="go('#/channel/${esc(c.username)}')">
          <div class="thumb">${esc(c.username[0].toUpperCase())}
            ${c.live ? '<span class="badge">LIVE</span>' : ''}
            ${c.live ? `<span class="viewers">👁 ${c.viewers} penonton</span>` : ''}
          </div>
          <div class="body">
            <h3>${esc(c.title)}</h3>
            <div class="muted">@${esc(c.username)} · ${c.followers} pengikut</div>
            <div class="tag">${esc(c.category)}</div>
          </div>
        </div>`).join('') || '<p class="muted">Durung ana channel. Daftar dhisik, gawe channel-mu dewek.</p>'}
    </div>`;
}

function authPage(mode) {
  app.innerHTML = `
    <div class="panel">
      <h2>${mode === 'register' ? 'Daftar akun' : 'Masuk'}</h2>
      <p class="muted">${mode === 'register' ? 'Siji akun = siji channel + stream key dewek.' : 'Masuk nggo nonton, chat, follow, utawa live.'}</p>
      <label>Username</label><input id="u" autocomplete="username">
      <label>Password</label><input id="p" type="password" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}">
      <p class="err" id="err"></p>
      <button class="btn-green" style="width:100%" onclick="doAuth('${mode}')">${mode === 'register' ? 'Daftar' : 'Masuk'}</button>
      <p class="muted" style="text-align:center">${mode === 'register'
        ? 'Wis duwe akun? <a href="#/login" style="color:var(--green)">Masuk</a>'
        : 'Durung duwe akun? <a href="#/register" style="color:var(--green)">Daftar</a>'}</p>
    </div>`;
}
async function doAuth(mode) {
  try {
    await api('/api/' + mode, { method: 'POST', body: JSON.stringify({ username: document.getElementById('u').value, password: document.getElementById('p').value }) });
    await loadMe(); go(mode === 'register' ? '#/dashboard' : '#/'); route();
  } catch (e) { document.getElementById('err').textContent = e.message; }
}

async function channelPage(name) {
  const c = await api('/api/channels/' + name).catch(() => null);
  if (!c) { app.innerHTML = '<p>Channel ora ana.</p>'; return; }
  app.innerHTML = `
    <div class="watch">
      <div>
        <video id="player" controls autoplay muted playsinline></video>
        <h2 style="margin:12px 0 4px">${esc(c.title)}</h2>
        <div class="row">
          <span class="muted">@${esc(c.username)} · <span class="tag">${esc(c.category)}</span> · <span id="fcount">${c.followers}</span> pengikut · <span id="vcount">${c.viewers}</span> penonton</span>
          <span style="flex:1"></span>
          <button class="btn-green" id="followBtn" onclick="toggleFollow('${esc(c.username)}')">${c.following ? 'Mengikuti ✓' : 'Follow'}</button>
        </div>
        <p class="muted" id="liveState">${c.live ? '🔴 Lagi live' : 'Channel lagi offline.'}</p>
      </div>
      <div class="chat">
        <div style="padding:11px;border-bottom:1px solid var(--line);font-weight:800">Chat</div>
        <div class="msgs" id="msgs"></div>
        <form onsubmit="sendChat(event)">
          <input id="chatInput" placeholder="${me ? 'Tulis pesan…' : 'Login dhisik ben bisa chat'}" ${me ? '' : 'disabled'}>
          <button class="btn-green" ${me ? '' : 'disabled'}>Kirim</button>
        </form>
      </div>
    </div>`;
  const video = document.getElementById('player');
  let hls = null;
  const tryPlay = () => {
    if (window.Hls && Hls.isSupported()) {
      hls = new Hls({ liveSyncDurationCount: 3 });
      hls.loadSource(c.hls); hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => {}));
    } else { video.src = c.hls; video.play().catch(() => {}); }
  };
  if (c.live) tryPlay();
  hlsTimer = setInterval(async () => {
    const fresh = await api('/api/channels/' + name).catch(() => null);
    if (!fresh) return;
    document.getElementById('liveState').textContent = fresh.live ? '🔴 Lagi live' : 'Channel lagi offline.';
    if (fresh.live && !video.src) tryPlay();
  }, 8000);
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?channel=${encodeURIComponent(name)}`);
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    const box = document.getElementById('msgs');
    if (!box) return;
    if (m.type === 'history') { box.innerHTML = m.messages.map(chatLine).join(''); box.scrollTop = box.scrollHeight; }
    if (m.type === 'chat') { box.insertAdjacentHTML('beforeend', chatLine(m)); box.scrollTop = box.scrollHeight; }
    if (m.type === 'viewers') document.getElementById('vcount').textContent = m.viewers;
    if (m.type === 'live') document.getElementById('liveState').textContent = m.live ? '🔴 Lagi live' : 'Channel lagi offline.';
  };
}
const chatLine = (m) => `<div><span class="from">${esc(m.from)}:</span> ${esc(m.text)}</div>`;
function sendChat(e) {
  e.preventDefault();
  const i = document.getElementById('chatInput');
  if (i.value.trim() && ws) ws.send(JSON.stringify({ type: 'chat', text: i.value }));
  i.value = '';
}
async function toggleFollow(name) {
  if (!me) return go('#/login');
  try {
    const c = await api(`/api/channels/${name}/follow`, { method: 'POST' });
    document.getElementById('followBtn').textContent = c.following ? 'Mengikuti ✓' : 'Follow';
    document.getElementById('fcount').textContent = c.followers;
  } catch (e) { alert(e.message); }
}

async function dashboard() {
  if (!me) return go('#/login');
  const { categories } = await api('/api/categories');
  app.innerHTML = `
    <div class="panel">
      <h2>Dashboard @${esc(me.username)}</h2>
      <p class="muted">Status: ${me.live ? '🔴 Lagi live' : 'Offline'} · ${me.followers} pengikut</p>
      <label>Judul live</label><input id="title" value="${esc(me.title)}">
      <label>Kategori</label>
      <select id="category">${categories.map((c) => `<option ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <p class="err" id="err"></p>
      <button class="btn-green" onclick="saveChannel()">Simpen</button>
      <h3 style="margin-top:26px">Cara live sekang HP (PRISM)</h3>
      <p class="muted">Neng PRISM pilih Custom RTMP, isi:</p>
      <p>Server: <code>${esc(me.rtmpUrl)}</code></p>
      <p>Stream key: <code id="skey">${esc(me.streamKey)}</code></p>
      <p class="muted">Stream key iku rahasia, aja dibagekna. Nek bocor, regenerasi:</p>
      <button class="btn-dark" onclick="regenKey()">Regenerasi stream key</button>
      <p style="margin-top:18px"><button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">Deleng channel-ku</button></p>
    </div>`;
}
async function saveChannel() {
  try {
    me = await api('/api/me/channel', { method: 'PUT', body: JSON.stringify({ title: document.getElementById('title').value, category: document.getElementById('category').value }) });
    document.getElementById('err').style.color = 'var(--green)';
    document.getElementById('err').textContent = 'Kesimpen ✓';
  } catch (e) { document.getElementById('err').textContent = e.message; }
}
async function regenKey() {
  if (!confirm('Stream key lawas langsung ora bisa dipakai. Lanjut?')) return;
  const d = await api('/api/me/streamkey/regenerate', { method: 'POST' });
  me.streamKey = d.streamKey;
  document.getElementById('skey').textContent = d.streamKey;
}

async function route() {
  if (ws) { ws.close(); ws = null; }
  clearInterval(hlsTimer);
  const h = location.hash || '#/';
  if (h === '#/' || h === '#') return home();
  if (h === '#/login') return authPage('login');
  if (h === '#/register') return authPage('register');
  if (h === '#/dashboard') return dashboard();
  const m = /^#\/channel\/([a-z0-9_]+)$/.exec(h);
  if (m) return channelPage(m[1]);
  return home();
}
window.addEventListener('hashchange', route);
loadMe().then(route);
