/* booqi · İlk 20 form: 3 short steps, ONE POST at the end. Validation, honeypot, chips (native radios), local draft, states, share. */
(function () {
  var d = document, $ = function (s) { return d.querySelector(s); }, $$ = function (s) { return [].slice.call(d.querySelectorAll(s)); };
  var f = $('#f'); if (!f) return;
  var ENDPOINT = '/api/public/salon-interest', busy = false, step = 0, N = 3, DKEY = 'ilk20-draft';
  var q = new URLSearchParams(location.search), source = (q.get('src') || q.get('utm') || 'invite-2026-11').slice(0, 64);
  var rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var M = { salon: 'Salonun adını yazın', name: 'Ad və soyadı yazın', phone: 'Telefon nömrəsini düzgün yazın (050 123 45 67)', email: 'E-poçt ünvanı düzgün deyil, məs. ad@salon.az', address: 'Ünvanı yazın (ən azı 5 simvol)', instagram: 'Instagram adı çox uzundur', message: 'Mesaj çox uzundur (ən çoxu 1000 simvol)' };
  var SRV = { salonName: 'salon', contactName: 'name', phone: 'phone', email: 'email', address: 'address', instagram: 'instagram', message: 'message' };
  var PANE = { salon: 0, name: 0, phone: 1, email: 1, address: 2, instagram: 2, message: 2 };
  var KEYS = ['salon', 'name', 'phone', 'email', 'address', 'instagram', 'message'];
  var v = function (k) { return ($('#' + k).value || '').trim(); };
  function phoneOk(raw) {
    if (!/^\+?[\d\s()\-.]+$/.test(raw)) return false; var n = raw.replace(/\D/g, '');
    if (raw.charAt(0) === '+') return n.indexOf('994') === 0 ? n.length === 12 : n.length >= 8 && n.length <= 15;
    if (n.indexOf('994') === 0) return n.length === 12; if (n.charAt(0) === '0') return n.length === 10; return n.length === 9;
  }
  function check(keys) {
    var e = {};
    keys.forEach(function (k) {
      var x = v(k), bad = false;
      if (k === 'salon') bad = x.length < 2 || x.length > 120; else if (k === 'name') bad = x.length < 2 || x.length > 100;
      else if (k === 'phone') bad = !phoneOk(x); else if (k === 'email') bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x);
      else if (k === 'address') bad = x.length < 5 || x.length > 200; else if (k === 'instagram') bad = x.length > 120; else if (k === 'message') bad = x.length > 1000;
      if (bad) e[k] = M[k];
    }); return e;
  }
  function setErr(k, msg) {
    var inp = $('#' + k), box = inp.parentNode; box.classList.toggle('err', !!msg); inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); $('#e-' + k).textContent = msg || '';
    if (msg && !rm) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
  }
  function status(title, text) { var s = $('#st'); s.classList.toggle('on', !!text); s.innerHTML = text ? '<b>' + title + '</b>' + text : ''; }
  function paneKeys(p) { return KEYS.filter(function (k) { return PANE[k] === p; }); }

  /* local draft (sessionStorage): a refresh keeps the typing */
  var savedT = 0;
  function save() {
    try { var o = { step: step }; KEYS.forEach(function (k) { o[k] = $('#' + k).value; }); var t = f.querySelector('input[name="time"]:checked'); o.time = t ? t.value : ''; sessionStorage.setItem(DKEY, JSON.stringify(o)); } catch (e) { return; }
    var s = $('#saved'); s.classList.add('on'); clearTimeout(savedT); savedT = setTimeout(function () { s.classList.remove('on'); }, 1800);
  }
  function restore() {
    try { var o = JSON.parse(sessionStorage.getItem(DKEY) || 'null'); if (!o) return; KEYS.forEach(function (k) { if (o[k]) $('#' + k).value = o[k]; }); if (o.time) { var r = f.querySelector('input[name="time"][value="' + o.time + '"]'); if (r) r.checked = true; } if (o.step > 0 && o.step < N) show(o.step, true); } catch (e) {}
  }
  var dt = 0; f.addEventListener('input', function (e) { var t = e.target; if (t.id && $('#e-' + t.id) && t.parentNode.classList.contains('err')) setErr(t.id); clearTimeout(dt); dt = setTimeout(save, 500); });
  f.addEventListener('change', function () { clearTimeout(dt); dt = setTimeout(save, 200); });

  function show(i, quiet) {
    step = i; $$('.pane').forEach(function (p) { var on = +p.getAttribute('data-p') === i; p.hidden = !on; p.classList.toggle('on', on); });
    $('#pbar').style.transform = 'scaleX(' + ((i + 1) / N).toFixed(3) + ')'; $('#plab').textContent = 'Addım ' + (i + 1) + ' / ' + N;
    $('#bback').hidden = i === 0; $('#subt').textContent = i === N - 1 ? 'Müraciət göndər' : 'Davam et'; status();
    if (!quiet) { var first = $$('.pane.on input, .pane.on textarea').filter(function (x) { return !x.value; })[0] || $('.pane.on input, .pane.on textarea'); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, rm ? 0 : 260); }
  }
  $('#bback').addEventListener('click', function () { if (step > 0 && !busy) show(step - 1); });

  function success() {
    try { sessionStorage.removeItem(DKEY); } catch (e) {}
    var nm = v('salon').slice(0, 60); $$('[data-name], [data-pname]').forEach(function (e) { e.textContent = nm; e.classList.remove('empty', 'l2', 'l3'); if (e.hasAttribute('data-pname')) e.classList.add(nm.length > 34 ? 'l3' : nm.length > 20 ? 'l2' : 'x'); }); $$('[data-pst]').forEach(function (e) { e.textContent = 'göndərildi'; }); var c = $('#card'); c.classList.add('ok'); $('#done').focus({ preventScroll: true }); c.scrollIntoView({ block: 'center', behavior: rm ? 'auto' : 'smooth' }); confetti();
  }
  function confetti() {
    if (rm) return; var cv = $('#cf'), x = cv.getContext('2d'), W = cv.width = innerWidth, H = cv.height = innerHeight, r = $('#card').getBoundingClientRect();
    var C = ['#6f52ed', '#ffc2cf', '#e83e63', '#1faa72', '#f5a524', '#b9a6ff'], P = [];
    for (var i = 0; i < 90; i++) { var a = Math.random() * 6.28, s = 5 + Math.random() * 9; P.push({ x: r.left + r.width / 2, y: r.top + r.height * .3, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 5, w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, c: C[i % 6], r: Math.random() * 6, vr: (Math.random() - .5) * .4 }); }
    var n = 0; (function t() { x.clearRect(0, 0, W, H); P.forEach(function (p) { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - n / 120); x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); }); if (++n < 120) requestAnimationFrame(t); else x.clearRect(0, 0, W, H); })();
  }
  function mode(m) { var b = $('#sub'); b.classList.toggle('busy', m === 'busy'); b.setAttribute('aria-busy', m === 'busy'); $('#fields').classList.toggle('dim', m === 'busy'); $('#subt').textContent = m === 'busy' ? 'Göndərilir…' : m === 'retry' ? 'Yenidən cəhd et' : (step === N - 1 ? 'Müraciət göndər' : 'Davam et'); }

  function post() {
    busy = true; mode('busy'); status();
    var t = f.querySelector('input[name="time"]:checked');
    var body = { salonName: v('salon'), contactName: v('name'), phone: v('phone'), email: v('email'), address: v('address'), source: source, website: $('#website').value, locale: 'az' };
    if (v('instagram')) body.instagram = v('instagram'); if (t) body.preferredTime = t.value; if (v('message')) body.message = v('message');
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PLATFORM': 'WEB_BOO' }, body: JSON.stringify(body) })
      .then(function (res) {
        if (res.ok) { success(); return; }
        if (res.status === 400) {
          return res.json().catch(function () { return null; }).then(function (j) {
            var hit = {}; String((j && j.detail) || '').split(';').forEach(function (p) { var k = SRV[p.split(':')[0].trim()]; if (k) hit[k] = 1; });
            var er = j && (j.errors || j.fieldErrors); if (er && typeof er === 'object') (Array.isArray(er) ? er.map(function (x) { return x && x.field; }) : Object.keys(er)).forEach(function (n) { if (SRV[n]) hit[SRV[n]] = 1; });
            var ks = Object.keys(hit);
            if (ks.length) { var p = Math.min.apply(null, ks.map(function (k) { return PANE[k]; })); show(p, true); ks.forEach(function (k) { setErr(k, M[k]); }); status(ks.length + ' sahəni yoxlayın', 'Qırmızı ilə işarələnmiş sahələri düzəldin və yenidən göndərin.'); $('#' + ks[0]).focus(); mode('idle'); }
            else { status('Müraciət göndərilmədi', 'Məlumatları yoxlayıb yenidən cəhd edin.'); mode('retry'); }
          });
        }
        status('Müraciət göndərilmədi', res.status === 429 ? 'Çox sayda cəhd oldu. Bir neçə dəqiqə sonra yenidən cəhd edin.' : 'Bağlantıda problem oldu. Yazdıqlarınız yerindədir, yenidən cəhd edin.'); mode('retry');
      })
      .catch(function () { status('Müraciət göndərilmədi', 'Bağlantıda problem oldu. Yazdıqlarınız yerindədir, yenidən cəhd edin.'); mode('retry'); })
      .then(function () { busy = false; });
  }
  f.addEventListener('submit', function (ev) {
    ev.preventDefault(); if (busy) return;
    var keys = paneKeys(step), e = check(keys); KEYS.forEach(function (k) { if (PANE[k] === step) setErr(k, e[k]); });
    var bad = keys.filter(function (k) { return e[k]; });
    if (bad.length) { $('#' + bad[0]).focus(); return; }
    if (step < N - 1) { save(); show(step + 1); return; }
    var all = check(KEYS), ab = KEYS.filter(function (k) { return all[k]; });
    if (ab.length) { show(PANE[ab[0]], true); ab.forEach(function (k) { setErr(k, all[k]); }); $('#' + ab[0]).focus(); return; }
    post();
  });

  /* share (Web Share API, copy-link fallback) */
  var sh = $('#share');
  if (sh) sh.addEventListener('click', function () {
    var url = location.origin + '/ilk-20/', msg = $('#shn');
    if (navigator.share) navigator.share({ title: 'booqi · İlk 20 salon', text: 'booqi ilk 20 salonla başlayır. Salonunuzun adını yazın, booqi-də necə görünəcəyinə baxın:', url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { msg.textContent = 'Link kopyalandı'; }, function () { msg.textContent = url; });
    else msg.textContent = url;
  });
  addEventListener('pagehide', function () { if (!$('#card').classList.contains('ok')) save(); });
  restore();
})();
