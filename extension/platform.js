// שכבת פלטפורמה – גרסת התוסף (chrome.storage). לגרסת הטמפרמונקי יש קובץ מקביל ב-userscript/
function storageGet(defaults, cb) {
  chrome.storage.sync.get(defaults, cb);
}

function storageSet(values, cb) {
  chrome.storage.sync.set(values, cb);
}

function onStorageChanged(cb) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync') cb(changes);
  });
}

function copyText(text) {
  navigator.clipboard.writeText(text);
}
