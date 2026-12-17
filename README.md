# Liveky Streaming — Platform Multi-Streamer

Platform streaming kaya Kick versi entheng: akeh streamer, saben wong duwe
channel + stream key dewek, beranda channel live, kategori, follow, chat
realtime. Siji proses Node.js + ffmpeg passthrough, dirancang muat neng
Altare Always Free (4 GiB RAM, 125% CPU, 15 GiB disk).

## Fitur

- Daftar/login akun (password di-hash scrypt, sesi cookie HttpOnly)
- Saben user otomatis duwe channel (username = jeneng channel) + stream key acak 32 hex
- Beranda: channel lagi live neng nduwur, filter kategori
  (Just Chatting, IRL, GTA V, Free Fire, Mobile Legends, Musik, Kuliner, Game Lainnya)
- Kaca channel: player HLS (hls.js, jalan neng Chrome Android + Safari),
  judul, kategori, tombol follow, jumlah pengikut + penonton
- Chat realtime per channel (WebSocket), riwayat 50 pesan terakhir
- Dashboard streamer: ganti judul/kategori, deleng alamat RTMP + stream key,
  regenerasi stream key
- Ingest RTMP per stream key (PRISM Live Studio / OBS Custom RTMP),
  stream key salah langsung ditolak
- Data persisten neng `DATA_DIR/db.json` (user, follow, sesi)

## Arsitektur + trade-off

```
PRISM/OBS --RTMP--> node-media-server (port RTMP_PORT)
                         |  postPublish (key valid)
                         v
                    ffmpeg -c copy --> HLS segmen 2 dtk neng DATA_DIR/hls/<channel>/
Browser <--HTTP 8080-- server.js (API + statis + HLS + chat WebSocket)
```

- **Passthrough, dudu transcode.** ffmpeg mung nyalin stream (`-c copy`)
  dadi HLS, CPU meh nol (±1,3% CPU, ±49 MB RAM per stream neng tes lokal).
  Trade-off: ora ana pilihan kualitas (720p/480p) — penonton nampa persis
  bitrate sing dikirim streamer. Nek streamer ngirim 6000 kbps, penonton
  nganggo kuota gedhe lan sing koneksine alon bakal buffering. Saran:
  streamer set PRISM 720p, 1500–2500 kbps.
  Transcode tenanan (gawe versi 480p) mangan kira-kira 50–100% siji core
  per stream neng preset veryfast — neng 125% CPU mung kuat 1 stream,
  mulane ora dipakai.
- **Delay HLS** kira-kira 4–8 detik (segmen 2 dtk). Chat luwih cepet
  sekang video, kuwe normal nggo HLS.
- **Database JSON**, dudu SQLite: entheng, ora butuh native module,
  cukup nggo ewonan user. Nulis atomik (tmp + rename).
- Port internal node-media-server (18081) mung nggo admin API-ne dewek,
  ora perlu dibukak metu.

## Jalan lokal

Butuh Node.js ≥ 20 lan ffmpeg neng PATH.

```bash
cd liveky-platform
npm install
WEB_PORT=8080 RTMP_PORT=1935 DATA_DIR=./data \
PUBLIC_RTMP_URL=rtmp://localhost:1935/live \
node server.js
# bukak http://localhost:8080
```

Tes end-to-end (server jalan dhisik neng port tes):

```bash
WEB_PORT=18080 RTMP_PORT=11935 DATA_DIR=/tmp/liveky-test-data node server.js &
node test-local.js
```

Tes-e gawe 2 akun, follow, kirim stream ffmpeg RTMP, mriksa status live
neng beranda, playlist + segmen HLS, chat WebSocket, lan stream key salah
ditolak. Kabeh kudu PASS.

## Env

| Env | Default | Gunane |
|---|---|---|
| `WEB_PORT` | 8080 | Port web/API/HLS/chat |
| `RTMP_PORT` | 1935 | Port ingest RTMP (neng Altare: 27034) |
| `DATA_DIR` | `./data` | Folder data persisten (neng Altare: `/app/data`) |
| `PUBLIC_RTMP_URL` | `rtmp://localhost:<RTMP_PORT>/live` | Alamat RTMP sing dituduhna neng dashboard |
| `NMS_HTTP_PORT` | 18081 | Port internal node-media-server, aja dibukak metu |

