# Tengri online server

Node.js server for online games. It uses the same game engine as the app (`../src/game`),
resolves every turn itself and sends each player only what their fog of war allows.

## Run on a Contabo (or any Linux) server with Docker

```bash
# once: install Docker
curl -fsSL https://get.docker.com | sh

# get the code
git clone https://github.com/HRamil/tengri-rise-of-khans.git
cd tengri-rise-of-khans

# build and start (data is kept in server/data)
docker compose -f server/docker-compose.yml up -d --build

# check
curl http://localhost:3000/api/health
```

Open port 3000 in the firewall if it is on (`ufw allow 3000`).
In the app: **Online → Server ünvanı** → `http://YOUR_SERVER_IP:3000`.

Update after `git pull`:

```bash
docker compose -f server/docker-compose.yml up -d --build
```

## Without Docker

```bash
cd server && npm ci && npm start          # PORT=3000, DATA_DIR=./data
```

Keep it running with pm2: `npm i -g pm2 && pm2 start "npm start" --name tengri && pm2 save`.

## HTTPS (needed for store builds)

Expo Go accepts plain `http://`, but App Store / Play Store builds need `https://`.
Point a domain (e.g. `tengri.example.com`) at the server and put Caddy in front:

```
# /etc/caddy/Caddyfile
tengri.example.com {
  reverse_proxy localhost:3000
}
```

`apt install caddy`, then use `https://tengri.example.com` in the app. Caddy gets the
certificate by itself and also proxies the WebSocket (`/ws`).

## API

| Method | Path | |
|---|---|---|
| POST | /api/register `{name}` | new account → `{token}` |
| POST | /api/games `{civId,sizeId,aiCount,maxHumans,turnSeconds}` | create, returns 6-digit `code` |
| POST | /api/games/join `{code,civId}` | join a lobby |
| GET | /api/games | my games |
| POST | /api/games/:id/start | host starts |
| GET | /api/games/:id/state?since=round | fogged view + last round replay |
| POST | /api/games/:id/orders `{round,orders}` | send this round's orders |
| WS | /ws?token= | `{type:'game',id}` pings when something changes |

`npm test` runs an end-to-end smoke test (two players, four rounds).
