// Behavioural verification of the interaction layer. Asserts the contract
// site.js promises, in a real browser, rather than reading the source.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, join, normalize } = require('node:path');

const ROOT = join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

(async () => {
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const path = normalize(join(ROOT, url === '/' ? '/index.html' : url));
    if (!path.startsWith(ROOT)) return res.writeHead(403).end();
    try {
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
      res.end(await readFile(path));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ── 2. Reduced motion: everything revealed ───────────────────────────
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(base, { waitUntil: 'networkidle' });
    for (const id of ['history', 'acp', 'endpoints']) {
      const rows = page.locator(`#${id} label`);
      await rows.nth(1).click();
      const selected = await rows.nth(1).locator('input').isChecked();
      await page.keyboard.press('ArrowDown');
      check(`${id} preview supports pointer and keyboard selection`,
        selected && await rows.nth(2).locator('input').isChecked());
    }
    const more = page.locator('[data-add]'), less = page.locator('[data-remove]');
    for (let i = 0; i < 4; i++) await more.click();
    check('fleet caps at eight agents', await more.isDisabled() &&
      await page.locator('.fleet__controls output').textContent() === '8 subagents');
    for (let i = 0; i < 8; i++) await less.click();
    check('fleet can return to zero', await less.isDisabled() &&
      await page.locator('.fleet__controls output').textContent() === '0 subagents');
    await page.waitForTimeout(400);
    const st = await page.evaluate(() => {
      const orbit = document.querySelector('[data-orbit]');
      const canvas = orbit && orbit.querySelector('canvas');
      const toggle = document.querySelector('[data-orbit-toggle]');
      const shown = (n) => !!n && !n.hidden &&
        getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
      const box = canvas ? canvas.getBoundingClientRect() : null;
      return {
        hidden: [...document.querySelectorAll('[data-reveal]')].filter((n) => getComputedStyle(n).opacity !== '1').length,
        canvas: !!box && box.width > 0 && box.height > 0,
        toggleShown: shown(toggle),
      };
    });
    check('reduced motion reveals everything', st.hidden === 0, `still hidden: ${st.hidden}`);
    check('reduced motion keeps the orbit canvas and hides its control',
      st.canvas && !st.toggleShown, JSON.stringify({ canvas: st.canvas, toggle: st.toggleShown }));
    await page.close();
  }

  // ── 3. Nav material, menu, copy, counters, aria-current ──────────────
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    // The hero orbit: a canvas plus one control that pauses and resumes it.
    const orbit = await page.evaluate(() => {
      const host = document.querySelector('[data-orbit]');
      const toggle = document.querySelector('[data-orbit-toggle]');
      const canvas = host && host.querySelector('canvas');
      const hero = document.querySelector('.hero');
      const shown = (n) => !!n && !n.hidden &&
        getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
      const box = canvas ? canvas.getBoundingClientRect() : null;
      return {
        inHero: !!(host && hero && hero.contains(host)),
        canvas: !!box && box.width > 0 && box.height > 0,
        toggleShown: shown(toggle),
        label: toggle ? (toggle.getAttribute('aria-label') || toggle.textContent || '').trim() : '',
        pressed: toggle ? toggle.getAttribute('aria-pressed') : null,
      };
    });
    check('hero hosts the orbit canvas', orbit.inHero && orbit.canvas, JSON.stringify(orbit));
    check('orbit control is a visible pause/play button',
      orbit.toggleShown && /pause|play/i.test(orbit.label),
      JSON.stringify({ shown: orbit.toggleShown, label: orbit.label }));
    if (orbit.toggleShown) {
      const readToggle = () => page.evaluate(() => {
        const t = document.querySelector('[data-orbit-toggle]');
        return {
          label: t ? (t.getAttribute('aria-label') || t.textContent || '').trim() : '',
          pressed: t ? t.getAttribute('aria-pressed') : null,
        };
      });
      await page.click('[data-orbit-toggle]');
      await page.waitForTimeout(150);
      const toggled = await readToggle();
      check('orbit control flips to the opposite action',
        /pause|play/i.test(toggled.label) &&
        (toggled.label !== orbit.label || toggled.pressed !== orbit.pressed),
        JSON.stringify(toggled));
      await page.click('[data-orbit-toggle]');
      await page.waitForTimeout(150);
      const restored = await readToggle();
      check('orbit control restores its state',
        restored.label === orbit.label && restored.pressed === orbit.pressed,
        JSON.stringify(restored));
    }

    const before = await page.evaluate(() => document.querySelector('[data-nav]').className);
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
    await page.waitForTimeout(250);
    const after = await page.evaluate(() => document.querySelector('[data-nav]').className);
    check('nav gains material on scroll', !before.includes('is-scrolled') && after.includes('is-scrolled'), after);

    // copy button (install page)
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(base + 'install.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await page.click('[data-copy]');
    await page.waitForTimeout(150);
    const copied = await page.evaluate(async () => ({
      label: document.querySelector('.snippet__copy-text').textContent,
      cls: document.querySelector('[data-copy]').className,
      clip: await navigator.clipboard.readText(),
    }));
    check('copy button labels and copies', copied.label === 'Copied' && copied.cls.includes('is-copied'),
      copied.label);
    check('clipboard holds the command',
      copied.clip === 'curl -fsSL https://yazi.krea.to/install.sh | bash', copied.clip.slice(0, 60));
    await page.waitForTimeout(1800);
    const restored = await page.evaluate(() => document.querySelector('.snippet__copy-text').textContent);
    check('copy label restores', restored === 'Copy', restored);

    // Neither clipboard method can write.
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('Clipboard denied'));
      document.execCommand = () => false;
    });
    await page.click('[data-copy]');
    const failure = page.locator('[data-copy-feedback]').first();
    await failure.waitFor({ state: 'visible' });
    check('copy failure is visible and announced',
      (await failure.getAttribute('role')) === 'status' &&
      (await failure.textContent()).includes('copy it manually'),
      await failure.textContent());

    // The install action marks the current page.
    await page.goto(base + 'install.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const cur = await page.evaluate(() => {
      const a = document.querySelector('.nav__actions a[aria-current="page"]');
      return a ? a.getAttribute('href') : null;
    });
    check('nav marks the current page', cur === 'install.html', String(cur));
    const home = await page.evaluate(() => {
      const links = [...document.querySelectorAll('.nav__links a')].map((a) => ({
        href: a.getAttribute('href'),
        text: a.textContent.trim(),
        current: a.getAttribute('aria-current'),
      }));
      return { links, demo: document.querySelectorAll('a[href*="#demo"]').length };
    });
    check('nav order is Features, How it works, Tools, Source',
      home.links.map((a) => a.text).join('|') === 'Features|How it works|Tools|Source',
      JSON.stringify(home.links.map((a) => a.text)));
    check('no link points at the removed terminal replay', home.demo === 0, String(home.demo));
    check('other pages are not marked current',
      home.links.every((a) => a.current === null), JSON.stringify(home.links));
    await page.close();
  }

  // ── 4. Mobile menu ───────────────────────────────────────────────────
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    const closed = await page.evaluate(() => ({
      hidden: document.querySelector('[data-nav-menu]').hidden,
      exp: document.querySelector('[data-nav-toggle]').getAttribute('aria-expanded'),
      toggleVisible: getComputedStyle(document.querySelector('[data-nav-toggle]')).display !== 'none',
    }));
    check('menu starts closed and toggle is visible', closed.hidden && closed.exp === 'false' && closed.toggleVisible,
      JSON.stringify(closed));
    await page.click('[data-nav-toggle]');
    await page.waitForTimeout(120);
    const opened = await page.evaluate(() => ({
      hidden: document.querySelector('[data-nav-menu]').hidden,
      exp: document.querySelector('[data-nav-toggle]').getAttribute('aria-expanded'),
    }));
    check('toggle opens the menu', !opened.hidden && opened.exp === 'true', JSON.stringify(opened));
    await page.locator('[data-nav-menu] a').first().focus();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const esc = await page.evaluate(() => ({
      hidden: document.querySelector('[data-nav-menu]').hidden,
      exp: document.querySelector('[data-nav-toggle]').getAttribute('aria-expanded'),
      focusRestored: document.activeElement === document.querySelector('[data-nav-toggle]'),
    }));
    check('Escape closes the menu and restores focus', esc.hidden && esc.exp === 'false' && esc.focusRestored,
      JSON.stringify(esc));
    await page.close();
  }

  // ── 5. No-JS: the page must still read ───────────────────────────────
  {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(base, { waitUntil: 'load' });
    const text = await page.locator('body').innerText();
    check('no-JS keeps headings', text.includes('Beyond the') && text.includes('context window.'), '');
    await page.goto(base + 'install.html', { waitUntil: 'load' });
    // innerText excludes a collapsed <details>; textContent is the right
    // measure of "did the content survive without JS".
    const installText = await page.evaluate(() => document.body.textContent);
    check('no-JS keeps the source build and first task',
      installText.includes('go build -trimpath') && installText.includes('yazi -p'), '');
    check('no-JS hides the inert copy control', !(await page.locator('[data-copy]').first().isVisible()), '');
    await ctx.close();
  }

  // ── 6. Build from source is reachable and opens ─────────────────────
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base + 'install.html', { waitUntil: 'networkidle' });
    const start = await page.evaluate(() => ({
      exists: !!document.querySelector('#from-source'),
      open: document.querySelector('#from-source').open,
      // The summary must be visibly interactive, not a bare heading.
      chevron: getComputedStyle(document.querySelector('.source summary'), '::after').content !== 'none',
    }));
    check('build-from-source section exists', start.exists, String(start.exists));
    check('build-from-source starts collapsed', start.open === false, String(start.open));
    check('build-from-source has a disclosure affordance', start.chevron, String(start.chevron));

    // The jump link must scroll to it.
    await page.click('.page-jumps a[href="#from-source"]');
    await page.waitForTimeout(600);
    const reached = await page.evaluate(() => {
      const r = document.querySelector('#from-source').getBoundingClientRect();
      return { top: Math.round(r.top), inView: r.top > -80 && r.top < window.innerHeight };
    });
    check('jump link scrolls to build-from-source', reached.inView, JSON.stringify(reached));

    // And it must open, revealing the commands.
    await page.click('.source summary');
    await page.waitForTimeout(300);
    const opened = await page.evaluate(() => ({
      open: document.querySelector('#from-source').open,
      hasBuild: document.querySelector('#from-source').textContent.includes('go build -trimpath'),
      copyVisible: !!document.querySelector('#from-source [data-copy]') &&
        getComputedStyle(document.querySelector('#from-source [data-copy]')).display !== 'none',
    }));
    check('build-from-source opens on click', opened.open, String(opened.open));
    check('opened section shows the build commands', opened.hasBuild, String(opened.hasBuild));
    await page.close();
  }

  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})();