## Deploy neng Altare (ngganti Owncast)

Altare mung nampa image Docker sekang registry publik, dadi image kudu
dipublish dhisik. Dalan gratis: GitHub Container Registry (GHCR).

1. Gawe repo GitHub (publik utawa privat; nek privat, Altare butuh login
   registry — luwih gampang publik, kode iki ora ana rahasiane).
2. Push folder iki menyang repo kuwe.
3. Neng GitHub, gawe Personal Access Token (classic) scope `write:packages`,
   utawa nganggo GitHub Actions nganggo `GITHUB_TOKEN` bawaan:

   ```yaml
   # .github/workflows/docker.yml
   name: docker
   on: [push]
   jobs:
     build:
       runs-on: ubuntu-latest
       permissions: { packages: write, contents: read }
       steps:
         - uses: actions/checkout@v4
         - uses: docker/login-action@v3
           with:
             registry: ghcr.io
             username: ${{ github.actor }}
             password: ${{ secrets.GITHUB_TOKEN }}
         - uses: docker/build-push-action@v6
           with:
             context: .
             push: true
             tags: ghcr.io/<username-github>/liveky-platform:latest
   ```

4. Sawise image kepublish, neng package settings GHCR ganti visibility
   dadi **Public** (ben Altare bisa narik tanpa login).
5. Neng console Altare, app Liveky Streaming > Settings > Image:
   - Image: `ghcr.io/<username-github>/liveky-platform:latest`
   - Port: `8080`
   - Data folder: `/app/data`
   - Start command: kosongna (image command), utawa mung flag env ora bisa —
     env dilewatna Variables:
     - `RTMP_PORT` = `27034`
     - `PUBLIC_RTMP_URL` = `rtmp://sg-sgp07.altare.global:27034/live`
     - `DATA_DIR` = `/app/data`
   - Save, enteni redeploy.
6. Domain `liveky-streaming.go.altare.global` tetep nunjuk port web,
   allocation 27034 tetep nggo RTMP. Streamer live sekang PRISM:
   server `rtmp://sg-sgp07.altare.global:27034/live`,
   stream key sekang dashboard-e dewek-dewek.

**Peringatan:** ngganti image = Owncast ilang. Data Owncast lawas
(setelan, chat) ora kepindah. Channel lawas siji kuwe diganti platform
anyar; user kudu daftar akun dhisik ben bisa live.

## Watesan jujur (125% CPU, 4 GiB RAM)

- **Streamer bareng:** passthrough entheng, 3–5 streamer bareng esih
  masuk akal sekang sisi CPU/RAM. Sing dadi wates tenanan bandwidth metu.
- **Penonton:** saben penonton narik bitrate streamer (mis. 2 Mbps).
  50 penonton = 100 Mbps metu. Altare Always Free ora njamin bandwidth
  semono; realistis-e puluhan penonton per stream, dudu ewonan.
- **Ora ana transcode** = ora ana pilihan kualitas, ora ana thumbnail
  otomatis (beranda nganggo inisial channel), ora ana rekaman/VOD.
- **Chat** riwayat mung neng memori (ilang nek server restart),
  durung ana moderasi/ban/filter kata.
- **Durung ana:** verifikasi email, reset password, upload avatar/banner,
  notifikasi follow, donasi. Akun palsu/spam durung ditangani.
- Siji server = siji titik gagal; nek app restart, kabeh live pedhot.

## Sing ilang nek Owncast diganti

- Kaca channel Owncast sing wis mateng (logo, deskripsi, fediverse)
- Rekaman lan setelan Owncast lawas
- Stream key lawas ora berlaku; saben streamer nganggo key sekang
  akun Liveky-ne dewek

## File

- `server.js` — kabeh backend (API, RTMP, HLS, chat) siji file
- `public/` — frontend mobile-first peteng aksen ijo, tanpa framework
  (`hls.min.js` = hls.js nggo player)
- `Dockerfile` — node:22-alpine + ffmpeg
- `test-local.js` — tes end-to-end lokal
