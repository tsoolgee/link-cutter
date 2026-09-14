// ==UserScript==
// @name         חותך קישורים – Quick URL Editor & Cleaner
// @namespace    https://github.com/tsoolgee/link-cutter
// @version      1.1
// @description  עריכת קישורים, ניקוי משתנים וריחוף חכם מעל קישורים
// @author       קפטן מרשמלו (מקור), 123 דג מלוח, tsoolgee
// @homepageURL  https://github.com/tsoolgee/link-cutter
// @supportURL   https://mitmachim.top/topic/100482
// @downloadURL  https://raw.githubusercontent.com/tsoolgee/link-cutter/main/userscript/link-cutter.user.js
// @updateURL    https://raw.githubusercontent.com/tsoolgee/link-cutter/main/userscript/link-cutter.user.js
// @match        *://*/*
// @noframes
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_addStyle
// ==/UserScript==

// קובץ שנוצר אוטומטית ע"י build.py מתוך extension/ – לא לערוך ישירות.

(function () {
  'use strict';

  // הגדרות ברירת מחדל – משותף ל-content.js ולדף ההגדרות
  const DEFAULT_SETTINGS = {
    enabled: true,
    trigger: 'hover',          // 'hover' = ריחוף עם השהייה, 'alt' = רק כשמחזיקים Alt
    hoverDelay: 900,           // מילישניות של ריחוף לפני פתיחה
    showWithoutParams: false,  // לפתוח גם בקישור בלי משתנים
    autoHideSeconds: 5,        // העלמות אם לא נלחץ בחלון (0 = כבוי)
    domainMode: 'all',         // 'all' | 'include' (רק ברשימה) | 'exclude' (הכל חוץ מהרשימה)
    domainTarget: 'link',      // 'link' = הדומיין שהקישור מפנה אליו, 'page' = האתר שבו גולשים
    domains: []
  };

  function normalizeDomain(d) {
    return String(d || '')
      .trim()
      .toLowerCase()
      .replace(/^[a-z]+:\/\//, '')
      .replace(/^\*\./, '')
      .replace(/^www\./, '')
      .replace(/[\/:?#].*$/, '');
  }

  // example.com תואם גם ל-www.example.com ול-sub.example.com
  function hostMatches(host, domains) {
    host = String(host || '').toLowerCase().replace(/^www\./, '');
    return domains.some((d) => {
      d = normalizeDomain(d);
      return d && (host === d || host.endsWith('.' + d));
    });
  }

  const OPTIONS_CSS = "main {\n      max-width: 560px;\n      margin: auto;\n      background: #fff;\n      border: 1px solid #cbd5e1;\n      border-radius: 12px;\n      padding: 24px;\n      box-shadow: 0 10px 25px -10px rgba(0, 0, 0, 0.15);\n    }\n    h1 { font-size: 20px; margin: 0 0 20px; }\n    fieldset {\n      border: 1px solid #e2e8f0;\n      border-radius: 8px;\n      margin: 0 0 16px;\n      padding: 12px 16px;\n    }\n    legend { font-weight: 600; padding: 0 6px; }\n    label { display: block; margin: 8px 0; }\n    .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n    input[type=\"number\"] { width: 80px; padding: 4px 6px; }\n    select { padding: 4px 6px; }\n    textarea {\n      width: 100%;\n      box-sizing: border-box;\n      min-height: 110px;\n      direction: ltr;\n      text-align: left;\n      font-family: monospace;\n      padding: 8px;\n    }\n    .hint { font-size: 12px; color: #64748b; margin: 4px 0; }\n    .actions { display: flex; align-items: center; gap: 12px; }\n    button {\n      padding: 8px 20px;\n      border: 1px solid #2563eb;\n      background: #2563eb;\n      color: #fff;\n      border-radius: 6px;\n      cursor: pointer;\n      font-size: 14px;\n    }\n    button.secondary { background: #fff; color: #334155; border-color: #cbd5e1; }\n    #status { color: #16a34a; font-size: 13px; }";
  const OPTIONS_BODY = "<main>\n  <h1>✂️ הגדרות חותך קישורים</h1>\n\n  <fieldset>\n    <legend>פתיחת החלון</legend>\n    <label class=\"row\"><input type=\"checkbox\" id=\"enabled\"> התוסף פעיל</label>\n    <label class=\"row\">\n      <input type=\"radio\" name=\"trigger\" value=\"hover\"> בריחוף על קישור, אחרי\n      <input type=\"number\" id=\"hoverDelay\" min=\"0\" max=\"10000\" step=\"100\"> מילישניות\n    </label>\n    <label class=\"row\"><input type=\"radio\" name=\"trigger\" value=\"alt\"> רק כשמחזיקים Alt בזמן הריחוף</label>\n    <p class=\"hint\">בכל מצב, ריחוף עם Alt לחוץ פותח את החלון מיד.</p>\n    <label class=\"row\"><input type=\"checkbox\" id=\"showWithoutParams\"> לפתוח גם בקישורים בלי משתנים</label>\n  </fieldset>\n\n  <fieldset>\n    <legend>סגירה אוטומטית</legend>\n    <label class=\"row\">\n      להעלים את החלון אם לא נלחץ בו אחרי\n      <input type=\"number\" id=\"autoHideSeconds\" min=\"0\" max=\"120\" step=\"1\"> שניות\n    </label>\n    <p class=\"hint\">0 = לא להעלים. הספירה נעצרת כשהעכבר מעל החלון, ולחיצה בתוכו מבטלת אותה. לחיצה מחוץ לחלון או Esc סוגרות תמיד.</p>\n  </fieldset>\n\n  <fieldset>\n    <legend>דומיינים</legend>\n    <label class=\"row\">\n      <select id=\"domainMode\">\n        <option value=\"all\">בכל הדומיינים</option>\n        <option value=\"include\">רק בדומיינים שברשימה</option>\n        <option value=\"exclude\">בכל הדומיינים חוץ מאלה שברשימה</option>\n      </select>\n      לפי\n      <select id=\"domainTarget\">\n        <option value=\"link\">הדומיין שהקישור מפנה אליו</option>\n        <option value=\"page\">האתר שבו גולשים</option>\n      </select>\n    </label>\n    <textarea id=\"domains\" placeholder=\"youtube.com&#10;amazon.com\"></textarea>\n    <p class=\"hint\">דומיין אחד בכל שורה. example.com כולל גם את www.example.com ותת-דומיינים.</p>\n  </fieldset>\n\n  <div class=\"actions\">\n    <button id=\"save\">שמירה</button>\n    <button id=\"reset\" class=\"secondary\">ברירת מחדל</button>\n    <span id=\"status\"></span>\n  </div>\n</main>";

  // root = document בדף ההגדרות של התוסף, או shadowRoot בחלון ההגדרות של הטמפרמונקי
  function initOptions(root) {
    const $ = (id) => root.getElementById(id);
    const trigger = () => root.querySelector('input[name="trigger"]:checked');

    function fillForm(s) {
      $('enabled').checked = s.enabled;
      root.querySelector(`input[name="trigger"][value="${s.trigger}"]`).checked = true;
      $('hoverDelay').value = s.hoverDelay;
      $('showWithoutParams').checked = s.showWithoutParams;
      $('autoHideSeconds').value = s.autoHideSeconds;
      $('domainMode').value = s.domainMode;
      $('domainTarget').value = s.domainTarget;
      $('domains').value = (s.domains || []).join('\n');
      updateDisabled();
    }

    function readForm() {
      const num = (id, fallback) => {
        const n = Number($(id).value);
        return Number.isFinite(n) && n >= 0 ? n : fallback;
      };
      return {
        enabled: $('enabled').checked,
        trigger: trigger().value,
        hoverDelay: num('hoverDelay', DEFAULT_SETTINGS.hoverDelay),
        showWithoutParams: $('showWithoutParams').checked,
        autoHideSeconds: num('autoHideSeconds', DEFAULT_SETTINGS.autoHideSeconds),
        domainMode: $('domainMode').value,
        domainTarget: $('domainTarget').value,
        domains: [...new Set($('domains').value.split(/[\s,]+/).map(normalizeDomain).filter(Boolean))]
      };
    }

    function updateDisabled() {
      const all = $('domainMode').value === 'all';
      $('domains').disabled = all;
      $('domainTarget').disabled = all;
      $('hoverDelay').disabled = trigger().value !== 'hover';
    }

    function flash(text) {
      $('status').textContent = text;
      setTimeout(() => ($('status').textContent = ''), 2000);
    }

    storageGet(DEFAULT_SETTINGS, (s) => fillForm({ ...DEFAULT_SETTINGS, ...s }));

    $('domainMode').addEventListener('change', updateDisabled);
    root.querySelectorAll('input[name="trigger"]').forEach((r) => r.addEventListener('change', updateDisabled));

    $('save').addEventListener('click', () => {
      const s = readForm();
      storageSet(s, () => {
        fillForm(s);
        flash('✔ נשמר – חל מיד בכל הלשוניות');
      });
    });

    $('reset').addEventListener('click', () => {
      storageSet(DEFAULT_SETTINGS, () => {
        fillForm(DEFAULT_SETTINGS);
        flash('✔ הוחזרו ברירות המחדל');
      });
    });
  }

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

  GM_addStyle(".url-editor-overlay {\n  position: absolute;\n  z-index: 9999999;\n  width: 360px;\n  max-width: calc(100vw - 20px);\n  background-color: #ffffff;\n  border: 1px solid #cbd5e1;\n  border-radius: 10px;\n  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1);\n  padding: 12px;\n  font-family: system-ui, -apple-system, sans-serif;\n  direction: rtl;\n  color: #0f172a;\n  box-sizing: border-box;\n  text-align: right;\n}\n\n.url-editor-overlay * {\n  box-sizing: border-box;\n}\n\n.url-input {\n  width: 100%;\n  padding: 8px 10px;\n  border: 1px solid #94a3b8;\n  border-radius: 6px;\n  font-size: 12px;\n  direction: ltr;\n  margin-bottom: 10px;\n  outline: none;\n  background-color: #f8fafc;\n  color: #0f172a;\n}\n\n.url-input:focus {\n  border-color: #2563eb;\n  background-color: #ffffff;\n  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.2);\n}\n\n.params-list {\n  max-height: 140px;\n  overflow-y: auto;\n  margin-bottom: 10px;\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n}\n\n.param-item {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  background-color: #f1f5f9;\n  border: 1px solid #e2e8f0;\n  padding: 4px 8px;\n  border-radius: 6px;\n  font-size: 11px;\n}\n\n.param-item:hover {\n  background-color: #e2e8f0;\n}\n\n.param-text {\n  direction: ltr;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  max-width: 280px;\n  font-family: monospace;\n  color: #1e293b;\n}\n\n.trash-btn {\n  background: none;\n  border: none;\n  cursor: pointer;\n  padding: 2px 4px;\n  font-size: 13px;\n  border-radius: 4px;\n  transition: background-color 0.15s ease;\n}\n\n.trash-btn:hover {\n  background-color: #fca5a5;\n}\n\n.no-params {\n  font-size: 11px;\n  color: #64748b;\n  text-align: center;\n  padding: 6px;\n}\n\n.url-actions {\n  display: flex;\n  gap: 4px;\n  flex-wrap: wrap;\n}\n\n.action-btn {\n  flex: 1;\n  min-width: 65px;\n  padding: 6px 4px;\n  font-size: 10.5px;\n  border: 1px solid #cbd5e1;\n  background-color: #ffffff;\n  color: #334155;\n  border-radius: 6px;\n  cursor: pointer;\n  transition: all 0.15s ease;\n  white-space: nowrap;\n  text-align: center;\n  font-weight: 500;\n}\n\n.action-btn:hover {\n  background-color: #f1f5f9;\n  border-color: #64748b;\n  color: #0f172a;\n}\n");

  let hoverTimer = null;
  let currentHoveredLink = null;
  let activeOverlay = null;
  let currentUrlObj = null;
  let autoHideTimer = null;
  let overlayTouched = false; // נלחץ/הוקלד בתוך החלון – מבטל העלמות אוטומטית
  let settings = { ...DEFAULT_SETTINGS };

  const OVERLAY_GAP = 8;
  const VIEWPORT_MARGIN = 10;

  storageGet(DEFAULT_SETTINGS, (stored) => {
    settings = { ...DEFAULT_SETTINGS, ...stored };
  });

  onStorageChanged((changes) => {
    for (const [key, { newValue }] of Object.entries(changes)) {
      settings[key] = newValue === undefined ? DEFAULT_SETTINGS[key] : newValue;
    }
    if (!settings.enabled) removeOverlay();
  });

  // האם לפתוח חלון עבור הקישור הזה לפי ההגדרות
  function shouldHandleLink(link) {
    if (!settings.enabled) return null;
    if (typeof link.href !== 'string' || !link.href) return null; // למשל <a> בתוך SVG

    let url;
    try {
      url = new URL(link.href);
    } catch (err) {
      return null;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

    if (!settings.showWithoutParams && !url.search) return null;

    const domains = Array.isArray(settings.domains) ? settings.domains : [];
    if (settings.domainMode !== 'all' && domains.length > 0) {
      const host = settings.domainTarget === 'page' ? location.hostname : url.hostname;
      const matched = hostMatches(host, domains);
      if (settings.domainMode === 'include' && !matched) return null;
      if (settings.domainMode === 'exclude' && matched) return null;
    }
    return url;
  }

  // האזנה לאירועי עכבר בכל הדף
  document.addEventListener('mouseover', (e) => {
    const link = e.target.closest && e.target.closest('a');
    if (!link) return;

    // בזמן שהחלון פתוח לא מחליפים אותו במעבר על קישורים אחרים (בדרך אל החלון)
    if (activeOverlay && (activeOverlay.contains(link) || !e.altKey)) return;

    // מניעת הפעלה מחדש אם העכבר עדיין על אותו הקישור
    if (currentHoveredLink === link) return;

    clearTimeout(hoverTimer);
    hoverTimer = null;

    const url = shouldHandleLink(link);
    if (!url) {
      currentHoveredLink = null;
      return;
    }
    currentHoveredLink = link;

    if (e.altKey) {
      showOverlay(link, url);
    } else if (settings.trigger === 'hover') {
      hoverTimer = setTimeout(() => {
        hoverTimer = null;
        if (currentHoveredLink === link) showOverlay(link, url);
      }, Math.max(0, Number(settings.hoverDelay) || 0));
    }
    // trigger === 'alt' בלי Alt – לא עושים כלום
  });

  document.addEventListener('mouseout', (e) => {
    const link = e.target.closest && e.target.closest('a');
    if (link && link === currentHoveredLink && !link.contains(e.relatedTarget)) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
      currentHoveredLink = null;
    }
  });

  // סגירה בלחיצה מחוץ לחלון. pointerdown בשלב ה-capture: עובד גם באתרים שעוצרים את
  // האירוע, ונבדק לפני שכפתורי החלון מרנדרים מחדש ומנתקים את האלמנט שנלחץ מה-DOM
  document.addEventListener('pointerdown', (e) => {
    if (!activeOverlay) return;
    if (e.composedPath().includes(activeOverlay)) {
      markTouched();
    } else {
      removeOverlay();
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    if (activeOverlay && e.key === 'Escape') removeOverlay();
  }, true);

  window.addEventListener('resize', () => removeOverlay());
  window.addEventListener('blur', () => {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  });

  function showOverlay(linkElement, url) {
    removeOverlay(); // סגירת חלון קודם אם קיים

    currentUrlObj = url;
    const overlay = document.createElement('div');
    overlay.className = 'url-editor-overlay';
    overlay.style.visibility = 'hidden'; // מודדים לפני שמציגים
    overlay.style.top = '0px';
    overlay.style.left = '0px';

    activeOverlay = overlay;
    overlayTouched = false;
    // מצורף ל-html ולא ל-body, כדי ש-transform/position על ה-body לא יזיזו את החלון
    document.documentElement.appendChild(overlay);

    buildOverlayUI(linkElement);
    positionOverlay(linkElement);
    overlay.style.visibility = '';

    overlay.addEventListener('mouseenter', pauseAutoHide);
    overlay.addEventListener('mouseleave', startAutoHide);
    overlay.addEventListener('keydown', markTouched);
    overlay.addEventListener('focusin', markTouched);
    startAutoHide();
  }

  // מיקום חכם: מתחת לקישור אם יש מקום לכל החלון, אחרת מעליו, ותמיד בתוך המסך
  function positionOverlay(linkElement) {
    if (!activeOverlay) return;
    const rect = linkElement.getBoundingClientRect();
    const box = activeOverlay.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;

    const spaceBelow = vh - rect.bottom - OVERLAY_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - OVERLAY_GAP - VIEWPORT_MARGIN;

    let top;
    if (box.height <= spaceBelow) {
      top = rect.bottom + OVERLAY_GAP;
    } else if (box.height <= spaceAbove) {
      top = rect.top - OVERLAY_GAP - box.height;
    } else {
      // אין מקום מלא באף צד – בצד הגדול יותר, מוצמד לגבול המסך
      top = spaceAbove > spaceBelow ? VIEWPORT_MARGIN : vh - VIEWPORT_MARGIN - box.height;
      top = Math.max(VIEWPORT_MARGIN, top);
    }

    let left = rect.left;
    left = Math.min(left, vw - VIEWPORT_MARGIN - box.width);
    left = Math.max(VIEWPORT_MARGIN, left);

    // position:absolute ביחס לדף
    activeOverlay.style.top = `${top + window.scrollY}px`;
    activeOverlay.style.left = `${left + window.scrollX}px`;
  }

  function markTouched() {
    overlayTouched = true;
    pauseAutoHide();
  }

  function startAutoHide() {
    pauseAutoHide();
    const seconds = Number(settings.autoHideSeconds);
    if (!activeOverlay || overlayTouched || !(seconds > 0)) return;
    autoHideTimer = setTimeout(removeOverlay, seconds * 1000);
  }

  function pauseAutoHide() {
    clearTimeout(autoHideTimer);
    autoHideTimer = null;
  }

  function buildOverlayUI(originalLink) {
    if (!activeOverlay) return;

    // יצירת המבנה הבסיסי
    activeOverlay.innerHTML = `
      <input type="text" class="url-input" dir="ltr" />
      <div class="params-list"></div>
      <div class="url-actions">
        <button class="action-btn btn-domain">🌐 דומיין בלבד</button>
        <button class="action-btn btn-clear">🧹 נקה משתנים</button>
        <button class="action-btn btn-update">✏️ עדכן בדף</button>
        <button class="action-btn btn-copy">📋 העתק</button>
        <button class="action-btn btn-open">🚀 פתח</button>
      </div>
    `;

    const overlay = activeOverlay;
    const input = overlay.querySelector('.url-input');
    const paramsList = overlay.querySelector('.params-list');
    input.value = currentUrlObj.toString();

    // פונקציה לרנדור רשימת הפרמטרים מחדש ללא הרסת שדה הקלט
    function renderParamsList() {
      paramsList.innerHTML = '';
      const paramsArray = Array.from(currentUrlObj.searchParams.entries());

      if (paramsArray.length > 0) {
        paramsArray.forEach(([key, value]) => {
          const item = document.createElement('div');
          item.className = 'param-item';

          const text = document.createElement('span');
          text.className = 'param-text';
          text.title = `${key}=${value}`;
          text.textContent = `${key}: ${value}`;

          const trashBtn = document.createElement('button');
          trashBtn.className = 'trash-btn';
          trashBtn.textContent = '🗑️';
          trashBtn.title = `מחק משתנה ${key}`;

          // מחיקת משתנה ספציפי
          trashBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            currentUrlObj.searchParams.delete(key);
            input.value = currentUrlObj.toString();
            renderParamsList();
          });

          item.appendChild(text);
          item.appendChild(trashBtn);
          paramsList.appendChild(item);
        });
      } else {
        paramsList.innerHTML = '<div class="no-params">אין משתנים (Query Params) בקישור זה</div>';
      }
      // גובה החלון השתנה – שומרים אותו צמוד לקישור ובתוך המסך
      if (overlay.isConnected && overlay.style.visibility !== 'hidden') positionOverlay(originalLink);
    }

    renderParamsList();

    // אירוע הקלדה בשדה הטקסט - מעדכן את הרשימה בלייב שומר על פוקוס
    input.addEventListener('input', (e) => {
      try {
        currentUrlObj = new URL(e.target.value);
        renderParamsList();
      } catch (err) {
        // בזמן הקלדה רגעית של URL לא תקין, מתעלמים עד שהמחרוזת מתייצבת
      }
    });

    // כפתור דומיין בלבד
    overlay.querySelector('.btn-domain').addEventListener('click', () => {
      currentUrlObj.pathname = '';
      currentUrlObj.search = '';
      currentUrlObj.hash = '';
      input.value = currentUrlObj.toString();
      renderParamsList();
    });

    // כפתור מחיקת כל המשתנים
    overlay.querySelector('.btn-clear').addEventListener('click', () => {
      currentUrlObj.search = '';
      input.value = currentUrlObj.toString();
      renderParamsList();
    });

    // כפתור עדכון הקישור המקורי בדף
    overlay.querySelector('.btn-update').addEventListener('click', () => {
      originalLink.href = currentUrlObj.toString();
      const btn = overlay.querySelector('.btn-update');
      btn.textContent = '✔ עודכן!';
      setTimeout(() => btn.textContent = '✏️ עדכן בדף', 1500);
    });

    // כפתור העתקה
    overlay.querySelector('.btn-copy').addEventListener('click', () => {
      copyText(currentUrlObj.toString());
      const btn = overlay.querySelector('.btn-copy');
      btn.textContent = '✔ הועתק!';
      setTimeout(() => btn.textContent = '📋 העתק', 1500);
    });

    // כפתור פתיחה בלשונית חדשה
    overlay.querySelector('.btn-open').addEventListener('click', () => {
      window.open(currentUrlObj.toString(), '_blank');
      removeOverlay();
    });
  }

  function removeOverlay() {
    pauseAutoHide();
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
    overlayTouched = false;
  }
})();
