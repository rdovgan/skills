#!/usr/bin/env node
// Screenshots + layout measurements for UI polish.
// node shoot.mjs --out DIR [--widths 375,768,1440] [--themes light] [--init file.js] [--state auth.json] URL|file.html ...
// Run from a project that has Playwright installed, or set PLAYWRIGHT_FROM=<that project>.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const opts = { widths: '375,768,1440', themes: 'light', out: null, init: null, state: null };
const urls = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const key = argv[i].replace(/^--/, '');
  if (argv[i].startsWith('--')) {
    if (!(key in opts)) { console.error(`unknown option ${argv[i]}`); process.exit(2); }
    opts[key] = argv[++i];
  } else if (existsSync(argv[i])) urls.push(pathToFileURL(path.resolve(argv[i])).href);
  else if (URL.canParse(argv[i])) urls.push(argv[i]);
  else { console.error(`not a URL or a file: ${argv[i]}`); process.exit(2); }
}
if (!urls.length || !opts.out) {
  console.error('usage: shoot.mjs --out DIR [--widths 375,768,1440] [--themes light,dark] [--init file.js] [--state auth.json] URL...');
  process.exit(2);
}

function playwright() {
  for (const base of [process.env.PLAYWRIGHT_FROM, process.cwd()].filter(Boolean))
    for (const name of ['playwright', '@playwright/test'])
      try { return createRequire(path.join(path.resolve(base), '_.js'))(name); } catch {}
  console.error('Playwright not found. Run from a project that has it, set PLAYWRIGHT_FROM, or use another browser tool.');
  process.exit(3);
}

const HEIGHTS = { 375: 812, 390: 844, 768: 1024, 1440: 900 };

