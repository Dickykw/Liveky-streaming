const app = document.getElementById('app');
let lang = localStorage.getItem('liveky-lang') || 'id';
const T = {
  id:{all:'Semua',liveNow:'sedang live',viewers:'penonton',followers:'pengikut',noChannel:'Belum ada channel. Daftar dulu, buat channel kamu sendiri.',register:'Daftar akun',login:'Masuk',regSub:'Satu akun = satu channel + stream key sendiri.',loginSub:'Masuk untuk menonton, chat, follow, atau live.',password:'Password',registerBtn:'Daftar',haveAccount:'Sudah punya akun?',noAccount:'Belum punya akun?',channelNotFound:'Channel tidak ditemukan.',following:'Mengikuti \u2713',follow:'Follow',live:'\uD83D\uDD34 Sedang live',offline:'Channel sedang offline.',chatPlaceholder:'Tulis pesan\u2026',chatLogin:'Login dulu untuk chat',send:'Kirim',status:'Status',liveTitle:'Judul live',category:'Kategori',save:'Simpan',saved:'Tersimpan \u2713',howLive:'Cara live dari HP (PRISM)',prismSub:'Di PRISM pilih Custom RTMP, isi:',server:'Server',keySecret:'Stream key bersifat rahasia, jangan dibagikan. Jika bocor, buat ulang:',regen:'Buat ulang stream key',viewChannel:'Lihat channel saya',regenConfirm:'Stream key lama langsung tidak bisa dipakai. Lanjut?',failed:'Gagal',logout:'Keluar',orLogin:'atau masuk dengan',socialOff:'Login ini belum diaktifkan pemilik. Pakai username dan password dulu.',socialFailed:'Login sosial gagal, coba lagi.',joinMember:'Gabung Member',member:'Member \u2713',members:'member',memberPrice:'Harga membership per bulan (Rp10.000–Rp1.000.000, 0 = gratis)',memberLink:'Link pembayaran membership (Saweria/Trakteer/QRIS)',memberOnly:'Chat khusus member',payMember:'Bayar membership',memberOnlyMsg:'Chat khusus member. Gabung member dulu ya.'},
  en:{all:'All',liveNow:'live now',viewers:'viewers',followers:'followers',noChannel:'No channels yet. Register and create your own channel.',register:'Create account',login:'Log in',regSub:'One account = one channel + your own stream key.',loginSub:'Log in to watch, chat, follow, or go live.',password:'Password',registerBtn:'Register',haveAccount:'Already have an account?',noAccount:'No account yet?',channelNotFound:'Channel not found.',following:'Following \u2713',follow:'Follow',live:'\uD83D\uDD34 Live now',offline:'Channel is offline.',chatPlaceholder:'Write a message\u2026',chatLogin:'Log in to chat',send:'Send',status:'Status',liveTitle:'Stream title',category:'Category',save:'Save',saved:'Saved \u2713',howLive:'How to go live from your phone (PRISM)',prismSub:'In PRISM choose Custom RTMP and enter:',server:'Server',keySecret:'Your stream key is secret, do not share it. If it leaks, regenerate it:',regen:'Regenerate stream key',viewChannel:'View my channel',regenConfirm:'The old stream key will stop working immediately. Continue?',failed:'Failed',logout:'Log out',orLogin:'or continue with',socialOff:'This login is not activated yet. Use username and password for now.',socialFailed:'Social login failed, please try again.',joinMember:'Join Membership',member:'Member \u2713',members:'members',memberPrice:'Membership price per month (Rp10,000–Rp1,000,000, 0 = free)',memberLink:'Membership payment link (Saweria/Trakteer/QRIS)',memberOnly:'Members-only chat',payMember:'Pay membership',memberOnlyMsg:'Members-only chat. Join membership first.'}
};
const t=(k)=>T[lang][k]||k;
function setLang(v){lang=v;localStorage.setItem('liveky-lang',v);document.documentElement.lang=v;applyLang();route();}
function applyLang(){const sel=document.getElementById('langSel');if(sel)sel.value=lang;document.getElementById('btnAuth').textContent=t('login');document.getElementById('btnOut').textContent=t('logout');}

