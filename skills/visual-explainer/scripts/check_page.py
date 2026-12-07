#!/usr/bin/env python3
"""Static checks for a visual-explainer page.

Usage: check_page.py PAGE.html [--artifact]

- structure: doctype, lang, title, viewport, dark theme, claude:search (with --artifact)
- every inline <script> parses (node --check)
- <script id="model">: runs MODEL.run on every preset in node; checks `expect`
  values and that each trace step is a known node joined to the previous one by an edge
- text budget: total static words, long paragraphs, emoji, leftover SAMPLE/TODO markers
- a control and a visual exist; no fixed widths that break a 360px screen
- with --artifact: only hosts the artifact CSP allows

Exit code 1 if anything FAILs. Python 3.9+, stdlib only; node is optional but recommended.
"""
import html.parser
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit

ALLOWED_HOSTS = (
    "cdnjs.cloudflare.com", "cdn.jsdelivr.net", "unpkg.com", "cdn.tailwindcss.com",
    "code.jquery.com", "cdn.plot.ly", "fonts.googleapis.com", "fonts.gstatic.com",
)
MAX_WORDS = 600
MAX_BLOCK_WORDS = 35
EMOJI = re.compile("[\U0001F300-\U0001FAFF☀-⛿]")
MARKERS = re.compile(r"\b(SAMPLE|TODO|FIXME|Lorem ipsum)\b")
WIDE = re.compile(r"(?<![-\w])width\s*:\s*(\d+)px")

HARNESS = r"""
const fs = require("fs"), vm = require("vm");
const code = fs.readFileSync(process.argv[2], "utf8");
const ctx = { console: { log() {}, warn() {}, error() {} } };
vm.createContext(ctx);
let M;
try {
  M = vm.runInContext(code + "\n;typeof MODEL !== 'undefined' ? MODEL : null", ctx, { timeout: 3000 });
} catch (e) {
  console.log(JSON.stringify({ error: "model script threw: " + e })); process.exit(0);
}
if (!M) { console.log(JSON.stringify({ error: "no global MODEL in <script id=model>" })); process.exit(0); }
const probs = [];
const nodes = M.NODES ? new Set(M.NODES.map((n) => n.id)) : null;
const edges = M.EDGES ? new Set(M.EDGES.map((e) => e.from + ">" + e.to)) : null;
let checked = 0;
(M.PRESETS || []).forEach((p) => {
  let r;
  try { r = M.run(JSON.parse(JSON.stringify(p.v || {}))); } catch (e) { probs.push(p.id + ": run threw " + e); return; }
  if (nodes && r && r.trace) {
    r.trace.forEach((s, i) => {
      if (!nodes.has(s.n)) probs.push(`${p.id}: step ${i + 1} uses unknown node "${s.n}"`);
      if (i && edges && !edges.has(r.trace[i - 1].n + ">" + s.n)) probs.push(`${p.id}: no edge ${r.trace[i - 1].n} -> ${s.n} (step ${i + 1})`);
    });
  }
  if (p.expect) {
    checked++;
    for (const k of Object.keys(p.expect)) {
      const got = r && r.out ? r.out[k] : undefined;
      if (String(got) !== String(p.expect[k])) probs.push(`${p.id}: ${k} = ${got}, expected ${p.expect[k]}`);
    }
  }
});
console.log(JSON.stringify({ presets: (M.PRESETS || []).length, checked, problems: probs }));
"""


