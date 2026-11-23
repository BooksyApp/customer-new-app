/* booqi · İlk 20 live demo: tap through a booking on the phone; the salon panel updates. No backend, no dependencies. */
(function () {
  var d = document, $ = function (s) { return d.querySelector(s); }, $$ = function (s) { return [].slice.call(d.querySelectorAll(s)); };
  var scr = $('#dscr'); if (!scr) return;
  var imgs = $$('#dscr img'), hs = $$('.hs'), hls = $('#hls'), hlt = $('#hlt'), ph = $('#dphone'), cap = $('#dcap'), dots = $$('.dots4 i'), nb = $('#nb');
  var blate = $('#blate'), t1 = $('#t1'), t2 = $('#t2'), rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CAP = ['Xidməti seçin: «Qıvrım saç kəsimi»-nə toxunun', 'Ustanı seçin: «Usta 1»-ə toxunun', 'Vaxtı seçin: «15:15»-ə toxunun', 'Rezervi təsdiqləyin: düyməyə toxunun', 'Rezerv təsdiqləndi. Paneldə baxın'];
  var state = 0, timers = [];
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  function show(i) { imgs.forEach(function (im) { im.classList.toggle('on', +im.getAttribute('data-s') === i); }); }
  function setCap(n) { cap.innerHTML = '<b>' + Math.min(n + 1, 4) + ' / 4</b>' + CAP[n]; dots.forEach(function (x, k) { x.classList.toggle('on', k <= Math.min(n, 3)); }); }
  function arm(n) { hs.forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-go') === n); }); }
  function bump() { if (rm) return; ph.classList.add('bump'); setTimeout(function () { ph.classList.remove('bump'); }, 180); if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {} }
  function toast(el, ms) { el.classList.add('on'); later(function () { el.classList.remove('on'); }, ms || 3200); }
  function confetti() {
    if (rm) return; var cv = $('#dcf'), r = cv.getBoundingClientRect(), W = cv.width = r.width, H = cv.height = r.height, x = cv.getContext('2d'), P = [], C = ['#6f52ed', '#ffc2cf', '#e83e63', '#1faa72', '#f5a524'];
    for (var i = 0; i < 70; i++) { var a = Math.random() * 6.28, s = 4 + Math.random() * 8; P.push({ x: W / 2, y: H * .42, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, w: 5 + Math.random() * 5, h: 4 + Math.random() * 4, c: C[i % 5], r: 0, vr: (Math.random() - .5) * .4 }); }
    var n = 0; (function t() { x.clearRect(0, 0, W, H); P.forEach(function (p) { p.vy += .3; p.x += p.vx *= .99; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - n / 90); x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); }); if (++n < 90) requestAnimationFrame(t); else x.clearRect(0, 0, W, H); })();
  }
  function go(n) {
    if (n !== state) return; bump(); state++;
    if (n === 0) { arm(-1); later(function () { show(1); hls.classList.add('on'); arm(1); setCap(1); }, 320); }
    else if (n === 1) { arm(-1); hls.classList.add('on'); later(function () { hlt.classList.add('on'); arm(2); setCap(2); }, 420); }
    else if (n === 2) { arm(-1); later(function () { hls.classList.remove('on'); hlt.classList.remove('on'); show(3); arm(3); setCap(3); }, 420); }
    else if (n === 3) {
      arm(-1); show(4); setCap(4); confetti();
      later(function () { nb.classList.add('on'); }, 450); later(function () { toast(t1, 3600); blate.disabled = false; }, 1000);
    }
  }
  hs.forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-go')); }); });
  blate.addEventListener('click', function () { if (blate.disabled) return; nb.classList.add('late'); toast(t2, 4200); blate.disabled = true; bump(); });
  $('#breset').addEventListener('click', function () {
    timers.forEach(clearTimeout); timers = []; state = 0; nb.classList.remove('on', 'late'); t1.classList.remove('on'); t2.classList.remove('on'); blate.disabled = true;
    hls.classList.remove('on'); hlt.classList.remove('on'); show(0); arm(0); setCap(0);
  });
})();
