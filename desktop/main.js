// Tengri for Windows: a window that runs the game's web build.
//
// The game itself (the web build) ships inside the installer, so the game works offline
// from the first start. Updates do not need a new installer: on start (and every 30 minutes)
// the app asks the game server for version.json; when a newer build is out, a bar
// "Yeni versiya var · Yenilə" appears at the top. Pressing it downloads web.zip, checks it,
// unpacks it next to the app's data and reloads the window. The installer is needed only once.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const AdmZip = require('adm-zip');

/** Where updates come from (the game server serves deploy's desktop-dist files here) */
const UPDATE_BASE = process.env.TENGRI_UPDATE_BASE || 'https://api.ocaq.net/ramilisaugur/desktop';
const CHECK_EVERY = 30 * 60 * 1000;

// the game is served from app://tengri/… so that its routes (/game, /civ…) and localStorage work
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

const BUILT_IN = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, 'web');
const UPDATES = () => path.join(app.getPath('userData'), 'web');

const readJson = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return undefined;
  }
};

/** The newest game build on this computer: a downloaded update, or the one inside the installer */
function currentWeb() {
  const built = readJson(path.join(BUILT_IN, 'version.json'))?.build ?? 0;
  const cur = readJson(path.join(UPDATES(), 'current.json'));
  if (cur && cur.build > built && fs.existsSync(path.join(UPDATES(), String(cur.build), 'index.html')))
    return { dir: path.join(UPDATES(), String(cur.build)), build: cur.build };
  return { dir: BUILT_IN, build: built };
}

let web = { dir: BUILT_IN, build: 0 };
let win = null;
let offer = null; // { build, url, sha256, size } of an update that is ready to fetch

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4',
};

function serve(request) {
  const url = new URL(request.url);
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  let file = path.normalize(path.join(web.dir, rel));
  if (!file.startsWith(web.dir)) return new Response('no', { status: 403 });
  // a game route like /game or /civ: the single-page app answers it from index.html
  if (!rel || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const html = path.join(web.dir, rel, 'index.html');
    file = rel && fs.existsSync(html) ? html : path.join(web.dir, 'index.html');
  }
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  return new Response(fs.readFileSync(file), { headers: { 'content-type': type } });
}

function createWindow() {
  win = new BrowserWindow({
    width: 480,
    height: 900,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: '#121733',
    title: 'Tengri',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  // links to other sites (privacy page etc.) open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('did-finish-load', () => {
    if (offer) win.webContents.send('update-ready', offer.build);
  });
  win.loadURL('app://tengri/');
}

/** Ask the server whether a newer game build is out */
async function check() {
  try {
    const r = await net.fetch(`${UPDATE_BASE}/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    if (!(v && Number.isInteger(v.build) && v.build > web.build && typeof v.sha256 === 'string')) return;
    offer = { build: v.build, url: `${UPDATE_BASE}/${v.file || 'web.zip'}`, sha256: v.sha256 };
    win?.webContents.send('update-ready', v.build);
  } catch {
    // offline or the server is down: play on, try again later
  }
}

/** Download, check and unpack the update, then reload the game */
async function install() {
  if (!offer) return { ok: false };
  const o = offer;
  try {
    const r = await net.fetch(o.url, { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const zip = Buffer.from(await r.arrayBuffer());
    const sum = crypto.createHash('sha256').update(zip).digest('hex');
    if (sum !== o.sha256) throw new Error('checksum');
    const dest = path.join(UPDATES(), String(o.build));
    const tmp = dest + '.part';
    fs.rmSync(tmp, { recursive: true, force: true });
    new AdmZip(zip).extractAllTo(tmp, true);
    if (!fs.existsSync(path.join(tmp, 'index.html'))) throw new Error('bad package');
    fs.rmSync(dest, { recursive: true, force: true });
    fs.renameSync(tmp, dest);
    fs.writeFileSync(path.join(UPDATES(), 'current.json'), JSON.stringify({ build: o.build }));
    // keep only this build
    for (const d of fs.readdirSync(UPDATES()))
      if (/^\d+$/.test(d) && d !== String(o.build)) fs.rmSync(path.join(UPDATES(), d), { recursive: true, force: true });
    web = currentWeb();
    offer = null;
    setTimeout(() => win?.reload(), 300);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
}

ipcMain.handle('update-install', () => install());

// one window only: a second start brings the first one forward
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    web = currentWeb();
    protocol.handle('app', serve);
    createWindow();
    check();
    setInterval(check, CHECK_EVERY);
  });
  app.on('window-all-closed', () => app.quit());
}
