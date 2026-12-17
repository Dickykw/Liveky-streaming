// Tes end-to-end lokal: 2 akun, follow, stream ffmpeg RTMP, HLS, chat WebSocket.
// Jalanana: node test-local.js   (server kudu wis jalan, deleng README)
const { spawn } = require('child_process');
const WebSocket = require('ws');
const WEB = process.env.TEST_WEB || 'http://127.0.0.1:18080';
const RTMP = process.env.TEST_RTMP || 'rtmp://127.0.0.1:11935/live';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let cookieA = '', cookieB = '';
async function api(path, opts = {}, cookie = '') {
  const r = await fetch(WEB + path, { headers: { 'Content-Type': 'application/json', Cookie: cookie }, ...opts });
  const d = await r.json().catch(() => ({}));
  return { status: r.status, d, setCookie: r.headers.get('set-cookie') || '' };
}
function check(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) process.exitCode = 1;
}
(async () => {
  const suffix = Date.now().toString(36).slice(-5);
  const a = 'streamer' + suffix, b = 'penonton' + suffix;
  let r = await api('/api/register', { method: 'POST', body: JSON.stringify({ username: a, password: 'tes-password-a' }) });
  cookieA = r.setCookie.split(';')[0];
  check('daftar akun streamer', r.status === 201, a);
  r = await api('/api/register', { method: 'POST', body: JSON.stringify({ username: b, password: 'tes-password-b' }) });
  cookieB = r.setCookie.split(';')[0];
  check('daftar akun penonton', r.status === 201, b);

  r = await api(`/api/channels/${a}/follow`, { method: 'POST' }, cookieB);
  check('follow jalan', r.d.following === true && r.d.followers === 1, `followers=${r.d.followers}`);

  r = await api('/api/me', {}, cookieA);
  const key = r.d.user.streamKey;
  check('stream key metu neng dashboard', /^[a-f0-9]{32}$/.test(key));

  // stream tes 25 detik: pola tes + nada, H.264/AAC kaya PRISM
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-re',
    '-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=30',
    '-f', 'lavfi', '-i', 'sine=frequency=440',
    '-t', '25', '-c:v', 'libx264', '-preset', 'veryfast', '-g', '60', '-pix_fmt', 'yuv420p',
    '-b:v', '1500k', '-c:a', 'aac', '-b:a', '96k', '-f', 'flv', `${RTMP}/${key}`]);
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr += d; });

  let liveCh = null;
  for (let i = 0; i < 20 && !liveCh?.live; i++) {
    await sleep(1000);
    r = await api('/api/channels');
    liveCh = r.d.channels.find((c) => c.username === a);
  }
  check('status LIVE metu neng beranda', !!liveCh?.live, JSON.stringify(liveCh));

  const pl = await fetch(`${WEB}/hls/${a}/index.m3u8`);
  const plText = await pl.text();
  check('playlist HLS bisa dijupuk', pl.status === 200 && plText.includes('#EXTM3U'), plText.split('\n').slice(0, 4).join(' | '));
  const seg = (plText.match(/seg\d+\.ts/) || [])[0];
  const segRes = seg ? await fetch(`${WEB}/hls/${a}/${seg}`) : null;
  const segBytes = segRes ? (await segRes.arrayBuffer()).byteLength : 0;
  check('segmen HLS ana isine', !!seg && segBytes > 10000, `${seg} ${segBytes} bytes`);

  // chat: penonton kirim, streamer nampa
  const wsUrl = WEB.replace('http', 'ws') + `/ws?channel=${a}`;
  const wsB = new WebSocket(wsUrl, { headers: { Cookie: cookieB } });
  const wsA = new WebSocket(wsUrl, { headers: { Cookie: cookieA } });
  const got = new Promise((resolve) => {
    wsA.on('message', (raw) => { const m = JSON.parse(raw); if (m.type === 'chat') resolve(m); });
    setTimeout(() => resolve(null), 8000);
  });
  await Promise.all([wsA, wsB].map((w) => new Promise((res) => w.on('open', res))));
  await sleep(300);
  wsB.send(JSON.stringify({ type: 'chat', text: 'Halo sekang penonton!' }));
  const msg = await got;
  check('chat WebSocket jalan', msg?.text === 'Halo sekang penonton!' && msg?.from === b, JSON.stringify(msg));
  wsA.close(); wsB.close();

  // stream key salah kudu ditolak
  const bad = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-re',
    '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15', '-t', '5',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-f', 'flv', `${RTMP}/key-salah-ora-ana`]);
  const badExit = await new Promise((res) => { bad.on('exit', res); setTimeout(() => { bad.kill(); res('timeout'); }, 12000); });
  check('stream key salah ditolak', badExit !== 0, `ffmpeg exit=${badExit}`);

  ff.kill('SIGTERM');
  if (ffErr) console.log('ffmpeg stderr:', ffErr.slice(0, 300));
  console.log(process.exitCode ? 'ANA SING GAGAL' : 'KABEH TES LULUS');
})();
