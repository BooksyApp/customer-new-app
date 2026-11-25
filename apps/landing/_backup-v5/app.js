/* booqi · İlk 20 v5 «Bir ekran. Hər dəfə bir sual.» One screen, one question at a time; every answer is engraved on the pass.
   ONE network call (POST /api/public/salon-interest at the end). ONE rAF loop (tilt + spring + confetti; sleeps when still). No framework. */
(function () {
  var d = document, h = d.documentElement, w = window;
  var $ = function (s) { return d.querySelector(s); }, $$ = function (s) { return [].slice.call(d.querySelectorAll(s)); };
  var M = h.classList.contains('m'), LITE = h.classList.contains('lite');
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var f = $('#f'), arena = $('.arena'), pass = $('#pass'), glare = $('#glare'), sheen = $('#sheen'), live = $('#live');
  if (!f) return;

  /* ---- opening: < 1.2 s, any key / tap ends it at once ---- */
  function endIntro() { h.classList.remove('intro'); removeEventListener('pointerdown', endIntro); removeEventListener('keydown', endIntro); }
  if (M) { addEventListener('pointerdown', endIntro); addEventListener('keydown', endIntro); setTimeout(endIntro, 1300); }

  /* ---- one rAF loop: pointer/orientation tilt + a spring "kick" + confetti ---- */
  var raf = 0, tx = 0, ty = 0, cx = 0, cy = 0, kx = 0, kv = 0, sc = 0, sv = 0;
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  if (M && !LITE) {
    if (fine) addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; kick(); }, { passive: true });
    else addEventListener('deviceorientation', function (e) { if (e.gamma == null) return; tx = clamp(e.gamma / 25, -1, 1); ty = clamp((e.beta - 45) / 25, -1, 1); kick(); }, { passive: true });
  }
  /* press = the pass tilts toward the viewer and bounces (spring) */
  function bump(strength) { if (!M) return; kv -= 1.6 * (strength || 1); sv += .012 * (strength || 1); kick(); }
  function stepTilt() {
    cx += (tx - cx) * .08; cy += (ty - cy) * .08;
    kv += (-kx * .09); kv *= .82; kx += kv * 1.4;      /* rotateX spring */
    sv += (-sc * .12); sv *= .78; sc += sv;             /* scale spring */
    var rx = 2 - cy * 7 + kx * 4, ry = cx * 10;
    pass.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) scale(' + (1 + sc).toFixed(4) + ')';
    if (glare) glare.style.transform = 'translate(' + (cx * 14).toFixed(1) + '%,' + (cy * 10).toFixed(1) + '%) rotate(' + (cx * 30).toFixed(1) + 'deg)';
    return Math.abs(tx - cx) + Math.abs(ty - cy) > .002 || Math.abs(kx) + Math.abs(kv) > .01 || Math.abs(sc) + Math.abs(sv) > .0005;
  }
  var cv = $('#cf'), g = cv && cv.getContext('2d'), P = [], cw = 0, ch = 0, dpr = Math.min(2, w.devicePixelRatio || 1);
  var COL = ['#6f52ed', '#ffc2cf', '#e83e63', '#ffd98a', '#bff0e0', '#d8ccff', '#fbf7f2'];
  function burst(x, y, n) {
    if (!M || !g) return;
    if (cw !== innerWidth || ch !== innerHeight) { cw = innerWidth; ch = innerHeight; cv.width = cw * dpr; cv.height = ch * dpr; }
    n = LITE ? n >> 1 : n;
    for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, s = 4 + Math.random() * 9; P.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6, w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, c: COL[i % 7], r: Math.random() * 6, vr: (Math.random() - .5) * .45, t: 0 }); }
    kick();
  }
  function confetti() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch);
    P = P.filter(function (p) { return p.t < 120 && p.y < ch + 40; });
    P.forEach(function (p) { p.t++; p.vy += .3; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - p.t / 120); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.t / 6))); g.restore(); });
    if (!P.length) g.clearRect(0, 0, cw, ch);
  }
  var visible = true;
  if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) kick(); }).observe($('#stage'));
  function frame() {
    raf = 0; var more = false;
    if (M && visible) more = stepTilt();
    if (P.length) { confetti(); more = true; }
    if (more) kick();
  }

  /* ---- the pass: live preview while typing, engraved letter by letter on "next" ---- */
  var FIELDS = ['salon', 'name', 'phone', 'email', 'address'];
  function hint(k, x) {
    if (k === 'phone') { var n = x.replace(/\D/g, ''); return n.length > 4 ? n.slice(0, 3) + ' ••• •• ' + n.slice(-2) : x; }
    if (k === 'email') { var at = x.indexOf('@'); return at > 0 ? x.charAt(0) + '•••' + x.slice(at) : x; }
    return x;
  }
  function slot(k) { return pass.querySelector('[data-f="' + k + '"]'); }
  function preview(k) {
    var el = slot(k); if (!el) return; var x = hint(k, val(k)).slice(0, 80);
    if (k === 'salon') { el.classList.toggle('empty', !x); el.textContent = x || 'Salonunuzun adı'; el.classList.toggle('pre', !!x); }
    else { el.textContent = x; el.classList.toggle('pre', !!x); }
  }
  function engrave(k, quiet) {
    var el = slot(k); if (!el) return; var x = hint(k, val(k)).slice(0, 80);
    el.classList.remove('pre', 'empty');
    if (!x) { if (k === 'salon') { el.classList.add('empty'); el.textContent = 'Salonunuzun adı'; } else el.textContent = ''; return; }
    el.textContent = x;
    if (quiet || !M) return;
    el.style.setProperty('--dur', Math.min(.95, .25 + x.length * .028).toFixed(2) + 's');
    restart(el, 'eng'); restart(sheen, 'now');
    bump(1);
  }
  /* restart a CSS animation without a forced synchronous layout */
  function restart(el, c) { el.classList.remove(c); requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add(c); }); }); }

  /* ---- steps ---- */
  var step = 0, busy = false, LAST = 5, DONE = 6, DKEY = 'ilk20-v5', lastSkip = false;
  var q = new URLSearchParams(location.search), source = (q.get('src') || q.get('utm') || 'invite-2026-11').slice(0, 64);
  var MSG = { salon: 'Salonun adını yazın (ən azı 2 hərf)', name: 'Ad və soyadınızı yazın', phone: 'Nömrəni yoxlayın, məs. 050 123 45 67', email: 'E-poçtu yoxlayın, məs. ad@salon.az', address: 'Ünvanı bir az ətraflı yazın (ən azı 5 simvol)', instagram: 'Instagram adı çox uzundur', message: 'Mesaj çox uzundur (ən çoxu 1000 simvol)' };
  var OWN = { salon: 0, name: 1, phone: 2, email: 3, address: 4, instagram: 5, message: 5 };
  var SRV = { salonName: 'salon', contactName: 'name', phone: 'phone', email: 'email', address: 'address', instagram: 'instagram', message: 'message' };
  var KEYS = Object.keys(OWN);
  var BTN = ['Kartımı hazırla', 'Davam et', 'Davam et', 'Davam et', 'Davam et', 'Göndər'];
  function val(k) { var e = d.getElementById(k); return e ? (e.value || '').trim() : ''; }
  function phoneOk(raw) {
    if (!/^\+?[\d\s()\-.]+$/.test(raw)) return false; var n = raw.replace(/\D/g, '');
    if (raw.charAt(0) === '+') return n.indexOf('994') === 0 ? n.length === 12 : n.length >= 8 && n.length <= 15;
    if (n.indexOf('994') === 0) return n.length === 12; if (n.charAt(0) === '0') return n.length === 10; return n.length === 9;
  }
  function bad(k) {
    var x = val(k);
    if (k === 'salon') return x.length < 2 || x.length > 120; if (k === 'name') return x.length < 2 || x.length > 100;
    if (k === 'phone') return !phoneOk(x); if (k === 'email') return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x);
    if (k === 'address') return x.length < 5 || x.length > 200; if (k === 'instagram') return x.length > 120; if (k === 'message') return x.length > 1000;
    return false;
  }
  function setErr(k, msg) {
    var inp = d.getElementById(k), box = inp.closest('.q'); box.classList.toggle('bad', !!msg); inp.setAttribute('aria-invalid', msg ? 'true' : 'false');
    d.getElementById('e-' + k).textContent = msg || '';
    if (msg) restart(box, 'shake');
  }
  function status(t) { $('#st').textContent = t || ''; }
  function pane(i) { return f.querySelector('.q[data-s="' + i + '"]'); }
  function firstInput(p) { return p.querySelector('input:not([type=radio]), textarea') || p; }

  function show(i, opts) {
    opts = opts || {};
    var old = pane(step), nw = pane(i), dir = i >= step ? 'fw' : 'bw';
    var wasSteps = h.classList.contains('steps'), y0 = arena.getBoundingClientRect().top;
    if (i > 0) h.classList.add('steps'); else h.classList.remove('steps');
    /* FLIP: when the intro folds away the pass glides to its new place instead of jumping */
    if (M && !opts.quiet && wasSteps !== (i > 0) && arena.animate) { var dy = y0 - arena.getBoundingClientRect().top; if (Math.abs(dy) > 2) arena.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.22,1.2,.36,1)' }); }
    h.classList.toggle('done', i === DONE);
    if (old !== nw) {
      old.classList.remove('on', 'fw', 'bw'); old.inert = true;
      if (M && !opts.quiet) { old.classList.add('out', dir); setTimeout(function () { old.classList.remove('out', 'fw', 'bw'); }, 340); }
      nw.inert = false; nw.classList.remove('fw', 'bw'); nw.classList.add('on'); if (M && !opts.quiet) nw.classList.add(dir);
    }
    step = i;
    $('#pnum').textContent = i < LAST ? (i + 1) + ' / 5' : 'Son addım · könüllü';
    $('#pbar').style.transform = 'scaleX(' + Math.min(1, (i + 1) / 5).toFixed(2) + ')';
    $('#back').hidden = i === 0 || i === DONE; $('#skip').hidden = i !== LAST; $('#got').textContent = BTN[i] || '';
    $('#note').hidden = i !== 0;
    status();
    if (i === DONE) { $('#done').focus({ preventScroll: true }); live.textContent = 'Kartınız hazırdır. Biz sizinlə e-poçtla əlaqə saxlayırıq.'; return; }
    var qt = nw.querySelector('.qt'); if (!opts.quiet) live.textContent = (i < LAST ? 'Addım ' + (i + 1) + ' / 5. ' : 'Son addım, könüllü. ') + (qt ? qt.textContent : '');
    if (opts.focus !== false) firstInput(nw).focus({ preventScroll: true });
    if (!opts.quiet) save();
  }

  /* local draft: a refresh restores the step and the answers */
  function save() {
    if (step === DONE) return;
    try { var o = { s: step }; KEYS.forEach(function (k) { o[k] = d.getElementById(k).value; }); var t = f.querySelector('input[name="time"]:checked'); o.t = t ? t.value : ''; sessionStorage.setItem(DKEY, JSON.stringify(o)); } catch (e) {}
  }
  function restore() {
    try {
      var o = JSON.parse(sessionStorage.getItem(DKEY) || 'null'); if (!o) return;
      KEYS.forEach(function (k) { if (o[k]) d.getElementById(k).value = o[k]; });
      if (o.t) { var r = f.querySelector('input[name="time"][value="' + o.t + '"]'); if (r) r.checked = true; }
      var s = Math.max(0, Math.min(LAST, o.s | 0));
      FIELDS.forEach(function (k, i) { if (i < s) engrave(k, true); else if (val(k)) preview(k); });
      if (s > 0) show(s, { quiet: true, focus: fine });
    } catch (e) {}
  }

  var dt = 0;
  f.addEventListener('input', function (e) {
    var t = e.target, k = t.id;
    if (OWN[k] != null && t.closest('.q').classList.contains('bad')) setErr(k);
    if (FIELDS.indexOf(k) > -1) { preview(k); }
    clearTimeout(dt); dt = setTimeout(save, 400);
  });
  f.addEventListener('change', function () { clearTimeout(dt); dt = setTimeout(save, 150); });

  function next() {
    if (busy) return;
    if (step < LAST) {
      var k = FIELDS[step];
      if (bad(k)) { setErr(k, MSG[k]); live.textContent = MSG[k]; d.getElementById(k).focus(); return; }
      setErr(k); engrave(k); show(step + 1);
      return;
    }
    send(false);
  }
  f.addEventListener('submit', function (e) { e.preventDefault(); next(); });
  $('#back').addEventListener('click', function () { if (!busy && step > 0) show(step - 1); });
  $('#skip').addEventListener('click', function () { if (!busy) send(true); });

  function mode(m) {
    var b = $('#go'); b.classList.toggle('busy', m === 'busy'); b.setAttribute('aria-busy', m === 'busy' ? 'true' : 'false');
    $('#got').textContent = m === 'busy' ? 'Göndərilir…' : m === 'retry' ? 'Yenidən cəhd et' : BTN[step];
  }
  function send(skip) {
    if (busy) return;
    var miss = FIELDS.filter(bad);
    if (miss.length) { var k0 = miss[0]; show(OWN[k0]); setErr(k0, MSG[k0]); return; }
    if (!skip) { var ob = ['instagram', 'message'].filter(bad); if (ob.length) { ob.forEach(function (k) { setErr(k, MSG[k]); }); d.getElementById(ob[0]).focus(); return; } }
    busy = true; lastSkip = skip; mode('busy'); status(); if (skip) $('#skip').disabled = true;
    var t = f.querySelector('input[name="time"]:checked');
    var body = { salonName: val('salon'), contactName: val('name'), phone: val('phone'), email: val('email'), address: val('address'), source: source, website: $('#website').value, locale: 'az' };
    if (!skip) { if (val('instagram')) body.instagram = val('instagram'); if (t) body.preferredTime = t.value; if (val('message')) body.message = val('message'); }
    var fail = function (txt) { status(txt); mode('retry'); };
    fetch('/api/public/salon-interest', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PLATFORM': 'WEB_BOO' }, body: JSON.stringify(body) })
      .then(function (res) {
        if (res.ok) { success(); return; }
        if (res.status === 400) return res.json().catch(function () { return null; }).then(function (j) {
          var hit = {}; String((j && j.detail) || '').split(';').forEach(function (p) { var k = SRV[p.split(':')[0].trim()]; if (k) hit[k] = 1; });
          var er = j && (j.errors || j.fieldErrors); if (er && typeof er === 'object') (Array.isArray(er) ? er.map(function (x) { return x && x.field; }) : Object.keys(er)).forEach(function (n) { if (SRV[n]) hit[SRV[n]] = 1; });
          var ks = Object.keys(hit).sort(function (a, b) { return OWN[a] - OWN[b]; });
          if (!ks.length) return fail('Müraciət göndərilmədi. Məlumatları yoxlayıb yenidən cəhd edin.');
          busy = false; mode('idle'); show(OWN[ks[0]], { quiet: false }); ks.forEach(function (k) { setErr(k, MSG[k]); }); status('Bu sahəni düzəldin, sonra yenə «Davam et».'); live.textContent = MSG[ks[0]];
        });
        fail(res.status === 429 ? 'Çox sayda cəhd oldu. Bir neçə dəqiqə sonra yenidən cəhd edin.' : 'Bağlantıda problem oldu. Yazdıqlarınız yerindədir, yenidən cəhd edin.');
      })
      .catch(function () { fail('Bağlantıda problem oldu. Yazdıqlarınız yerindədir, yenidən cəhd edin.'); })
      .then(function () { busy = false; $('#skip').disabled = false; });
  }
  /* retry after 429/network: the main button resends the same way */
  $('#go').addEventListener('click', function (e) { if ($('#got').textContent === 'Yenidən cəhd et' && step === LAST) { e.preventDefault(); send(lastSkip); } });

  var MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
  function success() {
    try { sessionStorage.removeItem(DKEY); } catch (e) {}
    var t = new Date(); $('#pst').textContent = 'hazırdır · ' + t.getDate() + ' ' + MON[t.getMonth()] + ' ' + t.getFullYear();
    pass.classList.add('done'); mode('idle'); show(DONE); bump(1.6);
    restart(sheen, 'now');
    var r = pass.getBoundingClientRect(); setTimeout(function () { burst(r.left + r.width / 2, r.top + r.height * .35, 140); }, M ? 160 : 0);
  }

  /* share: the page link (system share sheet, else copy) */
  var URL0 = 'https://getbooqi.tech/ilk-20/';
  $('#share').addEventListener('click', function () {
    var lab = $('#sharet'), say = function (t) { lab.textContent = t; live.textContent = t; };
    if (navigator.share) { navigator.share({ title: 'booqi · İlk 20', text: 'booqi ilk 20 salonla başlayır. Salonunuz üçün Qurucu kartı:', url: URL0 }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(URL0).then(function () { say('Link kopyalandı'); }, function () { say(URL0); }); else say(URL0);
  });

  addEventListener('pagehide', save);
  show(0, { quiet: true, focus: false });
  restore();
  if (step === 0 && fine) $('#salon').focus({ preventScroll: true });
  kick();
})();
