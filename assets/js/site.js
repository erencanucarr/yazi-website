/* ─────────────────────────────────────────────────────────────────────────
   site.js — interaction layer for the Yazi product page.

   CONTRACT
   Deferred classic script: ES2020, IIFE, no modules, no build, no deps. It
   reads the markup and progressively enhances the page. Enhancement only:
   without JS the counters keep their pre-rendered "1,225", the menu stays
   closed because `hidden` is in the markup. Hence `if (!el) return` everywhere
   and one feature per function, so a missing element cannot break the rest.
   One global (idempotency flag), one matchMedia for reduced motion, no layout
   reads inside scroll handlers, no global key handler except Escape.

   WHY EACH LOOP EXISTS
   nav       passive scroll only sets a flag; one rAF flips the class, so
             scrolling never pays for style work.
   menu      Escape, outside click and link click close; `hidden` and
             aria-expanded are written together so they cannot drift.
   reveal    one observer, one shot per element, then unobserved — a reveal
             never reverses. A per-parent index staggers grids into a cascade.
   copy      one timer per button, so repeat clicks cannot strand a label.
   stats     one rAF loop for 1100ms, eased, then the DOM is left alone.
   section   one observer over main section[id] keeps aria-current on the link
             of the section being read.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  // Idempotency: a second load of this file must change nothing.
  if (window.__yaziSiteReady) return;
  window.__yaziSiteReady = true;

  var reduceQuery = window.matchMedia ?
    window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var prefersReduced = !!(reduceQuery && reduceQuery.matches);
  var handlers = [];
  var supportsIO = typeof window.IntersectionObserver === 'function';
  var raf = window.requestAnimationFrame.bind(window);

  // Single subscription point for "the motion preference just changed".
  function onReducedChange(fn) { handlers.push(fn); }
  function handleReducedChange(event) {
    prefersReduced = event.matches;
    handlers.forEach(function (fn) {
      try {
        fn(prefersReduced);
      } catch (err) {
        // One broken subscriber must not stop the others from settling.
      }
    });
  }
  if (reduceQuery && reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', handleReducedChange);
  } else if (reduceQuery) {
    reduceQuery.addListener(handleReducedChange); // Safari < 14
  }

  /* 1 — NAV MATERIAL ────────────────────────────────────────────────────── */
  function initNav() {
    var nav = document.querySelector('[data-nav]');
    if (!nav) return;
    var queued = false;
    function apply() {
      queued = false;
      nav.classList.toggle('is-scrolled', (window.scrollY || window.pageYOffset) > 8);
    }
    window.addEventListener('scroll', function () {
      if (queued) return; // no work per event beyond this flag
      queued = true;
      raf(apply);
    }, { passive: true });
    apply(); // the page may load already scrolled (reload, anchor link)
  }

  /* 2 — MOBILE MENU ─────────────────────────────────────────────────────── */
  function initMenu() {
    var nav = document.querySelector('[data-nav]');
    var toggle = document.querySelector('[data-nav-toggle]');
    var menu = document.querySelector('[data-nav-menu]');
    if (!nav || !toggle || !menu) return;
    function isOpen() { return toggle.getAttribute('aria-expanded') === 'true'; }
    // `hidden` and aria-expanded are written together, always, in one place.
    function setOpen(open) {
      menu.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    function close() { if (isOpen()) setOpen(false); }
    toggle.addEventListener('click', function () { setOpen(!isOpen()); });
    // Any link in the menu scrolls in-page; close so the target is visible.
    menu.addEventListener('click', function (event) {
      var el = event.target;
      if (el && el.closest && el.closest('a')) close();
    });
    // The page's only global key handler.
    document.addEventListener('keydown', function (event) {
      if ((event.key === 'Escape' || event.key === 'Esc') && isOpen()) {
        var restoreFocus = menu.contains(document.activeElement);
        close();
        if (restoreFocus) toggle.focus();
      }
    });
    // The toggle sits inside the header, so its own click never reaches this
    // branch and cannot fight the toggle handler above.
    document.addEventListener('click', function (event) {
      if (isOpen() && !(event.target && nav.contains(event.target))) close();
    });
    setOpen(false);
    toggle.hidden = false;

    // Above the breakpoint the toggle is display:none and the inline nav takes
    // over. A menu left open behind it would keep aria-expanded="true" on a
    // control nobody can see or reach, so crossing the breakpoint closes it.
    if (window.matchMedia) {
      var wide = window.matchMedia('(min-width: 901px)');
      var onWide = function (event) { if (event.matches) setOpen(false); };
      if (wide.addEventListener) wide.addEventListener('change', onWide);
      else if (wide.addListener) wide.addListener(onWide);
    }
  }

  /* 3 — REVEAL ON SCROLL ────────────────────────────────────────────────── */
  function initReveal() {
    var nodes = document.querySelectorAll('[data-reveal]');
    if (!nodes.length) return;
    var delays = new Map(), perParent = new Map(), io = null;
    nodes.forEach(function (el) {
      // Document order, so counting per parent yields this element's index
      // among the revealed siblings of that parent.
      var index = perParent.get(el.parentNode) || 0;
      perParent.set(el.parentNode, index + 1);
      delays.set(el, Math.min(index * 60, 240));
    });
    function reveal(el, delay) {
      if (el.classList.contains('is-revealed')) return;
      if (delay > 0) {
        el.style.transitionDelay = delay + 'ms';
        el.addEventListener('transitionend', function () {
          el.style.transitionDelay = '';
        }, { once: true });
        // Safety net for CSS that declares no transition at all.
        window.setTimeout(function () {
          // The element may have been removed before the safety net fired.
          if (el.isConnected) el.style.transitionDelay = '';
        }, delay + 900);
      }
      el.classList.add('is-revealed');
    }
    function revealAll() {
      if (io) io.disconnect();
      io = null;
      nodes.forEach(function (el) { reveal(el, 0); });
    }
    // No observer, or the user asked for less motion: show everything now.
    if (prefersReduced || !supportsIO) return revealAll();
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target); // plays once, never reverses
        reveal(entry.target, delays.get(entry.target) || 0);
      });
    }, { threshold: [0.15], rootMargin: '0px 0px -8% 0px' });
    nodes.forEach(function (el) { io.observe(el); });
    // Motion switched on mid-session: settle the rest without animation.
    onReducedChange(function (on) { if (on) revealAll(); });
  }

  /* 5 — COPY BUTTONS ────────────────────────────────────────────────────── */
  function copyText(text) {
    // Fallback for insecure contexts and denied clipboard permission.
    function legacy() {
      var area = document.createElement('textarea'), ok = false;
      var focused = document.activeElement;
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(area);
      try {
        area.select();
        area.setSelectionRange(0, area.value.length);
        ok = document.execCommand('copy');
      } catch (err) { ok = false; }
      document.body.removeChild(area);
      if (focused && focused !== document.activeElement) focused.focus({ preventScroll: true });
      return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }, legacy);
    }
    return Promise.resolve(legacy());
  }

  function initCopy() {
    document.querySelectorAll('[data-copy]').forEach(function (button) {
      var host = button.closest ? button.closest('[data-copy-host]') : null;
      var code = host && host.querySelector('.snippet__code');
      var feedback = host && host.nextElementSibling;
      if (!code || !feedback || !feedback.hasAttribute('data-copy-feedback')) return;
      var label = button.querySelector('.snippet__copy-text');
      var timer = 0, attempt = 0;

      button.hidden = false;
      button.addEventListener('click', function () {
        var text = (code.textContent || '').trim();
        if (!text) return;
        var request = ++attempt;
        window.clearTimeout(timer);
        feedback.textContent = '';
        feedback.classList.add('sr-only');
        button.classList.remove('is-copied');
        label.textContent = 'Copy';

        copyText(text).then(function (ok) {
          if (request !== attempt) return;
          if (!ok) {
            feedback.classList.remove('sr-only');
            feedback.textContent = 'Couldn’t copy. Select the command to copy it manually.';
            return;
          }
          label.textContent = 'Copied';
          button.classList.add('is-copied');
          feedback.textContent = 'Command copied.';
          timer = window.setTimeout(function () {
            button.classList.remove('is-copied');
            label.textContent = 'Copy';
          }, 1600);
        });
      });
    });
  }

  /* 6 — STAT COUNTERS ───────────────────────────────────────────────────── */
  function initStats() {
    var block = document.querySelector('.stats');
    if (!block) return;
    var nodes = block.querySelectorAll('[data-count]');
    if (!nodes.length || prefersReduced) return; // pre-rendered text is right
    var targets = [];
    nodes.forEach(function (el) {
      var n = parseInt(el.getAttribute('data-count'), 10);
      if (isFinite(n)) targets.push({ el: el, value: n, final: el.textContent });
    });
    if (!targets.length) return;

    var rafId = 0;
    // Restore the authored strings: the final value is never recomputed.
    function settle() {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
      targets.forEach(function (t) { t.el.textContent = t.final; });
    }
    function tween() {
      var start = 0;
      function step(now) {
        rafId = 0;
        if (!start) start = now;
        var progress = Math.min(1, (now - start) / 1100);
        if (progress >= 1) return settle();
        var eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        targets.forEach(function (t) {
          t.el.textContent = Math.round(t.value * eased).toLocaleString('en-US');
        });
        rafId = raf(step);
      }
      rafId = raf(step);
    }
    onReducedChange(function (on) { if (on) settle(); });
    if (!supportsIO) return; // cannot know when it is visible: leave the text
    var io = new IntersectionObserver(function (entries) {
      if (!entries[entries.length - 1].isIntersecting) return;
      io.disconnect();
      if (!prefersReduced) tween();
    }, { threshold: [0.4] });
    io.observe(block);
  }

  /* 8 — CURRENT SECTION ─────────────────────────────────────────────────── */
  function initCurrentSection() {
    var sections = document.querySelectorAll('main section[id]');
    var links = document.querySelectorAll(
      '[data-nav] .nav__links a, [data-nav] .nav__menu a'
    );
    if (!sections.length || !links.length || !supportsIO) return;

    var byId = {}, current = null, seen = new Map(), inPage = [];
    links.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) !== '#' || href.length < 2) return;
      // Only links that point at an in-page anchor are managed here. A link to
      // another page carries its aria-current from the build, and stripping it
      // would leave the current page unmarked.
      inPage.push(link);
      (byId[href.slice(1)] || (byId[href.slice(1)] = [])).push(link);
    });
    if (!inPage.length) return;
    function setCurrent(section) {
      if (section === current) return;
      current = section;
      var matches = (section && byId[section.id]) || [];
      inPage.forEach(function (link) {
        if (matches.indexOf(link) < 0) link.removeAttribute('aria-current');
        else link.setAttribute('aria-current', 'page');
      });
    }
    function update() {
      var best = null, bestTop = Infinity;
      // A layout read, but only when intersections change — never per scroll.
      seen.forEach(function (on, section) {
        var top = section.getBoundingClientRect().top;
        if (top < bestTop) { bestTop = top; best = section; }
      });
      setCurrent(best);
    }
    // A thin band near the top of the viewport: usually exactly one section
    // intersects it, and "topmost visible" then means "what you are reading".
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) seen.set(entry.target, true);
        else seen.delete(entry.target);
      });
      update();
    }, { threshold: [0], rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (section) { io.observe(section); });
  }

  /* TOOL TABS ───────────────────────────────────────────────────────────── */
  // #tools works as a plain list of panels without JS. With it, the list
  // becomes a vertical tablist: one panel shows, arrows/Home/End move between
  // tabs, and a hash naming a panel (#cache) selects it and brings the section
  // into view. Hashes naming anything else are left alone.
  function initToolbox() {
    var box = document.querySelector('[data-toolbox]');
    if (!box) return;
    var list = box.querySelector('[data-tool-tabs]');
    if (!list) return;

    var panels = {};
    box.querySelectorAll('[data-tool-panel]').forEach(function (panel) {
      if (panel.id) panels[panel.id] = panel;
    });
    var pairs = [];
    list.querySelectorAll('[data-tool-tab]').forEach(function (tab) {
      var panel = panels[tab.getAttribute('aria-controls')];
      if (panel) pairs.push({ tab: tab, panel: panel });
    });
    if (!pairs.length) return;

    list.hidden = false;
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-orientation', 'vertical');

    function select(index, moveFocus) {
      if (index < 0 || index >= pairs.length) return;
      pairs.forEach(function (pair, i) {
        var on = i === index;
        pair.tab.setAttribute('aria-selected', on ? 'true' : 'false');
        pair.tab.tabIndex = on ? 0 : -1;
        pair.panel.hidden = !on;
      });
      if (moveFocus) pairs[index].tab.focus({ preventScroll: true });
    }

    pairs.forEach(function (pair, i) {
      var tab = pair.tab, panel = pair.panel;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      if (!tab.id) tab.id = 'tab-' + panel.id;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.setAttribute('tabindex', '0');
      tab.addEventListener('click', function () { select(i, false); });
    });

    list.addEventListener('keydown', function (event) {
      var tab = event.target && event.target.closest ?
        event.target.closest('[data-tool-tab]') : null;
      if (!tab) return;
      var index = -1;
      pairs.forEach(function (pair, i) { if (pair.tab === tab) index = i; });
      if (index < 0) return;
      var next = -1;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % pairs.length;
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index + pairs.length - 1) % pairs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = pairs.length - 1;
      if (next < 0) return;
      event.preventDefault();
      select(next, true);
    });

    function hashIndex() {
      var id = (window.location.hash || '').slice(1);
      if (!id) return -1;
      try { id = decodeURIComponent(id); } catch (err) { /* keep it raw */ }
      for (var i = 0; i < pairs.length; i++) {
        if (pairs[i].panel.id === id) return i;
      }
      return -1;
    }

    function bringToolsIntoView() {
      var tools = document.getElementById('tools');
      if (tools && tools.scrollIntoView) tools.scrollIntoView({ block: 'start' });
    }

    window.addEventListener('hashchange', function () {
      var index = hashIndex();
      if (index < 0) return;
      select(index, false);
      bringToolsIntoView();
    });

    var initial = hashIndex();
    select(initial < 0 ? 0 : initial, false);
    if (initial >= 0) bringToolsIntoView();
  }

  /* BOOTSTRAP ───────────────────────────────────────────────────────────── */
  // Deferred, so the DOM is normally parsed; keep the guard for inline use.

  /* 9 — SPLIT LINES ─────────────────────────────────────────────────────── */
  // Headings marked [data-split] rise out of a mask, one line at a time. The
  // markup already wraps each line in .line (a real line break, so the text
  // wraps identically with and without JS); this only wraps the inner text in
  // a span and indexes it for the stagger.
  function initSplit() {
    var heads = document.querySelectorAll('[data-split]');
    heads.forEach(function (head) {
      // The marked element may itself be a line, or contain several.
      var lines = head.classList.contains('line')
        ? [head]
        : head.querySelectorAll('.line');
      lines.forEach(function (line, i) {
        if (line.firstElementChild) return; // already wrapped
        var inner = document.createElement('span');
        inner.textContent = line.textContent;
        line.textContent = '';
        line.appendChild(inner);
        inner.style.setProperty('--i', String(i));
      });
    });
  }

  /* 10 — SECTION RULES ──────────────────────────────────────────────────── */
  // The hairline above each section draws itself left-to-right when the
  // section arrives. It is the page's connective tissue: the rule is what the
  // eye follows from one section into the next.
  function initSectionRules() {
    var rules = document.querySelectorAll('.section--rule');
    if (!rules.length) return;
    if (prefersReduced || !supportsIO) {
      rules.forEach(function (r) { r.classList.add('is-revealed'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        entry.target.classList.add('is-revealed');
      });
    }, { threshold: [0], rootMargin: '0px 0px -12% 0px' });
    rules.forEach(function (r) { io.observe(r); });
  }

  /* 11 — READING PROGRESS ───────────────────────────────────────────────── */
  // One 1px line, scaled on X. Reads scrollY once per frame and writes only a
  // transform, so it cannot cause layout work while scrolling.
  function initProgress() {
    var bar = document.querySelector('[data-progress]');
    if (!bar) return;
    var queued = false;
    function apply() {
      queued = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    function queue() {
      if (queued) return;
      queued = true;
      raf(apply);
    }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    apply();
  }

  /* 12 — THE RACE ───────────────────────────────────────────────────────── */
  // The claim figure is the page's central argument, so it is the one thing
  // that animates as a *sequence* rather than a reveal: worker A is accepted,
  // worker B is accepted, then B's retry is rejected because its revision is
  // stale. Steps advance on data-step, which the CSS reads — the animation is
  // declarative, and the final state is the state the markup describes.
  function initRace() {
    var race = document.querySelector('[data-race]');
    if (!race) return;
    var rev = race.querySelector('[data-race-rev]');

    function finish() {
      race.setAttribute('data-step', '3');
      if (rev) rev.textContent = '8';
    }
    if (prefersReduced || !supportsIO) return finish();

    var timers = [];
    function step(n, delay) {
      timers.push(window.setTimeout(function () {
        race.setAttribute('data-step', String(n));
        // The revision only advances once A's checkpoint lands.
        if (n >= 2 && rev) rev.textContent = '8';
      }, delay));
    }
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting || race.dataset.step === '3') return;
      io.disconnect();
      step(1, 120);
      step(2, 900);
      step(3, 1900);
    }, { threshold: [0.35] });
    io.observe(race);

    // Reduced motion switched on mid-sequence: settle immediately.
    onReducedChange(function (on) {
      if (!on) return;
      io.disconnect();
      timers.forEach(function (t) { window.clearTimeout(t); });
      finish();
    });
  }

  /* 13 — MAGNETIC BUTTONS ───────────────────────────────────────────────── */
  // The pointer pulls a button's contents a few pixels toward itself. Small
  // enough to read as responsiveness rather than as a gimmick: max 4px, and
  // only on fine pointers where hover exists.
  function initMagnetic() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var targets = document.querySelectorAll('[data-magnetic]');
    targets.forEach(function (el) {
      var frame = 0;
      el.addEventListener('pointermove', function (event) {
        if (prefersReduced || frame) return;
        frame = raf(function () {
          frame = 0;
          var r = el.getBoundingClientRect();
          var dx = (event.clientX - (r.left + r.width / 2)) / (r.width / 2);
          var dy = (event.clientY - (r.top + r.height / 2)) / (r.height / 2);
          el.style.transform = 'translate3d(' + (dx * 4).toFixed(2) + 'px, ' +
            (dy * 3).toFixed(2) + 'px, 0)';
        });
      });
      function reset() {
        if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
        el.style.transform = '';
      }
      el.addEventListener('pointerleave', reset);
      onReducedChange(function (on) { if (on) reset(); });
    });
  }


  /* 14 — THE QR ─────────────────────────────────────────────────────────── */
  // The pairing code is drawn as a deterministic dot matrix rather than an
  // image: it scales with the card, costs nothing to load, and reads as a QR
  // at a glance. It is decorative here (aria-hidden) — the real code is
  // printed by the daemon when the web surface starts.
  function initQR() {
    var qr = document.querySelector('[data-qr]');
    if (!qr) return;
    var N = 21;
    // A fixed seed keeps the pattern stable across reloads; a QR that
    // reshuffles on every paint would look like a bug.
    var seed = 0x5f3a91;
    function rnd() {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      return ((seed >>> 0) % 1000) / 1000;
    }
    var cells = [];
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        // Finder patterns in three corners, like a real code.
        var finder =
          (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7);
        var on;
        if (finder) {
          var lx = x >= N - 7 ? x - (N - 7) : x;
          var ly = y >= N - 7 ? y - (N - 7) : y;
          var ring = Math.max(Math.abs(lx - 3), Math.abs(ly - 3));
          on = ring === 3 || ring <= 1;
        } else {
          on = rnd() > 0.52;
        }
        cells.push(on);
      }
    }
    var frag = document.createDocumentFragment();
    cells.forEach(function (on) {
      var cell = document.createElement('i');
      if (on) cell.className = 'on';
      frag.appendChild(cell);
    });
    qr.appendChild(frag);
  }

  /* 16 — LIVE FIGURES ────────────────────────────────────────────────────── */
  // The looping micro-animations (pipeline pulse, imp bob, ACP swap, arrow
  // nudge) are paused in CSS and only run while their figure is on screen.
  // One observer for all of them, and it disconnects when there is nothing
  // left to watch.
  function initLiveFigures() {
    var figures = document.querySelectorAll(
      '.harness'
    );
    if (!figures.length) return;
    if (prefersReduced || !supportsIO) return; // CSS already leaves them paused
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle('is-live', entry.isIntersecting);
      });
    }, { threshold: [0] });
    figures.forEach(function (el) { io.observe(el); });
  }

  // Both scenes use Yazi's canvas renderer. It owns visibility, resize and
  // reduced motion. The static logo remains if canvas or the script is missing.
  function initOrbit() {
    var host = document.querySelector('[data-orbit]');
    var toggle = document.querySelector('[data-orbit-toggle]');
    if (!host || !window.mountOrbit || !document.createElement('canvas').getContext('2d')) return;
    var hero = window.mountOrbit(host, {
      intro: false, center: { x: 0.5, y: 0.5 }, scale: 1.31, speed: 0.85
    });
    var paused = false;
    function syncControl() { toggle.hidden = prefersReduced; }
    syncControl();
    onReducedChange(syncControl);
    toggle.addEventListener('click', function () {
      paused = !paused;
      hero.setOptions({ still: paused });
      toggle.setAttribute('aria-label', paused ? 'Play orbit' : 'Pause orbit');
      toggle.classList.toggle('is-paused', paused);
    });

    var stage = document.querySelector('[data-fleet]');
    if (!stage) return;
    var fleet = window.mountOrbit(stage, {
      center: { x: 0.5, y: 0.5 }, scale: 1.12, intro: false, parallax: false,
      over: stage.querySelector('.fleet__drones')
    });
    var controls = stage.nextElementSibling;
    var add = controls.querySelector('[data-add]');
    var remove = controls.querySelector('[data-remove]');
    var count = 4;
    // Fill one seat per orbital plane before adding a second drone to each.
    var order = [0, 4, 1, 5, 2, 6, 3, 7];
    function render(instant) {
      fleet.setFleet(order.map(function (rank) { return rank < count; }), instant);
      controls.querySelector('output').value = count + (count === 1 ? ' subagent' : ' subagents');
      add.disabled = count === order.length;
      remove.disabled = count === 0;
    }
    render(true);
    add.addEventListener('click', function () { count++; render(false); });
    remove.addEventListener('click', function () { count--; render(false); });
    controls.hidden = false;
  }

  function boot() {
    initSplit();
    initNav();
    initMenu();
    initReveal();
    initToolbox();
    initCopy();
    initStats();
    initCurrentSection();
    initSectionRules();
    initProgress();
    initRace();
    initMagnetic();
    initQR();
    initLiveFigures();
    document.documentElement.classList.add('js');
    initOrbit();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
