/* İlk 20: IntersectionObserver fade-ups, GIF upgrade after load, form modal (5 steps + optional + success). One POST at the end. */
(function () {
  var d = document, w = window, $ = function (s) { return d.querySelector(s); }, $$ = function (s) { return [].slice.call(d.querySelectorAll(s)); };
  var rm = w.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* fade-ups */
  var fades = $$('.fade');
  if ('IntersectionObserver' in w && !rm) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('show'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    fades.forEach(function (n) { io.observe(n); });
  } else fades.forEach(function (n) { n.classList.add('show'); });
  /* GIFs: swap poster to the animated file when it is near the viewport (hero after load) */
  function swap(img) { var g = img.getAttribute('data-gif'); if (!g) return; var t = new Image(); t.onload = function () { img.src = g; }; t.src = g; img.removeAttribute('data-gif'); }
  var gifs = $$('img[data-gif]');
  if (!rm) {
    var hero = $('#hero');
    var go = function () { setTimeout(function () { if (hero) swap(hero); }, 400); };
    if (d.readyState === 'complete') go(); else w.addEventListener('load', go);
    if ('IntersectionObserver' in w) { var gio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { swap(e.target); gio.unobserve(e.target); } }); }, { rootMargin: '200px' }); gifs.forEach(function (g) { if (g !== hero) gio.observe(g); }); }
  }
  var dlg = $('#dlg'), f = $('#f'), live = $('#live');
  if (!dlg || !dlg.showModal) return; /* no dialog support: buttons stay mailto links */

  var FIELDS = ['salon', 'name', 'phone', 'email', 'address'];
  var step = 0, busy = false, LAST = 5, DONE = 6, DKEY = 'ilk20-v6', lastSkip = false, retry = false;
  var q = new URLSearchParams(location.search), source = (q.get('src') || q.get('utm') || 'invite-2026-11').slice(0, 64);
  var MSG = { salon: 'Salonun adını yazın (ən azı 2 hərf)', name: 'Ad və soyadınızı yazın', phone: 'Nömrəni yoxlayın, məs. 050 123 45 67', email: 'E-poçtu yoxlayın, məs. ad@salon.az', address: 'Ünvanı bir az ətraflı yazın (ən azı 5 simvol)', instagram: 'Instagram adı çox uzundur', message: 'Mesaj çox uzundur (ən çoxu 1000 simvol)' };
  var OWN = { salon: 0, name: 1, phone: 2, email: 3, address: 4, instagram: 5, message: 5 };
  var SRV = { salonName: 'salon', contactName: 'name', phone: 'phone', email: 'email', address: 'address', instagram: 'instagram', message: 'message' };
  var KEYS = Object.keys(OWN), BTN = ['Davam et', 'Davam et', 'Davam et', 'Davam et', 'Davam et', 'Göndər'];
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
  function restart(el, c) { el.classList.remove(c); requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add(c); }); }); }
  function setErr(k, msg) {
    var inp = d.getElementById(k), box = inp.closest('.q'); box.classList.toggle('bad', !!msg); inp.setAttribute('aria-invalid', msg ? 'true' : 'false');
    d.getElementById('e-' + k).textContent = msg || ''; if (msg && !rm) restart(box, 'shake');
  }
  function status(t) { $('#st').textContent = t || ''; }
  function pane(i) { return f.querySelector('.q[data-s="' + i + '"]'); }
  function mode(m) {
    var b = $('#go'); b.classList.toggle('busy', m === 'busy'); b.setAttribute('aria-busy', m === 'busy' ? 'true' : 'false');
    retry = m === 'retry'; $('#got').textContent = m === 'busy' ? 'Göndərilir…' : retry ? 'Yenidən cəhd et' : (BTN[step] || '');
  }
  function show(i, focus) {
    step = i; $$('.q').forEach(function (p) { p.classList.toggle('on', +p.getAttribute('data-s') === i); });
    $('#pnum').textContent = i < LAST ? (i + 1) + ' / 5' : i === LAST ? 'Son addım · könüllü' : '';
    $('#barfill').style.width = (i >= DONE ? 100 : Math.min(100, (i + 1) * 18 + (i === LAST ? 10 : 0))) + '%';
    $('#back').hidden = i === 0 || i === DONE; $('#skip').hidden = i !== LAST; $('#go').hidden = i === DONE;
    if (i !== DONE) mode('idle'); status();
    var p = pane(i), qt = p.querySelector('.qt'); live.textContent = (i < LAST ? 'Addım ' + (i + 1) + ' / 5. ' : i === LAST ? 'Son addım, könüllü. ' : '') + (qt ? qt.textContent : '');
    if (focus !== false) { var t = i === DONE ? $('#share') : p.querySelector('input:not([type=radio]), textarea'); if (t) t.focus({ preventScroll: true }); }
  }
  /* salon name -> passes */
  function paintName() { var v = val('salon'); $$('[data-salon]').forEach(function (n) { n.textContent = v || (n.closest('.mypass') ? 'Salonunuz' : 'Salonunuzun adı bura yazılacaq'); n.classList.toggle('empty', !v && !n.closest('.mypass')); }); }
  var dt;
  function save() { try { var o = { s: step }; KEYS.forEach(function (k) { o[k] = d.getElementById(k).value; }); var t = f.querySelector('input[name="time"]:checked'); o.t = t ? t.value : ''; if (step < DONE) sessionStorage.setItem(DKEY, JSON.stringify(o)); } catch (e) {} }
  function restore() {
    try { var o = JSON.parse(sessionStorage.getItem(DKEY) || 'null'); if (!o) return;
      KEYS.forEach(function (k) { if (o[k]) d.getElementById(k).value = o[k]; });
      if (o.t) { var r = f.querySelector('input[name="time"][value="' + o.t + '"]'); if (r) r.checked = true; }
      step = Math.min(+o.s || 0, LAST); paintName();
    } catch (e) {}
  }
  f.addEventListener('input', function (e) { if (e.target.id === 'salon') paintName(); var b = e.target.closest('.q'); if (b && b.classList.contains('bad')) setErr(e.target.id); clearTimeout(dt); dt = setTimeout(save, 150); });
  f.addEventListener('change', function () { clearTimeout(dt); dt = setTimeout(save, 150); });
  function next() {
    if (busy) return;
    if (step < LAST) { var k = FIELDS[step]; if (bad(k)) { setErr(k, MSG[k]); live.textContent = MSG[k]; d.getElementById(k).focus(); return; } setErr(k); save(); show(step + 1); return; }
    send(false);
  }
  f.addEventListener('submit', function (e) { e.preventDefault(); if (retry && step === LAST) send(lastSkip); else next(); });
  $('#back').addEventListener('click', function () { if (!busy && step > 0) show(step - 1); });
  $('#skip').addEventListener('click', function () { if (!busy) send(true); });
  function send(skip) {
    if (busy) return;
    var miss = FIELDS.filter(bad); if (miss.length) { var k0 = miss[0]; show(OWN[k0]); setErr(k0, MSG[k0]); return; }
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
          busy = false; show(OWN[ks[0]]); ks.forEach(function (k) { setErr(k, MSG[k]); }); status('Bu sahəni düzəldin, sonra yenə «Davam et».'); live.textContent = MSG[ks[0]];
        });
        if (res.status === 409) { busy = false; show(OWN.email); setErr('email', 'Bu e-poçtla artıq müraciət göndərilib. Sizinlə əlaqə saxlayacağıq.'); status('Bu e-poçtla müraciət artıq qəbul olunub.'); return; }
        fail(res.status === 429 ? 'Çox sayda cəhd oldu. Bir neçə dəqiqə sonra yenidən cəhd edin.' : 'Bağlantıda problem oldu. Yazdıqlarınız yerindədir, yenidən cəhd edin.');
      })
      .catch(function () { fail('Bağlantıda problem oldu. Yazdıqlarınız yerindədir, yenidən cəhd edin.'); })
      .then(function () { busy = false; $('#skip').disabled = false; });
  }
  /* Address suggestions from the site's own geocoder: type three letters, tap a line, the field is filled. */
  (function () {
    var inp = d.getElementById('address'), box = d.getElementById('sug'), tm = 0, seq = 0;
    if (!inp || !box) return;
    var clear = function () { box.textContent = ''; };
    var pick = function (t) { inp.value = t; clear(); try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} inp.focus(); };
    var line = function (r) {
      var a = r.address || {}, st = [a.road || a.pedestrian || a.neighbourhood || a.suburb, a.house_number].filter(Boolean).join(' ');
      var city = a.city || a.town || a.village || a.municipality || a.state || '';
      var t = [st, a.suburb && a.suburb !== st ? a.suburb : '', city].filter(Boolean).join(', ');
      return (t || String(r.display_name || '').split(',').slice(0, 3).join(',')).slice(0, 200);
    };
    inp.addEventListener('input', function (e) {
      if (e && e.isTrusted === false) return;
      clearTimeout(tm); var q = inp.value.trim(); if (q.length < 3) { clear(); return; }
      tm = setTimeout(function () {
        var my = ++seq;
        fetch('/api/public/geocode?q=' + encodeURIComponent(q)).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
          if (my !== seq) return; clear(); var seen = {};
          (Array.isArray(rows) ? rows : []).slice(0, 8).forEach(function (r) {
            var t = line(r); if (!t || seen[t] || t.length < 5) return; seen[t] = 1; if (box.children.length >= 5) return;
            var li = d.createElement('li'); li.textContent = t; li.tabIndex = 0; li.setAttribute('role', 'option');
            li.addEventListener('click', function () { pick(t); });
            li.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(t); } });
            box.appendChild(li);
          });
        }).catch(function () {});
      }, 350);
    });
  })();
  var MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
  function success() {
    mode('idle');
    try { sessionStorage.removeItem(DKEY); } catch (e) {}
    var t = new Date(); $('#pst').textContent = 'göndərildi · ' + t.getDate() + ' ' + MON[t.getMonth()] + ' ' + t.getFullYear();
    paintName(); show(DONE);
  }
  var URL0 = 'https://getbooqi.tech/ilk-20/';
  $('#share').addEventListener('click', function () {
    var lab = $('#sharet'), say = function (t) { lab.textContent = t; live.textContent = t; };
    if (navigator.share) { navigator.share({ title: 'booqi · İlk 20', text: 'booqi ilk 20 salonla başlayır. Salonunuz üçün Qurucu kartı:', url: URL0 }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(URL0).then(function () { say('Link kopyalandı'); }, function () { say(URL0); }); else say(URL0);
  });
  /* open / close */
  var opener = null;
  $$('[data-open]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); opener = a; restore(); show(step); dlg.showModal(); (step < DONE ? pane(step).querySelector('input:not([type=radio]), textarea') : $('#share')).focus({ preventScroll: true }); }); });
  $('#close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', function () { save(); if (opener) opener.focus({ preventScroll: true }); });
  addEventListener('pagehide', save);
  restore(); show(step, false); paintName();
})();
