'use strict';
/* DOOM — the original 1993 shareware episode (id Software, freely
   distributable), running in DOSBox via js-dos. Everything loads on
   demand the first time the Easter egg is opened; the page itself
   stays light. */
(function () {
  var container = document.getElementById('dosContainer');
  var statusEl = document.getElementById('doomStatus');
  if (!container) return;
  var started = false;

  function loadCss(href) {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function start() {
    if (started) return;
    started = true;
    statusEl.textContent = 'Loading DOSBox and the original DOOM shareware…';
    loadCss('https://v8.js-dos.com/latest/js-dos.css');
    loadScript('https://v8.js-dos.com/latest/js-dos.js')
      .then(function () {
        if (typeof window.Dos !== 'function') throw new Error('js-dos unavailable');
        window.Dos(container, {
          url: 'https://cdn.dos.zone/custom/dos/doom.jsdos',
          autoStart: true,
          pathPrefix: 'https://v8.js-dos.com/latest/emulators/'
        });
        statusEl.textContent = 'The original game, running in DOSBox inside your browser. Click the screen, then: arrows / WASD move · Ctrl fire · Space use · Shift run · Esc menu.';
      })
      .catch(function () {
        started = false;
        statusEl.innerHTML = 'The emulator could not load (network?). ' +
          'You can play the same shareware episode at ' +
          '<a href="https://dos.zone/" target="_blank" rel="noopener">dos.zone</a>.';
      });
  }

  window.SajjadDoom = { start: start, stop: function () {} };
})();
