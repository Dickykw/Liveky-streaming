const app = document.getElementById('app');
let lang = localStorage.getItem('liveky-lang') || 'id';
const T = {
  id:{all:'Semua',liveNow:'sedang live',viewers:'penonton',followers:'pengikut',noChannel:'Belum ada channel. Daftar dulu, buat channel kamu sendiri.',register:'Daftar akun',login:'Masuk',regSub:'Satu akun = satu channel + stream key sendiri.',loginSub:'Masuk untuk menonton, chat, follow, atau live.',password:'Password',registerBtn:'Daftar',haveAccount:'Sudah punya akun?',noAccount:'Belum punya akun?',channelNotFound:'Channel tidak ditemukan.',following:'Mengikuti \u2713',follow:'Follow',live:'\uD83D\uDD34 Sedang live',offline:'Channel sedang offline.',chatPlaceholder:'Tulis pesan\u2026',chatLogin:'Login dulu untuk chat',send:'Kirim',status:'Status',liveTitle:'Judul live',category:'Kategori',save:'Simpan',saved:'Tersimpan \u2713',howLive:'Cara live dari HP (PRISM)',prismSub:'Di PRISM pilih Custom RTMP, isi:',server:'Server',keySecret:'Stream key bersifat rahasia, jangan dibagikan. Jika bocor, buat ulang:',regen:'Buat ulang stream key',viewChannel:'Lihat channel saya',regenConfirm:'Stream key lama langsung tidak bisa dipakai. Lanjut?',failed:'Gagal',logout:'Keluar',orLogin:'atau masuk dengan',socialOff:'Login ini belum diaktifkan pemilik. Pakai username dan password dulu.',socialFailed:'Login sosial gagal, coba lagi.',joinMember:'Gabung Member',member:'Member \u2713',members:'member',memberPrice:'Harga membership per bulan (Rp10.000–Rp1.000.000, 0 = gratis)',memberLink:'Link pembayaran membership (Saweria/Trakteer/QRIS)',memberOnly:'Chat khusus member',payMember:'Bayar membership',memberOnlyMsg:'Chat khusus member. Gabung member dulu ya.',search:'Cari streamer, judul, kategori...',notifications:'Notifikasi',rules:'Aturan',admin:'Admin',donate:'Donasi',report:'Laporkan',clip:'Buat Klip',vod:'Rekaman / VOD',clips:'Klip',quality:'Kualitas',auto:'Otomatis',profile:'Profil streamer',displayName:'Nama tampilan',bio:'Bio',avatar:'Foto profil',banner:'Banner',socialLinks:'Link sosial media',donationLink:'Link donasi (Saweria/Trakteer/QRIS)',schedule:'Jadwal live berikutnya',scheduleTitle:'Judul jadwal live',moderation:'Moderasi chat',moderators:'Moderator (username, pisahkan koma)',bannedWords:'Kata terlarang (pisahkan koma)',slowMode:'Slow mode chat (detik)',antiBot:'Anti-bot otomatis (spam, link, pesan berulang)',pending:'Menunggu persetujuan',approve:'Setujui',reject:'Tolak',memberUntil:'Member sampai',donationAlert:'Alert donasi',stats:'Statistik',views:'tayangan',peak:'puncak penonton'},
  en:{all:'All',liveNow:'live now',viewers:'viewers',followers:'followers',noChannel:'No channels yet. Register and create your own channel.',register:'Create account',login:'Log in',regSub:'One account = one channel + your own stream key.',loginSub:'Log in to watch, chat, follow, or go live.',password:'Password',registerBtn:'Register',haveAccount:'Already have an account?',noAccount:'No account yet?',channelNotFound:'Channel not found.',following:'Following \u2713',follow:'Follow',live:'\uD83D\uDD34 Live now',offline:'Channel is offline.',chatPlaceholder:'Write a message\u2026',chatLogin:'Log in to chat',send:'Send',status:'Status',liveTitle:'Stream title',category:'Category',save:'Save',saved:'Saved \u2713',howLive:'How to go live from your phone (PRISM)',prismSub:'In PRISM choose Custom RTMP and enter:',server:'Server',keySecret:'Your stream key is secret, do not share it. If it leaks, regenerate it:',regen:'Regenerate stream key',viewChannel:'View my channel',regenConfirm:'The old stream key will stop working immediately. Continue?',failed:'Failed',logout:'Log out',orLogin:'or continue with',socialOff:'This login is not activated yet. Use username and password for now.',socialFailed:'Social login failed, please try again.',joinMember:'Join Membership',member:'Member \u2713',members:'members',memberPrice:'Membership price per month (Rp10,000–Rp1,000,000, 0 = free)',memberLink:'Membership payment link (Saweria/Trakteer/QRIS)',memberOnly:'Members-only chat',payMember:'Pay membership',memberOnlyMsg:'Members-only chat. Join membership first.',search:'Search streamer, title, category...',notifications:'Notifications',rules:'Rules',admin:'Admin',donate:'Donate',report:'Report',clip:'Create Clip',vod:'Recordings / VOD',clips:'Clips',quality:'Quality',auto:'Auto',profile:'Streamer profile',displayName:'Display name',bio:'Bio',avatar:'Profile photo',banner:'Banner',socialLinks:'Social media links',donationLink:'Donation link (Saweria/Trakteer/QRIS)',schedule:'Next live schedule',scheduleTitle:'Scheduled live title',moderation:'Chat moderation',moderators:'Moderators (usernames, comma separated)',bannedWords:'Banned words (comma separated)',slowMode:'Chat slow mode (seconds)',antiBot:'Automatic anti-bot (spam, links, repeated messages)',pending:'Pending approval',approve:'Approve',reject:'Reject',memberUntil:'Member until',donationAlert:'Donation alert',stats:'Statistics',views:'views',peak:'peak viewers'}
};
const t=(k)=>T[lang][k]||k;
function setLang(v){lang=v;localStorage.setItem('liveky-lang',v);document.documentElement.lang=v;applyLang();route();}
function applyLang(){const sel=document.getElementById('langSel');if(sel)sel.value=lang;document.getElementById('btnAuth').textContent=t('login');document.getElementById('btnOut').textContent=t('logout');}

let me = null, ws = null, hlsTimer = null;
const ICONS={user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',live:'<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="9"/>',dash:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',shield:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',doc:'<path d="M6 2h9l5 5v15H6zM14 2v6h6"/>',clip:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.5 20 19M8.5 16.5 20 5"/>',flag:'<path d="M5 21V4h11l-2 4 2 4H5"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M10.3 21a2 2 0 0 0 3.4 0"/>'};
const icon=(n)=>`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px">${ICONS[n]||''}</svg>`;
function modalPrompt(title,label='',value=''){
  return new Promise((resolve)=>{
    const back=document.createElement('div');back.className='modalBack';
    back.innerHTML=`<div class="modalCard"><h3>${esc(title)}</h3><p>${esc(label)}</p><input id="modalInput" value="${esc(value)}" style="width:100%"><p style="display:flex;gap:8px;justify-content:flex-end;margin-top:18px"><button class="btn-dark" id="modalCancel">Batal</button><button class="btn-green" id="modalOk">Oke</button></p></div>`;
    document.body.appendChild(back); const input=back.querySelector('#modalInput'); input.focus();
    const done=(v)=>{back.remove();resolve(v);};
    back.querySelector('#modalCancel').onclick=()=>done(null);
    back.querySelector('#modalOk').onclick=()=>done(input.value);
    input.onkeydown=(e)=>{if(e.key==='Enter')done(input.value); if(e.key==='Escape')done(null);};
    back.onclick=(e)=>{if(e.target===back)done(null);};
  });
}
async function openSearch(){
  const q = await modalPrompt('Telusuri','Cari streamer, judul, kategori...','');
  if (q === null) return;
  go('#/'); setTimeout(()=>home('',q.trim()),50);
}
function toast(msg){ const d=document.createElement('div');d.className='toast';d.textContent=msg;document.body.appendChild(d);setTimeout(()=>d.remove(),2600); }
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
  document.getElementById('who').innerHTML = me ? `<button class="btn-dark" onclick="profileMenu()" style="display:flex;align-items:center;gap:7px">${me.avatar ? `<img src="${esc(me.avatar)}" style="width:26px;height:26px;border-radius:50%;object-fit:cover">` : ''}${esc(me.displayName || me.username)}</button>` : '';
  document.getElementById('btnAuth').classList.toggle('hidden', !!me);
  document.getElementById('btnOut').classList.toggle('hidden', !me);
  document.getElementById('btnDash').classList.toggle('hidden', !me || me.role === 'viewer');
  document.getElementById('btnLive').classList.toggle('hidden', !me || me.role === 'viewer');
  document.getElementById('btnNotif').classList.toggle('hidden', !me);
  document.getElementById('btnAdmin').classList.toggle('hidden', !(me && me.isAdmin));
  document.getElementById('btnNotif').innerHTML = icon('bell') + (me && me.unread ? me.unread : '');
}
function profileMenu(){
  document.querySelector('.profileMenu')?.remove();
  if(!me){ go('#/login'); return; }
  const d=document.createElement('div'); d.className='profileMenu';
  d.innerHTML=`<div style="padding:8px"><b>${esc(me.displayName||me.username)}</b><br><span class="muted">@${esc(me.username)}</span></div>
  <button onclick="go('#/channel/${esc(me.username)}')">${icon('user')}Channel Saya</button>
  <button onclick="go('#/studio')">Stream Manager</button>
  <button onclick="go('#/dashboard')">${icon('dash')}Dashboard</button>
  <button onclick="go('#/settings')">${icon('gear')}Pengaturan</button>
  ${me.isAdmin?`<button onclick="go('#/admin')">${icon('shield')}Admin</button>`:''}
  <button onclick="go('#/rules')">${icon('doc')}Aturan</button>
  <button onclick="logout()">Keluar</button>`;
  document.body.appendChild(d);
  setTimeout(()=>document.addEventListener('click',function h(e){if(!d.contains(e.target)){d.remove();document.removeEventListener('click',h);}}),0);
}
async function resetRequest(){ const u=document.getElementById('username').value.trim(); await api('/api/auth/reset-request',{method:'POST',body:JSON.stringify({username:u})}); alert('Minta link reset ke admin / cek email jika SMTP aktif'); }
async function logout() { await api('/api/logout', { method: 'POST' }); await loadMe(); go('#/'); route(); }

