const app = document.getElementById('app');
let lang = localStorage.getItem('liveky-lang') || 'id';
const T = {
  id:{all:'Semua',liveNow:'sedang live',viewers:'penonton',followers:'pengikut',register:'Daftar akun',login:'Masuk',regSub:'Pilih Penonton kalau hanya ingin menonton, atau Streamer kalau ingin punya channel dan live.',loginSub:'Masuk untuk menonton, chat, follow, atau live.',password:'Password',registerBtn:'Daftar',haveAccount:'Sudah punya akun?',noAccount:'Belum punya akun?',channelNotFound:'Channel tidak ditemukan.',following:'Mengikuti ✓',follow:'Follow',live:'Sedang live',offline:'Channel sedang offline.',chatPlaceholder:'Kirim pesan ke chat...',chatLogin:'Login dulu untuk chat',send:'Kirim',liveTitle:'Judul live',category:'Kategori',save:'Simpan',saved:'Tersimpan ✓',howLive:'Cara live dari aplikasi lain (opsional)',prismSub:'Di PRISM pilih Custom RTMP, isi:',server:'Server',keySecret:'Stream key bersifat rahasia, jangan dibagikan. Jika bocor, buat ulang:',regen:'Buat ulang stream key',viewChannel:'Lihat channel saya',regenConfirm:'Stream key lama langsung tidak bisa dipakai. Lanjut?',failed:'Gagal',logout:'Keluar',orLogin:'atau masuk dengan',socialOff:'Login ini belum diaktifkan pemilik. Pakai username dan password dulu.',socialFailed:'Login sosial gagal, coba lagi.',joinMember:'Gabung Member',member:'Member ✓',members:'member',memberPrice:'Harga membership per bulan (Rp10.000–Rp1.000.000, 0 = gratis)',memberLink:'Link pembayaran membership (Saweria/Trakteer/QRIS)',memberOnly:'Chat khusus member',memberOnlyMsg:'Chat khusus member. Gabung member dulu ya.',search:'Cari streamer, judul, kategori...',notifications:'Notifikasi',rules:'Aturan',admin:'Admin',donate:'Donasi',report:'Laporkan',clip:'Buat Klip',vod:'Rekaman / VOD',clips:'Klip',quality:'Kualitas',auto:'Otomatis',profile:'Profil streamer',displayName:'Nama tampilan',bio:'Bio',avatar:'Foto profil',banner:'Banner',schedule:'Jadwal live berikutnya',scheduleTitle:'Judul jadwal live',moderation:'Moderasi chat',moderators:'Moderator (username, pisahkan koma)',bannedWords:'Kata terlarang (pisahkan koma)',slowMode:'Slow mode chat (detik)',antiBot:'Anti-bot otomatis (spam, link, pesan berulang)',pending:'Menunggu persetujuan',approve:'Setujui',reject:'Tolak',memberUntil:'Member sampai',stats:'Statistik',views:'tayangan',peak:'puncak penonton',home:'Beranda',explore:'Telusuri',activity:'Aktivitas',support:'Dukung Streamer',liveChat:'Live Chat',liveForYou:'Live untukmu',seeAll:'Lihat Semua',noLive:'Belum ada yang live saat ini.',noLiveSub:'Jadilah yang pertama live hari ini.',startLive:'Mulai Live',popular:'Populer',newLive:'Baru Live',followingTab:'Mengikuti',viewer:'Penonton',streamer:'Streamer',registerAs:'Daftar sebagai',dashboard:'Dashboard Kreator',welcome:'Selamat datang kembali',summary:'Ringkasan',money:'Duit',profileTab:'Profil',moderationTab:'Moderasi'},
  en:{all:'All',liveNow:'live now',viewers:'viewers',followers:'followers',register:'Create account',login:'Log in',regSub:'Choose Viewer to only watch, or Streamer to own a channel and go live.',loginSub:'Log in to watch, chat, follow, or go live.',password:'Password',registerBtn:'Register',haveAccount:'Already have an account?',noAccount:'No account yet?',channelNotFound:'Channel not found.',following:'Following ✓',follow:'Follow',live:'Live now',offline:'Channel is offline.',chatPlaceholder:'Send a message to chat...',chatLogin:'Log in to chat',send:'Send',liveTitle:'Stream title',category:'Category',save:'Save',saved:'Saved ✓',howLive:'Go live from another app (optional)',prismSub:'In PRISM choose Custom RTMP and enter:',server:'Server',keySecret:'Your stream key is secret, do not share it. If it leaks, regenerate it:',regen:'Regenerate stream key',viewChannel:'View my channel',regenConfirm:'The old stream key will stop working immediately. Continue?',failed:'Failed',logout:'Log out',orLogin:'or continue with',socialOff:'This login is not activated yet. Use username and password for now.',socialFailed:'Social login failed, please try again.',joinMember:'Join Membership',member:'Member ✓',members:'members',memberPrice:'Membership price per month (Rp10,000–Rp1,000,000, 0 = free)',memberLink:'Membership payment link (Saweria/Trakteer/QRIS)',memberOnly:'Members-only chat',memberOnlyMsg:'Members-only chat. Join membership first.',search:'Search streamer, title, category...',notifications:'Notifications',rules:'Rules',admin:'Admin',donate:'Donate',report:'Report',clip:'Create Clip',vod:'Recordings / VOD',clips:'Clips',quality:'Quality',auto:'Auto',profile:'Streamer profile',displayName:'Display name',bio:'Bio',avatar:'Profile photo',banner:'Banner',schedule:'Next live schedule',scheduleTitle:'Scheduled live title',moderation:'Chat moderation',moderators:'Moderators (usernames, comma separated)',bannedWords:'Banned words (comma separated)',slowMode:'Chat slow mode (seconds)',antiBot:'Automatic anti-bot (spam, links, repeated messages)',pending:'Pending approval',approve:'Approve',reject:'Reject',memberUntil:'Member until',stats:'Statistics',views:'views',peak:'peak viewers',home:'Home',explore:'Explore',activity:'Activity',support:'Support Streamer',liveChat:'Live Chat',liveForYou:'Live for you',seeAll:'See All',noLive:'No one is live right now.',noLiveSub:'Be the first to go live today.',startLive:'Start Live',popular:'Popular',newLive:'New Live',followingTab:'Following',viewer:'Viewer',streamer:'Streamer',registerAs:'Register as',dashboard:'Creator Dashboard',welcome:'Welcome back',summary:'Summary',money:'Money',profileTab:'Profile',moderationTab:'Moderation'}
};
const t=(k)=>T[lang][k]||k;
function setLang(v){lang=v;localStorage.setItem('liveky-lang',v);document.documentElement.lang=v;applyLang();route();}
function applyLang(){const sel=document.getElementById('langSel');if(sel)sel.value=lang;document.getElementById('btnAuth').textContent=t('login');document.getElementById('btnOut').textContent=t('logout');}
let me=null, ws=null, hlsTimer=null;
const ICONS={user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',dash:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',shield:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',doc:'<path d="M6 2h9l5 5v15H6zM14 2v6h6"/>',clip:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.5 20 19M8.5 16.5 20 5"/>',flag:'<path d="M5 21V4h11l-2 4 2 4H5"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M10.3 21a2 2 0 0 0 3.4 0"/>',video:'<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',crown:'<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-1.6 9H4.6z"/>',wallet:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h.01M3 10h18"/>'};
const icon=(n,s=17)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px">${ICONS[n]||''}</svg>`;
const esc=(s)=>String(s??'').replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const go=(h)=>{location.hash=h;};
const rp=(n)=>'Rp'+Number(n||0).toLocaleString('id-ID');
const fmtNum=(n)=>{n=+n||0;if(n>=1e6)return (n/1e6).toFixed(1).replace('.',',').replace(',0','')+' jt';if(n>=1e3)return (n/1e3).toFixed(1).replace('.',',').replace(',0','')+' rb';return String(n);};
const avatarHtml=(u,size)=>u&&u.avatar?`<img class="avatar" src="${esc(u.avatar)}" style="width:${size}px;height:${size}px" alt="">`:`<span class="avatar" style="width:${size}px;height:${size}px">${esc(((u&&(u.displayName||u.username))||'?')[0].toUpperCase())}</span>`;
async function api(path,opts={}){const r=await fetch(path,{headers:{'Content-Type':'application/json'},...opts});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||t('failed'));return d;}
function toast(msg){const d=document.createElement('div');d.className='toast';d.textContent=msg;document.body.appendChild(d);setTimeout(()=>d.remove(),2600);}
function modalPrompt(title,label='',value=''){
  return new Promise((resolve)=>{
    const back=document.createElement('div');back.className='modalBack';
    back.innerHTML=`<div class="modalCard"><h3>${esc(title)}</h3><p class="muted">${esc(label)}</p><input id="modalInput" value="${esc(value)}"><div class="row" style="justify-content:flex-end"><button class="btn-dark" id="modalCancel">Batal</button><button class="btn-green" id="modalOk">Oke</button></div></div>`;
    document.body.appendChild(back);const input=back.querySelector('#modalInput');input.focus();
    const done=(v)=>{back.remove();resolve(v);};
    back.querySelector('#modalCancel').onclick=()=>done(null);
    back.querySelector('#modalOk').onclick=()=>done(input.value);
    input.onkeydown=(e)=>{if(e.key==='Enter')done(input.value);if(e.key==='Escape')done(null);};
    back.onclick=(e)=>{if(e.target===back)done(null);};
  });
}
async function openSearch(){const q=await modalPrompt(t('explore'),t('search'),'');if(q===null)return;go('#/');setTimeout(()=>home('',q.trim()),50);}
async function loadMe(){
  me=(await api('/api/me')).user;
  document.getElementById('who').innerHTML=me?`<button onclick="profileMenu()" title="@${esc(me.username)}">${avatarHtml(me,36)}</button>`:'';
  document.getElementById('btnAuth').classList.toggle('hidden',!!me);
  document.getElementById('btnOut').classList.toggle('hidden',!me);
  document.getElementById('btnDash').classList.toggle('hidden',!me||me.role==='viewer');
  document.getElementById('btnLive').classList.toggle('hidden',!me||me.role==='viewer');
  document.getElementById('btnNotif').classList.toggle('hidden',!me);
  document.getElementById('btnAdmin').classList.toggle('hidden',!(me&&me.isAdmin));
  document.getElementById('btnNotif').innerHTML=icon('bell',19)+(me&&me.unread?`<span class="n">${me.unread}</span>`:'');
}
function profileMenu(){
  document.querySelector('.profileMenu')?.remove();
  if(!me){go('#/login');return;}
  const d=document.createElement('div');d.className='profileMenu';
  d.innerHTML=`<div class="head"><b>${esc(me.displayName||me.username)}</b><br><span class="muted">@${esc(me.username)} · ${me.role==='viewer'?t('viewer'):t('streamer')}</span></div>
  ${me.role!=='viewer'?`<button onclick="go('#/channel/${esc(me.username)}')">${icon('user')}Channel Saya</button>
  <button onclick="go('#/studio')">${icon('video')}Stream Manager</button>
  <button onclick="go('#/dashboard')">${icon('dash')}Dashboard</button>
  <button onclick="go('#/settings')">${icon('gear')}Pengaturan</button>`:`<button onclick="becomeStreamer()">${icon('video')}Jadi Streamer</button>`}
  <button onclick="go('#/notifications')">${icon('bell')}${t('notifications')}</button>
  ${me.isAdmin?`<button onclick="go('#/admin')">${icon('shield')}Admin</button>`:''}
  <button onclick="go('#/rules')">${icon('doc')}${t('rules')}</button>
  <button onclick="logout()">${t('logout')}</button>`;
  document.body.appendChild(d);
  setTimeout(()=>document.addEventListener('click',function h(e){if(!d.contains(e.target)){d.remove();document.removeEventListener('click',h);}}),0);
}
async function resetRequest(){const u=document.getElementById('u').value.trim();await api('/api/auth/reset-request',{method:'POST',body:JSON.stringify({username:u})});alert('Minta link reset ke admin / cek email jika SMTP aktif');}
async function logout(){await api('/api/logout',{method:'POST'});await loadMe();go('#/');route();}
async function adSlot(placement){
  const d=await api('/api/ads?placement='+placement).catch(()=>({ads:[]}));
  return d.ads.map((a)=>`<a href="${esc(a.linkUrl||'#')}" target="_blank" rel="noopener sponsored" style="display:block;margin:12px 0;text-decoration:none;color:var(--text)"><div class="mediaCard"><div class="body"><span class="tag">Sponsored</span><h3>${esc(a.title)}</h3>${a.imageUrl?`<img src="${esc(a.imageUrl)}" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px">`:''}</div></div></a>`).join('');
}
async function home(cat='',q='',feed='populer'){
  const [{channels},{categories},adsHtml]=await Promise.all([
    api('/api/channels?'+new URLSearchParams({...(cat?{category:cat}:{}),...(q?{q}:{})})),
    api('/api/categories'),adSlot('home')]);
  const live=channels.filter((c)=>c.live);
  const shown=live.filter((c)=>feed!=='mengikuti'||c.following)
    .sort((a,b)=>feed==='baru'?(b.startedAt||0)-(a.startedAt||0):(b.promoted-a.promoted)||(b.viewers-a.viewers));
  const f=(!cat&&!q&&feed==='populer')?shown[0]:null;
  const rest=f?shown.slice(1):shown;
  app.innerHTML=`
    <div class="cats">
      <button class="${!cat?'on':''}" onclick="home('','${esc(q)}','${feed}')">${t('all')}</button>
      ${categories.map((c)=>`<button class="${cat===c?'on':''}" onclick="home('${esc(c)}','${esc(q)}','${feed}')">${esc(c)}</button>`).join('')}
    </div>
    ${live.length?`<div class="storyRow">${live.map((c)=>`<div class="story" onclick="go('#/channel/${esc(c.username)}')">${avatarHtml(c,56)}<small>${esc(c.displayName)}</small></div>`).join('')}</div>`:''}
    ${f?`<section class="featured" onclick="go('#/channel/${esc(f.username)}')">
      ${f.thumbnail?`<img class="cover" src="${esc(f.thumbnail)}">`:'<div style="aspect-ratio:16/9;background:linear-gradient(120deg,#052e22,#123a5c)"></div>'}
      <span class="badge">● LIVE</span><span class="viewers">👁 ${fmtNum(f.viewers)}</span>
      <div class="shade">${avatarHtml(f,46)}<div><h2>${esc(f.title)}</h2><div class="muted" style="color:#c7d8e6">${esc(f.displayName)} · ${esc(f.category)}</div></div></div>
    </section>`:(!cat&&!q?`<section class="hero"><span class="tag">LIVEKY.STREAMING</span><h1>Live langsung dari HP atau PC.</h1><p>${t('noLive')} ${t('noLiveSub')}</p><button class="btn-green" onclick="go('#/studio')">${t('startLive')}</button></section>`:'')}
    ${adsHtml}
    <div class="sectionHead"><h2>${cat?esc(cat):q?`“${esc(q)}”`:t('liveForYou')}</h2><button onclick="home('','','populer')">${t('seeAll')}</button></div>
    <div class="feedTabs">
      <button class="${feed==='populer'?'on':''}" onclick="home('${esc(cat)}','${esc(q)}','populer')">${t('popular')}</button>
      <button class="${feed==='baru'?'on':''}" onclick="home('${esc(cat)}','${esc(q)}','baru')">${t('newLive')}</button>
      <button class="${feed==='mengikuti'?'on':''}" onclick="home('${esc(cat)}','${esc(q)}','mengikuti')">${t('followingTab')}</button>
    </div>
    <div class="grid">
      ${rest.map((c)=>`
      <div class="card" onclick="go('#/channel/${esc(c.username)}')">
        <div class="thumb">${c.thumbnail?`<img src="${esc(c.thumbnail)}">`:esc(c.displayName[0].toUpperCase())}
          <span class="badge">● LIVE</span>${c.promoted?'<span class="badge promo">PROMOTED</span>':''}
          <span class="viewers">👁 ${fmtNum(c.viewers)}</span>
        </div>
        <div class="body"><h3>${esc(c.title)}</h3>
          <div class="meta">${avatarHtml(c,26)}<span>${esc(c.displayName)} · ${esc(c.category)}</span></div>
        </div>
      </div>`).join('')||`<p class="muted">${t('noLive')}</p>`}
    </div>`;
}
function authPage(mode){
  app.innerHTML=`
  <div class="panel">
    <h2>${mode==='register'?t('register'):t('login')}</h2>
    <p class="muted">${mode==='register'?t('regSub'):t('loginSub')}</p>
    ${mode==='register'?`<label>${t('registerAs')}</label>
    <div class="rolePick">
      <button type="button" id="roleViewer" class="on" onclick="pickRole('viewer')">👁 ${t('viewer')}</button>
      <button type="button" id="roleStreamer" onclick="pickRole('streamer')">🎥 ${t('streamer')}</button>
    </div>
    <p class="muted" id="roleHint">Penonton: menonton, chat, follow, donasi. Tidak ada channel/dashboard.</p>
    <input id="role" type="hidden" value="viewer">`:''}
    <label>Username</label><input id="u" autocomplete="username">
    ${mode==='register'?'<label>Email (opsional)</label><input id="email" type="email" autocomplete="email">':''}
    <label>${t('password')}</label><input id="p" type="password" autocomplete="${mode==='register'?'new-password':'current-password'}">
    <p class="err" id="err"></p>
    <button class="btn-green" style="width:100%;padding:13px" onclick="doAuth('${mode}')">${mode==='register'?t('registerBtn'):t('login')}</button>
    ${mode==='login'?'<p style="text-align:center"><button class="btn-dark" onclick="resetRequest()">Lupa password</button></p>':''}
    <p class="muted" style="text-align:center;margin:18px 0 8px">${t('orLogin')}</p>
    <div class="socialGrid">
      <button class="btn-dark" onclick="location.href='/auth/google'">Google</button>
      <button class="btn-dark" onclick="location.href='/auth/facebook'">Facebook</button>
      <button class="btn-dark" onclick="location.href='/auth/x'">X</button>
      <button class="btn-dark" onclick="location.href='/auth/tiktok'">TikTok</button>
    </div>
    <p class="muted" style="text-align:center">${mode==='register'?t('haveAccount')+' <a href="#/login">'+t('login')+'</a>':t('noAccount')+' <a href="#/register">'+t('registerBtn')+'</a>'}</p>
  </div>`;
}
function pickRole(r){
  document.getElementById('role').value=r;
  document.getElementById('roleViewer').classList.toggle('on',r==='viewer');
  document.getElementById('roleStreamer').classList.toggle('on',r==='streamer');
  document.getElementById('roleHint').textContent=r==='viewer'
    ?'Penonton: menonton, chat, follow, donasi. Tidak ada channel/dashboard.'
    :'Streamer: punya channel, bisa live, dashboard, membership, donasi.';
}
async function changeUsername(){
  const username=document.getElementById('newUsername').value.trim().toLowerCase();
  try{await api('/api/me/username',{method:'POST',body:JSON.stringify({username})});await loadMe();toast('Username berubah');route();}
  catch(e){alert(e.message);}
}
async function becomeStreamer(){await api('/api/me/become-streamer',{method:'POST'});await loadMe();toast('Sekarang kamu streamer');go('#/studio');route();}
async function doAuth(mode){
  try{
    await api('/api/'+mode,{method:'POST',body:JSON.stringify({username:document.getElementById('u').value,password:document.getElementById('p').value,role:document.getElementById('role')?.value,email:document.getElementById('email')?.value||''})});
    await loadMe();go(mode==='register'&&me?.role==='streamer'?'#/dashboard':'#/');route();
  }catch(e){document.getElementById('err').textContent=e.message;}
}
async function channelPage(name){
  const c=await api('/api/channels/'+name).catch(()=>null);
  if(!c){app.innerHTML=`<div class="panel"><p>${t('channelNotFound')}</p></div>`;return;}
  window.currentChannel=c;
  const socials=[['youtube','▶ YouTube'],['x','𝕏 X'],['tiktok','♪ TikTok'],['facebook','f Facebook'],['instagram','◎ Instagram']].filter(([k])=>c.socials?.[k]);
  const donates=[['saweria','♥ Saweria'],['trakteer','☕ Trakteer'],['bagibagi','🎁 BagiBagi'],['sociabuzz','💬 Sociabuzz'],['qris','▦ QRIS']].filter(([k])=>c.donationLinks?.[k]);
  app.innerHTML=`
  <div class="watch">
    <div class="watchMain">
      ${c.banner&&!c.live?`<img src="${esc(c.banner)}" style="width:100%;max-height:170px;object-fit:cover;border-radius:16px;margin-bottom:12px">`:''}
      <div class="playerWrap">
        <video id="player" controls autoplay muted playsinline ${c.thumbnail?`poster="${esc(c.thumbnail)}"`:''}></video>
        ${c.live?`<div class="livePill"><span class="lv">● LIVE</span><span>👁 <span id="vcount">${fmtNum(c.viewers)}</span></span></div>`:''}
        <div id="alertBox" class="hidden"></div>
      </div>
      <h2 class="chanTitle">${esc(c.title)}</h2>
      <div class="chanHead">${avatarHtml(c,52)}
        <div style="flex:1;min-width:0"><h2>${esc(c.displayName)}</h2>
        <div class="muted">@${esc(c.username)} · ${esc(c.category)} · <span id="fcount">${fmtNum(c.followers)}</span> ${t('followers')} · ${fmtNum(c.members||0)} ${t('members')}</div></div>
        <button class="iconBtn" onclick="reportChannel('${esc(c.username)}')" title="${t('report')}">${icon('flag',18)}</button>
      </div>
      <p class="muted" id="liveState">${c.live?'🔴 '+t('live'):t('offline')}${c.nextLiveAt?` · 🗓 ${esc(c.nextLiveTitle||'Live')} ${new Date(c.nextLiveAt).toLocaleString()}`:''}</p>
      ${c.bio?`<p class="bioClamp">${esc(c.bio)}</p>`:''}
      <div class="followRow">
        <button class="btn-green" id="followBtn" onclick="toggleFollow('${esc(c.username)}')">＋ ${c.following?t('following'):t('follow')}</button>
        <button class="btn-dark" id="memberBtn" onclick="toggleMember('${esc(c.username)}',${c.memberPrice||0},'${esc(c.memberLink||'')}')">👑 ${c.isMember?t('member'):c.memberPending?t('pending'):t('joinMember')}${c.memberPrice?' '+rp(c.memberPrice):''}</button>
      </div>
      ${socials.length?`<div class="chipRow">${socials.map(([k,n])=>`<a href="${esc(c.socials[k])}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`:''}
      ${donates.length||c.donationLink?`<h3 class="supportHead">${t('support')}</h3><div class="chipRow">${donates.map(([k,n])=>`<a class="donate" href="${esc(c.donationLinks[k])}" target="_blank" rel="noopener">${n}</a>`).join('')}${c.donationLink?`<button class="btn-green" onclick="donate('${esc(c.username)}','${esc(c.donationLink)}')">💸 ${t('donate')}</button>`:''}</div>`:''}
      ${(c.paymentMethods||[]).length?`<p class="muted payMethods">Pembayaran: ${c.paymentMethods.map((m)=>esc(m.type)).join(' · ')}</p>`:''}
      ${c.raidTarget?`<p class="muted">Raid/host: <a href="#/channel/${esc(c.raidTarget)}">@${esc(c.raidTarget)}</a></p>`:''}
      ${c.memberExpiresAt&&c.isMember?`<p class="muted">⭐ ${t('memberUntil')} ${new Date(c.memberExpiresAt).toLocaleDateString()}</p>`:''}
    </div>
    <div class="watchExtra">
      <div class="actionRow">
        <span class="muted">${t('quality')}</span>
        <select id="qualitySel" onchange="setQuality(this.value)"><option value="-1">${t('auto')}</option></select>
        <button class="btn-dark" onclick="makeClip('${esc(c.username)}')">${icon('clip')} ${t('clip')}</button>
        <button class="btn-dark" onclick="reportChannel('${esc(c.username)}')">${icon('flag')} ${t('report')}</button>
      </div>
      <div id="pollBox"></div>
      <div id="mediaBox"></div>
    </div>
    <div class="chat">
      <div class="chatHead"><span>${t('liveChat')} <span class="on">●</span></span><span class="muted" id="chatViewers">${c.live?fmtNum(c.viewers)+' '+t('viewers'):''}</span></div>
      <div class="msgs" id="msgs"></div>
      <div id="picker" class="hidden"></div>
      <form onsubmit="sendChat(event)">
        <button type="button" class="iconBtn" onclick="showPicker('emoji')" ${me?'':'disabled'}>😀</button>
        <button type="button" class="iconBtn" onclick="showPicker('sticker')" ${me?'':'disabled'}>🎁</button>
        <input id="chatInput" placeholder="${me?t('chatPlaceholder'):t('chatLogin')}" ${me?'':'disabled'}>
        <button class="btn-green send" ${me?'':'disabled'} aria-label="${t('send')}"><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M3 11.5 21 3l-6.5 18-2.7-7.3z"/></svg></button>
      </form>
    </div>
  </div>`;
  const video=document.getElementById('player');let hls=null;
  const tryPlay=()=>{
    if(window.Hls&&Hls.isSupported()){
      const HlsP2P=window.p2pml&&p2pml.hlsjs&&p2pml.hlsjs.HlsJsP2PEngine?p2pml.hlsjs.HlsJsP2PEngine.injectMixin(Hls):Hls;
      hls=new HlsP2P({liveSyncDurationCount:2,maxBufferLength:6,liveMaxLatencyDurationCount:4});
      hls.loadSource(c.hls);hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED,()=>{video.play().catch(()=>{});const sel=document.getElementById('qualitySel');if(sel)sel.innerHTML=`<option value="-1">${t('auto')}</option>`+hls.levels.map((l,i)=>`<option value="${i}">${l.height||l.name||(i+1)}p</option>`).join('');window.livekyHls=hls;});
    }else{video.src=c.hls;video.play().catch(()=>{});}
  };
  if(c.live)tryPlay();
  hlsTimer=setInterval(async()=>{
    const fresh=await api('/api/channels/'+name).catch(()=>null);if(!fresh)return;
    const ls=document.getElementById('liveState');if(ls)ls.textContent=fresh.live?'🔴 '+t('live'):t('offline');
    if(fresh.live&&!video.src)tryPlay();
  },8000);
  adSlot('channel').then((h)=>{const b=document.getElementById('mediaBox');if(b&&h)b.insertAdjacentHTML('beforebegin',h);});
  loadPoll(name);loadMedia(name);
  ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws?channel=${encodeURIComponent(name)}`);
  ws.onmessage=(ev)=>{
    const m=JSON.parse(ev.data);const box=document.getElementById('msgs');if(!box)return;
    if(m.type==='history'){box.innerHTML=m.messages.map(chatLine).join('');box.scrollTop=box.scrollHeight;}
    if(m.type==='chat'){box.insertAdjacentHTML('beforeend',chatLine(m));box.scrollTop=box.scrollHeight;}
    if(m.type==='error')alert(m.error==='member-only'?t('memberOnlyMsg'):m.error);
    if(m.type==='donation'){const a=document.getElementById('alertBox');a.innerHTML=`💸 ${esc(m.from)} ${t('donate')} ${rp(m.amount)} ${esc(m.message||'')}`+(m.mediaUrl?`<div style="margin-top:8px"><img src="${esc(m.mediaUrl)}" style="max-width:100%;max-height:220px;filter:blur(18px);border-radius:10px"></div>`:'');a.classList.remove('hidden');setTimeout(()=>a.classList.add('hidden'),5000);box.insertAdjacentHTML('beforeend',`<div><span class="from">💸 ${esc(m.from)}:</span> ${rp(m.amount)} ${esc(m.message||'')}</div>`);box.scrollTop=box.scrollHeight;}
    if(m.type==='viewers'){const v=document.getElementById('vcount');if(v)v.textContent=fmtNum(m.viewers);const cv=document.getElementById('chatViewers');if(cv)cv.textContent=fmtNum(m.viewers)+' '+t('viewers');}
    if(m.type==='live'){const ls=document.getElementById('liveState');if(ls)ls.textContent=m.live?'🔴 '+t('live'):t('offline');}
  };
}
const chatLine=(m)=>m.from==='system'?`<div class="sys">${esc(m.text)}</div>`:m.sticker?`<div><span class="from">${m.member?'⭐':''}${esc(m.from)}:</span> <span style="font-size:44px">${esc(m.text)}</span></div>`:`<div><span class="from">${m.member?'⭐':''}${esc(m.from)}:</span> ${esc(m.text)}</div>`;
function sendChat(e){e.preventDefault();const i=document.getElementById('chatInput');if(i.value.trim()&&ws)ws.send(JSON.stringify({type:'chat',text:i.value}));i.value='';}
const EMOJIS=['😀','😂','🤣','😍','🔥','❤️','👍','👏','🎉','😱','🤔','😴','💯','🚀','⚡','🎮','🏆','💀','👀','🙏'];
const STICKERS=['🐸','🐱','🐶','🦁','🐼','🦄','🍔','🍕','⚽','🎧','💎','👑','🤖','👽','🎃','🌈'];
function showPicker(kind){const box=document.getElementById('picker');const items=kind==='emoji'?EMOJIS:STICKERS;box.innerHTML=items.map((e)=>`<span onclick="pickItem('${kind}','${e}')">${e}</span>`).join(' ');box.classList.toggle('hidden');}
function pickItem(kind,e){document.getElementById('picker').classList.add('hidden');if(kind==='sticker'){if(ws)ws.send(JSON.stringify({type:'sticker',text:e}));}else{const i=document.getElementById('chatInput');i.value+=e;i.focus();}}
const PAY_TYPES=['DANA','ShopeePay','GoPay','OVO','Bank','QRIS','Saweria','Trakteer','Lainnya'];
function paymentMethodsText(methods){return (methods||[]).map((m)=>[m.type,m.number,m.name,m.link].join(' | ')).join('\n');}
function parsePaymentMethods(text){return String(text||'').split('\n').map((line)=>{const[type,number,name,link]=line.split('|').map((x)=>(x||'').trim());return{type:PAY_TYPES.includes(type)?type:'Lainnya',number,name,link};}).filter((m)=>m.number||m.link);}
let qrisData='';
function readQris(input){const f=input.files[0];if(!f)return;const img=new Image();img.onload=()=>{const c=document.createElement('canvas');const sc=Math.min(1,900/img.width);c.width=img.width*sc;c.height=img.height*sc;c.getContext('2d').drawImage(img,0,0,c.width,c.height);qrisData=c.toDataURL('image/jpeg',.88);toast('Gambar QRIS siap, klik Simpan');};img.src=URL.createObjectURL(f);}
function showPaymentMethods(title,methods,link,qrisImage){
  const back=document.createElement('div');back.className='modalBack';
  const lines=(methods||[]).map((m)=>`<p><b>${esc(m.type)}</b> ${esc(m.number||'')} ${m.name?'('+esc(m.name)+')':''} ${m.link?`<a href="${esc(m.link)}" target="_blank" rel="noopener">Buka</a>`:''}</p>`).join('');
  back.innerHTML=`<div class="modalCard" style="text-align:center"><h3>${esc(title)}</h3>
    ${qrisImage?`<img src="${esc(qrisImage)}" style="width:100%;border-radius:12px">`:''}
    ${lines||(link?`<p><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></p>`:'<p class="muted">Metode pembayaran belum dipasang.</p>')}
    <button class="btn-green" onclick="this.closest('.modalBack').remove()">Tutup</button></div>`;
  document.body.appendChild(back);back.onclick=(e)=>{if(e.target===back)back.remove();};
}
function setQuality(v){if(window.livekyHls)window.livekyHls.currentLevel=+v;}
async function loadPoll(name){const d=await api('/api/channels/'+encodeURIComponent(name)+'/poll').catch(()=>({poll:null}));const b=document.getElementById('pollBox');if(!b||!d.poll)return;const counts=d.poll.options.map((_,i)=>Object.values(d.poll.votes||{}).filter((v)=>v===i).length);b.innerHTML='<div class="mediaCard"><div class="body"><h3>'+esc(d.poll.question)+'</h3>'+d.poll.options.map((o,i)=>`<p><button class="btn-dark" onclick="votePoll('${d.poll.id}',${i},'${esc(name)}')">${esc(o)} · ${counts[i]}</button></p>`).join('')+'</div></div>';}
async function votePoll(id,option,name){await api('/api/polls/'+id+'/vote',{method:'POST',body:JSON.stringify({option})});loadPoll(name);}
async function loadMedia(name){
  const box=document.getElementById('mediaBox');if(!box)return;
  const d=await api('/api/channels/'+name+'/media').catch(()=>({vods:[],clips:[]}));
  box.innerHTML=(d.vods.length?`<h3>${t('vod')}</h3>`+d.vods.map((v)=>`<div class="mediaCard"><video controls preload="metadata" src="/media/vod-${esc(v.id)}.mp4"></video><div class="body"><h3>${esc(v.title)}</h3><div class="muted">${new Date(v.startedAt).toLocaleString()}</div><div class="row" style="margin-top:8px"><button class="btn-dark" onclick="clipVod('${esc(v.id)}')">${t('clip')}</button>${me&&(me.username===name||me.isAdmin)?`<button class="btn-danger" onclick="deleteMedia('vod','${esc(v.id)}','${esc(name)}')">Hapus Rekaman</button>`:''}</div></div></div>`).join(''):'')
  +(d.clips.length?`<h3>${t('clips')}</h3>`+d.clips.map((v)=>`<div class="mediaCard"><video controls preload="metadata" src="/media/clip-${esc(v.id)}.mp4"></video><div class="body"><h3>${esc(v.title)}</h3><div class="muted">@${esc(v.by)} · ${new Date(v.at).toLocaleString()}</div>${me&&(me.username===name||me.username===v.by||me.isAdmin)?`<div class="row" style="margin-top:8px"><button class="btn-danger" onclick="deleteMedia('clip','${esc(v.id)}','${esc(name)}')">Hapus Klip</button></div>`:''}</div></div>`).join(''):'');
}
async function deleteMedia(kind,id,name){
  const ok=await modalPrompt(kind==='vod'?'Hapus Rekaman':'Hapus Klip','Ketik HAPUS untuk menghapus permanen','');
  if(ok!=='HAPUS')return;
  await api(`/api/media/${kind}/${id}`,{method:'DELETE'});toast('Terhapus');loadMedia(name);
}
async function makeClip(name){
  if(!me)return go('#/login');
  const title=await modalPrompt(t('clip')+' (30s)','Judul klip','');if(title===null)return;
  try{await api(`/api/channels/${name}/clip`,{method:'POST',body:JSON.stringify({title,duration:30})});toast(t('saved'));loadMedia(name);}
  catch(e){alert(e.message);}
}
async function clipVod(id){
  if(!me)return go('#/login');
  const start=await modalPrompt('Buat Klip','Detik mulai','0');if(start===null)return;
  const title=await modalPrompt(t('clip'),'Judul klip','');if(title===null)return;
  try{await api('/api/media/clip',{method:'POST',body:JSON.stringify({vodId:id,start:+start,duration:30,title})});toast(t('saved'));route();}
  catch(e){alert(e.message);}
}
async function donate(name,link){
  if(!me)return go('#/login');
  showPaymentMethods(t('donate'),window.currentChannel?.paymentMethods,link,window.currentChannel?.qrisImage);
  const amount=await modalPrompt(t('donate'),'Jumlah Rp','10000');if(!amount)return;
  const message=await modalPrompt('Donasi','Pesan','')||'';
  const mediaUrl=await modalPrompt('Donasi','Link gambar/video opsional, tampil blur maks 5 detik','')||'';
  try{await api(`/api/channels/${name}/donate`,{method:'POST',body:JSON.stringify({amount:+amount,message,mediaUrl})});toast(t('pending'));}
  catch(e){alert(e.message);}
}
async function reportChannel(name){
  if(!me)return go('#/login');
  const reason=await modalPrompt(t('report'),'Alasan laporan','');if(!reason)return;
  try{await api(`/api/channels/${name}/report`,{method:'POST',body:JSON.stringify({reason})});toast(t('saved'));}
  catch(e){alert(e.message);}
}
async function toggleMember(name,price,link){
  if(!me)return go('#/login');
  const btn=document.getElementById('memberBtn');
  const joining=!btn.textContent.includes('✓');
  if(joining&&price>0)showPaymentMethods('Pembayaran Membership '+rp(price),window.currentChannel?.paymentMethods,link,window.currentChannel?.qrisImage);
  try{
    const c=await api(`/api/channels/${name}/membership`,{method:'POST'});
    btn.textContent='👑 '+(c.isMember?t('member'):c.memberPending?t('pending'):t('joinMember')+(c.memberPrice?' '+rp(c.memberPrice):''));
  }catch(e){alert(e.message);}
}
async function toggleFollow(name){
  if(!me)return go('#/login');
  try{
    const c=await api(`/api/channels/${name}/follow`,{method:'POST'});
    document.getElementById('followBtn').textContent='＋ '+(c.following?t('following'):t('follow'));
    document.getElementById('fcount').textContent=c.followers;
  }catch(e){alert(e.message);}
}
async function notificationsPage(){
  if(!me)return go('#/login');
  const{notifications}=await api('/api/notifications');
  app.innerHTML=`<div class="panel wide"><h2>🔔 ${t('notifications')}</h2>
  <button class="btn-dark" onclick="enableBrowserNotif()">Aktifkan notifikasi browser</button>
  ${notifications.map((n)=>`<div class="listRow" style="${n.read?'opacity:.65':'font-weight:700'}"><div class="grow"><a href="#/channel/${esc(n.channel)}">${esc(n.text)}</a><br><span class="muted">${new Date(n.at).toLocaleString()}</span></div></div>`).join('')||'<p class="muted">Belum ada notifikasi.</p>'}</div>`;
  await api('/api/notifications/read',{method:'POST'});me.unread=0;loadMe();
}
async function enableBrowserNotif(){if('Notification' in window)await Notification.requestPermission();}
function rulesPage(){
  app.innerHTML=`<div class="panel wide"><h2>${t('rules')} Liveky.streaming</h2>
  <h3>Terms / Syarat</h3><p>Pengguna bertanggung jawab atas siaran, chat, membership, dan donasi channel masing-masing. Dilarang konten ilegal, penipuan, pelecehan, spam, dan membagikan data pribadi orang lain. Platform dapat menangguhkan channel yang melanggar. Bot, penonton palsu, follow palsu, spam chat, dan manipulasi membership/donasi dilarang; sistem anti-bot dapat memblokir pesan, memberi timeout, dan admin dapat menangguhkan akun/channel. Gambar/video donasi yang berisiko ketelanjangan tidak ditampilkan jelas: wajib persetujuan streamer, tampil blur, dan maksimal 5 detik. Login gagal 3 kali dikunci 1 jam.</p>
  <h3>Privacy / Privasi</h3><p>Data akun, follow, membership, notifikasi, laporan, dan donasi disimpan untuk menjalankan layanan. Password disimpan dalam bentuk hash. Login sosial hanya menerima identitas dasar dari penyedia.</p>
  <h3>Copyright / Hak cipta</h3><p>Streamer hanya boleh menyiarkan konten yang dimiliki atau berizin. Pemilik hak dapat melaporkan channel melalui tombol Laporkan; konten/channel pelanggar dapat ditangguhkan.</p>
  <h3>Membership &amp; Donation</h3><p>Harga membership diatur streamer Rp10.000–Rp1.000.000/bulan. Pembayaran melalui link streamer dan diverifikasi manual oleh streamer sebelum aktif 30 hari.</p></div>`;
}
let avatarData='',bannerData='';
function readImage(input,kind){
  const f=input.files[0];if(!f)return;
  const img=new Image();
  img.onload=()=>{
    const c=document.createElement('canvas');const max=kind==='avatar'?512:1280;
    const sc=Math.min(1,max/img.width);c.width=img.width*sc;c.height=img.height*sc;
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const d=c.toDataURL('image/jpeg',.82);
    if(kind==='avatar')avatarData=d;else bannerData=d;
    const pv=document.getElementById(kind+'Preview');
    if(pv){pv.src=d;pv.style.display='block';}
    toast('Foto sedang disimpan...');
    api('/api/me/channel',{method:'PUT',body:JSON.stringify(kind==='avatar'?{avatarData:d}:{bannerData:d})})
      .then(async()=>{await loadMe();toast(kind==='avatar'?'Foto profil tersimpan':'Banner tersimpan');})
      .catch((e)=>alert(e.message));
  };
  img.src=URL.createObjectURL(f);
}
function dashTab(name){
  document.querySelectorAll('.dashTabs button').forEach((b)=>b.classList.toggle('on',b.dataset.tab===name));
  document.querySelectorAll('[data-dash]').forEach((s)=>s.classList.toggle('hidden',s.dataset.dash!==name));
  window.scrollTo({top:0});
}
async function dashboard(tab='ringkasan'){
  if(!me)return go('#/login');
  if(me.role==='viewer'){app.innerHTML=`<div class="panel"><h2>Kamu penonton</h2><p class="muted">Akun penonton tidak punya dashboard. Kalau ingin live, upgrade jadi streamer dulu.</p><button class="btn-green" onclick="becomeStreamer()">Jadi Streamer</button></div>`;return;}
  const[manage,promo,payout]=await Promise.all([
    api('/api/me/manage').catch(()=>({pendingMembers:[],pendingDonations:[],members:[],donations:[]})),
    api('/api/me/promotion').catch(()=>({promotions:[],paymentLink:''})),
    api('/api/me/payout').catch(()=>({balance:0,payouts:[]}))]);
  const bars=[['Tayangan',me.views||0],['Puncak penonton',me.peakViewers||0],['Pengikut',me.followers||0],['Member',me.members||0],['Menit live',Math.round((me.totalLiveSec||0)/60)]];
  const maxBar=Math.max(1,...bars.map((b)=>b[1]));
  const menuItem=(ic,color,title,sub,act)=>`<button onclick="${act}"><span class="ic" style="background:${color}">${icon(ic,19)}</span><span class="tx"><b>${title}</b><small>${sub}</small></span><span class="chev">›</span></button>`;
  app.innerHTML=`
  <div style="max-width:860px;margin:auto">
    <div class="dashHead">
      <svg class="logoMark" viewBox="0 0 24 24"><path fill="#22e584" d="M5 3.5v17l15-8.5z"/><circle cx="19.5" cy="4" r="2.6" fill="#f43f4e"/></svg>
      <div style="flex:1"><h2>${t('dashboard')}</h2><div class="muted">${t('welcome')}, ${esc(me.displayName||me.username)}</div></div>
      <button class="iconBtn" onclick="go('#/notifications')">${icon('bell',19)}${me.unread?`<span class="n">${me.unread}</span>`:''}</button>
    </div>
    <div class="dashTabs">
      <button data-tab="ringkasan" onclick="dashTab('ringkasan')">${t('summary')}</button>
      <button data-tab="duit" onclick="dashTab('duit')">${t('money')}</button>
      <button data-tab="profil" onclick="dashTab('profil')">${t('profileTab')}</button>
      <button data-tab="moderasi" onclick="dashTab('moderasi')">${t('moderationTab')}</button>
    </div>

    <section data-dash="ringkasan">
      <div class="statGrid">
        <div class="statCard"><small>👁 Penonton</small><b>${fmtNum(me.peakViewers||0)}</b><span class="sub">${me.live?'Sedang live · puncak penonton':'Puncak penonton'}</span></div>
        <div class="statCard"><small>👥 Pengikut</small><b>${fmtNum(me.followers||0)}</b><span class="sub">@${esc(me.username)}</span></div>
        <div class="statCard"><small>👑 Member</small><b>${fmtNum(me.members||0)}</b><span class="sub">Member aktif</span></div>
        <div class="statCard"><small>💳 Saldo</small><b>${rp(payout.balance)}</b><span class="sub">Saldo platform</span></div>
      </div>
      <div class="chartCard"><div class="chartHead"><b>Statistik Penonton</b><span class="chartRange">Data asli akunmu</span></div>
        ${(()=>{const pts=bars.map(([n,v],i)=>[18+i*71,108-Math.round((v/maxBar)*84)]);const line=pts.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join(' ');const area=line+' L302,118 L18,118 Z';const peak=bars.reduce((a,b)=>b[1]>a[1]?b:a,bars[0]);
        return `<svg class="lineChart" viewBox="0 0 320 128" preserveAspectRatio="none" aria-label="Grafik statistik channel">
          <defs><linearGradient id="lcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22e584" stop-opacity=".42"/><stop offset="1" stop-color="#22e584" stop-opacity="0"/></linearGradient></defs>
          ${[28,58,88,118].map((y)=>`<line x1="10" x2="310" y1="${y}" y2="${y}" class="gridLine"/>`).join('')}
          <path d="${area}" fill="url(#lcg)"/><path d="${line}" fill="none" stroke="#22e584" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          ${pts.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="#071018" stroke="#22e584" stroke-width="2.5"/><text x="${x}" y="${Math.max(12,y-10)}" text-anchor="middle" class="chartVal">${fmtNum(bars[i][1])}</text>`).join('')}
        </svg><div class="chartLabels">${bars.map(([n])=>`<span>${n}</span>`).join('')}</div>
        <p class="muted" style="margin:8px 0 0">Tertinggi: <b style="color:var(--text)">${peak[0]} · ${fmtNum(peak[1])}</b></p>`;})()}
      </div>
      <div class="menuList">
        ${menuItem('dash','#0c3524','Analitik Lengkap',`${fmtNum(me.views||0)} tayangan · puncak ${fmtNum(me.peakViewers||0)} penonton`,"dashTab('ringkasan')")}
        ${menuItem('video','#123a5c','Kelola Stream','Judul, kategori & live langsung',"go('#/studio')")}
        ${menuItem('crown','#3b2a5c','Kelola Member',`${fmtNum(me.members||0)} member aktif`,"dashTab('duit')")}
        ${menuItem('shield','#4a2c10','Pengaturan Moderasi','Mod, kata terlarang & timeout',"dashTab('moderasi')")}
        ${menuItem('gear','#26303c','Pengaturan Akun','Profil, keamanan & preferensi',"dashTab('profil')")}
      </div>
      <h3>${t('pending')} Membership</h3>
      ${manage.pendingMembers.map((m)=>`<div class="listRow"><span class="grow">@${esc(m.user)} · ${rp(m.price)}</span><button class="btn-green" onclick="manageAction('memberships','${esc(m.user)}','approve')">${t('approve')}</button><button class="btn-dark" onclick="manageAction('memberships','${esc(m.user)}','reject')">${t('reject')}</button></div>`).join('')||'<p class="muted">Tidak ada yang menunggu.</p>'}
      <h3>${t('pending')} ${t('donate')}</h3>
      ${manage.pendingDonations.map((d)=>`<div class="listRow"><span class="grow">@${esc(d.from)} · ${rp(d.amount)} ${esc(d.message||'')}${d.mediaUrl?`<br><img src="${esc(d.mediaUrl)}" style="max-width:220px;max-height:140px;filter:blur(18px);border-radius:8px">`:''}</span><button class="btn-green" onclick="manageAction('donations','${esc(d.id)}','approve')">${t('approve')}</button><button class="btn-dark" onclick="manageAction('donations','${esc(d.id)}','reject')">${t('reject')}</button></div>`).join('')||'<p class="muted">Tidak ada yang menunggu.</p>'}
    </section>

    <section data-dash="duit" class="hidden">
      <div class="statGrid">
        <div class="statCard"><small>💳 Saldo platform</small><b>${rp(payout.balance)}</b><span class="sub">Bisa ditarik min Rp50.000</span></div>
        <div class="statCard"><small>💸 Donasi disetujui</small><b>${rp(manage.donations.filter((d)=>d.status==='approved').reduce((n,d)=>n+(d.amount||0),0))}</b><span class="sub">${manage.donations.filter((d)=>d.status==='approved').length} donasi</span></div>
      </div>
      <h3>Harga & Link Membership</h3>
      <label>${t('memberPrice')}</label>
      <select id="memberPrice">${[0,10000,15000,25000,50000,75000,100000,150000,250000,500000,750000,1000000].map((v)=>`<option value="${v}" ${v===(me.memberPrice||0)?'selected':''}>${v===0?'Gratis':rp(v)}</option>`).join('')}</select>
      <label>${t('memberLink')}</label><input id="memberLink" value="${esc(me.memberLink||'')}" placeholder="https://saweria.co/...">
      <label><input type="checkbox" id="memberOnlyChat" style="width:auto" ${me.memberOnlyChat?'checked':''}> ${t('memberOnly')}</label>
      <label>Membership bertingkat (Nama | Harga per baris)</label>
      <textarea id="membershipTiers" rows="3">${esc((me.membershipTiers||[]).map((x)=>x.name+' | '+x.price).join('\n'))}</textarea>
      <h3>Metode Pembayaran</h3>
      <label>Satu baris satu metode: Tipe | Nomor | Nama | Link</label>
      <textarea id="paymentMethods" rows="5" placeholder="DANA | 08xxxxxxxxxx | Nama&#10;ShopeePay | 08xxxxxxxxxx | Nama&#10;GoPay | 08xxxxxxxxxx | Nama&#10;Bank | 1234567890 | Nama&#10;QRIS | | Nama | https://link-qris">${esc(paymentMethodsText(me.paymentMethods))}</textarea>
      <p class="muted">Pilihan: DANA, ShopeePay, GoPay, OVO, Bank, QRIS, Saweria, Trakteer. Nomor yang ditulis akan tampil ke pembayar.</p>
      <label>Gambar QRIS</label><input type="file" accept="image/*" onchange="readQris(this)">
      <h3>Promosi Channel</h3>
      <p class="muted">${me.promotedUntil&&me.promotedUntil>Date.now()?'Promoted sampai '+new Date(me.promotedUntil).toLocaleString():'Bayar agar channel tampil paling atas di beranda + label PROMOTED. Kalau tidak ingin, abaikan saja.'}</p>
      <select id="promoDays"><option value="1">1 hari · Rp10.000</option><option value="3">3 hari · Rp25.000</option><option value="7" selected>7 hari · Rp50.000</option><option value="30">30 hari · Rp150.000</option></select>
      <div class="row"><button class="btn-green" onclick="requestPromotion()">Minta Promosi</button>${promo.paymentLink?`<button class="btn-dark" onclick="window.open('${esc(promo.paymentLink)}','_blank')">Bayar Promosi</button>`:''}</div>
      ${promo.promotions.map((x)=>`<p class="muted">${x.days} hari · ${rp(x.price)} · ${esc(x.status)}</p>`).join('')}
      <h3>Tarik Saldo</h3>
      <p class="muted">Hanya jika ada saldo di platform. Donasi yang masuk langsung ke DANA/QRIS kamu tidak perlu ditarik dari sini.</p>
      <label>Jumlah pencairan (min Rp50.000)</label><input id="payoutAmount" type="number" value="50000">
      <button class="btn-green" onclick="requestPayout()">Minta Pencairan</button>
      ${payout.payouts.map((x)=>`<p class="muted">${rp(x.amount)} · ${esc(x.method?.type||'')} ${esc(x.method?.number||'')} · ${esc(x.status)}</p>`).join('')}
      <h3>Alert Donasi</h3>
      <p class="muted">Notifikasi donasi otomatis tampil di channel. Pengaturan teknis hanya untuk OBS, abaikan jika tidak memakai OBS.</p>
      <details><summary class="muted">Pengaturan OBS</summary><p class="muted">POST /api/alerts/${esc(me.username)}<br>Header x-alert-token: <code>${esc(manage.alertToken||'')}</code></p></details>
    </section>

    <section data-dash="profil" class="hidden">
      <h3>${t('profile')}</h3>
      <label>Username</label>
      <div class="row"><input id="newUsername" value="${esc(me.username)}" style="flex:1;margin:0"><button class="btn-dark" onclick="changeUsername()">Ubah Username</button></div>
      <p class="muted">Username untuk link channel: liveky.streaming/@username</p>
      <label>${t('displayName')}</label><input id="displayName" value="${esc(me.displayName||'')}">
      <label>${t('bio')}</label><textarea id="bio" rows="3">${esc(me.bio||'')}</textarea>
      <label>${t('avatar')}</label>
      <img id="avatarPreview" class="previewAvatar" src="${esc(me.avatar||'')}" style="${me.avatar?'':'display:none'}">
      <input id="avatarFile" type="file" accept="image/*" onchange="readImage(this,'avatar')">
      <p class="muted">Foto profil langsung tersimpan otomatis setelah dipilih.</p>
      <label>${t('banner')}</label>
      <img id="bannerPreview" class="previewBanner" src="${esc(me.banner||'')}" style="${me.banner?'':'display:none'}">
      <input id="bannerFile" type="file" accept="image/*" onchange="readImage(this,'banner')">
      <h3>Link Sosial Media</h3>
      <label>YouTube</label><input id="socialYoutube" value="${esc(me.socials?.youtube||'')}" placeholder="https://youtube.com/@...">
      <label>X / Twitter</label><input id="socialX" value="${esc(me.socials?.x||'')}" placeholder="https://x.com/...">
      <label>TikTok</label><input id="socialTiktok" value="${esc(me.socials?.tiktok||'')}" placeholder="https://tiktok.com/@...">
      <label>Facebook</label><input id="socialFacebook" value="${esc(me.socials?.facebook||'')}" placeholder="https://facebook.com/...">
      <label>Instagram</label><input id="socialInstagram" value="${esc(me.socials?.instagram||'')}" placeholder="https://instagram.com/...">
      <input id="socialLinks" type="hidden" value="${esc(me.socialLinks||'')}">
      <h3>Link Donasi</h3>
      <label>Saweria</label><input id="donateSaweria" value="${esc(me.donationLinks?.saweria||'')}" placeholder="https://saweria.co/...">
      <label>Trakteer</label><input id="donateTrakteer" value="${esc(me.donationLinks?.trakteer||'')}" placeholder="https://trakteer.id/...">
      <label>BagiBagi</label><input id="donateBagibagi" value="${esc(me.donationLinks?.bagibagi||'')}" placeholder="https://bagibagi.co/...">
      <label>Sociabuzz</label><input id="donateSociabuzz" value="${esc(me.donationLinks?.sociabuzz||'')}" placeholder="https://sociabuzz.com/...">
      <label>QRIS / Link Lainnya</label><input id="donateQris" value="${esc(me.donationLinks?.qris||'')}" placeholder="https://...">
      <input id="donationLink" type="hidden" value="${esc(me.donationLink||'')}">
      <h3>Jadwal & Keamanan</h3>
      <label>${t('schedule')}</label><input id="nextLiveAt" type="datetime-local" value="${esc((me.nextLiveAt||'').slice(0,16))}">
      <label>${t('scheduleTitle')}</label><input id="nextLiveTitle" value="${esc(me.nextLiveTitle||'')}">
      <label>Email</label><input id="email" value="${esc(me.email||'')}">
      <p class="muted">Email verified: ${me.emailVerified?'ya':'belum'}</p>
      <button class="btn-dark" onclick="setup2fa()">Aktifkan 2FA</button>
      <p id="twofaBox" class="muted"></p>
      <label>Emote khusus (pisah koma)</label><input id="customEmotes" value="${esc((me.customEmotes||[]).join(', '))}" placeholder="GG, POG, GAS">
      <label>Raid/host ke channel</label><input id="raidTarget" value="${esc(me.raidTarget||'')}" placeholder="username tujuan">
    </section>

    <section data-dash="moderasi" class="hidden">
      <h3>${t('moderation')}</h3>
      <label>${t('moderators')}</label><input id="moderators" value="${esc((me.moderators||[]).join(', '))}">
      <label>${t('bannedWords')}</label><input id="bannedWords" value="${esc(me.bannedWords||'')}">
      <label><input type="checkbox" id="antiBot" style="width:auto" ${me.antiBot!==false?'checked':''}> ${t('antiBot')}</label>
      <label>${t('slowMode')}</label><input id="slowMode" type="number" min="0" max="120" value="${me.slowMode||0}">
      <p class="muted">Chat commands: /ban user · /unban user · /timeout user 10 · /slow 5 · /mod user · /unmod user · /clear</p>
      <h3>Polling / Prediksi</h3>
      <label>Pertanyaan</label><input id="pollQuestion">
      <label>Pilihan (pisah koma)</label><input id="pollOptions" placeholder="Menang, Kalah">
      <button class="btn-dark" onclick="createPoll()">Mulai Polling</button>
      <h3>Stream Key (RTMP)</h3>
      <p class="muted">${t('prismSub')}</p>
      <p>${t('server')}: <code>${esc(me.rtmpUrl||'')}</code></p>
      <p>Stream key: <code id="skey">${esc(me.streamKey||'')}</code></p>
      <p class="muted">${t('keySecret')}</p>
      <button class="btn-dark" onclick="regenKey()">${t('regen')}</button>
    </section>

    <p class="err" id="err"></p>
    <div class="saveBar">
      <button class="btn-green" style="flex:1;padding:14px" onclick="saveChannel()">Simpan Perubahan</button>
      <button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">${t('viewChannel')}</button>
    </div>
  </div>`;
  dashTab(tab);
}
async function setup2fa(){const d=await api('/api/me/2fa/setup',{method:'POST'});document.getElementById('twofaBox').textContent='Secret 2FA: '+d.secret+' | '+d.otpauth;}
async function createPoll(){await api('/api/channels/'+encodeURIComponent(me.username)+'/poll',{method:'POST',body:JSON.stringify({question:document.getElementById('pollQuestion').value,options:document.getElementById('pollOptions').value.split(',')})});toast('Polling aktif');}
async function requestPayout(){try{await api('/api/me/payout',{method:'POST',body:JSON.stringify({amount:+document.getElementById('payoutAmount').value})});toast(t('pending'));dashboard('duit');}catch(e){alert(e.message);}}
async function requestPromotion(){try{const d=await api('/api/me/promotion',{method:'POST',body:JSON.stringify({days:+document.getElementById('promoDays').value})});showPaymentMethods('Pembayaran Promosi',d.paymentMethods,d.paymentLink,d.qrisImage);toast(t('pending'));dashboard('duit');}catch(e){alert(e.message);}}
async function manageAction(kind,id,action){await api(`/api/me/${kind}/${id}/${action}`,{method:'POST'});dashboard('ringkasan');}
const val=(id)=>document.getElementById(id)?.value??'';
const chk=(id)=>!!document.getElementById(id)?.checked;
async function saveChannel(){
  for(let i=0;i<20;i++){
    const af=document.getElementById('avatarFile'),bf=document.getElementById('bannerFile');
    if((!af?.files?.length||avatarData)&&(!bf?.files?.length||bannerData))break;
    await new Promise((r)=>setTimeout(r,150));
  }
  try{
    me=await api('/api/me/channel',{method:'PUT',body:JSON.stringify({
      title:me.title,category:me.category,
      memberPrice:+val('memberPrice'),memberLink:val('memberLink'),memberOnlyChat:chk('memberOnlyChat'),
      displayName:val('displayName'),bio:val('bio'),socialLinks:val('socialLinks'),donationLink:val('donationLink'),
      socials:{youtube:val('socialYoutube'),x:val('socialX'),tiktok:val('socialTiktok'),facebook:val('socialFacebook'),instagram:val('socialInstagram')},
      donationLinks:{saweria:val('donateSaweria'),trakteer:val('donateTrakteer'),bagibagi:val('donateBagibagi'),sociabuzz:val('donateSociabuzz'),qris:val('donateQris')},
      paymentMethods:parsePaymentMethods(val('paymentMethods')),email:val('email'),customEmotes:val('customEmotes'),
      membershipTiers:val('membershipTiers'),raidTarget:val('raidTarget'),nextLiveAt:val('nextLiveAt'),nextLiveTitle:val('nextLiveTitle'),
      moderators:val('moderators'),bannedWords:val('bannedWords'),slowMode:+val('slowMode'),antiBot:chk('antiBot'),
      avatarData,bannerData,qrisData})});
    avatarData='';bannerData='';qrisData='';
    await loadMe();toast(t('saved'));
    const err=document.getElementById('err');if(err){err.style.color='var(--green)';err.textContent=t('saved');}
  }catch(e){const err=document.getElementById('err');if(err)err.textContent=e.message;else alert(e.message);}
}
async function regenKey(){
  if(!confirm(t('regenConfirm')))return;
  const d=await api('/api/me/streamkey/regenerate',{method:'POST'});
  me.streamKey=d.streamKey;document.getElementById('skey').textContent=d.streamKey;
}
async function studioPage(){
  if(!me)return authPage('login');
  if(me.role==='viewer'){app.innerHTML=`<div class="panel"><h2>Kamu penonton</h2><p class="muted">Akun penonton tidak bisa live. Kalau ingin live, upgrade jadi streamer dulu.</p><button class="btn-green" onclick="becomeStreamer()">Jadi Streamer</button></div>`;return;}
  const[{categories}]=await Promise.all([api('/api/categories')]);
  app.innerHTML=`
  <div class="studioGrid">
    <div>
      <h2>Stream Manager</h2>
      <div class="metricStrip">
        <div><small>Status</small><b id="mStatus">${me.live?'LIVE':'Offline'}</b></div>
        <div><small>Penonton</small><b>${fmtNum(me.viewers||0)}</b></div>
        <div><small>Pengikut</small><b>${fmtNum(me.followers||0)}</b></div>
        <div><small>Member</small><b>${fmtNum(me.members||0)}</b></div>
        <div><small>Tayangan</small><b>${me.views||0}</b></div>
      </div>
      <div class="row">${avatarHtml(me,40)}<span><b>${esc(me.displayName||me.username)}</b><br><span class="muted">@${esc(me.username)}</span></span></div>
      <label>${t('liveTitle')}</label><input id="studioTitle" value="${esc(me.title||'')}">
      <label>${t('category')}</label><select id="studioCategory">${categories.map((c)=>`<option ${c===me.category?'selected':''}>${esc(c)}</option>`).join('')}</select>
      <div class="row"><button class="btn-green" onclick="saveStudio()">Simpan Judul &amp; Kategori</button>
      <button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">Lihat Channel Saya</button></div>
      <h3>Live langsung dari aplikasi</h3>
      <video id="camPreview" autoplay muted playsinline></video>
      <div class="row" style="margin-top:10px">
        <button class="btn-dark" onclick="openCamera()">📷 Buka Kamera</button>
        <button class="btn-dark" onclick="flipCamera()">🔄 Balik Kamera</button>
        <button class="btn-dark" onclick="openScreen()">🖥 Share Layar PC</button>
        <button class="btn-green" id="directLiveBtn" onclick="toggleDirectLive()">Mulai Live Sekarang</button>
      </div>
      <p class="muted" id="directLiveStatus">Kamera HP langsung live di Liveky, tanpa PRISM/aplikasi lain. Izinkan kamera dan mikrofon saat diminta.</p>
      <h3>${t('howLive')}</h3>
      <ol>
        <li>Buka aplikasi <b>PRISM Live Studio</b></li>
        <li>Klik <b>Ready</b>, pilih <b>Custom RTMP</b></li>
        <li>Server isi: <code>${esc(me.rtmpUrl||'')}</code> <button class="btn-dark" onclick="navigator.clipboard.writeText('${esc(me.rtmpUrl||'')}')">Salin</button></li>
        <li>Stream Key isi: <code>${esc(me.streamKey||'')}</code> <button class="btn-dark" onclick="navigator.clipboard.writeText('${esc(me.streamKey||'')}')">Salin</button></li>
        <li>Klik <b>Go Live</b> di PRISM</li>
      </ol>
      <p class="muted">Stream key rahasia, jangan dibagikan. Setelah Go Live di PRISM, channel kamu otomatis tampil LIVE di beranda Liveky.</p>
      <p class="err" id="studioErr"></p>
    </div>
    <div class="chat">
      <div class="chatHead"><span>${t('liveChat')}</span></div>
      <div class="msgs" id="studioChat"></div>
      <form onsubmit="event.preventDefault();sendStudioChat()">
        <input id="studioChatInput" placeholder="${t('chatPlaceholder')}">
        <button class="btn-green send" aria-label="${t('send')}"><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M3 11.5 21 3l-6.5 18-2.7-7.3z"/></svg></button>
      </form>
      <div style="padding:12px" class="row"><button class="btn-dark" onclick="go('#/dashboard')">Dashboard</button><button class="btn-dark" onclick="go('#/channel/${esc(me.username)}')">Channel</button></div>
    </div>
  </div>`;
  connectStudioChat();
}
function connectStudioChat(){
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws?channel='+encodeURIComponent(me.username));
  ws.onmessage=(e)=>{const m=JSON.parse(e.data);const box=document.getElementById('studioChat');if(!box)return;
    if(m.type==='history')box.innerHTML=m.messages.map(chatLine).join('');
    if(m.type==='chat')box.insertAdjacentHTML('beforeend',chatLine(m));
    if(m.type==='live'){const s=document.getElementById('mStatus');if(s)s.textContent=m.live?'LIVE':'Offline';}
    box.scrollTop=box.scrollHeight;};
}
function sendStudioChat(){const i=document.getElementById('studioChatInput');if(ws&&i.value.trim()){ws.send(JSON.stringify({type:'chat',text:i.value.trim()}));i.value='';}}
let camStream=null,camFacing='user',mediaRecorder=null,liveSocket=null,directLive=false;
async function openCamera(){
  camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:camFacing,width:{ideal:720},height:{ideal:1280}},audio:true});
  const v=document.getElementById('camPreview');v.srcObject=camStream;v.style.aspectRatio='9/16';
}
async function openScreen(){
  const status=document.getElementById('directLiveStatus');
  if(!navigator.mediaDevices?.getDisplayMedia){ const m='Share layar hanya bisa di Chrome/Edge PC. Di HP pakai Buka Kamera atau PRISM.'; if(status)status.textContent=m; alert(m); return; }
  let screen;
  try{ screen=await navigator.mediaDevices.getDisplayMedia({video:{width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}},audio:true}); }
  catch(e){ const m='Share layar dibatalkan atau tidak diizinkan browser. Di HP pakai Buka Kamera atau PRISM.'; if(status)status.textContent=m; alert(m); return; }
  try{
    const mic=await navigator.mediaDevices.getUserMedia({audio:true});
    const ctx=new AudioContext();const dest=ctx.createMediaStreamDestination();
    if(screen.getAudioTracks().length)ctx.createMediaStreamSource(screen).connect(dest);
    ctx.createMediaStreamSource(mic).connect(dest);
    camStream=new MediaStream([...screen.getVideoTracks(),...dest.stream.getAudioTracks()]);
  }catch{camStream=screen;}
  const v=document.getElementById('camPreview');v.srcObject=camStream;v.style.aspectRatio='16/9'; if(status)status.textContent='Layar siap. Klik Mulai Live Sekarang.';
}
async function flipCamera(){camFacing=camFacing==='user'?'environment':'user';camStream?.getTracks().forEach((tr)=>tr.stop());await openCamera();}
async function toggleDirectLive(){
  const status=document.getElementById('directLiveStatus'),btn=document.getElementById('directLiveBtn');
  if(directLive){mediaRecorder?.stop();liveSocket?.send(JSON.stringify({type:'stop'}));directLive=false;btn.textContent='Mulai Live Sekarang';status.textContent='Live selesai.';return;}
  if(!camStream)await openCamera();
  await saveStudio();
  liveSocket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live-ws');
  liveSocket.binaryType='arraybuffer';
  liveSocket.onopen=()=>{
    liveSocket.send(JSON.stringify({type:'start',title:document.getElementById('studioTitle').value,category:document.getElementById('studioCategory').value}));
    const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')?'video/webm;codecs=vp8,opus':'video/webm';
    mediaRecorder=new MediaRecorder(camStream,{mimeType:mime,videoBitsPerSecond:2500000,audioBitsPerSecond:96000});
    mediaRecorder.ondataavailable=async(e)=>{if(e.data.size&&liveSocket.readyState===1)liveSocket.send(await e.data.arrayBuffer());};
    mediaRecorder.start(1000);
    directLive=true;btn.textContent='Berhenti Live';status.textContent='🔴 LIVE sekarang di channel kamu. Jangan tutup halaman ini.';
    const ms=document.getElementById('mStatus');if(ms)ms.textContent='LIVE';
  };
  liveSocket.onclose=()=>{if(directLive){directLive=false;btn.textContent='Mulai Live Sekarang';status.textContent='Koneksi live terputus.';}};
}
async function saveStudio(){
  try{
    const d=await api('/api/me/channel',{method:'PUT',body:JSON.stringify({title:document.getElementById('studioTitle').value,category:document.getElementById('studioCategory').value})});
    me={...me,...d};
    const e=document.getElementById('studioErr');e.style.color='var(--green)';e.textContent=t('saved');
  }catch(e){document.getElementById('studioErr').textContent=e.message;}
}
async function adminPage(){
  const d=await api('/api/admin').catch((e)=>{app.innerHTML=`<div class="panel"><p>${esc(e.message)}</p></div>`;return null;});
  if(!d)return;
  app.innerHTML=`<div class="panel wide"><h2>${t('admin')}</h2>
  <p>${d.stats.users} users · ${d.stats.live} live · ${d.stats.reports} reports · ${d.stats.members} memberships · ${d.stats.donations} donations</p>
  <h3>Penghasilan Pemilik</h3><p>Iklan ${rp(d.revenue?.ads)} · Promosi ${rp(d.revenue?.promotions)} · Total ${rp((d.revenue?.ads||0)+(d.revenue?.promotions||0))}</p>
  <h3>Iklan</h3>
  <label>Judul iklan</label><input id="adTitle"><label>URL gambar</label><input id="adImage"><label>URL tujuan</label><input id="adLink">
  <label>Penempatan</label><select id="adPlacement"><option value="home">Beranda</option><option value="channel">Halaman channel</option></select>
  <label>Harga dibayar (Rp)</label><input id="adPrice" type="number" value="100000"><label>Durasi hari</label><input id="adDays" type="number" value="30">
  <button class="btn-green" onclick="createAd()">Pasang Iklan</button>
  ${(d.ads||[]).map((a)=>`<div class="listRow"><span class="grow">${esc(a.title)} · ${esc(a.placement)} · ${rp(a.price)} · ${a.active?'aktif':'nonaktif'} · s/d ${new Date(a.endsAt).toLocaleDateString()}</span><button class="btn-dark" onclick="adAction('${esc(a.id)}','toggle')">${a.active?'Matikan':'Aktifkan'}</button><button class="btn-danger" onclick="adAction('${esc(a.id)}','delete')">Hapus</button></div>`).join('')}
  <h3>Promosi Channel</h3>
  <label>Metode pembayaran ke pemilik (satu baris satu metode)</label>
  <textarea id="ownerPaymentMethods" rows="6" placeholder="DANA | 08xxxxxxxxxx | Nama&#10;ShopeePay | 08xxxxxxxxxx | Nama&#10;GoPay | 08xxxxxxxxxx | Nama&#10;Bank | 1234567890 | Nama&#10;QRIS | | Nama | https://link-qris">${esc(paymentMethodsText(d.settings?.paymentMethods))}</textarea>
  <label>Gambar QRIS pemilik</label><input type="file" accept="image/*" onchange="readQris(this)">
  <label>Link pembayaran promosi ke pemilik</label><input id="promoPayLink" value="${esc(d.settings?.promotionPaymentLink||'')}" placeholder="https://saweria.co/...">
  <label>Potongan platform %</label><input id="platformFeePct" type="number" value="${esc(d.settings?.platformFeePct??10)}">
  <button class="btn-dark" onclick="saveAdminSettings()">Simpan Pengaturan Pemilik</button>
  ${(d.promotions||[]).map((x)=>`<div class="listRow"><span class="grow">@${esc(x.channel)} · ${x.days} hari · ${rp(x.price)} · ${esc(x.status)}</span>${x.status==='pending'?`<button class="btn-green" onclick="promoAction('${esc(x.id)}','approve')">Setujui</button><button class="btn-dark" onclick="promoAction('${esc(x.id)}','reject')">Tolak</button>`:''}</div>`).join('')||'<p class="muted">-</p>'}
  <h3>Sistem</h3><p class="muted">CDN ${d.config?.cdn?'aktif':'belum'} · Payment webhook ${d.config?.paymentWebhook?'aktif':'belum'} · AI moderation ${d.config?.aiModeration?'aktif':'belum'} · Domain ${esc(d.config?.publicUrl||'belum')}</p>
  <div class="row"><button class="btn-dark" onclick="makeBackup()">Backup Database</button><a class="btn-dark" style="padding:10px 16px;border-radius:12px;text-decoration:none" href="/api/admin/backup/download">Download Backup</a></div>
  <h3>Ledger Payment Gateway</h3>${(d.ledger||[]).map((x)=>`<p class="muted">${esc(x.type)} @${esc(x.channel)} ${rp(x.amount)} fee ${rp(x.fee)} net ${rp(x.net)}</p>`).join('')||'<p class="muted">-</p>'}
  <h3>Pencairan Streamer</h3>
  <label>Username streamer</label><input id="creditUser"><label>Tambah saldo platform (Rp)</label><input id="creditAmount" type="number">
  <button class="btn-dark" onclick="creditStreamer()">Tambah Saldo</button>
  ${(d.payouts||[]).map((x)=>`<div class="listRow"><span class="grow">@${esc(x.channel)} · ${rp(x.amount)} · ${esc(x.method?.type||'')} ${esc(x.method?.number||'')} ${esc(x.method?.name||'')} · ${esc(x.status)}</span>${x.status==='pending'?`<button class="btn-green" onclick="payoutAction('${esc(x.id)}','paid')">Sudah Ditransfer</button><button class="btn-dark" onclick="payoutAction('${esc(x.id)}','reject')">Tolak</button>`:''}</div>`).join('')||'<p class="muted">-</p>'}
  <h3>Users</h3>${d.users.map((u)=>`<div class="listRow"><span class="grow">@${esc(u.username)} ${u.live?'🔴':''} ${u.suspended?'⛔':''} · ${u.followers} ${t('followers')} · ${u.views} ${t('views')}</span><button class="btn-dark" onclick="adminSuspend('${esc(u.username)}')">${u.suspended?'Unsuspend':'Suspend'}</button></div>`).join('')}
  <h3>Reports</h3>${d.reports.map((r)=>`<div class="listRow"><span class="grow">@${esc(r.channel)} by @${esc(r.by)}: ${esc(r.reason)} (${esc(r.status)})</span>${r.status==='open'?`<button class="btn-dark" onclick="adminResolve('${esc(r.id)}')">Resolve</button>`:''}</div>`).join('')||'<p class="muted">-</p>'}</div>`;
}
async function createAd(){await api('/api/admin/ads',{method:'POST',body:JSON.stringify({title:val('adTitle'),imageUrl:val('adImage'),linkUrl:val('adLink'),placement:val('adPlacement'),price:+val('adPrice'),days:+val('adDays')})});adminPage();}
async function adAction(id,action){await api(`/api/admin/ads/${id}/${action}`,{method:'POST'});adminPage();}
async function saveAdminSettings(){await api('/api/admin/settings',{method:'PUT',body:JSON.stringify({promotionPaymentLink:val('promoPayLink'),paymentMethods:parsePaymentMethods(val('ownerPaymentMethods')),qrisData,platformFeePct:+val('platformFeePct')})});qrisData='';toast(t('saved'));}
async function promoAction(id,action){await api(`/api/admin/promotions/${id}/${action}`,{method:'POST'});adminPage();}
async function makeBackup(){const d=await api('/api/admin/backup',{method:'POST'});alert('Backup '+d.file);}
async function creditStreamer(){await api('/api/admin/credit',{method:'POST',body:JSON.stringify({username:val('creditUser'),amount:+val('creditAmount')})});adminPage();}
async function payoutAction(id,action){await api(`/api/admin/payouts/${id}/${action}`,{method:'POST'});adminPage();}
async function adminSuspend(name){await api(`/api/admin/users/${name}/suspend`,{method:'POST'});adminPage();}
async function adminResolve(id){await api(`/api/admin/reports/${id}/resolve`,{method:'POST'});adminPage();}
async function route(){
  if(ws){ws.close();ws=null;}
  clearInterval(hlsTimer);
  document.querySelector('.profileMenu')?.remove();
  const h=location.hash||'#/';
  const isHome=h==='#/'||h==='#';
  document.getElementById('navHome')?.classList.toggle('on',isHome);
  document.getElementById('sideHome')?.classList.toggle('on',isHome);
  if(isHome)return home();
  if(h.startsWith('#/login')){authPage('login');const q=new URLSearchParams(h.split('?')[1]||'');if(q.get('social'))document.getElementById('err').textContent=q.get('social')==='failed'?t('socialFailed'):t('socialOff');return;}
  if(h==='#/register')return authPage('register');
  if(h==='#/dashboard')return dashboard('ringkasan');
  if(h==='#/settings')return dashboard('profil');
  if(h==='#/studio')return studioPage();
  if(h==='#/notifications')return notificationsPage();
  if(h==='#/rules')return rulesPage();
  if(h==='#/admin')return adminPage();
  const m=/^#\/channel\/([a-z0-9_]+)$/.exec(h);
  if(m)return channelPage(m[1]);
  return home();
}
window.addEventListener('hashchange',route);
applyLang();
loadMe().then(route);
