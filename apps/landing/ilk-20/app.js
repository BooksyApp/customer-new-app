/* booqi · İlk 20 · effects. ONE rAF loop that runs only while something moves; passive listeners; layout read only on resize. */
(function () {
  'use strict';
  var d = document, h = d.documentElement, W = window;
  var $ = function (s) { return d.querySelector(s); }, $$ = function (s) { return [].slice.call(d.querySelectorAll(s)); };
  var RM = h.classList.contains('rm'), LITE = h.classList.contains('lite');
  var FINE = matchMedia('(pointer:fine)').matches;
  var SDA = W.CSS && CSS.supports && CSS.supports('animation-timeline', 'view()');
  var nav = $('#nav'), hst = $('#hst'), st3 = $('#st3'), f3 = $('#f3'), day = $('#day'), tw = $('#birlikde'), glow = $('#glow');
  var fw = $('.big20 .fw'), fi = $('.big20 .fi'), bigpass = $('#bigpass'), card = $('#card');
  var hirid = $('#hpass .irid'), birid = bigpass && bigpass.querySelector('.irid');
  var MOVE = !RM && !LITE;

  /* ---------- state ---------- */
  var raf = 0, sy = W.scrollY, vh = W.innerHeight, px = 0, py = 0, pAt = -1e9, gx = -999, gy = -999, glowOn = false;
  var ori = null, oriBase = null;
  var vis = { hero: true, live: false, film: false, day: false, tw: false, pass: false };
  var cur = { hx: 0, hy: 0, lx: 0, ly: 0, fx: 0, fy: 0, px: 0, py: 0 };
  var dayTop = 0, dayLen = 1, twTop = 0, twH = 1, step = -1, solid = null;

  function measure() {
    vh = W.innerHeight; var y = W.scrollY, r;
    if (day) { r = day.getBoundingClientRect(); dayTop = r.top + y; dayLen = Math.max(1, r.height - vh); }
    if (tw) { r = tw.getBoundingClientRect(); twTop = r.top + y; twH = r.height; }
    kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function lerp(a, b, k) { var v = a + (b - a) * k; return Math.abs(b - v) < 0.002 ? b : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rot(el, x, y, pre) { el.style.transform = (pre || '') + 'rotateX(' + y.toFixed(2) + 'deg) rotateY(' + x.toFixed(2) + 'deg)'; }
  function shift(el, x, y) { if (el) el.style.transform = 'translate3d(' + (x * .9).toFixed(1) + '%,' + (y * .6).toFixed(1) + '%,0)'; }

  /* ---------- day (pinned) ---------- */
  var mwS = $$('.mw span'), stepS = $$('.dsteps li'), dImgs = $$('.day-vis img');
  function setStep(s) {
    if (s === step) return; step = s; day.setAttribute('data-s', s);
    [mwS, stepS, dImgs].forEach(function (L) { L.forEach(function (e, i) { e.classList.toggle('on', i === s); }); });
  }

  /* tilt target: the pointer (desktop) or device orientation (phone). Until one of them exists, a CSS idle float
     runs on the compositor (html:not(.drv)), so phones without orientation pay nothing per frame. */
  var DRV = false;
  function drive() { if (!DRV) { DRV = true; h.classList.add('drv'); } }
  function target(t, a, b) { return ori && t - pAt > 2500 ? [ori.x * a, -ori.y * b] : [px * a, -py * b]; }

  /* ---------- frame ---------- */
  function frame(t) {
    raf = 0; var again = false, g; sy = W.scrollY;
    var so = sy > 40; if (so !== solid) { solid = so; nav.classList.toggle('solid', so); }

    if (day && vis.day) setStep(Math.min(3, Math.floor(clamp((sy - dayTop) / dayLen, 0, .999) * 4)));

    if (!SDA && !RM && fw && vis.tw) {
      var f = clamp(((sy + vh - twTop) / (vh + twH) - .05) / .45, 0, 1);
      fw.style.transform = 'translate3d(0,' + ((1 - f) * 100).toFixed(2) + '%,0)';
      fi.style.transform = 'translate3d(0,' + ((f - 1) * 100).toFixed(2) + '%,0)';
    }

    if (MOVE && DRV) {
      var mv = function (k, a, b, el, pre, irid) {
        g = target(t, a, b); var kx = k + 'x', ky = k + 'y', ox = cur[kx], oy = cur[ky];
        cur[kx] = lerp(ox, g[0], .08); cur[ky] = lerp(oy, g[1], .08);
        if (cur[kx] !== ox || cur[ky] !== oy) { rot(el, cur[kx], cur[ky], pre); shift(irid, cur[kx], cur[ky]); again = true; }
      };
      if (vis.hero && hst) mv('h', 14, 10, hst, '', hirid);
      if (vis.live && st3) mv('l', 8, 6, st3);
      if (vis.film && f3) mv('f', 10, 6, f3);
      if (vis.pass && bigpass && card.classList.contains('ok')) mv('p', 16, 12, bigpass, 'perspective(900px) ', birid);
      if (glowOn) glow.style.transform = 'translate3d(' + gx + 'px,' + gy + 'px,0)';
    }
    if (again) kick();
  }

  /* ---------- visibility ---------- */
  if ('IntersectionObserver' in W) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var k = e.target.getAttribute('data-vis'); vis[k] = e.isIntersecting;
        if (k === 'film') video(e.isIntersecting);
      }); kick();
    }, { rootMargin: '120px 0px' });
    [['hero', '.hero'], ['live', '#canli'], ['film', '#film'], ['day', '#day'], ['tw', '#birlikde'], ['pass', '#card']].forEach(function (p) { var el = $(p[1]); if (el) { el.setAttribute('data-vis', p[0]); io.observe(el); } });
    if (!SDA && !RM) {
      var rio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
      $$('.rv').forEach(function (e) { rio.observe(e); });
    }
  } else { $$('.rv').forEach(function (e) { e.classList.add('in'); }); vis.film = vis.day = vis.tw = true; }

  /* ---------- video: paused off-screen; autoplay on desktop, on phones only without Data Saver and reduced motion ---------- */
  var vid = $('#vid'), vbtn = $('#vbtn'), loaded = false, userPaused = false, userPlay = false;
  var conn = navigator.connection || {}, DESK = matchMedia('(min-width:1041px)').matches;
  var AUTO = !RM && (DESK || !conn.saveData);
  function load() {
    if (loaded || !vid) return; loaded = true;
    [['webm', 'video/webm; codecs=vp9'], ['mp4', 'video/mp4']].forEach(function (s) { var e = d.createElement('source'); e.src = vid.getAttribute('data-' + s[0]); e.type = s[1]; vid.appendChild(e); });
    vid.load();
  }
  function play() { load(); var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
  function label() { var on = !vid.paused; vbtn.setAttribute('aria-pressed', on ? 'true' : 'false'); vbtn.querySelector('span').textContent = on ? 'Videonu dayandır' : 'Videonu oynat'; }
  function video(inView) {
    if (!vid) return;
    if (inView && !userPaused && (AUTO || userPlay)) play();
    else if (!inView && !vid.paused) vid.pause();
  }
  if (vid && AUTO && 'IntersectionObserver' in W) {
    var pre = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { pre.disconnect(); vid.preload = 'auto'; load(); } }, { rootMargin: '100% 0px' });
    pre.observe(vid);
  }
  if (vid) {
    vid.addEventListener('play', label); vid.addEventListener('pause', label);
    vbtn.addEventListener('click', function () { if (vid.paused) { userPaused = false; userPlay = true; play(); } else { userPaused = true; vid.pause(); } });
  }

  /* ---------- marquee pause ---------- */
  var mqb = $('#mqb');
  if (mqb) mqb.addEventListener('click', function () {
    var on = mqb.getAttribute('aria-pressed') !== 'true'; mqb.setAttribute('aria-pressed', on ? 'true' : 'false');
    $('.mosaic').classList.toggle('paused', on); mqb.querySelector('span').textContent = on ? 'Hərəkəti davam etdir' : 'Hərəkəti dayandır';
  });

  /* ---------- pointer: tilt, glow, magnets ---------- */
  if (MOVE && FINE) {
    if (glow) { glowOn = true; glow.classList.add('on'); }
    W.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      px = e.clientX / W.innerWidth * 2 - 1; py = e.clientY / vh * 2 - 1; pAt = performance.now(); gx = e.clientX; gy = e.clientY; drive(); kick();
    }, { passive: true });
    $$('.mag').forEach(function (b) {
      var r = null;
      b.addEventListener('pointerenter', function () { r = b.getBoundingClientRect(); b.style.transition = 'transform .15s'; }, { passive: true });
      b.addEventListener('pointermove', function (e) { if (!r) return; b.style.transform = 'translate3d(' + ((e.clientX - r.left - r.width / 2) * .22).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * .3).toFixed(1) + 'px,0)'; }, { passive: true });
      b.addEventListener('pointerleave', function () { r = null; b.style.transition = 'transform .6s cubic-bezier(.34,1.56,.64,1)'; b.style.transform = ''; }, { passive: true });
    });
  }

  /* ---------- device orientation (phones), permission-guarded; otherwise the idle float stays ---------- */
  function onOri(e) {
    if (e.beta == null) return; if (!oriBase) oriBase = { b: e.beta, g: e.gamma };
    ori = { x: clamp((e.gamma - oriBase.g) / 25, -1, 1), y: clamp((e.beta - oriBase.b) / 25, -1, 1) }; drive(); kick();
  }
  if (MOVE && !FINE && 'DeviceOrientationEvent' in W) {
    var DOE = W.DeviceOrientationEvent;
    if (typeof DOE.requestPermission === 'function') {
      var ask = function () { d.removeEventListener('click', ask); DOE.requestPermission().then(function (s) { if (s === 'granted') W.addEventListener('deviceorientation', onOri, { passive: true }); }).catch(function () {}); };
      d.addEventListener('click', ask);
    } else W.addEventListener('deviceorientation', onOri, { passive: true });
  }

  /* ---------- scroll/resize ---------- */
  W.addEventListener('scroll', kick, { passive: true });
  var rt = 0; W.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(measure, 150); }, { passive: true });
  W.addEventListener('load', measure);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
  d.addEventListener('visibilitychange', function () { if (d.hidden) { if (vid && !vid.paused) vid.pause(); } else { kick(); video(vis.film); } });
  measure();
})();