async function adSlot(placement) {
  const d = await api('/api/ads?placement=' + placement).catch(()=>({ads:[]}));
  return d.ads.map((a)=>`<a href="${esc(a.linkUrl || '#')}" target="_blank" rel="noopener sponsored" style="display:block;margin:12px 0;text-decoration:none;color:var(--text)"><div class="card"><div class="body"><span class="tag">Sponsored</span><h3>${esc(a.title)}</h3>${a.imageUrl?`<img src="${esc(a.imageUrl)}" style="width:100%;max-height:220px;object-fit:cover;border-radius:8px">`:''}</div></div></a>`).join('');
}
async function home(cat = '', q = '', feed = 'populer') {
  const [{ channels }, { categories }, adsHtml] = await Promise.all([
    api('/api/channels?' + new URLSearchParams({ ...(cat ? {category: cat} : {}), ...(q ? {q} : {}) })),
    api('/api/categories'),
    adSlot('home'),
  ]);
  app.innerHTML = `
    ${!cat && !q && channels.length ? (()=>{const f=channels.find((c)=>c.live); if(!f) return `<section class="hero"><span class="tag">LIVEKY.STREAMING</span><h1>Live langsung dari HP atau PC.</h1><p>Belum ada yang live saat ini. Jadilah yang pertama live hari ini.</p><p><button class="btn-green" onclick="go('#/studio')">Mulai Live</button></p></section>`;return `<section class="featured" onclick="go('#/channel/${esc(f.username)}')">${f.thumbnail?`<img src="${esc(f.thumbnail)}">`:'<div style="aspect-ratio:16/9;background:linear-gradient(120deg,#052e16,#172554)"></div>'}${f.live?'<span class="badge">LIVE</span>':''}<div class="shade"><h2>${esc(f.title)}</h2><div class="muted">${esc(f.displayName)} · ${esc(f.category)}${f.live?` · ${f.viewers} penonton`:''}</div></div></section>`;})() : ''}
    <form onsubmit="event.preventDefault();home('${esc(cat)}',document.getElementById('searchBox').value)" style="margin-bottom:12px;display:none"><input id="searchBox" placeholder="${t('search')}" value="${esc(q)}"></form>
    ${channels.some((c)=>c.live) ? `<div class="storyRow">${channels.filter((c)=>c.live).map((c)=>`<div class="story" onclick="go('#/channel/${esc(c.username)}')">${c.avatar?`<img src="${esc(c.avatar)}">`:`<div class="ph">${esc(c.displayName[0].toUpperCase())}</div>`}<small>${esc(c.displayName)}</small></div>`).join('')}</div>` : ''}
    <div class="feedTabs">
      <button class="${feed==='populer'?'on':''}" onclick="home('${esc(cat)}','${esc(q)}','populer')">Populer</button>
      <button class="${feed==='baru'?'on':''}" onclick="home('${esc(cat)}','${esc(q)}','baru')">Baru Live</button>
      <button class="${feed==='mengikuti'?'on':''}" onclick="home('${esc(cat)}','${esc(q)}','mengikuti')">Mengikuti</button>
    </div>
    <div class="cats">
      <button class="${!cat ? 'on' : ''}" onclick="home('')">${t('all')}</button>
      ${categories.map((c) => `<button class="${cat === c ? 'on' : ''}" onclick="home('${esc(c)}')">${esc(c)}</button>`).join('')}
    </div>
    ${adsHtml}
    <h2>${cat ? esc(cat) : 'Live untukmu'} ${channels.some((c) => c.live) ? '— '+t('liveNow') : ''}</h2>
    <div class="grid">
      ${channels.filter((c)=>c.live && (feed!=='mengikuti' || c.following)).sort((a,b)=>feed==='baru' ? (b.startedAt||0)-(a.startedAt||0) : b.viewers-a.viewers).map((c) => `
        <div class="card" onclick="go('#/channel/${esc(c.username)}')">
          <div class="thumb">${c.thumbnail ? `<img src="${esc(c.thumbnail)}" style="width:100%;height:100%;object-fit:cover">` : esc(c.username[0].toUpperCase())}
            ${c.live ? '<span class="badge">LIVE</span>' : ''}${c.promoted ? '<span class="badge" style="left:auto;right:8px;background:var(--green);color:var(--green-d)">PROMOTED</span>' : ''}
            ${c.live ? `<span class="viewers">👁 ${c.viewers} ${t('viewers')}</span>` : ''}
          </div>
          <div class="body">
            <h3>${esc(c.title)}</h3>
            <div class="muted">${c.avatar ? `<img src="${esc(c.avatar)}" style="width:22px;height:22px;border-radius:50%;vertical-align:middle;object-fit:cover"> ` : ''}@${esc(c.username)} · ${c.followers} ${t('followers')}</div>
            <div class="tag">${esc(c.category)}</div>
          </div>
        </div>`).join('') || '<p class="muted">Belum ada yang live saat ini.</p>'}
    </div>`;
}

