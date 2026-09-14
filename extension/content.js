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
