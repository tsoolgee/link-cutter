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