function authPage(mode) {
  app.innerHTML = `
    <div class="panel">
      <h2>${mode === 'register' ? t('register') : t('login')}</h2>
      <p class="muted">${mode === 'register' ? t('regSub') : t('loginSub')}</p>
      ${mode==='register' ? `<label>Daftar sebagai</label><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn-green" id="roleViewer" onclick="pickRole('viewer')">Penonton</button><button type="button" class="btn-dark" id="roleStreamer" onclick="pickRole('streamer')">Streamer</button></div><p class="muted" id="roleHint">Penonton: nonton, chat, follow, donasi. Tidak ada channel/dashboard.</p><input id="role" type="hidden" value="viewer">` : ''}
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
function pickRole(r){ document.getElementById('role').value=r;
  document.getElementById('roleViewer').className=r==='viewer'?'btn-green':'btn-dark'; document.getElementById('roleViewer').style.outline=r==='viewer'?'3px solid #4ade80':'';
  document.getElementById('roleStreamer').className=r==='streamer'?'btn-green':'btn-dark'; document.getElementById('roleStreamer').style.outline=r==='streamer'?'3px solid #4ade80':'';
  document.getElementById('roleHint').textContent=r==='viewer'?'Penonton: nonton, chat, follow, donasi. Tidak ada channel/dashboard.':'Streamer: punya channel, bisa live, dashboard, membership, donasi.';
}
async function changeUsername(){
  const username=document.getElementById('newUsername').value.trim().toLowerCase();
  try{ await api('/api/me/username',{method:'POST',body:JSON.stringify({username})}); await loadMe(); toast('Username berubah'); route(); }
  catch(e){ alert(e.message); }
}
async function becomeStreamer(){ await api('/api/me/become-streamer',{method:'POST'}); await loadMe(); toast('Sekarang kamu streamer'); go('#/studio'); route(); }
async function doAuth(mode) {
  try {
    await api('/api/' + mode, { method: 'POST', body: JSON.stringify({ username: document.getElementById('u').value, password: document.getElementById('p').value, role: document.getElementById('role')?.value }) });
    await loadMe(); go(mode === 'register' && me?.role === 'streamer' ? '#/dashboard' : '#/'); route();
  } catch (e) { document.getElementById('err').textContent = e.message; }
}

async function channelPage(name) {
  const c = await api('/api/channels/' + name).catch(() => null);
  if (!c) { app.innerHTML = '<p>'+t('channelNotFound')+'</p>'; return; }
  window.currentChannel = c;
  app.innerHTML = `
    <div class="watch">
      <div>
        ${c.banner ? `<img src="${esc(c.banner)}" style="width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin-bottom:10px">` : ''}
        <div style="position:relative"><video id="player" controls autoplay muted playsinline></video><div id="alertBox" class="hidden" style="position:absolute;inset:auto 12px 12px 12px;background:#000d;border:2px solid var(--green);border-radius:12px;padding:14px;text-align:center;font-weight:800"></div></div>
        <div class="row" style="margin-top:8px"><span class="muted">${t('quality')}</span><select id="qualitySel" style="width:auto" onchange="setQuality(this.value)"><option value="-1">${t('auto')}</option></select><span style="flex:1"></span>
        <button class="btn-dark" onclick="makeClip('${esc(c.username)}')">${icon('clip')}${t('clip')}</button>
        ${c.donationLink ? `<button class="btn-green" onclick="donate('${esc(c.username)}','${esc(c.donationLink)}')">💸 ${t('donate')}</button>` : ''}
        <button class="btn-dark" onclick="reportChannel('${esc(c.username)}')">${icon('flag')}${t('report')}</button></div>
        <h2 style="margin:12px 0 4px">${esc(c.title)}</h2>
        <div class="row">
          <span class="muted">${c.avatar ? `<img src="${esc(c.avatar)}" style="width:34px;height:34px;border-radius:50%;vertical-align:middle;object-fit:cover"> ` : ''}<b>${esc(c.displayName)}</b> @${esc(c.username)} · <span class="tag">${esc(c.category)}</span> · <span id="fcount">${c.followers}</span> ${t('followers')} · ${c.members || 0} ${t('members')} · <span id="vcount">${c.viewers}</span> ${t('viewers')}</span>
          <span style="flex:1"></span>
          <button class="btn-green" style="flex:1" id="followBtn" onclick="toggleFollow('${esc(c.username)}')">${c.following ? t('following') : t('follow')}</button>
          <button class="btn-dark" style="flex:1" id="memberBtn" onclick="toggleMember('${esc(c.username)}', ${c.memberPrice || 0}, '${esc(c.memberLink || '')}')">${c.isMember ? t('member') : c.memberPending ? t('pending') : t('joinMember')}${c.memberPrice ? ' Rp' + Number(c.memberPrice).toLocaleString('id-ID') : ''}</button>
        </div>
        <p class="muted" id="liveState">${c.live ? t('live') : t('offline')}</p>
        ${c.bio ? `<p>${esc(c.bio)}</p>` : ''}
        <div class="chipRow">${[['youtube','YouTube'],['x','X'],['tiktok','TikTok'],['facebook','Facebook'],['instagram','Instagram']].filter(([k])=>c.socials?.[k]).map(([k,n])=>`<a class="tag" href="${esc(c.socials[k])}" target="_blank" rel="noopener">${n}</a>`).join(' ')}
        ${[['saweria','Saweria'],['trakteer','Trakteer'],['bagibagi','BagiBagi'],['sociabuzz','Sociabuzz'],['qris','QRIS']].filter(([k])=>c.donationLinks?.[k]).map(([k,n])=>`<a class="tag" href="${esc(c.donationLinks[k])}" target="_blank" rel="noopener">Donasi ${n}</a>`).join(' ')}</div>
        ${c.raidTarget ? `<p class="muted">Raid/host: <a href="#/channel/${esc(c.raidTarget)}">@${esc(c.raidTarget)}</a></p>` : ''}
        <div id="pollBox"></div>
        ${(c.paymentMethods || []).length ? `<p class="muted">Pembayaran: ${c.paymentMethods.map((m)=>esc(m.type)).join(' · ')}</p>` : ''}
        ${c.nextLiveAt ? `<p class="muted">🗓️ ${esc(c.nextLiveTitle || 'Live')} · ${new Date(c.nextLiveAt).toLocaleString()}</p>` : ''}
        ${c.memberExpiresAt && c.isMember ? `<p class="muted">⭐ ${t('memberUntil')} ${new Date(c.memberExpiresAt).toLocaleDateString()}</p>` : ''}
        <div id="mediaBox"></div>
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
      hls = new HlsP2P({ liveSyncDurationCount: 2, maxBufferLength: 6, liveMaxLatencyDurationCount: 4 });
      hls.loadSource(c.hls); hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { video.play().catch(() => {}); const sel=document.getElementById('qualitySel'); if(sel){sel.innerHTML=`<option value="-1">${t('auto')}</option>`+hls.levels.map((l,i)=>`<option value="${i}">${l.height || l.name || (i+1)}p</option>`).join('');} window.livekyHls=hls; });
    } else { video.src = c.hls; video.play().catch(() => {}); }
  };
  if (c.live) tryPlay();
  hlsTimer = setInterval(async () => {
    const fresh = await api('/api/channels/' + name).catch(() => null);
    if (!fresh) return;
    document.getElementById('liveState').textContent = fresh.live ? t('live') : t('offline');
    if (fresh.live && !video.src) tryPlay();
  }, 8000);
  adSlot('channel').then((h)=>{const b=document.getElementById('mediaBox'); if(b&&h)b.insertAdjacentHTML('beforebegin',h);});
  loadPoll(name);
  loadMedia(name);
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?channel=${encodeURIComponent(name)}`);
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    const box = document.getElementById('msgs');
    if (!box) return;
    if (m.type === 'history') { box.innerHTML = m.messages.map(chatLine).join(''); box.scrollTop = box.scrollHeight; }
    if (m.type === 'chat') { box.insertAdjacentHTML('beforeend', chatLine(m)); box.scrollTop = box.scrollHeight; }
    if (m.type === 'error') alert(m.error === 'member-only' ? t('memberOnlyMsg') : m.error);
    if (m.type === 'donation') { const a=document.getElementById('alertBox'); a.textContent=`💸 ${m.from} ${t('donate')} Rp${Number(m.amount||0).toLocaleString('id-ID')} ${m.message||''}`; if(m.mediaUrl)a.innerHTML += `<div style="margin-top:8px"><img src="${esc(m.mediaUrl)}" style="max-width:100%;max-height:220px;filter:blur(18px);border-radius:10px"></div>`; a.classList.remove('hidden'); setTimeout(()=>a.classList.add('hidden'),5000); box.insertAdjacentHTML('beforeend',`<div><span class="from">💸 ${esc(m.from)}:</span> Rp${Number(m.amount||0).toLocaleString('id-ID')} ${esc(m.message||'')}</div>`); }
    if (m.type === 'viewers') document.getElementById('vcount').textContent = m.viewers;
    if (m.type === 'live') document.getElementById('liveState').textContent = m.live ? t('live') : t('offline');
  };
}
const chatLine = (m) => m.from === 'system' ? `<div class="muted">${esc(m.text)}</div>` : m.sticker ? `<div><span class="from">${m.member ? '⭐' : ''}${esc(m.from)}:</span> <span style="font-size:44px">${esc(m.text)}</span></div>` : `<div><span class="from">${m.member ? '⭐' : ''}${esc(m.from)}:</span> ${esc(m.text)}</div>`;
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

