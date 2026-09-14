// שכבת פלטפורמה – גרסת הטמפרמונקי (GM_*). מקבילה ל-extension/platform.js
const storageListeners = [];

function storageGet(defaults, cb) {
  const values = {};
  for (const key of Object.keys(defaults)) values[key] = GM_getValue(key, defaults[key]);
  cb(values);
}

function storageSet(values, cb) {
  const changes = {};
  for (const [key, value] of Object.entries(values)) {
    GM_setValue(key, value);
    changes[key] = { newValue: value };
  }
  storageListeners.forEach((fn) => fn(changes)); // הלשונית הנוכחית
  if (cb) cb();
}

function onStorageChanged(cb) {
  storageListeners.push(cb);
  // לשוניות אחרות
  if (typeof GM_addValueChangeListener === 'function') {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      GM_addValueChangeListener(key, (name, oldValue, newValue, remote) => {
        if (remote) cb({ [name]: { newValue } });
      });
    }
  }
}

function copyText(text) {
  if (typeof GM_setClipboard === 'function') GM_setClipboard(text, 'text');
  else navigator.clipboard.writeText(text);
}

// חלון הגדרות בתוך הדף, ב-Shadow DOM כדי שעיצוב האתר לא ישפיע עליו
function openSettingsDialog() {
  if (document.getElementById('link-cutter-settings-host')) return;

  const host = document.createElement('div');
  host.id = 'link-cutter-settings-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      ${OPTIONS_CSS}
      .backdrop {
        position: fixed; inset: 0; overflow: auto;
        background: rgba(15, 23, 42, 0.45);
        padding: 32px 16px; box-sizing: border-box;
        font-family: system-ui, -apple-system, sans-serif;
        direction: rtl; text-align: right; color: #0f172a;
      }
      main { position: relative; }
      .close-x {
        position: absolute; top: 12px; left: 12px;
        background: none; border: none; color: #64748b;
        font-size: 20px; padding: 2px 8px; cursor: pointer;
      }
    </style>
    <div class="backdrop">${OPTIONS_BODY}</div>
  `;

  const main = root.querySelector('main');
  const closeBtn = document.createElement('button');
  closeBtn.className = 'close-x';
  closeBtn.textContent = '✕';
  closeBtn.title = 'סגירה';
  main.prepend(closeBtn);

  const close = () => {
    host.remove();
    document.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  closeBtn.addEventListener('click', close);
  root.querySelector('.backdrop').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) close();
  });
  document.addEventListener('keydown', onKey, true);

  document.documentElement.appendChild(host);
  initOptions(root);
}

GM_registerMenuCommand('⚙️ הגדרות חותך קישורים', openSettingsDialog);
