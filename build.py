"""בונה את גרסת הטמפרמונקי ואת ה-zip של התוסף מתוך extension/.

python build.py  ->  userscript/link-cutter.user.js  +  dist/link-cutter-extension-vX.zip
"""
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).parent
EXT = ROOT / "extension"
REPO = "tsoolgee/link-cutter"


def read(path):
    return path.read_text(encoding="utf-8").strip() + "\n"


def js_string(text):
    return json.dumps(text, ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def build_userscript(version):
    options_html = read(EXT / "options.html")
    options_css = re.search(r"<style>(.*?)</style>", options_html, re.S).group(1)
    options_css = re.sub(r"body\s*\{.*?\}", "", options_css, count=1, flags=re.S)
    options_body = re.search(r"(<main>.*?</main>)", options_html, re.S).group(1)

    raw = f"https://raw.githubusercontent.com/{REPO}/main/userscript/link-cutter.user.js"
    header = f"""// ==UserScript==
// @name         חותך קישורים – Quick URL Editor & Cleaner
// @namespace    https://github.com/{REPO}
// @version      {version}
// @description  עריכת קישורים, ניקוי משתנים וריחוף חכם מעל קישורים
// @author       קפטן מרשמלו (מקור), 123 דג מלוח, tsoolgee
// @homepageURL  https://github.com/{REPO}
// @supportURL   https://mitmachim.top/topic/100482
// @downloadURL  {raw}
// @updateURL    {raw}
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
"""
    body = "\n".join([
        read(EXT / "settings.js"),
        f"const OPTIONS_CSS = {js_string(options_css.strip())};",
        f"const OPTIONS_BODY = {js_string(options_body)};",
        "",
        read(EXT / "options.js"),
        read(ROOT / "userscript" / "platform.js"),
        f"GM_addStyle({js_string(read(EXT / 'content.css'))});",
        "",
        read(EXT / "content.js"),
    ])
    indented = "\n".join(("  " + line) if line else "" for line in body.splitlines())
    out = ROOT / "userscript" / "link-cutter.user.js"
    out.write_text(f"{header}\n(function () {{\n  'use strict';\n\n{indented}\n}})();\n", encoding="utf-8")
    return out


def build_zip(version):
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    out = dist / "link-cutter-extension.zip"  # שם קבוע, כדי ש-releases/latest/download יעבוד תמיד
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(EXT.iterdir()):
            z.write(f, f"link-cutter/{f.name}")
    return out


if __name__ == "__main__":
    version = json.loads(read(EXT / "manifest.json"))["version"]
    print(build_userscript(version))
    print(build_zip(version))