const PAY_TYPES = ['DANA','ShopeePay','GoPay','OVO','Bank','QRIS','Saweria','Trakteer','Lainnya'];
function paymentMethodsText(methods) { return (methods || []).map((m)=>[m.type,m.number,m.name,m.link].join(' | ')).join('\n'); }
function parsePaymentMethods(text) { return String(text || '').split('\n').map((line)=>{const [type,number,name,link]=line.split('|').map((x)=>(x||'').trim()); return {type:PAY_TYPES.includes(type)?type:'Lainnya',number,name,link};}).filter((m)=>m.number||m.link); }
let qrisData = '';
function readQris(input) { const f=input.files[0]; if(!f)return; const img=new Image(); img.onload=()=>{const c=document.createElement('canvas'); const sc=Math.min(1,900/img.width); c.width=img.width*sc;c.height=img.height*sc;c.getContext('2d').drawImage(img,0,0,c.width,c.height); qrisData=c.toDataURL('image/jpeg',.88);}; img.src=URL.createObjectURL(f); }
function showPaymentMethods(title, methods, link, qrisImage) {
  if (qrisImage) {
    const d=document.createElement('div');
    d.style.cssText='position:fixed;inset:0;background:#000c;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    d.innerHTML=`<div style="background:var(--card);border-radius:14px;padding:16px;max-width:420px;max-height:92vh;overflow:auto;text-align:center"><h3>${esc(title)}</h3><img src="${esc(qrisImage)}" style="width:100%;border-radius:10px"><p>${(methods||[]).map((m)=>esc(m.type)+': '+esc(m.number||'')+' '+esc(m.name||'')).join('<br>')}</p><button class="btn-green" onclick="this.closest('div').parentElement.remove()">Tutup</button></div>`;
    document.body.appendChild(d); return;
  }
  const lines = (methods || []).map((m)=>`${m.type}: ${m.number || ''} ${m.name ? '('+m.name+')' : ''} ${m.link || ''}`).join('\n');
  alert(title + '\n\n' + (lines || link || 'Metode pembayaran belum dipasang.'));
}
function setQuality(v) { if (window.livekyHls) window.livekyHls.currentLevel = +v; }
async function loadPoll(name){ const d=await api('/api/channels/'+encodeURIComponent(name)+'/poll').catch(()=>({poll:null})); const b=document.getElementById('pollBox'); if(!b||!d.poll)return; const counts=d.poll.options.map((_,i)=>Object.values(d.poll.votes||{}).filter((v)=>v===i).length); b.innerHTML='<div class="card"><div class="body"><h3>'+esc(d.poll.question)+'</h3>'+d.poll.options.map((o,i)=>`<p><button class="btn-dark" onclick="votePoll('${d.poll.id}',${i},'${esc(name)}')">${esc(o)} · ${counts[i]}</button></p>`).join('')+'</div></div>'; }
async function votePoll(id,option,name){ await api('/api/polls/'+id+'/vote',{method:'POST',body:JSON.stringify({option})}); loadPoll(name); }
async function loadMedia(name) {
  const box = document.getElementById('mediaBox'); if (!box) return;
  const d = await api('/api/channels/' + name + '/media').catch(() => ({vods:[],clips:[]}));
  box.innerHTML = (d.vods.length ? `<h3>${t('vod')}</h3>` + d.vods.map((v)=>`<div class="card" style="margin-bottom:10px"><video controls preload="metadata" src="/media/vod-${esc(v.id)}.mp4"></video><div class="body"><h3>${esc(v.title)}</h3><div class="muted">${new Date(v.startedAt).toLocaleString()}</div><button class="btn-dark" onclick="clipVod('${esc(v.id)}')">${t('clip')}</button> ${me && (me.username===name || me.isAdmin) ? `<button class="btn-dark" style="background:#7f1d1d" onclick="deleteMedia('vod','${esc(v.id)}','${esc(name)}')">Hapus Rekaman</button>` : ''}</div></div>`).join('') : '')
    + (d.clips.length ? `<h3>${t('clips')}</h3>` + d.clips.map((v)=>`<div class="card" style="margin-bottom:10px"><video controls preload="metadata" src="/media/clip-${esc(v.id)}.mp4"></video><div class="body"><h3>${esc(v.title)}</h3><div class="muted">@${esc(v.by)} · ${new Date(v.at).toLocaleString()}</div>${me && (me.username===name || me.username===v.by || me.isAdmin) ? `<button class="btn-dark" style="background:#7f1d1d" onclick="deleteMedia('clip','${esc(v.id)}','${esc(name)}')">Hapus Klip</button>` : ''}</div></div>`).join('') : '');
}
async function deleteMedia(kind,id,name){
  const ok = await modalPrompt(kind==='vod'?'Hapus Rekaman':'Hapus Klip','Ketik HAPUS untuk menghapus permanen','');
  if (ok !== 'HAPUS') return;
  await api(`/api/media/${kind}/${id}`,{method:'DELETE'}); toast('Terhapus'); loadMedia(name);
}
async function makeClip(name) {
  if (!me) return go('#/login');
  const title = await modalPrompt(t('clip') + ' (30s)', 'Judul klip', ''); if (title === null) return;
  try { await api(`/api/channels/${name}/clip`, {method:'POST', body:JSON.stringify({title, duration:30})}); toast(t('saved')); loadPoll(name);
  loadMedia(name); }
  catch(e){ alert(e.message); }
}
async function clipVod(id) {
  if (!me) return go('#/login');
  const start = await modalPrompt('Buat Klip', 'Detik mulai', '0'); if (start === null) return;
  const title = await modalPrompt(t('clip'), 'Judul klip', ''); if (title === null) return;
  try { await api('/api/media/clip', {method:'POST', body:JSON.stringify({vodId:id,start:+start,duration:30,title})}); toast(t('saved')); route(); }
  catch(e){ alert(e.message); }
}
async function donate(name, link) {
  if (!me) return go('#/login');
  showPaymentMethods(t('donate'), window.currentChannel?.paymentMethods, link, window.currentChannel?.qrisImage); if (link) window.open(link, '_blank');
  const amount = await modalPrompt(t('donate'), 'Jumlah Rp', '10000'); if (!amount) return;
  const message = await modalPrompt('Donasi', 'Pesan', '') || '';
  const mediaUrl = await modalPrompt('Donasi', 'Link gambar/video opsional, tampil blur maks 5 detik', '') || '';
  try { await api(`/api/channels/${name}/donate`, {method:'POST', body:JSON.stringify({amount:+amount,message,mediaUrl})}); toast(t('pending')); }
  catch(e){ alert(e.message); }
}
async function reportChannel(name) {
  if (!me) return go('#/login');
  const reason = await modalPrompt(t('report'), 'Alasan laporan', ''); if (!reason) return;
  try { await api(`/api/channels/${name}/report`, {method:'POST', body:JSON.stringify({reason})}); toast(t('saved')); }
  catch(e){ alert(e.message); }
}
async function notificationsPage() {
  if (!me) return go('#/login');
  const {notifications} = await api('/api/notifications');
  app.innerHTML = `<div class="panel" style="max-width:700px"><h2>🔔 ${t('notifications')}</h2>
    <button class="btn-dark" onclick="enableBrowserNotif()">Browser notification</button>
    ${notifications.map((n)=>`<p style="${n.read?'opacity:.65':'font-weight:700'}"><a href="#/channel/${esc(n.channel)}" style="color:var(--green)">${esc(n.text)}</a><br><span class="muted">${new Date(n.at).toLocaleString()}</span></p>`).join('') || '<p class="muted">-</p>'}</div>`;
  await api('/api/notifications/read', {method:'POST'}); me.unread = 0; loadMe();
}
async function enableBrowserNotif() { if ('Notification' in window) await Notification.requestPermission(); }
function rulesPage() {
  app.innerHTML = `<div class="panel" style="max-width:760px"><h2>${t('rules')} Liveky.streaming</h2>
  <h3>Terms / Syarat</h3><p>Pengguna bertanggung jawab atas siaran, chat, membership, dan donasi channel masing-masing. Dilarang konten ilegal, penipuan, pelecehan, spam, dan membagikan data pribadi orang lain. Platform dapat menangguhkan channel yang melanggar. Bot, penonton palsu, follow palsu, spam chat, dan manipulasi membership/donasi dilarang; sistem anti-bot dapat memblokir pesan, memberi timeout, dan admin dapat menangguhkan akun/channel. Gambar/video donasi yang berisiko ketelanjangan tidak ditampilkan jelas: wajib persetujuan streamer, tampil blur, dan maksimal 5 detik. Login gagal 3 kali dikunci 1 jam.</p>
  <h3>Privacy / Privasi</h3><p>Data akun, follow, membership, notifikasi, laporan, dan donasi disimpan untuk menjalankan layanan. Password disimpan dalam bentuk hash. Login sosial hanya menerima identitas dasar dari penyedia.</p>
  <h3>Copyright / Hak cipta</h3><p>Streamer hanya boleh menyiarkan konten yang dimiliki atau berizin. Pemilik hak dapat melaporkan channel melalui tombol Laporkan; konten/channel pelanggar dapat ditangguhkan.</p>
  <h3>Membership & Donation</h3><p>Harga membership diatur streamer Rp10.000–Rp1.000.000/bulan. Pembayaran melalui link streamer dan diverifikasi manual oleh streamer sebelum aktif 30 hari.</p></div>`;
}
async function adminPage() {
  const d = await api('/api/admin').catch((e)=>{app.innerHTML='<p>'+esc(e.message)+'</p>';return null;});
  if (!d) return;
  app.innerHTML = `<div style="max-width:900px;margin:auto"><h2>${t('admin')}</h2>
  <p>${d.stats.users} users · ${d.stats.live} live · ${d.stats.reports} reports · ${d.stats.members} memberships · ${d.stats.donations} donations</p>
  <h3>Penghasilan Pemilik</h3><p>Iklan Rp${Number(d.revenue?.ads||0).toLocaleString('id-ID')} · Promosi Rp${Number(d.revenue?.promotions||0).toLocaleString('id-ID')} · Total Rp${Number((d.revenue?.ads||0)+(d.revenue?.promotions||0)).toLocaleString('id-ID')}</p>
  <h3>Iklan</h3>
  <label>Judul iklan</label><input id="adTitle"><label>URL gambar</label><input id="adImage"><label>URL tujuan</label><input id="adLink">
  <label>Penempatan</label><select id="adPlacement"><option value="home">Beranda</option><option value="channel">Halaman channel</option></select>
  <label>Harga dibayar (Rp)</label><input id="adPrice" type="number" value="100000"><label>Durasi hari</label><input id="adDays" type="number" value="30">
  <p><button class="btn-green" onclick="createAd()">Pasang Iklan</button></p>
  ${(d.ads||[]).map((a)=>`<div class="row"><span>${esc(a.title)} · ${esc(a.placement)} · Rp${Number(a.price||0).toLocaleString('id-ID')} · ${a.active?'aktif':'nonaktif'} · s/d ${new Date(a.endsAt).toLocaleDateString()}</span><span style="flex:1"></span><button class="btn-dark" onclick="adAction('${esc(a.id)}','toggle')">${a.active?'Matikan':'Aktifkan'}</button><button class="btn-dark" onclick="adAction('${esc(a.id)}','delete')">Hapus</button></div>`).join('')}
  <h3>Promosi Channel</h3>
  <label>Metode pembayaran ke pemilik (satu baris satu metode)</label>
  <textarea id="ownerPaymentMethods" rows="6" style="width:100%;background:#0f1418;color:var(--text);border:1px solid var(--line);border-radius:8px;padding:10px" placeholder="DANA | 08xxxxxxxxxx | Nama&#10;ShopeePay | 08xxxxxxxxxx | Nama&#10;GoPay | 08xxxxxxxxxx | Nama&#10;Bank BCA | 1234567890 | Nama&#10;QRIS | | Nama | https://link-qris">${esc(paymentMethodsText(d.settings?.paymentMethods))}</textarea>
  <label>Gambar QRIS pemilik</label><input type="file" accept="image/*" onchange="readQris(this)">
  <label>Link pembayaran promosi ke pemilik</label><input id="promoPayLink" value="${esc(d.settings?.promotionPaymentLink || '')}" placeholder="https://saweria.co/...">
  <p><button class="btn-dark" onclick="saveAdminSettings()">Simpan Link Pembayaran</button></p>
  ${(d.promotions||[]).map((x)=>`<div class="row"><span>@${esc(x.channel)} · ${x.days} hari · Rp${Number(x.price).toLocaleString('id-ID')} · ${esc(x.status)}</span><span style="flex:1"></span>${x.status==='pending'?`<button class="btn-green" onclick="promoAction('${esc(x.id)}','approve')">Setujui</button><button class="btn-dark" onclick="promoAction('${esc(x.id)}','reject')">Tolak</button>`:''}</div>`).join('') || '<p class="muted">-</p>'}
  <h3>Sistem</h3><p class="muted">CDN ${d.config?.cdn?'aktif':'belum'} · Payment webhook ${d.config?.paymentWebhook?'aktif':'belum'} · AI moderation ${d.config?.aiModeration?'aktif':'belum'} · Domain ${esc(d.config?.publicUrl||'belum')}</p>
  <label>Potongan platform %</label><input id="platformFeePct" type="number" value="${esc(d.settings?.platformFeePct ?? 10)}">
  <p><button class="btn-dark" onclick="makeBackup()">Backup Database</button> <a class="btn-dark" href="/api/admin/backup/download">Download Backup</a></p>
  <h3>Ledger Payment Gateway</h3>${(d.ledger||[]).map((x)=>`<p class="muted">${esc(x.type)} @${esc(x.channel)} Rp${Number(x.amount).toLocaleString('id-ID')} fee Rp${Number(x.fee).toLocaleString('id-ID')} net Rp${Number(x.net).toLocaleString('id-ID')}</p>`).join('') || '<p class="muted">-</p>'}
  <h3>Pencairan Streamer</h3>
  <label>Username streamer</label><input id="creditUser"><label>Tambah saldo platform (Rp)</label><input id="creditAmount" type="number">
  <p><button class="btn-dark" onclick="creditStreamer()">Tambah Saldo</button></p>
  ${(d.payouts||[]).map((x)=>`<div class="row"><span>@${esc(x.channel)} · Rp${Number(x.amount).toLocaleString('id-ID')} · ${esc(x.method?.type||'')} ${esc(x.method?.number||'')} ${esc(x.method?.name||'')} · ${esc(x.status)}</span><span style="flex:1"></span>${x.status==='pending'?`<button class="btn-green" onclick="payoutAction('${esc(x.id)}','paid')">Sudah Ditransfer</button><button class="btn-dark" onclick="payoutAction('${esc(x.id)}','reject')">Tolak</button>`:''}</div>`).join('') || '<p class="muted">-</p>'}
  <h3>Users</h3>${d.users.map((u)=>`<div class="row" style="border-bottom:1px solid var(--line);padding:8px 0"><span>@${esc(u.username)} ${u.live?'🔴':''} ${u.suspended?'⛔':''} · ${u.followers} ${t('followers')} · ${u.views} ${t('views')}</span><span style="flex:1"></span><button class="btn-dark" onclick="adminSuspend('${esc(u.username)}')">${u.suspended?'Unsuspend':'Suspend'}</button></div>`).join('')}
  <h3>Reports</h3>${d.reports.map((r)=>`<div class="row" style="border-bottom:1px solid var(--line);padding:8px 0"><span>@${esc(r.channel)} by @${esc(r.by)}: ${esc(r.reason)} (${esc(r.status)})</span><span style="flex:1"></span>${r.status==='open'?`<button class="btn-dark" onclick="adminResolve('${esc(r.id)}')">Resolve</button>`:''}</div>`).join('') || '<p class="muted">-</p>'}</div>`;
}
async function createAd(){ await api('/api/admin/ads',{method:'POST',body:JSON.stringify({title:document.getElementById('adTitle').value,imageUrl:document.getElementById('adImage').value,linkUrl:document.getElementById('adLink').value,placement:document.getElementById('adPlacement').value,price:+document.getElementById('adPrice').value,days:+document.getElementById('adDays').value})}); adminPage(); }
async function adAction(id,action){ await api(`/api/admin/ads/${id}/${action}`,{method:'POST'}); adminPage(); }
async function saveAdminSettings(){ await api('/api/admin/settings',{method:'PUT',body:JSON.stringify({promotionPaymentLink:document.getElementById('promoPayLink').value,paymentMethods:parsePaymentMethods(document.getElementById('ownerPaymentMethods').value),qrisData,platformFeePct:+document.getElementById('platformFeePct').value})}); toast(t('saved')); }
async function promoAction(id,action){ await api(`/api/admin/promotions/${id}/${action}`,{method:'POST'}); adminPage(); }
async function makeBackup(){ const d=await api('/api/admin/backup',{method:'POST'}); alert('Backup '+d.file); }
async function creditStreamer(){ await api('/api/admin/credit',{method:'POST',body:JSON.stringify({username:document.getElementById('creditUser').value,amount:+document.getElementById('creditAmount').value})}); adminPage(); }
async function payoutAction(id,action){ await api(`/api/admin/payouts/${id}/${action}`,{method:'POST'}); adminPage(); }
async function adminSuspend(name){ await api(`/api/admin/users/${name}/suspend`,{method:'POST'}); adminPage(); }
async function adminResolve(id){ await api(`/api/admin/reports/${id}/resolve`,{method:'POST'}); adminPage(); }
async function toggleMember(name, price, link) {
  if (!me) return go('#/login');
  const btn = document.getElementById('memberBtn');
  const joining = !btn.textContent.includes('✓');
  if (joining && price > 0) { showPaymentMethods('Pembayaran Membership Rp' + Number(price).toLocaleString('id-ID'), window.currentChannel?.paymentMethods, link, window.currentChannel?.qrisImage); if (link) window.open(link, '_blank'); }
  try {
    const c = await api(`/api/channels/${name}/membership`, { method: 'POST' });
    btn.textContent = c.isMember ? t('member') : c.memberPending ? t('pending') : t('joinMember') + (c.memberPrice ? ' Rp' + Number(c.memberPrice).toLocaleString('id-ID') : '');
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

let avatarData = '', bannerData = '';
function readImage(input, kind) { const f=input.files[0]; if(!f)return; const img=new Image(); img.onload=()=>{const c=document.createElement('canvas'); const max=kind==='avatar'?512:1280; const sc=Math.min(1,max/img.width); c.width=img.width*sc;c.height=img.height*sc;c.getContext('2d').drawImage(img,0,0,c.width,c.height); const d=c.toDataURL('image/jpeg',.82); if(kind==='avatar')avatarData=d;else bannerData=d; const pv=document.getElementById(kind+'Preview'); if(pv){pv.src=d;pv.style.display='block';} toast('Foto lagi disimpan...');
    api('/api/me/channel',{method:'PUT',body:JSON.stringify(kind==='avatar'?{avatarData:d}:{bannerData:d})})
      .then(async()=>{ await loadMe(); toast(kind==='avatar'?'Foto profil tersimpan':'Banner tersimpan'); })
      .catch((e)=>alert(e.message));}; img.src=URL.createObjectURL(f); }
function dashTab(name){
  document.querySelectorAll('.dashTabs button').forEach((b)=>b.classList.toggle('on',b.dataset.tab===name));
  const map={ringkasan:['Analytics','Statistik','Pending','Menunggu'],pendapatan:['Promosi','Pencairan','Alert'],profil:['Profil streamer','Link Sosial Media','Link Donasi','Keamanan'],moderasi:['Moderasi','Polling']};
  const keys=map[name]||[];
  document.querySelectorAll('.panel h3').forEach((h)=>{
    let show=name==='semua'||keys.some((k)=>h.textContent.includes(k));
    let el=h; el.style.display=show?'':'none';
    el=el.nextElementSibling;
    while(el&&el.tagName!=='H3'){ el.style.display=show?'':'none'; el=el.nextElementSibling; }
  });
}
async function dashboard() {
  if (!me) return go('#/login');
  if (me.role === 'viewer') { app.innerHTML = `<div class="panel"><h2>Kamu penonton</h2><p class="muted">Akun penonton tidak punya dashboard. Kalau ingin live, upgrade jadi streamer dulu.</p><button class="btn-green" onclick="becomeStreamer()">Jadi Streamer</button></div>`; return; }
  const [{ categories }, manage, promo, payout] = await Promise.all([api('/api/categories'), api('/api/me/manage').catch(()=>({pendingMembers:[],pendingDonations:[],members:[],donations:[]})), api('/api/me/promotion').catch(()=>({promotions:[],paymentLink:''})), api('/api/me/payout').catch(()=>({balance:0,payouts:[]}))]);
  app.innerHTML = `
    <div class="panel">
      <h2>Dashboard @${esc(me.username)}</h2>
      <div class="dashTabs">
        <button data-tab="ringkasan" class="on" onclick="dashTab('ringkasan')">Ringkasan</button>
        <button data-tab="pendapatan" onclick="dashTab('pendapatan')">Duit</button>
        <button data-tab="profil" onclick="dashTab('profil')">Profil</button>
        <button data-tab="moderasi" onclick="dashTab('moderasi')">Moderasi</button>
      </div>
      <p><button class="btn-green" onclick="saveChannel()">Simpan Perubahan</button> <button class="btn-dark" onclick="go('#/studio')">Stream Manager</button></p>
      <div class="statGrid">
        <div class="statCard"><small>Penonton</small><b>${me.viewers || 0}</b><small>${me.live ? 'Sedang live' : 'Offline'}</small></div>
        <div class="statCard"><small>Pengikut</small><b>${me.followers || 0}</b><small>@${esc(me.username)}</small></div>
        <div class="statCard"><small>Member</small><b>${me.members || 0}</b><small>Member aktif</small></div>
        <div class="statCard"><small>Saldo</small><b>Rp${Number(payout.balance || 0).toLocaleString('id-ID')}</b><small>Saldo platform</small></div>
      </div>
      <div class="chartCard"><b>Statistik Penonton</b><span class="muted" style="float:right">7 Hari</span>
      <svg viewBox="0 0 320 110" style="width:100%;height:110px;margin-top:10px"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22c55e" stop-opacity=".45"/><stop offset="1" stop-color="#22c55e" stop-opacity="0"/></linearGradient></defs><path d="M0,82 C35,70 55,88 82,62 C110,36 132,74 160,58 C188,42 205,66 232,44 C260,22 285,38 320,14 L320,110 L0,110 Z" fill="url(#g)"/><path d="M0,82 C35,70 55,88 82,62 C110,36 132,74 160,58 C188,42 205,66 232,44 C260,22 285,38 320,14" fill="none" stroke="#22c55e" stroke-width="3"/></svg>
      <div class="muted" style="display:flex;justify-content:space-between"><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span></div></div>
      <div class="menuList">
        <button onclick="dashTab('ringkasan')"><span>Analitik Lengkap</span><span>›</span></button>
        <button onclick="go('#/studio')"><span>Kelola Stream</span><span>›</span></button>
        <button onclick="dashTab('pendapatan')"><span>Duit & Donasi</span><span>›</span></button>
        <button onclick="dashTab('moderasi')"><span>Pengaturan Moderasi</span><span>›</span></button>
        <button onclick="dashTab('profil')"><span>Pengaturan Akun</span><span>›</span></button>
      </div>
      <h3>${t('profile')}</h3>
      <label>Username</label><div class="row"><input id="newUsername" value="${esc(me.username)}" style="flex:1"><button class="btn-dark" onclick="changeUsername()">Ubah Username</button></div>
      <p class="muted">Username untuk link channel: liveky.streaming/@username</p>
      <label>${t('displayName')}</label><input id="displayName" value="${esc(me.displayName || '')}">
      <label>${t('bio')}</label><textarea id="bio" rows="3" style="width:100%;background:#0f1418;color:var(--text);border:1px solid var(--line);border-radius:8px;padding:10px">${esc(me.bio || '')}</textarea>
      <label>${t('avatar')}</label>
      ${me.avatar ? `<img id="avatarPreview" src="${esc(me.avatar)}" style="width:84px;height:84px;border-radius:50%;object-fit:cover;display:block;margin:6px 0">` : `<img id="avatarPreview" style="width:84px;height:84px;border-radius:50%;object-fit:cover;display:none;margin:6px 0">`}
      <input id="avatarFile" type="file" accept="image/*" onchange="readImage(this,'avatar')">
      <label>${t('banner')}</label>
      ${me.banner ? `<img id="bannerPreview" src="${esc(me.banner)}" style="width:100%;max-height:160px;border-radius:14px;object-fit:cover;display:block;margin:6px 0">` : `<img id="bannerPreview" style="width:100%;max-height:160px;border-radius:14px;object-fit:cover;display:none;margin:6px 0">`}
      <input id="bannerFile" type="file" accept="image/*" onchange="readImage(this,'banner')">
      <h3>Link Sosial Media</h3>
      <label>YouTube</label><input id="socialYoutube" value="${esc(me.socials?.youtube || '')}" placeholder="https://youtube.com/@...">
      <label>X / Twitter</label><input id="socialX" value="${esc(me.socials?.x || '')}" placeholder="https://x.com/...">
      <label>TikTok</label><input id="socialTiktok" value="${esc(me.socials?.tiktok || '')}" placeholder="https://tiktok.com/@...">
      <label>Facebook</label><input id="socialFacebook" value="${esc(me.socials?.facebook || '')}" placeholder="https://facebook.com/...">
      <label>Instagram</label><input id="socialInstagram" value="${esc(me.socials?.instagram || '')}" placeholder="https://instagram.com/...">
      <input id="socialLinks" type="hidden" value="${esc(me.socialLinks || '')}">
      <label>Metode pembayaran membership/donasi (satu baris satu metode)</label>
      <textarea id="paymentMethods" rows="5" style="width:100%;background:#0f1418;color:var(--text);border:1px solid var(--line);border-radius:8px;padding:10px" placeholder="DANA | 08xxxxxxxxxx | Nama&#10;ShopeePay | 08xxxxxxxxxx | Nama&#10;GoPay | 08xxxxxxxxxx | Nama&#10;Bank BCA | 1234567890 | Nama&#10;QRIS | | Nama | https://link-qris">${esc(paymentMethodsText(me.paymentMethods))}</textarea>
      <p class="muted">Pilihan: DANA, ShopeePay, GoPay, OVO, Bank, QRIS, Saweria, Trakteer. Nomor yang ditulis akan tampil ke pembayar.</p>
      <label>Gambar QRIS</label><input type="file" accept="image/*" onchange="readQris(this)">
      <h3>Link Donasi</h3>
      <label>Saweria</label><input id="donateSaweria" value="${esc(me.donationLinks?.saweria || '')}" placeholder="https://saweria.co/...">
      <label>Trakteer</label><input id="donateTrakteer" value="${esc(me.donationLinks?.trakteer || '')}" placeholder="https://trakteer.id/...">
      <label>BagiBagi</label><input id="donateBagibagi" value="${esc(me.donationLinks?.bagibagi || '')}" placeholder="https://bagibagi.co/...">
      <label>Sociabuzz</label><input id="donateSociabuzz" value="${esc(me.donationLinks?.sociabuzz || '')}" placeholder="https://sociabuzz.com/...">
      <label>QRIS / Link Lainnya</label><input id="donateQris" value="${esc(me.donationLinks?.qris || '')}" placeholder="https://...">
      <input id="donationLink" type="hidden" value="${esc(me.donationLink || '')}">
      <p style="margin-top:16px"><button class="btn-green" onclick="saveChannel()">Simpan Profil</button></p>
      <label>${t('schedule')}</label><input id="nextLiveAt" type="datetime-local" value="${esc((me.nextLiveAt || '').slice(0,16))}">
      <label>${t('scheduleTitle')}</label><input id="nextLiveTitle" value="${esc(me.nextLiveTitle || '')}">
      <h3>${t('moderation')}</h3>
      <label>${t('moderators')}</label><input id="moderators" value="${esc((me.moderators || []).join(', '))}">
      <label>${t('bannedWords')}</label><input id="bannedWords" value="${esc(me.bannedWords || '')}">
      <label><input type="checkbox" id="antiBot" style="width:auto" ${me.antiBot !== false ? 'checked' : ''}> ${t('antiBot')}</label>
      <label>${t('slowMode')}</label><input id="slowMode" type="number" min="0" max="120" value="${me.slowMode || 0}">
      <p class="muted">Chat commands: /ban user · /unban user · /timeout user 10 · /slow 5 · /mod user · /unmod user · /clear</p>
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
      <h3>Promosi Channel Berbayar</h3>
      <p class="muted">${me.promotedUntil && me.promotedUntil > Date.now() ? 'Promoted sampai ' + new Date(me.promotedUntil).toLocaleString() : 'Channel tampil di urutan atas beranda + label PROMOTED.'}</p>
      <select id="promoDays"><option value="1">1 hari · Rp10.000</option><option value="3">3 hari · Rp25.000</option><option value="7" selected>7 hari · Rp50.000</option><option value="30">30 hari · Rp150.000</option></select>
      <p><button class="btn-green" onclick="requestPromotion()">Minta Promosi</button> ${promo.paymentLink?`<button class="btn-dark" onclick="window.open('${esc(promo.paymentLink)}','_blank')">Bayar Promosi</button>`:''}</p>
      ${promo.promotions.map((x)=>`<p class="muted">${x.days} hari · Rp${Number(x.price).toLocaleString('id-ID')} · ${esc(x.status)}</p>`).join('')}
      <h3>Keamanan & Fitur Streamer</h3>
      <label>Email</label><input id="email" value="${esc(me.email || '')}"><p class="muted">Email verified: ${me.emailVerified ? 'ya' : 'belum'}</p>
      <p><button class="btn-dark" onclick="setup2fa()">Aktifkan 2FA</button></p><p id="twofaBox" class="muted"></p>
      <label>Emote khusus (pisah koma)</label><input id="customEmotes" value="${esc((me.customEmotes||[]).join(', '))}" placeholder="GG, POG, GAS">
      <label>Membership bertingkat (Nama | Harga per baris)</label><textarea id="membershipTiers" rows="3" style="width:100%;background:#0f1418;color:var(--text);border:1px solid var(--line);border-radius:8px;padding:10px">${esc((me.membershipTiers||[]).map((x)=>x.name+' | '+x.price).join('\n'))}</textarea>
      <label>Raid/host ke channel</label><input id="raidTarget" value="${esc(me.raidTarget || '')}" placeholder="username tujuan">
      <h3>Polling / Prediksi</h3><label>Pertanyaan</label><input id="pollQuestion"><label>Pilihan (pisah koma)</label><input id="pollOptions" placeholder="Menang, Kalah">
      <p><button class="btn-dark" onclick="createPoll()">Mulai Polling</button></p>
      <h3>Analytics</h3><p class="muted">Views ${me.views||0} · Peak ${me.peakViewers||0} · Live total ${Math.round((me.totalLiveSec||0)/60)} menit · Followers ${me.followers||0} · Members ${manage.members.length} · Donasi disetujui Rp${manage.donations.filter((d)=>d.status==='approved').reduce((n,d)=>n+(d.amount||0),0).toLocaleString('id-ID')}</p>
      <h3>Tarik Saldo</h3>
      <p>Saldo platform: <b>Rp${Number(payout.balance||0).toLocaleString('id-ID')}</b></p>
      <p class="muted">Hanya jika ada saldo di platform. Donasi yang masuk langsung ke DANA/QRIS kamu tidak perlu ditarik dari sini.</p>
      <label>Jumlah pencairan (min Rp50.000)</label><input id="payoutAmount" type="number" value="50000">
      <p><button class="btn-green" onclick="requestPayout()">Minta Pencairan</button></p>
      ${payout.payouts.map((x)=>`<p class="muted">Rp${Number(x.amount).toLocaleString('id-ID')} · ${esc(x.method?.type||'')} ${esc(x.method?.number||'')} · ${esc(x.status)}</p>`).join('')}
      <h3>${t('stats')}</h3><p class="muted">${me.views || 0} ${t('views')} · ${me.peakViewers || 0} ${t('peak')} · ${Math.round((me.totalLiveSec || 0)/60)} min live · ${me.followers} ${t('followers')} · ${me.members || 0} ${t('members')}</p>
      <h3>${t('pending')} Membership</h3>${manage.pendingMembers.map((m)=>`<div class="row"><span>@${esc(m.user)} · Rp${Number(m.price||0).toLocaleString('id-ID')}</span><button class="btn-green" onclick="manageAction('memberships','${esc(m.user)}','approve')">${t('approve')}</button><button class="btn-dark" onclick="manageAction('memberships','${esc(m.user)}','reject')">${t('reject')}</button></div>`).join('') || '<p class="muted">-</p>'}
      <h3>${t('pending')} ${t('donate')}</h3>${manage.pendingDonations.map((d)=>`<div class="row"><span>@${esc(d.from)} · Rp${Number(d.amount||0).toLocaleString('id-ID')} ${esc(d.message||'')}${d.mediaUrl?`<br><img src="${esc(d.mediaUrl)}" style="max-width:220px;max-height:140px;filter:blur(18px);border-radius:8px">`:''}</span><button class="btn-green" onclick="manageAction('donations','${esc(d.id)}','approve')">${t('approve')}</button><button class="btn-dark" onclick="manageAction('donations','${esc(d.id)}','reject')">${t('reject')}</button></div>`).join('') || '<p class="muted">-</p>'}
      <h3>Alert Donasi</h3><p class="muted">Notifikasi donasi otomatis tampil di channel. Pengaturan teknis hanya untuk OBS, abaikan jika tidak memakai OBS.</p><details><summary class="muted">Pengaturan OBS</summary><p class="muted">POST /api/alerts/${esc(me.username)}<br>Header x-alert-token: <code>${esc(manage.alertToken || '')}</code></p></details>
      <p style="margin-top:18px"><button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">${t('viewChannel')}</button></p>
    </div>`;
}
async function setup2fa(){ const d=await api('/api/me/2fa/setup',{method:'POST'}); document.getElementById('twofaBox').textContent='Secret 2FA: '+d.secret+' | '+d.otpauth; }
async function createPoll(){ await api('/api/channels/'+encodeURIComponent(me.username)+'/poll',{method:'POST',body:JSON.stringify({question:document.getElementById('pollQuestion').value,options:document.getElementById('pollOptions').value.split(',')})}); toast('Polling aktif'); }
async function requestPayout(){ await api('/api/me/payout',{method:'POST',body:JSON.stringify({amount:+document.getElementById('payoutAmount').value})}); toast('Pending'); dashboard(); }
async function requestPromotion(){ const d=await api('/api/me/promotion',{method:'POST',body:JSON.stringify({days:+document.getElementById('promoDays').value})}); showPaymentMethods('Pembayaran Promosi', d.paymentMethods, d.paymentLink, d.qrisImage); toast('Pending approval'); if(d.paymentLink)window.open(d.paymentLink,'_blank'); dashboard(); }
async function manageAction(kind,id,action){ await api(`/api/me/${kind}/${id}/${action}`,{method:'POST'}); dashboard(); }
async function saveChannel() {
  for (let i=0;i<20;i++) { const af=document.getElementById('avatarFile'), bf=document.getElementById('bannerFile');
    if ((!af?.files?.length || avatarData) && (!bf?.files?.length || bannerData)) break;
    await new Promise((r)=>setTimeout(r,150)); }
  try {
    me = await api('/api/me/channel', { method: 'PUT', body: JSON.stringify({ title: document.getElementById('title').value, category: document.getElementById('category').value, memberPrice: +document.getElementById('memberPrice').value, memberLink: document.getElementById('memberLink').value, memberOnlyChat: document.getElementById('memberOnlyChat').checked,
      displayName:document.getElementById('displayName').value,bio:document.getElementById('bio').value,socialLinks:document.getElementById('socialLinks').value,
      donationLink:document.getElementById('donationLink').value,
      socials:{youtube:document.getElementById('socialYoutube').value,x:document.getElementById('socialX').value,tiktok:document.getElementById('socialTiktok').value,facebook:document.getElementById('socialFacebook').value,instagram:document.getElementById('socialInstagram').value},
      donationLinks:{saweria:document.getElementById('donateSaweria').value,trakteer:document.getElementById('donateTrakteer').value,bagibagi:document.getElementById('donateBagibagi').value,sociabuzz:document.getElementById('donateSociabuzz').value,qris:document.getElementById('donateQris').value},paymentMethods:parsePaymentMethods(document.getElementById('paymentMethods').value),email:document.getElementById('email').value,customEmotes:document.getElementById('customEmotes').value,membershipTiers:document.getElementById('membershipTiers').value,raidTarget:document.getElementById('raidTarget').value,nextLiveAt:document.getElementById('nextLiveAt').value,nextLiveTitle:document.getElementById('nextLiveTitle').value,
      moderators:document.getElementById('moderators').value,bannedWords:document.getElementById('bannedWords').value,slowMode:+document.getElementById('slowMode').value,antiBot:document.getElementById('antiBot').checked,
      avatarData,bannerData,qrisData }) });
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

async function studioPage() {
  if (!me) return authPage('login');
  const [{ categories }] = await Promise.all([api('/api/categories')]);
  app.innerHTML = `<div class="studioGrid"><div class="studioPanel">
    <h2>Stream Manager</h2>
    <div class="metricStrip"><div><small>Status</small><b id="mStatus">Offline</b></div><div><small>Penonton</small><b>${me.viewers||0}</b></div><div><small>Pengikut</small><b>${me.followers||0}</b></div><div><small>Member</small><b>${me.members||0}</b></div><div><small>Views</small><b>${me.views||0}</b></div></div>
    <p class="muted">Profil: <b>${esc(me.displayName || me.username)}</b> @${esc(me.username)}</p>
    <label>${t('liveTitle')}</label><input id="studioTitle" value="${esc(me.title || '')}">
    <label>${t('category')}</label><select id="studioCategory">${categories.map((c)=>`<option ${c===me.category?'selected':''}>${esc(c)}</option>`).join('')}</select>
    <p><button class="btn-green" onclick="saveStudio()">Simpan Judul & Kategori</button>
    <button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">Lihat Channel Saya</button></p>
    <h3>Live langsung dari aplikasi</h3>
    <video id="camPreview" autoplay muted playsinline style="width:100%;aspect-ratio:9/16;max-height:520px;object-fit:cover;background:#000;border-radius:12px"></video>
    <p><button class="btn-dark" onclick="openCamera()">Buka Kamera</button>
    <button class="btn-dark" onclick="flipCamera()">Balik Kamera</button>
    <button class="btn-dark" onclick="openScreen()">Share Layar PC</button>
    <button class="btn-green" id="directLiveBtn" onclick="toggleDirectLive()">Mulai Live Sekarang</button></p>
    <p class="muted" id="directLiveStatus">Kamera HP langsung live di Liveky, tanpa PRISM/aplikasi lain. Izinkan kamera dan mikrofon saat diminta.</p>
    <h3>Cara live dari aplikasi lain (opsional)</h3>
    <ol>
      <li>Buka aplikasi <b>PRISM Live Studio</b></li>
      <li>Klik <b>Ready</b>, pilih <b>Custom RTMP</b></li>
      <li>Server isi: <code>${esc(me.rtmpUrl || '')}</code> <button class="btn-dark" onclick="navigator.clipboard.writeText('${esc(me.rtmpUrl || '')}')">Salin</button></li>
      <li>Stream Key isi: <code>${esc(me.streamKey || '')}</code> <button class="btn-dark" onclick="navigator.clipboard.writeText('${esc(me.streamKey || '')}')">Salin</button></li>
      <li>Klik <b>Go Live</b> di PRISM</li>
    </ol>
    <p class="muted">Stream key rahasia, aja dibagikna. Nek wis Go Live neng PRISM, channel Mas otomatis tampil LIVE neng beranda Liveky.</p>
    <p class="err" id="studioErr"></p>
  </div><div class="studioPanel"><h3>Chat Live</h3><div id="studioChat" style="height:420px;overflow:auto"></div>
  <div class="row"><input id="studioChatInput" placeholder="Kirim pesan..." style="flex:1"><button class="btn-green" onclick="sendStudioChat()">Kirim</button></div>
  <h3>Tindakan Cepat</h3><p><button class="btn-dark" onclick="go('#/dashboard')">Dashboard</button> <button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">Channel</button></p>
  </div></div>`;
  connectStudioChat();
}
function connectStudioChat(){
  ws = new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws?channel='+encodeURIComponent(me.username));
  ws.onmessage=(e)=>{ const m=JSON.parse(e.data); const box=document.getElementById('studioChat'); if(!box)return;
    if(m.type==='history') box.innerHTML=m.messages.map((x)=>`<p><b>${esc(x.from)}:</b> ${esc(x.text)}</p>`).join('');
    if(m.type==='chat') box.innerHTML+=`<p><b>${esc(m.from)}:</b> ${esc(m.text)}</p>`;
    box.scrollTop=box.scrollHeight; };
}
function sendStudioChat(){ const i=document.getElementById('studioChatInput'); if(ws&&i.value.trim()){ws.send(JSON.stringify({type:'chat',text:i.value.trim()}));i.value='';} }
let camStream=null, camFacing='user', mediaRecorder=null, liveSocket=null, directLive=false;
async function openCamera(){
  camStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:camFacing,width:{ideal:720},height:{ideal:1280}},audio:true});
  document.getElementById('camPreview').srcObject = camStream;
}
async function openScreen(){
  const screen = await navigator.mediaDevices.getDisplayMedia({video:{width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}},audio:true});
  try {
    const mic = await navigator.mediaDevices.getUserMedia({audio:true});
    const ctx = new AudioContext(); const dest = ctx.createMediaStreamDestination();
    if (screen.getAudioTracks().length) ctx.createMediaStreamSource(screen).connect(dest);
    ctx.createMediaStreamSource(mic).connect(dest);
    camStream = new MediaStream([...screen.getVideoTracks(), ...dest.stream.getAudioTracks()]);
  } catch { camStream = screen; }
  document.getElementById('camPreview').srcObject = camStream;
  document.getElementById('camPreview').style.aspectRatio = '16/9';
}
async function flipCamera(){ camFacing = camFacing==='user' ? 'environment' : 'user'; camStream?.getTracks().forEach((t)=>t.stop()); await openCamera(); }
async function toggleDirectLive(){
  const status=document.getElementById('directLiveStatus'), btn=document.getElementById('directLiveBtn');
  if (directLive) {
    mediaRecorder?.stop(); liveSocket?.send(JSON.stringify({type:'stop'})); directLive=false; btn.textContent='Mulai Live Sekarang'; status.textContent='Live selesai.'; return;
  }
  if (!camStream) await openCamera();
  await saveStudio();
  liveSocket = new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live-ws');
  liveSocket.binaryType='arraybuffer';
  liveSocket.onopen=()=>{
    liveSocket.send(JSON.stringify({type:'start',title:document.getElementById('studioTitle').value,category:document.getElementById('studioCategory').value}));
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus') ? 'video/webm;codecs=vp8,opus' : 'video/webm';
    mediaRecorder = new MediaRecorder(camStream,{mimeType:mime,videoBitsPerSecond:2500000,audioBitsPerSecond:96000});
    mediaRecorder.ondataavailable=async(e)=>{ if(e.data.size && liveSocket.readyState===1) liveSocket.send(await e.data.arrayBuffer()); };
    mediaRecorder.start(1000);
    directLive=true; btn.textContent='Berhenti Live'; status.textContent='🔴 LIVE sekarang di channel kamu. Jangan tutup halaman ini.'; const ms=document.getElementById('mStatus'); if(ms)ms.textContent='LIVE';
  };
  liveSocket.onclose=()=>{ if(directLive){directLive=false;btn.textContent='Mulai Live Sekarang';status.textContent='Koneksi live terputus.';} };
}
async function saveStudio(){
  try{ await api('/api/me/channel',{method:'PUT',body:JSON.stringify({title:document.getElementById('studioTitle').value,category:document.getElementById('studioCategory').value})}); document.getElementById('studioErr').style.color='var(--green)'; document.getElementById('studioErr').textContent=t('saved'); }
  catch(e){ document.getElementById('studioErr').textContent=e.message; }
}
async function route() {
  if (ws) { ws.close(); ws = null; }
  clearInterval(hlsTimer);
  const h = location.hash || '#/';
  if (h === '#/' || h === '#') return home();
  if (h.startsWith('#/login')) { authPage('login'); const q=new URLSearchParams(h.split('?')[1]||''); if(q.get('social')) document.getElementById('err').textContent=q.get('social')==='failed'?t('socialFailed'):t('socialOff'); return; }
  if (h === '#/register') return authPage('register');
  if (h === '#/dashboard') return dashboard().then(()=>dashTab('ringkasan'));
  if (h === '#/settings') return dashboard().then(()=>dashTab('profil'));
  if (h === '#/studio') return studioPage();
  if (h === '#/notifications') return notificationsPage();
  if (h === '#/rules') return rulesPage();
  if (h === '#/admin') return adminPage();
  const m = /^#\/channel\/([a-z0-9_]+)$/.exec(h);
  if (m) return channelPage(m[1]);
  return home();
}
window.addEventListener('hashchange', route);
applyLang();
loadMe().then(route);
