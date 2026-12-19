// Edge-case probes for the interaction layer: the sequences a happy-path
// harness never runs. Each probe asserts the *invariant*, not the mechanism.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, join, normalize } = require('node:path');

const ROOT = join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const out = [];
function check(name, pass, detail) { out.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`); }

(async () => {
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const path = normalize(join(ROOT, url === '/' ? '/index.html' : url));
    if (!path.startsWith(ROOT)) return res.writeHead(403).end();
    try { res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(await readFile(path)); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // P4: menu open, then resize past the breakpoint: aria must not desync.
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.click('[data-nav-toggle]');
    await page.waitForTimeout(150);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(300);
    const st = await page.evaluate(() => {
      const menu = document.querySelector('[data-nav-menu]');
      const btn = document.querySelector('[data-nav-toggle]');
      return {
        hidden: menu.hidden, exp: btn.getAttribute('aria-expanded'),
        menuShown: getComputedStyle(menu).display !== 'none',
        btnShown: getComputedStyle(btn).display !== 'none',
      };
    });
    // On desktop the toggle is gone and the inline nav is used. A menu left
    // "open" behind a hidden toggle is an invisible, unreachable panel.
    check('P4 desktop resize leaves no orphan menu',
      !st.menuShown || st.btnShown, JSON.stringify(st));
    check('P4 aria-expanded matches reality after resize',
      (st.exp === 'true') === st.menuShown, JSON.stringify(st));
    await page.close();
  }

  // P7: the race sequence must reach its final state and stay there.
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.querySelector('[data-race]').scrollIntoView({ behavior: 'instant' }));
    // The sequence runs to 1.9s and the last row has a 280ms delay on top.
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-race]');
      if (el.getAttribute('data-step') !== '3') return false;
      return [...el.querySelectorAll('.race__row')]
        .every((r) => getComputedStyle(r).opacity === '1');
    }, null, { timeout: 8000 });
    const race = await page.evaluate(() => {
      const el = document.querySelector('[data-race]');
      const rows = [...el.querySelectorAll('.race__row')].map((r) => ({
        op: getComputedStyle(r).opacity,
        verdict: r.querySelector('[data-race-verdict]').textContent,
      }));
      return { step: el.getAttribute('data-step'), rev: el.querySelector('[data-race-rev]').textContent, rows };
    });
    check('P7 race reaches step 3', race.step === '3', race.step);
    check('P7 revision advanced to 8', race.rev === '8', race.rev);
    check('P7 all three rows are visible', race.rows.every((r) => r.op === '1'), JSON.stringify(race.rows.map((r) => r.op)));
    check('P7 stale row reads rejected', race.rows[2].verdict === 'rejected', race.rows[2].verdict);
    await page.close();
  }

  // P8: the progress bar tracks scroll and is bounded to 0..1.
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    const at = async (y) => {
      await page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y);
      await page.waitForTimeout(220);
      return page.evaluate(() => {
        const m = getComputedStyle(document.querySelector('[data-progress]')).transform;
        return m === 'none' ? 0 : parseFloat(m.split('(')[1].split(',')[0]);
      });
    };
    const height = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    const top = await at(0);
    const mid = await at(Math.round(height * 0.5));
    const bottom = await at(999999);
    check('P8 progress is zero at the top', top < 0.01, String(top));
    check('P8 progress grows with scroll', mid > top && mid < 1, String(mid));
    check('P8 progress is exactly 1 at the bottom', Math.abs(bottom - 1) < 0.02, String(bottom));
    await page.close();
  }

  // P9: split headings must be wrapped and end fully visible.
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1400);
    const split = await page.evaluate(() => {
      const h = document.querySelector('.hero__title');
      const spans = [...h.querySelectorAll('.line > span')];
      return {
        count: spans.length,
        transforms: spans.map((s) => getComputedStyle(s).transform),
        text: spans.map((s) => s.textContent),
      };
    });
    check('P9 hero lines are wrapped for the mask', split.count === 2, JSON.stringify(split.text));
    check('P9 hero lines settle at translateY(0)',
      split.transforms.every((t) => t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)'),
      JSON.stringify(split.transforms));
    await page.close();
  }

  // P10: the tool browser switches panels by click, keyboard and hash, and
  // the QR inside the surfaces panel is drawn.
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    const PANELS = ['code-index', 'gates', 'sandbox', 'cache', 'surfaces-qr', 'nix', 'plugins'];
    const state = () => page.evaluate(() => {
      const tabs = [...document.querySelectorAll('#tools [data-tool-tab]')];
      const panels = [...document.querySelectorAll('#tools article[data-tool-panel]')];
      const shown = (n) => !!n && !n.hidden && n.getAttribute('aria-hidden') !== 'true' &&
        getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
      return {
        host: !!document.querySelector('#tools [data-tool-tabs]'),
        tabs: tabs.map((t) => t.getAttribute('aria-controls')),
        panels: panels.map((p) => p.id),
        open: panels.filter(shown).map((p) => p.id),
        focus: document.activeElement && document.activeElement.getAttribute
          ? document.activeElement.getAttribute('aria-controls') : null,
      };
    });

    const initial = await state();
    check('P10 tool browser lists every panel',
      initial.host && PANELS.every((id) => initial.tabs.includes(id) && initial.panels.includes(id)),
      JSON.stringify({ tabs: initial.tabs, panels: initial.panels }));
    check('P10 code-index is the default panel',
      initial.open.join('|') === 'code-index', JSON.stringify(initial.open));

    // The cache panel carries the AGENTS.md prompt-cache example.
    await page.click('#tools [data-tool-tab][aria-controls="cache"]');
    await page.waitForTimeout(150);
    const cache = await state();
    check('P10 clicking a tab shows only its panel',
      cache.open.join('|') === 'cache', JSON.stringify(cache.open));
    const cacheExample = await page.evaluate(() =>
      (document.querySelector('#cache .tool-screen') || {}).textContent || '');
    check('P10 cache panel shows the AGENTS.md example',
      cacheExample.includes('AGENTS.md'), cacheExample.slice(0, 80));

    // And the QR lives in the surfaces panel.
    await page.click('#tools [data-tool-tab][aria-controls="surfaces-qr"]');
    await page.waitForTimeout(150);
    const qr = await page.evaluate(() => ({
      qrCells: document.querySelectorAll('[data-qr] i').length,
      qrOn: document.querySelectorAll('[data-qr] i.on').length,
    }));
    check('P10 QR is a 21x21 matrix', qr.qrCells === 441, String(qr.qrCells));
    check('P10 QR has a plausible fill', qr.qrOn > 120 && qr.qrOn < 330, String(qr.qrOn));

    // Keyboard: arrows move through the tabs and Enter opens the focused one.
    await page.focus('#tools [data-tool-tab][aria-controls="code-index"]');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(80);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    const keyed = await state();
    check('P10 arrow keys reach and open the next tab',
      keyed.focus === 'gates' && keyed.open.join('|') === 'gates',
      JSON.stringify({ focus: keyed.focus, open: keyed.open }));

    // A direct #cache link opens that panel on load.
    await page.goto('about:blank');
    await page.goto(base + '#cache', { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const hashed = await state();
    check('P10 #cache opens the cache panel',
      hashed.open.join('|') === 'cache', JSON.stringify(hashed.open));
    await page.close();
  }

  // P11: looping micro-animations must be paused off-screen and running on.
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const far = await page.evaluate(() => {
      const el = document.querySelector('.harness');
      return { live: el.classList.contains('is-live'),
        state: getComputedStyle(el.querySelector('.harness__flow'), '::after').animationPlayState };
    });
    await page.evaluate(() => document.querySelector('.harness').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(400);
    const near = await page.evaluate(() => {
      const el = document.querySelector('.harness');
      return { live: el.classList.contains('is-live'),
        state: getComputedStyle(el.querySelector('.harness__flow'), '::after').animationPlayState };
    });
    check('P11 loops are paused while off-screen', !far.live && far.state === 'paused', JSON.stringify(far));
    check('P11 loops run while on-screen', near.live && near.state === 'running', JSON.stringify(near));
    await page.close();
  }

  // P13: a motion-preference change settles the race once and releases a
  // pulled magnetic button instead of leaving it frozen mid-pull.
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    const pull = await page.evaluate(() => {
      const el = document.querySelector('[data-magnetic]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width * 0.75, y: r.y + r.height * 0.75 };
    });
    if (pull) {
      await page.mouse.move(pull.x, pull.y);
      await page.waitForTimeout(150);
    }
    const pulled = await page.evaluate(() => {
      const el = document.querySelector('[data-magnetic]');
      return el ? el.style.transform : '';
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(150);
    const released = await page.evaluate(() => {
      const el = document.querySelector('[data-magnetic]');
      return el ? el.style.transform : '';
    });
    check('P13 magnetic transform resets when motion changes',
      !!pull && pulled.indexOf('translate3d') === 0 && released === '',
      JSON.stringify({ pulled, released }));

    await page.evaluate(() => {
      const race = document.querySelector('[data-race]');
      if (race) race.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    await page.waitForTimeout(300);
    const race = await page.evaluate(() => {
      const el = document.querySelector('[data-race]');
      const rev = el && el.querySelector('[data-race-rev]');
      return { step: el ? el.getAttribute('data-step') : null,
        rev: rev ? rev.textContent : null };
    });
    check('P13 race stays settled after becoming visible',
      race.step === '3', JSON.stringify(race));
    await page.close();
  }

  await browser.close(); server.close();
  const failed = out.filter((r) => !r.pass);
  console.log(`\n${out.length - failed.length}/${out.length} edge cases pass`);
  process.exit(failed.length ? 1 : 0);
})();
