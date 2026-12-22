/* DrivingSchoolCRM site: shared behaviour for every page (also loaded by the legal pages). */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  root.classList.add('has-js');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Google Analytics: the legal pages initialise it inline; the new pages rely on this. */
  if (!window.gtag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', 'G-6E0V2QKHQQ');
  }
  function track(name, params) { if (window.gtag) window.gtag('event', name, params || {}); }

  /* Dates in the app's format: '05 Jul 2026'. */
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmt(d) { return (d.getDate() < 10 ? '0' : '') + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function chip(days) {
    if (days < 0) return ['expired', 'Expired ' + (-days) + (days === -1 ? ' day' : ' days') + ' ago'];
    if (days === 0) return ['expiring', 'Expires today'];
    return [days <= 30 ? 'expiring' : 'active', days + (days === 1 ? ' day' : ' days') + ' left'];
  }
  window.DSC = { fmt: fmt, addDays: addDays, chip: chip };

  function ready(fn) { if (doc.readyState !== 'loading') fn(); else doc.addEventListener('DOMContentLoaded', fn); }

  ready(function () {
    /* ---------- menu (new header .nav + legacy .nav-links on legal pages) ---------- */
    var toggle = doc.querySelector('.menu-toggle');
    var menu = doc.getElementById('site-nav') || doc.querySelector('.nav-links');
    if (toggle && menu) {
      var openClass = menu.id === 'site-nav' ? 'is-open' : 'nav-links-open';
      var setOpen = function (open) {
        menu.classList.toggle(openClass, open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      toggle.addEventListener('click', function () { setOpen(!menu.classList.contains(openClass)); });
      menu.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
      doc.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && menu.classList.contains(openClass)) { setOpen(false); toggle.focus(); }
      });
    }

    var year = doc.getElementById('year');
    if (year) year.textContent = String(new Date().getFullYear());

    /* ---------- conversion events (same names as before) ---------- */
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a');
      if (!a) return;
      if (a.classList.contains('js-demo')) track('generate_lead', { cta: a.getAttribute('data-cta') || 'unknown' });
      if ((a.getAttribute('href') || '').indexOf('play.google.com/store/apps/details') !== -1) track('play_store_click', { cta: a.getAttribute('data-cta') || 'unknown' });
    });

    var hasIO = 'IntersectionObserver' in window;

    /* ---------- one reveal per marked section ---------- */
    var reveals = doc.querySelectorAll('[data-reveal]');
    if (reveals.length) {
      if (!hasIO || reduceMotion) {
        reveals.forEach(function (el) { el.classList.add('is-in'); });
      } else {
        var rio = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) { en.target.classList.add('is-in'); rio.unobserve(en.target); }
          });
        }, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
        reveals.forEach(function (el) { rio.observe(el); });
      }
    }

    /* ---------- sticky mobile CTA: after the hero, hidden near the footer ---------- */
    var bar = doc.getElementById('mobile-cta');
    var hero = doc.querySelector('.hero, .page-hero');
    var foot = doc.querySelector('.site-foot');
    if (bar && hasIO) {
      var pastHero = !hero, nearFoot = false;
      var sync = function () {
        var show = pastHero && !nearFoot;
        bar.classList.toggle('is-shown', show);
        if (show) bar.removeAttribute('inert'); else bar.setAttribute('inert', '');
      };
      bar.setAttribute('inert', '');
      if (hero) new IntersectionObserver(function (en) { pastHero = !en[0].isIntersecting && en[0].boundingClientRect.top < 0; sync(); }).observe(hero);
      if (foot) new IntersectionObserver(function (en) { nearFoot = en[0].isIntersecting; sync(); }, { rootMargin: '0px 0px 80px 0px' }).observe(foot);
    }

    /* ---------- renewal timeline ---------- */
    var tl = doc.getElementById('timeline');
    if (tl) timeline(tl);
  });


  /* A 40-day loop for one vehicle: chips recolour as days pass; WhatsApp bubbles
     arrive when insurance reaches 7 days and 1 day left. Static at day 33 without JS
     or with reduced motion. */
  function timeline(tl) {
    var SPAN = 40, STEP = 260, HOLD = 1800, END_HOLD = 2600;
    var start = addDays(new Date(), 0);
    var rows = [].map.call(tl.querySelectorAll('[data-doc]'), function (li) {
      var exp = addDays(start, parseInt(li.getAttribute('data-offset'), 10));
      li.querySelector('time').textContent = fmt(exp);
      li.querySelector('time').setAttribute('datetime', exp.toISOString().slice(0, 10));
      return { li: li, exp: exp, chip: li.querySelector('.chip'), key: li.getAttribute('data-doc') };
    });
    var todayEl = tl.querySelector('[data-today]');
    var pos = tl.querySelector('[data-pos]');
    var b7 = tl.querySelector('[data-bubble="7"]');
    var b1 = tl.querySelector('[data-bubble="1"]');
    var ins = rows.filter(function (r) { return r.key === 'ins'; })[0];
    var msg = function (exp) { return 'Hi Uma, this is a reminder that your vehicle TN 00 AB ****\u2019s Insurance is expiring on ' + fmt(exp) + '. Please contact us to renew it at the earliest.'; };
    [b7, b1].forEach(function (b) { b.firstChild.textContent = msg(ins.exp); });

    function render(day, done) {
      var now = addDays(start, day);
      todayEl.textContent = fmt(now);
      rows.forEach(function (r) {
        var left = Math.round((r.exp - now) / 86400000);
        var c = (done && r === ins) ? ['done', 'Completed'] : chip(left);
        r.chip.className = 'chip chip--' + c[0];
        r.chip.textContent = c[1];
      });
      pos.style.transform = 'translateX(' + (Math.min(day, SPAN) / SPAN * 100) + '%)';
    }
    function show(b, on) {
      if (on && b.hidden) { b.hidden = false; b.classList.remove('is-new'); void b.offsetWidth; b.classList.add('is-new'); }
      if (!on) b.hidden = true;
    }

    if (reduceMotion || !('IntersectionObserver' in window)) {
      render(33); show(b7, true); show(b1, false);
      var t = tl.querySelector('[data-tl-toggle]'); if (t) t.hidden = true;
      return;
    }

    var day = 0, timer = null, visible = false, paused = false;
    function step() {
      timer = null;
      var wait = STEP;
      if (day > SPAN) { day = 0; show(b7, false); show(b1, false); }
      if (day === SPAN) { render(day, true); wait = END_HOLD; }
      else {
        render(day);
        var left = SPAN - day;
        if (left === 7) { show(b7, true); wait = HOLD; }
        if (left === 1) { show(b1, true); wait = HOLD; }
      }
      day++;
      schedule(wait);
    }
    function schedule(ms) { if (visible && !paused && !doc.hidden && !timer) timer = setTimeout(step, ms); }
    function stop() { if (timer) { clearTimeout(timer); timer = null; } }

    render(0); show(b7, false); show(b1, false);
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      if (visible) schedule(STEP); else stop();
    }, { threshold: 0.35 }).observe(tl);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) stop(); else schedule(STEP); });

    var btn = tl.querySelector('[data-tl-toggle]');
    if (btn) btn.addEventListener('click', function () {
      paused = !paused;
      btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      btn.querySelector('span').textContent = paused ? 'Play' : 'Pause';
      btn.querySelector('svg').innerHTML = paused ? '<path d="M6 3.5v17l14-8.5z"/>' : '<path d="M8 5v14M16 5v14"/>';
      if (paused) stop(); else schedule(STEP);
    });
  }

  /* Pricing: Monthly / Yearly toggle (plans and add-ons carry data-m / data-y markup). */
  ready(function () {
    var radios = doc.querySelectorAll('input[name="billing"]');
    if (!radios.length) return;
    function apply(mode) {
      doc.querySelectorAll('[data-m][data-y]').forEach(function (el) { el.innerHTML = el.getAttribute('data-' + mode); });
    }
    radios.forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) { apply(r.value); track('billing_toggle', { period: r.value }); } });
    });
  });
})();
