/* booqi · İlk 20 v4 scenes: ONE rAF loop (runs only while something moves). Scroll scenes are pure CSS scroll timelines
   (compositor: transform/opacity only); without them the page shows its static layout with IntersectionObserver reveals.
   pass tilt (pointer / device orientation), the name engraved on the pass, the product drop + confetti. No framework. */
(function () {
  var d = document, h = d.documentElement, w = window;
  var $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var M = h.classList.contains('m'), SD = h.classList.contains('sd'), LITE = h.classList.contains('lite');
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var raf = 0;
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---- visibility: tilt only what is on screen, pause the pass loops off-screen; IO reveals where CSS has no scroll timelines ---- */
  var tilts = [], io = 'IntersectionObserver' in w;
  if (io) {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var t = e.target; t.classList.toggle('off', !e.isIntersecting);
        var tl = t.querySelector('[data-tilt] .pass'); if (tl) { var j = tilts.indexOf(tl); if (e.isIntersecting && j < 0) tilts.push(tl); if (!e.isIntersecting && j > -1) tilts.splice(j, 1); }
      });
      kick();
    });
    $$('.stage, .end').forEach(function (s) { vo.observe(s); });
    if (M && !SD) {
      var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }); }, { rootMargin: '0px 0px -12% 0px' });
      $$('.rv').forEach(function (x) { ro.observe(x); });
    }
  } else { $$('.rv').forEach(function (x) { x.classList.add('in'); }); }

  /* ---- pass tilt: pointer on desktop, device orientation on phones ---- */
  var tx = 0, ty = 0, cx = 0, cy = 0, gx = -999, gy = -999, glow = $('#cglow'), stage = $('.stage'), glowOn = false;
  if (M && !LITE) {
    if (fine) addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; gx = e.clientX; gy = e.clientY; kick(); }, { passive: true });
    else addEventListener('deviceorientation', function (e) { if (e.gamma == null) return; tx = clamp(e.gamma / 25, -1, 1); ty = clamp((e.beta - 45) / 25, -1, 1); kick(); }, { passive: true });
  }
  function updateTilt() {
    cx += (tx - cx) * .1; cy += (ty - cy) * .1;
    var tr = 'rotateX(' + (3 - cy * 7).toFixed(2) + 'deg) rotateY(' + (cx * 10).toFixed(2) + 'deg)';
    tilts.forEach(function (p) { p.style.transform = tr; });
    if (glow && fine && gx > -999 && !stage.classList.contains('off')) {
      var r = stage.getBoundingClientRect(); glow.style.transform = 'translate(' + gx + 'px,' + (gy - r.top) + 'px)';
      if (!glowOn) { glow.style.opacity = 1; glowOn = true; }
    }
    return Math.abs(tx - cx) + Math.abs(ty - cy) > .002;
  }

  /* ---- confetti (drawn inside the same loop) ---- */
  var cv = $('#cf'), cx2 = cv && cv.getContext('2d'), P = [], cw = 0, ch = 0, dpr = Math.min(2, w.devicePixelRatio || 1);
  var COL = ['#6f52ed', '#ffc2cf', '#e83e63', '#ffd98a', '#bff0e0', '#d8ccff', '#fbf7f2'];
  function burst(x, y, n) {
    if (!M || !cx2) return;
    if (cw !== innerWidth || ch !== innerHeight) { cw = innerWidth; ch = innerHeight; cv.width = cw * dpr; cv.height = ch * dpr; }
    n = LITE ? Math.round(n / 2) : n;
    for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, s = 4 + Math.random() * 9; P.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6, w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, c: COL[i % COL.length], r: Math.random() * 6, vr: (Math.random() - .5) * .45, t: 0 }); }
    kick();
  }
  w.bqBurst = burst;
  function drawConfetti() {
    cx2.setTransform(dpr, 0, 0, dpr, 0, 0); cx2.clearRect(0, 0, cw, ch);
    P = P.filter(function (p) { return p.t < 110 && p.y < ch + 40; });
    P.forEach(function (p) { p.t++; p.vy += .3; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      cx2.save(); cx2.translate(p.x, p.y); cx2.rotate(p.r); cx2.globalAlpha = Math.max(0, 1 - p.t / 110); cx2.fillStyle = p.c; cx2.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.t / 6))); cx2.restore(); });
    if (!P.length) cx2.clearRect(0, 0, cw, ch);
  }

  function frame() {
    raf = 0; var more = false;
    if (M && !LITE && tilts.length) more = updateTilt() || more;
    if (P.length) { drawConfetti(); more = true; }
    if (more) kick();
  }

  /* ---- the name: typed on the stage pass, engraved on the final pass ---- */
  var hn = $('#hname'), hp = $('#hpass'), hint = $('#hlive'), salon = $('#salon'), hinted = false, tickT = 0;
  function engrave() {
    var v = (salon && salon.value || '').trim().slice(0, 60);
    $$('[data-pname]').forEach(function (e) { e.textContent = v || 'Salonunuzun adı'; e.classList.toggle('empty', !v); e.classList.remove('l2', 'l3'); if (v.length > 34) e.classList.add('l3'); else if (v.length > 20) e.classList.add('l2'); });
  }
  function tick(el) { if (!M || !el) return; el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick'); clearTimeout(tickT); tickT = setTimeout(function () { el.classList.remove('tick'); }, 340); }
  if (hn) hn.addEventListener('input', function () {
    tick(hp);
    if (!hinted && hn.value.trim().length > 1) { hinted = true; hint.textContent = 'Gözəl səslənir. İndi «Kartımı al» düyməsinə basın: qalan iki addım kartın içindədir.'; }
  });
  if (salon) { salon.addEventListener('input', function () { engrave(); tick($('#card')); }); }
  function go(e) {
    if (e) e.preventDefault();
    var v = hn ? hn.value.trim() : '';
    if (v && salon && (!salon.value.trim() || salon.getAttribute('data-from') === 'hero')) { salon.value = v.slice(0, 120); salon.setAttribute('data-from', 'hero'); salon.dispatchEvent(new Event('input', { bubbles: true })); }
    var k = $('#kart'); k.scrollIntoView({ behavior: M ? 'smooth' : 'auto', block: 'start' });
    var focusFirst = function () { var f = $$('.pane.on input:not([type=radio]), .pane.on textarea').filter(function (x) { return !x.value; })[0] || $('.pane.on input'); if (f) f.focus({ preventScroll: true }); };
    if (M && 'onscrollend' in w) { var done = false; var once = function () { if (done) return; done = true; removeEventListener('scrollend', once); focusFirst(); }; addEventListener('scrollend', once); setTimeout(once, 1400); } else setTimeout(focusFirst, M ? 900 : 0);
  }
  $$('[data-go]').forEach(function (a) { a.addEventListener('click', go); });
  var tf = $('#try'); if (tf) tf.addEventListener('submit', go);
  engrave();
  addEventListener('pageshow', engrave);
  /* the date on the pass after a 202 */
  var MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
  w.bqDone = function () { var t = new Date(), el = $('#pdt'); if (el) el.textContent = t.getDate() + ' ' + MON[t.getMonth()] + ' ' + t.getFullYear(); var c = $('#card'); if (c) { var r = c.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height * .25, 120); } };

  /* ---- product: the booking drops into the panel; tap a time -> it drops there ---- */
  var drop = $('#drop'), dt = $('#drop-t'), live = $('#drop-live'), times = $$('.times button'), dropped = false;
  function doDrop(r, label, fx) {
    if (!drop) return;
    drop.style.setProperty('--r', r); dt.textContent = label + ' · Yeni · booqi-dən';
    drop.classList.remove('on'); void drop.offsetWidth; drop.classList.add('on');
    live.textContent = 'Paneldə yeni rezerv: ' + label + ', Gel lak, Leyla.';
    if (fx) setTimeout(function () { var b = drop.getBoundingClientRect(); burst(b.left + b.width / 2, b.top + b.height / 2, 60); }, M ? 430 : 0);
  }
  times.forEach(function (b) { b.addEventListener('click', function () { times.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); dropped = true; doDrop(b.getAttribute('data-t'), b.textContent, true); }); });
  var pr = $('#panel');
  if (pr && io) { var po = new IntersectionObserver(function (es) { if (es[0].isIntersecting && !dropped) { dropped = true; setTimeout(function () { doDrop('5.25', '15:15', false); }, M ? 450 : 0); po.disconnect(); } }, { threshold: .35 }); po.observe(pr); }
  else if (drop) drop.classList.add('on');

  kick();
})();
