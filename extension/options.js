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