let me = null, ws = null, hlsTimer = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const go = (h) => { location.hash = h; };
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || t('failed'));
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
      <button class="${!cat ? 'on' : ''}" onclick="home('')">${t('all')}</button>
      ${categories.map((c) => `<button class="${cat === c ? 'on' : ''}" onclick="home('${esc(c)}')">${esc(c)}</button>`).join('')}
    </div>
    <h2>${cat ? esc(cat) : 'Channel'} ${channels.some((c) => c.live) ? '— '+t('liveNow') : ''}</h2>
    <div class="grid">
      ${channels.map((c) => `
        <div class="card" onclick="go('#/channel/${esc(c.username)}')">
          <div class="thumb">${esc(c.username[0].toUpperCase())}
            ${c.live ? '<span class="badge">LIVE</span>' : ''}
            ${c.live ? `<span class="viewers">👁 ${c.viewers} ${t('viewers')}</span>` : ''}
          </div>
          <div class="body">
            <h3>${esc(c.title)}</h3>
            <div class="muted">@${esc(c.username)} · ${c.followers} ${t('followers')}</div>
            <div class="tag">${esc(c.category)}</div>
          </div>
        </div>`).join('') || '<p class="muted">'+t('noChannel')+'</p>'}
    </div>`;
}

function authPage(mode) {
  app.innerHTML = `
    <div class="panel">
      <h2>${mode === 'register' ? t('register') : t('login')}</h2>
      <p class="muted">${mode === 'register' ? t('regSub') : t('loginSub')}</p>
      <label>Username</label><input id="u" autocomplete="username">
      <label>${t('password')}</label><input id="p" type="password" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}">
      <p class="err" id="err"></p>
      <button class="btn-green" style="width:100%" onclick="doAuth('${mode}')">${mode === 'register' ? t('registerBtn') : t('login')}</button>

      <p class="muted" style="text-align:center;margin:18px 0 8px">${t('orLogin')}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button class="btn-dark" onclick="location.href='/auth/google'">Google</button>
        <button class="btn-dark" onclick="location.href='/auth/facebook'">Facebook</button>
        <button class="btn-dark" onclick="location.href='/auth/x'">X</button>
        <button class="btn-dark" onclick="location.href='/auth/tiktok'">TikTok</button>
      </div>
      <p class="muted" style="text-align:center">${mode === 'register'
        ? t('haveAccount')+' <a href="#/login" style="color:var(--green)">'+t('login')+'</a>'
        : t('noAccount')+' <a href="#/register" style="color:var(--green)">'+t('registerBtn')+'</a>'}</p>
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
  if (!c) { app.innerHTML = '<p>'+t('channelNotFound')+'</p>'; return; }
  app.innerHTML = `
    <div class="watch">
      <div>
        <video id="player" controls autoplay muted playsinline></video>
        <h2 style="margin:12px 0 4px">${esc(c.title)}</h2>
        <div class="row">
          <span class="muted">@${esc(c.username)} · <span class="tag">${esc(c.category)}</span> · <span id="fcount">${c.followers}</span> ${t('followers')} · ${c.members || 0} ${t('members')} · <span id="vcount">${c.viewers}</span> ${t('viewers')}</span>
          <span style="flex:1"></span>
          <button class="btn-green" id="followBtn" onclick="toggleFollow('${esc(c.username)}')">${c.following ? t('following') : t('follow')}</button>
          <button class="btn-dark" id="memberBtn" onclick="toggleMember('${esc(c.username)}', ${c.memberPrice || 0}, '${esc(c.memberLink || '')}')">${c.isMember ? t('member') : t('joinMember')}${c.memberPrice ? ' Rp' + Number(c.memberPrice).toLocaleString('id-ID') : ''}</button>
        </div>
        <p class="muted" id="liveState">${c.live ? t('live') : t('offline')}</p>
      </div>
      <div class="chat">
        <div style="padding:11px;border-bottom:1px solid var(--line);font-weight:800">Chat</div>
        <div class="msgs" id="msgs"></div>
        <div id="picker" class="hidden" style="padding:8px;border-top:1px solid var(--line);font-size:22px;line-height:1.7"></div>
        <form onsubmit="sendChat(event)">
          <button type="button" class="btn-dark" onclick="showPicker('emoji')" ${me ? '' : 'disabled'}>😀</button>
          <button type="button" class="btn-dark" onclick="showPicker('sticker')" ${me ? '' : 'disabled'}>🎁</button>
          <input id="chatInput" placeholder="${me ? t('chatPlaceholder') : t('chatLogin')}" ${me ? '' : 'disabled'}>
          <button class="btn-green" ${me ? '' : 'disabled'}>${t('send')}</button>
        </form>
      </div>
    </div>`;
  const video = document.getElementById('player');
  let hls = null;
  const tryPlay = () => {
    if (window.Hls && Hls.isSupported()) {
      const HlsP2P = window.p2pml && p2pml.hlsjs && p2pml.hlsjs.HlsJsP2PEngine ? p2pml.hlsjs.HlsJsP2PEngine.injectMixin(Hls) : Hls;
      hls = new HlsP2P({ liveSyncDurationCount: 3 });
      hls.loadSource(c.hls); hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => {}));
    } else { video.src = c.hls; video.play().catch(() => {}); }
  };
  if (c.live) tryPlay();
  hlsTimer = setInterval(async () => {
    const fresh = await api('/api/channels/' + name).catch(() => null);
    if (!fresh) return;
    document.getElementById('liveState').textContent = fresh.live ? t('live') : t('offline');
    if (fresh.live && !video.src) tryPlay();
  }, 8000);
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?channel=${encodeURIComponent(name)}`);
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    const box = document.getElementById('msgs');
    if (!box) return;
    if (m.type === 'history') { box.innerHTML = m.messages.map(chatLine).join(''); box.scrollTop = box.scrollHeight; }
    if (m.type === 'chat') { box.insertAdjacentHTML('beforeend', chatLine(m)); box.scrollTop = box.scrollHeight; }
    if (m.type === 'error' && m.error === 'member-only') alert(t('memberOnlyMsg'));
    if (m.type === 'viewers') document.getElementById('vcount').textContent = m.viewers;
    if (m.type === 'live') document.getElementById('liveState').textContent = m.live ? t('live') : t('offline');
  };
}
const chatLine = (m) => m.sticker ? `<div><span class="from">${m.member ? '⭐' : ''}${esc(m.from)}:</span> <span style="font-size:44px">${esc(m.text)}</span></div>` : `<div><span class="from">${m.member ? '⭐' : ''}${esc(m.from)}:</span> ${esc(m.text)}</div>`;
function sendChat(e) {
  e.preventDefault();
  const i = document.getElementById('chatInput');
  if (i.value.trim() && ws) ws.send(JSON.stringify({ type: 'chat', text: i.value }));
  i.value = '';
}
const EMOJIS = ['😀','😂','🤣','😍','🔥','❤️','👍','👏','🎉','😱','🤔','😴','💯','🚀','⚡','🎮','🏆','💀','👀','🙏'];
const STICKERS = ['🐸','🐱','🐶','🦁','🐼','🦄','🍔','🍕','⚽','🎧','💎','👑','🤖','👽','🎃','🌈'];
function showPicker(kind) {
  const box = document.getElementById('picker');
  const items = kind === 'emoji' ? EMOJIS : STICKERS;
  box.innerHTML = items.map((e) => `<span style="cursor:pointer" onclick="pickItem('${kind}','${e}')">${e}</span>`).join(' ');
  box.classList.toggle('hidden');
}
function pickItem(kind, e) {
  document.getElementById('picker').classList.add('hidden');
  if (kind === 'sticker') { if (ws) ws.send(JSON.stringify({ type: 'sticker', text: e })); }
  else { const i = document.getElementById('chatInput'); i.value += e; i.focus(); }
}
async function toggleMember(name, price, link) {
  if (!me) return go('#/login');
  const btn = document.getElementById('memberBtn');
  const joining = !btn.textContent.includes('✓');
  if (joining && price > 0 && link) window.open(link, '_blank');
  try {
    const c = await api(`/api/channels/${name}/membership`, { method: 'POST' });
    btn.textContent = c.isMember ? t('member') : t('joinMember') + (c.memberPrice ? ' Rp' + Number(c.memberPrice).toLocaleString('id-ID') : '');
  } catch (e) { alert(e.message); }
}
async function toggleFollow(name) {
  if (!me) return go('#/login');
  try {
    const c = await api(`/api/channels/${name}/follow`, { method: 'POST' });
    document.getElementById('followBtn').textContent = c.following ? t('following') : t('follow');
    document.getElementById('fcount').textContent = c.followers;
  } catch (e) { alert(e.message); }
}

async function dashboard() {
  if (!me) return go('#/login');
  const { categories } = await api('/api/categories');
  app.innerHTML = `
    <div class="panel">
      <h2>Dashboard @${esc(me.username)}</h2>
      <p class="muted">${t('status')}: ${me.live ? t('live') : 'Offline'} · ${me.followers} ${t('followers')}</p>
      <label>${t('liveTitle')}</label><input id="title" value="${esc(me.title)}">
      <label>${t('category')}</label>
      <select id="category">${categories.map((c) => `<option ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <label>${t('memberPrice')}</label><select id="memberPrice">${[0,10000,15000,25000,50000,75000,100000,150000,250000,500000,750000,1000000].map((v) => `<option value="${v}" ${v === (me.memberPrice || 0) ? 'selected' : ''}>${v === 0 ? 'Gratis / Free' : 'Rp' + v.toLocaleString('id-ID')}</option>`).join('')}</select>
      <label>${t('memberLink')}</label><input id="memberLink" value="${esc(me.memberLink || '')}" placeholder="https://saweria.co/...">
      <label><input type="checkbox" id="memberOnlyChat" style="width:auto" ${me.memberOnlyChat ? 'checked' : ''}> ${t('memberOnly')}</label>
      <p class="muted">${me.members || 0} ${t('members')}</p>
      <p class="err" id="err"></p>
      <button class="btn-green" onclick="saveChannel()">${t('save')}</button>
      <h3 style="margin-top:26px">${t('howLive')}</h3>
      <p class="muted">${t('prismSub')}</p>
      <p>${t('server')}: <code>${esc(me.rtmpUrl)}</code></p>
      <p>Stream key: <code id="skey">${esc(me.streamKey)}</code></p>
      <p class="muted">${t('keySecret')}</p>
      <button class="btn-dark" onclick="regenKey()">${t('regen')}</button>
      <p style="margin-top:18px"><button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">${t('viewChannel')}</button></p>
    </div>`;
}
async function saveChannel() {
  try {
    me = await api('/api/me/channel', { method: 'PUT', body: JSON.stringify({ title: document.getElementById('title').value, category: document.getElementById('category').value, memberPrice: +document.getElementById('memberPrice').value, memberLink: document.getElementById('memberLink').value, memberOnlyChat: document.getElementById('memberOnlyChat').checked }) });
    document.getElementById('err').style.color = 'var(--green)';
    document.getElementById('err').textContent = t('saved');
  } catch (e) { document.getElementById('err').textContent = e.message; }
}
async function regenKey() {
  if (!confirm(t('regenConfirm'))) return;
  const d = await api('/api/me/streamkey/regenerate', { method: 'POST' });
  me.streamKey = d.streamKey;
  document.getElementById('skey').textContent = d.streamKey;
}

async function route() {
  if (ws) { ws.close(); ws = null; }
  clearInterval(hlsTimer);
  const h = location.hash || '#/';
  if (h === '#/' || h === '#') return home();
  if (h.startsWith('#/login')) { authPage('login'); const q=new URLSearchParams(h.split('?')[1]||''); if(q.get('social')) document.getElementById('err').textContent=q.get('social')==='failed'?t('socialFailed'):t('socialOff'); return; }
  if (h === '#/register') return authPage('register');
  if (h === '#/dashboard') return dashboard();
  const m = /^#\/channel\/([a-z0-9_]+)$/.exec(h);
  if (m) return channelPage(m[1]);
  return home();
}
window.addEventListener('hashchange', route);
applyLang();
loadMe().then(route);
