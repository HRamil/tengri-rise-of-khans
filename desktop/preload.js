// The update bar on top of the game: "Yeni versiya var · Yenilə". Plain DOM, outside the game's code.
const { ipcRenderer } = require('electron');

const TEXT = {
  az: { msg: 'Yeni versiya var', btn: 'Yenilə', busy: 'Yenilənir…', fail: 'Alınmadı, yenidən cəhd et' },
  tr: { msg: 'Yeni sürüm var', btn: 'Güncelle', busy: 'Güncelleniyor…', fail: 'Olmadı, tekrar dene' },
  en: { msg: 'A new version is out', btn: 'Update', busy: 'Updating…', fail: 'Failed, try again' },
  ru: { msg: 'Есть новая версия', btn: 'Обновить', busy: 'Обновление…', fail: 'Не удалось, попробуй ещё раз' },
};

function words() {
  let l = 'az';
  try {
    l = localStorage.getItem('tengri_lang') || (navigator.language || 'az').slice(0, 2);
  } catch {
    // storage closed: Azerbaijani
  }
  return TEXT[l] || TEXT.az;
}

function showBar() {
  if (document.getElementById('tengri-update')) return;
  const w = words();
  const bar = document.createElement('div');
  bar.id = 'tengri-update';
  bar.style.cssText =
    'position:fixed;left:10px;right:10px;top:10px;z-index:2147483647;display:flex;align-items:center;gap:12px;white-space:nowrap;' +
    'padding:8px 8px 8px 16px;border-radius:14px;background:rgba(18,23,51,.96);border:1px solid #3a4178;' +
    'box-shadow:0 6px 20px rgba(0,0,0,.45);font:600 14px system-ui,sans-serif;color:#f1ecdc';
  const msg = document.createElement('span');
  msg.textContent = '✨ ' + w.msg;
  msg.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis';
  const btn = document.createElement('button');
  btn.textContent = w.btn;
  btn.style.cssText =
    'border:0;border-radius:10px;padding:8px 14px;background:#e9b949;color:#1d1a10;font:800 14px system-ui,sans-serif;cursor:pointer';
  const close = document.createElement('button');
  close.textContent = '✕';
  close.title = '';
  close.style.cssText = 'border:0;background:transparent;color:#9aa0c8;font:700 14px system-ui;cursor:pointer;padding:4px 6px';
  btn.onclick = async () => {
    btn.disabled = true;
    btn.textContent = w.busy;
    const r = await ipcRenderer.invoke('update-install');
    if (!r || !r.ok) {
      btn.disabled = false;
      btn.textContent = w.btn;
      msg.textContent = '⚠️ ' + w.fail;
    }
  };
  close.onclick = () => bar.remove();
  bar.append(msg, btn, close);
  document.body.appendChild(bar);
}

ipcRenderer.on('update-ready', () => {
  if (document.body) showBar();
  else window.addEventListener('DOMContentLoaded', showBar, { once: true });
});
