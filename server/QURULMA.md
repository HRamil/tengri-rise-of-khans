# Tengri serverini VPS-də qurmaq (Ramil üçün)

Server: `217.76.62.247` · istifadəçi: `ramil` · SSH adı: `ocaq-vps` · port: **1313**

Bütün addımlar `ramil` hesabında edilir — **sudo/root lazım deyil**.
Əvvəlcə SSH açarı təlimatını bitir ki, `ssh ocaq-vps` işləsin.

---

## 1. Serverə qoşul

Windows PowerShell:

```powershell
ssh ocaq-vps
```

Bundan sonrakı əmrlər serverdə (`ramil@vmi3212468:~$`) yazılır.

## 2. Serverə GitHub-dan oxumaq icazəsi ver (bir dəfə)

Repo gizli olduğu üçün server üçün ayrıca, **ancaq oxumaq** icazəsi olan açar yaradırıq:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/tengri_deploy -N "" -C "tengri-server"
cat ~/.ssh/tengri_deploy.pub
```

Çıxan sətri (`ssh-ed25519 AAAA... tengri-server`) kopyala, sonra GitHub-da:
**HRamil/tengri-rise-of-khans → Settings → Deploy keys → Add deploy key**
- Title: `ocaq-vps`
- Key: kopyaladığın sətir
- **Allow write access** işarələmə (ancaq oxumaq)

Serverdə GitHub üçün qısa ad əlavə et:

```bash
cat >> ~/.ssh/config <<'EOF'
Host github-tengri
    HostName github.com
    User git
    IdentityFile ~/.ssh/tengri_deploy
    IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config
ssh -T github-tengri      # "successfully authenticated" yazmalıdır (ilk dəfə "yes" de)
```

Bu açar ancaq bu repo üçündür və ancaq oxuya bilər; başqa yerdə istifadə etmə.

## 3. Kodu yüklə

```bash
cd ~
git clone github-tengri:HRamil/tengri-rise-of-khans.git
cd tengri-rise-of-khans
```

## 4. E-poçt ayarları

```bash
cp server/.env.example server/.env
nano server/.env
```

Doldur:

```
PORT=1313
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=ramilhasanov.web@gmail.com
SMTP_PASS=<YENİ Gmail tətbiq parolu>
MAIL_FROM=ramilhasanov.web@gmail.com
```

Yadda saxla: `Ctrl+O`, `Enter`, çıx: `Ctrl+X`.
Bu fayl ancaq serverdə qalır, GitHub-a getmir.

## 5. Serveri işə sal

```bash
bash server/deploy.sh
```

Skript özü baxır:
- **Docker** sənin hesabında işləyirsə → Docker ilə qurur;
- işləmirsə → Node.js-i ev qovluğuna qurur (sudo-suz) və **pm2** ilə arxa planda işlədir,
  server yenidən başlayanda da özü qalxsın deyə istifadəçi crontab-ına yazır.

Sonda `Hazırdır!` və `{"ok":true,...}` görməlisən.
SSH-ı bağlaya bilərsən — server işləməyə davam edir (tmux lazım deyil).

## 6. Kənardan yoxla

Windows PowerShell-də (serverdə yox):

```powershell
curl.exe http://217.76.62.247:1313/api/health
```

- `{"ok":true,...}` gəldisə — hər şey hazırdır.
- Cavab gəlmirsə, serverin firewall-u 1313 portunu bağlayır. Bunu açmaq üçün root lazımdır —
  **admin-dən xahiş et**: `sudo ufw allow 1313/tcp` (və ya Contabo panelində firewall varsa, orada 1313/TCP-ni aç).

## 7. Domen: https://api.ocaq.net

Tətbiq serverə `https://api.ocaq.net` ünvanı ilə qoşulur (IP görünmür, HTTPS var).
WebSocket da eyni ünvandadır: `wss://api.ocaq.net/ws`. İki yoldan biri:

### A) Cloudflare Tunnel (port açmaq və sudo lazım deyil)

`ocaq.net`-in DNS-i Cloudflare-dədirsə:

1. Cloudflare → **Zero Trust → Networks → Tunnels → Create a tunnel** → növ: **Cloudflared** → ad: `tengri`.
2. Göstərilən əmrdəki uzun **token**-i kopyala (`--token` sözündən sonrakı hissə). Heç kimə göndərmə.
3. **Public Hostname** əlavə et: Subdomain `api`, Domain `ocaq.net`, Service: **HTTP** → `tengri:1313`.
4. Serverdə `nano server/.env` → sətir əlavə et: `CLOUDFLARE_TUNNEL_TOKEN=<token>` → saxla.
5. `bash server/deploy.sh` — skript tuneli də işə salacaq.

### B) Admin-in nginx-i ilə

`ocaq.net` başqa yerdədirsə və serverdə nginx varsa, admin-dən xahiş et:
DNS-də `api.ocaq.net` üçün **A** qeydi → `217.76.62.247`, sonra nginx-ə bu blok və `certbot --nginx -d api.ocaq.net`:

```nginx
server {
    server_name api.ocaq.net;
    location / {
        proxy_pass http://127.0.0.1:1313;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 3600s;
    }
}
```

Yoxlama (Windows-da): `curl.exe https://api.ocaq.net/api/health` → `{"ok":true,...}`

## 8. Tətbiqdə

Heç nə yazmaq lazım deyil — tətbiq özü `https://api.ocaq.net`-ə qoşulur.
Qeydiyyat: istifadəçi adı + e-poçt + şifrə → e-poçta gələn kod.

## Yeniləmə (kodu dəyişəndən sonra)

Windows PowerShell-dən bir sətirlə:

```powershell
ssh ocaq-vps "cd ~/tengri-rise-of-khans && bash server/deploy.sh"
```

## Loglar və idarəetmə

Node/pm2 ilə işləyirsə (serverdə):

```bash
cd ~/tengri-rise-of-khans/server
node_modules/.bin/pm2 status
node_modules/.bin/pm2 logs tengri       # çıxmaq: Ctrl+C
node_modules/.bin/pm2 restart tengri
```

Docker ilə işləyirsə:

```bash
cd ~/tengri-rise-of-khans
docker compose -f server/docker-compose.yml logs -f
docker compose -f server/docker-compose.yml restart
```

Oyunlar və hesablar `server/data/` qovluğunda saxlanılır — onu silmə.

## Təhlükəsizlik

- Gmail tətbiq parolu, SSH private key və passphrase heç kimə göndərilmir (Claude-a da).
- Söhbətdə paylaşılan köhnə Gmail tətbiq parolunu Google hesabından sil, yenisini yarat və ancaq `server/.env`-ə yaz.
- Mağaza (App Store / Play Store) versiyası üçün HTTPS lazım olacaq: domen + Caddy (bax `README.md`). Bunu admin quracaq, çünki 80/443 portları root tələb edir.