// Runs in the page.
function measure() {
  const vw = document.documentElement.clientWidth;
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (css) => {
    ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255];
  };
  const over = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const lum = (c) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    [...el.classList].slice(0, 2).map((c) => '.' + c).join('');
  const shown = (el) => {
    // Screen-reader-only text lives in a 1px box; its children are not on screen.
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (p.clientWidth === 1 && p.clientHeight === 1) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.right > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const scrolls = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
  const surface = (s) => rgba(s.backgroundColor)[3] > 0.5 || s.boxShadow !== 'none' || (parseFloat(s.borderTopWidth) > 0 && rgba(s.borderTopColor)[3] > 0.3);
  const card = (el, s, r) => (s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) > 0) && parseFloat(s.borderTopLeftRadius) > 0 && r.width * r.height > 20000 && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(el.tagName);

  const out = { overflowPx: document.documentElement.scrollWidth - vw, overflowing: [], contrast: [], edgeText: [], radii: {}, nestedRadius: [], nestedCards: [], offScale: {}, smallTargets: [], gradients: [], brokenImages: [] };
  // 1, 2 and 64 are tolerated: hairlines and the largest page padding.
  const scale = new Set([0, 1, 2, 4, 8, 12, 16, 24, 32, 48, 64]);
  const seen = new Set();
  const add = (list, key, value) => { if (!seen.has(key) && list.length < 25) { seen.add(key); list.push(value); } };

  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName !== 'svg') continue;
    if (!shown(el)) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect(), n = name(el);
    if (r.right > vw + 1 && !scrolls(el)) add(out.overflowing, 'o' + n, `${n} right=${Math.round(r.right)}`);

    const text = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
    if (text) {
      const rects = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).map((c) => { const g = document.createRange(); g.selectNodeContents(c); return g.getBoundingClientRect(); });
      const t = { left: Math.min(...rects.map((x) => x.left)), right: Math.max(...rects.map((x) => x.right)), width: Math.max(...rects.map((x) => x.width)) };
      if (!scrolls(el) && t.width > 1 && (t.left < 8 || t.right > vw - 8) && t.right > 0 && t.left < vw) add(out.edgeText, 'e' + n, `${n} left=${Math.round(t.left)} right=${Math.round(vw - t.right)}`);
      let layers = [], unknown = false, alpha = 1;
      for (let p = el; p; p = p.parentElement) {
        const ps = getComputedStyle(p); alpha *= parseFloat(ps.opacity);
        if (unknown || (layers.length && layers.at(-1)[3] === 1)) continue;
        if (ps.backgroundImage !== 'none') unknown = true;
        const bg = rgba(ps.backgroundColor); if (bg[3] > 0) layers.push(bg);
      }
      if (!unknown) {
        const bg = layers.reverse().reduce((b, l) => over(l, b), [255, 255, 255, 1]);
        const fg = rgba(s.color); fg[3] *= alpha;
        const [a, b] = [lum(over(fg, bg)), lum(bg)].sort((x, y) => y - x);
        const ratio = (a + 0.05) / (b + 0.05), size = parseFloat(s.fontSize);
        const need = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5;
        if (ratio < need && !el.closest(':disabled,[aria-disabled=true]')) add(out.contrast, 'c' + n, `${n} ${ratio.toFixed(2)}<${need} "${text.slice(0, 30)}"`);
      }
    }

    const radius = parseFloat(s.borderTopLeftRadius);
    if (surface(s) && radius) {
      const value = radius >= r.height / 2 ? 'pill/circle' : s.borderTopLeftRadius;
      (out.radii[value] ||= new Set()).add(n);
    }
    if (surface(s)) {
      let p = el.parentElement;
      while (p && p !== document.body && !surface(getComputedStyle(p))) p = p.parentElement;
      if (p && p !== document.body) {
        const ps = getComputedStyle(p), pr = p.getBoundingClientRect(), outer = parseFloat(ps.borderTopLeftRadius);
        const gap = Math.max(r.left - pr.left, r.top - pr.top);
        const inner = Math.max(0, outer - gap);
        if (outer && gap >= 0 && gap < outer && radius < r.height / 2 && radius > inner + 2) add(out.nestedRadius, 'r' + n, `${n} r=${radius} inside ${name(p)} r=${outer} gap=${Math.round(gap)} → ≤${Math.round(inner)}`);
      }
      if (card(el, s, r)) for (let c = el.parentElement; c && c !== document.body; c = c.parentElement)
        if (card(c, getComputedStyle(c), c.getBoundingClientRect())) { add(out.nestedCards, 'k' + n, `${n} inside ${name(c)}`); break; }
    }

    for (const prop of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginBottom', 'rowGap', 'columnGap']) {
      const v = Math.abs(Math.round(parseFloat(s[prop]) * 10) / 10);
      if (v && !scale.has(v)) { const o = (out.offScale[v] ||= { count: 0, example: n }); o.count++; }
    }
    if (vw <= 420 && el.matches('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button]') && (r.width < 32 || r.height < 32) && !(s.display === 'inline' && el.parentElement.textContent.trim() !== el.textContent.trim()))
      add(out.smallTargets, 't' + n, `${n} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (s.backgroundImage.includes('gradient')) add(out.gradients, 'g' + n, `${n} ${s.backgroundImage.slice(0, 80)}`);
    if (el.tagName === 'IMG' && el.complete && !el.naturalWidth) add(out.brokenImages, 'i' + el.src, el.src);
  }
  for (const k of Object.keys(out.radii)) out.radii[k] = [...out.radii[k]].slice(0, 8);
  return out;
}

const { chromium } = playwright();
mkdirSync(opts.out, { recursive: true });
const browser = await chromium.launch({ args: ['--mute-audio'] });
const report = [];
const init = opts.init ? readFileSync(opts.init, 'utf8') : null;
for (const url of urls) {
  const u = new URL(url);
  const local = u.protocol === 'file:' ? (u.pathname.includes('/dist/') ? u.pathname.split('/dist/').pop() : u.pathname.split('/').slice(-2).join('/')) : u.pathname;
  const slug = (local + u.search + u.hash).replace(/index\.html/g, '').replace(/[^\w-]+/g, '_').replace(/^_|_$/g, '') || 'root';
  for (const theme of opts.themes.split(',')) {
    const shots = [];
    for (const width of opts.widths.split(',').map(Number)) {
      const context = await browser.newContext({ viewport: { width, height: HEIGHTS[width] || 900 }, colorScheme: theme, reducedMotion: 'reduce', storageState: opts.state || undefined });
      await context.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {}; });
      if (init) await context.addInitScript(init);
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
      page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
      page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 20000 });
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(400);
        const base = path.join(opts.out, `${slug}--${width}--${theme}`);
        const fold = await page.screenshot();
        await page.screenshot({ path: base + '.png', fullPage: true });
        shots.push({ width, height: HEIGHTS[width] || 900, data: fold.toString('base64') });
        report.push({ page: slug, url, width, theme, errors: [...new Set(errors)].slice(0, 10), ...(await page.evaluate(measure)) });
      } catch (e) {
        report.push({ page: slug, url, width, theme, failed: e.message.slice(0, 300) });
        process.exitCode = 1;
      }
      await context.close();
    }
    if (shots.length) {
      // First screen at every width side by side: one image to look at per page and theme.
      const total = shots.reduce((a, s) => a + s.width + 16, 16);
      const sheet = await browser.newPage({ viewport: { width: total, height: 100 } });
      await sheet.setContent(`<body style="margin:0;padding:16px;background:#f0f;display:flex;gap:16px;align-items:flex-start">${shots.map((s) => `<img width="${s.width}" height="${s.height}" src="data:image/png;base64,${s.data}">`).join('')}</body>`);
      await sheet.screenshot({ path: path.join(opts.out, `${slug}--${theme}--sheet.png`), fullPage: true });
      await sheet.close();
    }
  }
}
await browser.close();
writeFileSync(path.join(opts.out, 'report.json'), JSON.stringify(report, null, 1));

for (const r of report) {
  const head = `${r.page} ${r.width} ${r.theme}`;
  if (r.failed) { console.log(`${head}: FAILED ${r.failed}`); continue; }
  const bits = [];
  // With overflow-x: clip on the page nothing scrolls, content is just cut off.
  if (r.overflowPx > 0 || r.overflowing.length) bits.push(`overflow ${r.overflowPx}px, past the right edge ${r.overflowing.length}: ${r.overflowing.slice(0, 3).join('; ')}`);
  for (const k of ['errors', 'contrast', 'edgeText', 'nestedRadius', 'nestedCards', 'smallTargets', 'brokenImages'])
    if (r[k].length) bits.push(`${k} ${r[k].length}: ${r[k].slice(0, 3).join('; ')}`);
  const off = Object.entries(r.offScale).sort((a, b) => b[1].count - a[1].count);
  if (off.length) bits.push(`offScale ${off.length} values: ${off.slice(0, 5).map(([v, o]) => `${v}px×${o.count} (${o.example})`).join('; ')}`);
  if (r.gradients.length) bits.push(`gradients ${r.gradients.length}: ${r.gradients.slice(0, 2).join('; ')}`);
  console.log(`${head}: ${bits.length ? '\n  ' + bits.join('\n  ') : 'no measured findings'}`);
}
console.log(`\nFull data, radii included: ${path.join(opts.out, 'report.json')}`);
