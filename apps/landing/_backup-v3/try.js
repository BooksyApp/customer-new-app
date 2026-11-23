/* booqi · İlk 20 · "Salonunuzu booqi-də görün": the typed name turns the hero phone into the visitor's booking page.
   Every typed string goes through textContent only; max 60 chars; nothing leaves the browser until the form is sent. */
(function () {
  'use strict';
  var d = document, $ = function (s) { return d.querySelector(s); }, $$ = function (s) { return [].slice.call(d.querySelectorAll(s)); };
  var inp = $('#hname'), scr = $('#pscr'); if (!inp || !scr) return;
  var st3 = $('#st3'), ini = $('#pini'), live = $('#hlive'), salon = $('#salon'), hello = $('#fhello'), tryF = $('#try');
  var RM = d.documentElement.classList.contains('rm');
  var DEF = 'Sizin salon', HINT = live.textContent, HELLO = hello ? hello.textContent : '';
  var linked = false, syncing = false, rq = 0, lastMood = 0, booked = false, timers = [];

  function clean(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function initials(n) {
    var w = n.split(' ').filter(function (x) { return /[\p{L}\p{N}]/u.test(x); });
    var a = w[0] ? Array.from(w[0].replace(/[^\p{L}\p{N}]/gu, '')) : [], b = w[1] ? Array.from(w[1].replace(/[^\p{L}\p{N}]/gu, '')) : [];
    var s = (a[0] || '') + (b[0] || a[1] || '');
    return s ? s.toLocaleUpperCase('az') : 'SS';
  }
  function mood(n) { var x = 7; for (var i = 0; i < n.length; i++) x = (x * 31 + n.charCodeAt(i)) >>> 0; return x % 6; }

  function paint(raw) {
    var n = clean(raw) || DEF;
    $$('[data-name]').forEach(function (e) { e.textContent = n; });
    var i = initials(n === DEF ? 'Sizin salon' : n);
    if (ini.textContent !== i) { ini.textContent = i; if (!RM) { ini.classList.remove('pop'); requestAnimationFrame(function () { ini.classList.add('pop'); }); } }
    var m = n === DEF ? 0 : mood(n.toLocaleLowerCase('az')); if (m !== lastMood) { lastMood = m; scr.setAttribute('data-mood', m); }
    passName(clean(raw));
    return n;
  }

  /* the pass stub: the name arrives letter by letter (each letter is its own span, text via textContent), the sheen sweeps over it */
  var pn = $('#hpass [data-pname]'), hpass = $('#hpass'), prev = [], lastSw = 0, llive = $('#llive'), LHINT = llive ? llive.innerHTML : '';
  function passName(raw) {
    if (!pn) return;
    var N = Array.from(raw), k = 0;
    while (k < prev.length && k < N.length && prev[k] === N[k]) k++;
    pn.textContent = '';
    if (!N.length) { pn.className = 'sname empty'; var s = d.createElement('span'); s.className = 'sph'; s.textContent = 'Salonunuzun adı'; pn.appendChild(s); }
    else {
      pn.className = 'sname' + (N.length > 34 ? ' l3' : N.length > 20 ? ' l2' : '');
      var wd = null;
      N.forEach(function (c, i) {
        if (c === ' ') { pn.appendChild(d.createTextNode(' ')); wd = null; return; }
        if (!wd) { wd = d.createElement('span'); wd.className = 'wd'; pn.appendChild(wd); }
        var ch = d.createElement('span'); ch.className = i >= k ? 'ch new' : 'ch'; ch.textContent = c;
        if (i >= k) ch.style.animationDelay = Math.min(i - k, 12) * 28 + 'ms';
        wd.appendChild(ch);
      });
    }
    prev = N;
    var now = Date.now();
    if (!RM && now - lastSw > 650) { lastSw = now; hpass.classList.remove('sw'); requestAnimationFrame(function () { requestAnimationFrame(function () { hpass.classList.add('sw'); }); }); }
  }
  function fromHero() {
    rq = 0; var raw = clean(inp.value), n = paint(raw);
    live.textContent = raw ? '«' + n + '» artıq kartdadır. Aşağıda: müştəri sizi booqi-də belə görəcək.' : HINT;
    if (llive) { if (raw) llive.textContent = '«' + n + '» üçün nümunə səhifə. Boş vaxta toxunun.'; else llive.innerHTML = LHINT; }
    if (hello) hello.textContent = raw ? '«' + n + '» üçün üç qısa addım. Salonun adı artıq yazılıb.' : HELLO;
    if (salon && (linked || !salon.value)) {
      linked = !!raw; syncing = true; salon.value = raw;
      salon.dispatchEvent(new Event('input', { bubbles: true })); syncing = false;
    }
  }
  inp.addEventListener('input', function () { if (!rq) rq = requestAnimationFrame(fromHero); });
  if (salon) salon.addEventListener('input', function () { if (syncing) return; linked = false; paint(salon.value); });

  tryF.addEventListener('submit', function (e) {
    e.preventDefault(); fromHero();
    if (matchMedia('(max-width:1040px)').matches) { inp.blur(); hpass.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); }
    lastSw = 0; prev = []; passName(clean(inp.value));
  });

  /* service choice */
  var svcB = $$('.svc button'), sv = 'Saç kəsimi';
  svcB.forEach(function (b) {
    b.addEventListener('click', function () {
      if (booked) return; sv = b.getAttribute('data-sv');
      svcB.forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
      scr.classList.add('touched');
    });
  });

  /* booking: slot -> confirmed on the phone, the salon panel receives it */
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  $$('#slots button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (booked) return; booked = true; var tm = b.textContent;
      $$('#slots button').forEach(function (x) { x.classList.toggle('sel', x === b); });
      scr.classList.add('touched');
      $('#okt').textContent = 'Bu gün · ' + tm + ' · ' + sv;
      $('#pnsv').textContent = sv; $('#ptt').textContent = tm + ' · ' + sv;
      var row = $('#pnew').parentNode.querySelector('span'); if (row) row.textContent = tm;
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
      later(function () { scr.classList.add('booked'); burst(); }, RM ? 0 : 280);
      later(function () { st3.classList.add('booked'); }, RM ? 0 : 900);
      later(function () { var a = $('#again'); if (a && d.activeElement === b) a.focus({ preventScroll: true }); }, 700);
    });
  });
  $('#again').addEventListener('click', function () {
    timers.forEach(clearTimeout); timers = []; booked = false;
    scr.classList.remove('booked'); st3.classList.remove('booked');
    $$('#slots button').forEach(function (x) { x.classList.remove('sel'); });
    var h = $('#slots .hint'); if (h) h.focus({ preventScroll: true });
  });

  function burst() {
    if (RM) return; var cv = $('#pcf'), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    var Wd = r.width, Ht = r.height, x = cv.getContext('2d'), P = [], C = ['#6f52ed', '#ffc2cf', '#e83e63', '#1f9e6c', '#f5a524', '#b9a6ff'];
    cv.width = Wd * dpr; cv.height = Ht * dpr; x.scale(dpr, dpr);
    for (var i = 0; i < 64; i++) { var a = Math.random() * 6.283, s = 3 + Math.random() * 7; P.push({ x: Wd / 2, y: Ht * .36, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, w: 4 + Math.random() * 5, h: 3 + Math.random() * 4, c: C[i % 6], r: 0, vr: (Math.random() - .5) * .4 }); }
    var n = 0; (function t() { x.clearRect(0, 0, Wd, Ht); P.forEach(function (p) { p.vy += .28; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - n / 80); x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); }); if (++n < 80) requestAnimationFrame(t); else x.clearRect(0, 0, Wd, Ht); })();
  }

  /* draft restored by form.js -> show it in the phone too */
  if (salon && clean(salon.value)) { inp.value = clean(salon.value); linked = true; fromHero(); }
})();