class Page(html.parser.HTMLParser):
    BLOCKS = {"p", "li", "figcaption", "small", "td", "dd"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lang = None
        self.title = ""
        self.metas = {}
        self.scripts = []  # (attrs, text)
        self.urls = []
        self.styles = []
        self.words = 0
        self.blocks = []
        self.controls = 0
        self.visuals = 0
        self._in = None  # "script" | "style" | "title"
        self._attrs = {}
        self._buf = []
        self._block = []  # stack of text lists

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang")
        elif tag == "meta":
            key = a.get("name") or a.get("property") or ("charset" if "charset" in a else None)
            if key:
                self.metas[key] = a.get("content", a.get("charset", ""))
        elif tag in ("script", "style", "title"):
            self._in, self._attrs, self._buf = tag, a, []
            if tag == "script" and a.get("src"):
                self.urls.append(a["src"])
        elif tag == "link" and a.get("href"):
            self.urls.append(a["href"])
        elif tag in ("img", "iframe") and a.get("src"):
            self.urls.append(a["src"])
        if tag in ("button", "input", "select", "textarea", "details"):
            self.controls += 1
        if tag in ("svg", "canvas") or "bar" in (a.get("class") or "").split():
            self.visuals += 1
        if tag in self.BLOCKS:
            self._block.append([])

    def handle_endtag(self, tag):
        if tag == self._in:
            text = "".join(self._buf)
            if tag == "script":
                self.scripts.append((self._attrs, text))
            elif tag == "style":
                self.styles.append(text)
            else:
                self.title = text.strip()
            self._in = None
        if tag in self.BLOCKS and self._block:
            text = " ".join("".join(self._block.pop()).split())
            if text:
                self.blocks.append(text)

    def handle_data(self, data):
        if self._in:
            self._buf.append(data)
            return
        self.words += len(re.findall(r"\w+", data))
        for b in self._block:
            b.append(data)


def run_node(args, timeout=20):
    p = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout + p.stderr).strip()


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    path = sys.argv[1]
    artifact = "--artifact" in sys.argv[2:]
    with open(path, encoding="utf-8") as f:
        src = f.read()
    page = Page()
    page.feed(src)
    css = "\n".join(page.styles)
    res = []

    def add(level, msg):
        res.append((level, msg))

    # structure
    if not src.lstrip().lower().startswith("<!doctype html"):
        add("FAIL", "missing <!DOCTYPE html>")
    if not page.title:
        add("FAIL", "missing <title>")
    if "viewport" not in page.metas:
        add("FAIL", "missing viewport meta")
    if not page.lang:
        add("WARN", "<html> has no lang")
    if "light-dark(" not in css and "prefers-color-scheme" not in css:
        add("WARN", "no dark theme (light-dark() or prefers-color-scheme)")
    if "data-theme" not in css:
        add("WARN", "CSS ignores [data-theme]; the artifact viewer sets it")
    if artifact and "claude:search" not in page.metas:
        add("FAIL", "missing <meta name=\"claude:search\"> (required for artifacts)")

    # external resources
    for u in page.urls:
        host = urlsplit(u).hostname
        if host and artifact and not any(host == h or host.endswith("." + h) for h in ALLOWED_HOSTS):
            add("FAIL", "host not allowed in artifacts: " + u)

    # scripts
    node = shutil.which("node")
    inline = [(a, t) for a, t in page.scripts if not a.get("src") and a.get("type", "text/javascript") in ("text/javascript", "module", "")]
    model = next((t for a, t in inline if a.get("id") == "model"), None)
    if not node:
        add("WARN", "node not found: scripts and model not checked")
    else:
        with tempfile.TemporaryDirectory() as tmp:
            for i, (a, t) in enumerate(inline):
                ext = ".mjs" if a.get("type") == "module" else ".js"
                fp = os.path.join(tmp, "s%d%s" % (i, ext))
                with open(fp, "w", encoding="utf-8") as f:
                    f.write(t)
                code, out = run_node([node, "--check", fp])
                if code:
                    add("FAIL", "script #%d does not parse: %s" % (i + 1, out.splitlines()[-1] if out else ""))
            if model is not None:
                mp, hp = os.path.join(tmp, "model.js"), os.path.join(tmp, "harness.js")
                with open(mp, "w", encoding="utf-8") as f:
                    f.write(model)
                with open(hp, "w", encoding="utf-8") as f:
                    f.write(HARNESS)
                code, out = run_node([node, hp, mp])
                try:
                    r = json.loads(out.splitlines()[-1])
                except (ValueError, IndexError):
                    r = {"error": out or "no output"}
                if r.get("error"):
                    add("FAIL", "model: " + r["error"])
                else:
                    for p in r["problems"]:
                        add("FAIL", "model: " + p)
                    if not r["checked"]:
                        add("WARN", "model: no preset has `expect`; nothing proves the model matches the code")
                    elif not r["problems"]:
                        add("PASS", "model: %d presets, %d with expect, all match" % (r["presets"], r["checked"]))
    if model is None:
        add("WARN", "no <script id=\"model\">: logic cannot be checked against expected values")

    # text budget
    if page.words > MAX_WORDS:
        add("WARN", "static text is %d words (aim under %d); move prose into hints, notes and labels" % (page.words, MAX_WORDS))
    for b in page.blocks:
        n = len(b.split())
        if n > MAX_BLOCK_WORDS:
            add("WARN", "%d-word block: \"%s...\"" % (n, b[:70]))
    if EMOJI.search(re.sub(r"<script.*?</script>", "", src, flags=re.S)):
        add("WARN", "emoji found; use SVG or text")
    m = MARKERS.search(src)
    if m:
        line = src.count("\n", 0, m.start()) + 1
        add("FAIL", "leftover marker '%s' at line %d" % (m.group(1), line))

    # interaction, visuals, width
    if not page.controls:
        add("WARN", "no controls: the page is not interactive")
    if not page.visuals:
        add("WARN", "no svg, canvas or .bar in the static HTML: check the page has a picture")
    for m in WIDE.finditer(css):
        if int(m.group(1)) > 480:
            add("WARN", "fixed width %spx may widen a 360px screen (wrap it in .scroll or use max-width)" % m.group(1))

    fails = sum(1 for lvl, _ in res if lvl == "FAIL")
    warns = sum(1 for lvl, _ in res if lvl == "WARN")
    for lvl, msg in res:
        print("%-4s %s" % (lvl, msg))
    print("---\n%s: %d fail, %d warn, %d static words, %d controls, %d visuals" % (
        "FAIL" if fails else "OK", fails, warns, page.words, page.controls, page.visuals))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
