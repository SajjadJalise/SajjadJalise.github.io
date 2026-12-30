'use strict';
(function () {
  /* Mouse-following light */
  var spot = document.querySelector('.spotlight');
  window.addEventListener('pointermove', function (e) {
    spot.style.setProperty('--mx', e.clientX + 'px');
    spot.style.setProperty('--my', e.clientY + 'px');
  }, { passive: true });

  /* Reading progress */
  var bar = document.getElementById('progressBar');
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Reveal on scroll */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });

  /* Focus line: the paragraph being read stays clear, the rest fade */
  var lines = document.querySelectorAll('.focus-line');
  var focusIo = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        lines.forEach(function (l) { l.classList.remove('active'); });
        en.target.classList.add('active');
      }
    });
  }, { rootMargin: '-38% 0px -38% 0px' });
  lines.forEach(function (l) { focusIo.observe(l); });
  if (lines[0]) lines[0].classList.add('active');

  /* Rotating subtitle, typed */
  var roles = [
    'Computer Engineering student',
    'graphic designer',
    'book-cover designer',
    'typography enthusiast',
    'Python & C programmer'
  ];
  var typed = document.getElementById('typed');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced && typed) {
    var ri = 0, ci = roles[0].length, deleting = true;
    (function tick() {
      var word = roles[ri];
      if (deleting) {
        ci--;
        if (ci <= 0) { deleting = false; ri = (ri + 1) % roles.length; ci = 0; }
      } else {
        ci++;
        if (ci >= roles[ri].length) { deleting = true; typed.textContent = roles[ri]; setTimeout(tick, 2100); return; }
      }
      typed.textContent = roles[ri].slice(0, ci);
      setTimeout(tick, deleting ? 34 : 68);
    })();
  }

  /* Tehran clock */
  var clock = document.getElementById('tehranTime');
  function setClock() {
    try {
      clock.textContent = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tehran'
      }).format(new Date()) + ' Tehran';
    } catch (e) { clock.textContent = ''; }
  }
  setClock(); setInterval(setClock, 30000);
  document.getElementById('year').textContent = new Date().getFullYear();

  /* Live GitHub numbers (graceful if the API is unreachable) */
  fetch('https://api.github.com/users/SajjadJalise')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (u) {
      if (!u) return;
      document.getElementById('ghRepos').textContent = u.public_repos;
      document.getElementById('ghFollowers').textContent = u.followers;
      document.getElementById('ghFollowing').textContent = u.following;
    })
    .catch(function () { /* keep the dashes */ });

  /* Code-drawn wave beside the portrait */
  var canvas = document.getElementById('codeWave');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var chars = '01<>/{}#*=+SJ';
    var t = 0;
    canvas.width = 360; canvas.height = 240;
    ctx.font = '15px ui-monospace, Menlo, monospace';
    (function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (var row = 0; row < 12; row++) {
        for (var col = 0; col < 22; col++) {
          var wave = Math.sin(col * 0.45 + t) + Math.cos(row * 0.7 - t * 0.8);
          if (wave > 0.55) {
            ctx.fillStyle = wave > 1.35 ? 'rgba(154,121,56,.9)' : 'rgba(0,8,68,.55)';
            ctx.fillText(chars[(row * 7 + col * 3) % chars.length], col * 16, row * 19 + 15);
          }
        }
      }
      t += 0.035;
      if (!reduced) requestAnimationFrame(draw);
    })();
  }

  /* ---- Easter egg: the hidden chess game ----
     Three ways in, none of them announced:
       1. click the SJ logo three times
       2. click the small knight in the footer
       3. type the word "chess" anywhere on the page            */
  var overlay = document.getElementById('chessOverlay');
  var lastFocus = null;
  function openChess() {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    if (window.SajjadChess) window.SajjadChess.start();
    document.getElementById('chessClose').focus();
  }
  function closeChess() {
    overlay.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.getElementById('chessClose').addEventListener('click', closeChess);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) closeChess(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !overlay.hidden) closeChess();
  });
  document.getElementById('knight').addEventListener('click', openChess);

  var logo = document.getElementById('logo');
  var clicks = 0, clickTimer = null;
  logo.addEventListener('click', function () {
    clicks++;
    logo.classList.remove('spin'); void logo.offsetWidth; logo.classList.add('spin');
    clearTimeout(clickTimer);
    clickTimer = setTimeout(function () { clicks = 0; }, 1400);
    if (clicks >= 3) { clicks = 0; openChess(); }
    else if (clicks === 1) {
      setTimeout(function () {
        if (clicks === 1) document.getElementById('top').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      }, 450);
    }
  });

  var buffer = '';
  document.addEventListener('keydown', function (e) {
    if (!overlay.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key && e.key.length === 1) {
      buffer = (buffer + e.key.toLowerCase()).slice(-5);
      if (buffer === 'chess') { buffer = ''; openChess(); }
    }
  });
})();
