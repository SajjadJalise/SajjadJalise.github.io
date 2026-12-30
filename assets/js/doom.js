'use strict';
/* DOOM arcade — a tiny raycast FPS tribute, drawn entirely with code.
   WASD/arrows move, mouse aims (pointer lock), click/Space fires.
   Survive the waves; health and shells drop from fallen demons. */
(function () {
  var canvas = document.getElementById('doomCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  var statusEl = document.getElementById('doomStatus');
  var logEl = document.getElementById('doomLog');

  var MAP = [
    '1111111111111111',
    '1000000000000001',
    '1011100110111101',
    '1000100000010001',
    '1000101111010001',
    '1000001000010001',
    '1011101011011101',
    '1000001000000001',
    '1001101011110101',
    '1000100000000101',
    '1010110111100101',
    '1000000000100001',
    '1011110100101101',
    '1000000100000001',
    '1000000000000001',
    '1111111111111111'
  ];
  var MW = MAP[0].length, MH = MAP.length;
  function wall(x, y) {
    var mx = Math.floor(x), my = Math.floor(y);
    if (mx < 0 || my < 0 || mx >= MW || my >= MH) return true;
    return MAP[my][mx] === '1';
  }

  var player, enemies, pickups, keys, running, paused, lastTime, raf;
  var wave, score, kills, flash, recoil, hurtFlash, message, messageUntil;

  function log(text) {
    var li = document.createElement('li');
    li.textContent = text;
    logEl.prepend(li);
    while (logEl.children.length > 7) logEl.lastChild.remove();
  }
  function spawnWave(n) {
    enemies = [];
    var count = 3 + n * 2;
    var spots = [[13.5,1.5],[1.5,13.5],[13.5,13.5],[7.5,1.5],[1.5,7.5],[14.5,7.5],[7.5,14.5],[4.5,4.5],[11.5,11.5],[11.5,4.5],[4.5,11.5]];
    for (var i = 0; i < count; i++) {
      var s = spots[(i * 3 + n) % spots.length];
      enemies.push({
        x: s[0] + (Math.random() - 0.5) * 0.6,
        y: s[1] + (Math.random() - 0.5) * 0.6,
        hp: 2 + Math.floor(n / 2),
        speed: 0.55 + Math.random() * 0.35 + n * 0.05,
        attackAt: 0, hitAt: 0, seed: Math.random() * 10
      });
    }
    message = 'WAVE ' + n;
    messageUntil = performance.now() + 1800;
    log('— wave ' + n + ': ' + count + ' demons —');
  }
  function newGame() {
    player = { x: 1.6, y: 1.6, dir: 0.6, hp: 100, armor: 50, ammo: 60 };
    pickups = []; keys = {}; wave = 1; score = 0; kills = 0;
    flash = 0; recoil = 0; hurtFlash = 0; paused = false;
    logEl.innerHTML = '';
    spawnWave(wave);
    statusEl.textContent = 'Click the screen to play — WASD to move, mouse to aim, click or Space to fire.';
    start();
  }
  function start() {
    if (running) return;
    running = true; lastTime = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); }

  function tryMove(nx, ny) {
    var r = 0.22;
    if (!wall(nx + Math.sign(nx - player.x) * r, player.y)) player.x = nx;
    if (!wall(player.x, ny + Math.sign(ny - player.y) * r)) player.y = ny;
  }
  function shoot() {
    if (paused || player.hp <= 0) return;
    if (player.ammo <= 0) { statusEl.textContent = 'Out of shells — find an ammo pickup.'; return; }
    player.ammo--; flash = 1; recoil = 1;
    var best = null, bestDist = 1e9;
    enemies.forEach(function (e) {
      var dx = e.x - player.x, dy = e.y - player.y;
      var dist = Math.hypot(dx, dy);
      var ang = Math.atan2(dy, dx) - player.dir;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      var tolerance = Math.atan2(0.42, dist);
      if (Math.abs(ang) < tolerance && dist < bestDist && lineOfSight(e)) { best = e; bestDist = dist; }
    });
    if (best) {
      best.hp--; best.hitAt = performance.now();
      if (best.hp <= 0) {
        kills++; score += 100 * wave;
        log('demon down · +' + (100 * wave) + ' · score ' + score);
        if (Math.random() < 0.45) {
          pickups.push({ x: best.x, y: best.y, kind: Math.random() < 0.5 ? 'health' : 'ammo' });
        }
        enemies.splice(enemies.indexOf(best), 1);
        if (!enemies.length) {
          wave++; score += 250;
          player.hp = Math.min(100, player.hp + 25);
          player.ammo += 18;
          log('wave cleared · +250 · shells +18');
          spawnWave(wave);
        }
      }
    }
  }
  function lineOfSight(e) {
    var steps = 40;
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      if (wall(player.x + (e.x - player.x) * t, player.y + (e.y - player.y) * t)) return false;
    }
    return true;
  }

  function update(dt, now) {
    if (paused || player.hp <= 0) return;
    var speed = (keys.shift ? 4.4 : 2.9) * dt;
    var rot = 2.5 * dt;
    if (keys.left) player.dir -= rot;
    if (keys.right) player.dir += rot;
    var fwd = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
    var strafe = (keys.strafeRight ? 1 : 0) - (keys.strafeLeft ? 1 : 0);
    if (fwd || strafe) {
      var len = Math.hypot(fwd, strafe); fwd /= len; strafe /= len;
      var cos = Math.cos(player.dir), sin = Math.sin(player.dir);
      tryMove(player.x + (cos * fwd - sin * strafe) * speed,
              player.y + (sin * fwd + cos * strafe) * speed);
    }
    enemies.forEach(function (e) {
      var dx = player.x - e.x, dy = player.y - e.y;
      var dist = Math.hypot(dx, dy);
      if (dist > 0.75) {
        var nx = e.x + (dx / dist) * e.speed * dt;
        var ny = e.y + (dy / dist) * e.speed * dt;
        if (!wall(nx, e.y)) e.x = nx;
        if (!wall(e.x, ny)) e.y = ny;
      } else if (now > e.attackAt) {
        e.attackAt = now + 750;
        var dmg = 6 + Math.floor(Math.random() * 8);
        var absorbed = Math.min(player.armor, Math.ceil(dmg / 2));
        player.armor -= absorbed;
        player.hp -= (dmg - absorbed);
        hurtFlash = 1;
        if (player.hp <= 0) {
          player.hp = 0;
          message = 'YOU DIED';
          messageUntil = now + 4000;
          statusEl.textContent = 'You died on wave ' + wave + ' · score ' + score + ' · press R or New game.';
          log('you died · wave ' + wave + ' · score ' + score);
          if (document.pointerLockElement) document.exitPointerLock();
        }
      }
    });
    pickups = pickups.filter(function (p) {
      if (Math.hypot(p.x - player.x, p.y - player.y) < 0.55) {
        if (p.kind === 'health') { player.hp = Math.min(100, player.hp + 30); log('+30 health'); }
        else { player.ammo += 16; log('+16 shells'); }
        return false;
      }
      return true;
    });
    flash = Math.max(0, flash - dt * 9);
    recoil = Math.max(0, recoil - dt * 6);
    hurtFlash = Math.max(0, hurtFlash - dt * 2.2);
  }

  function castRay(angle) {
    var sin = Math.sin(angle), cos = Math.cos(angle);
    var dist = 0, hit = false, side = 0;
    var step = 0.012;
    var x = player.x, y = player.y;
    while (!hit && dist < 24) {
      dist += step;
      var nx = player.x + cos * dist, ny = player.y + sin * dist;
      if (wall(nx, ny)) {
        hit = true;
        side = Math.floor(nx) !== Math.floor(x) ? 0 : 1;
        x = nx; y = ny;
      } else { x = nx; y = ny; }
    }
    return { dist: dist, side: side, x: x, y: y };
  }

  function drawDemon(cx, baseY, size, e, now) {
    var bob = Math.sin(now / 160 + e.seed) * size * 0.03;
    var top = baseY - size + bob;
    var w = size * 0.72;
    var hurt = now - e.hitAt < 140;
    ctx.save();
    // body
    ctx.fillStyle = hurt ? '#e6edf3' : '#30363d';
    ctx.fillRect(cx - w / 2, top + size * 0.34, w, size * 0.66);
    ctx.fillStyle = hurt ? '#ffffff' : '#484f58';
    ctx.fillRect(cx - w * 0.36, top + size * 0.42, w * 0.72, size * 0.5);
    // arms
    ctx.fillStyle = hurt ? '#e6edf3' : '#21262d';
    var armSwing = Math.sin(now / 130 + e.seed) * size * 0.05;
    ctx.fillRect(cx - w * 0.72, top + size * 0.4 + armSwing, w * 0.24, size * 0.5);
    ctx.fillRect(cx + w * 0.48, top + size * 0.4 - armSwing, w * 0.24, size * 0.5);
    // claws
    ctx.fillStyle = '#e6edf3';
    ctx.fillRect(cx - w * 0.72, top + size * 0.88 + armSwing, w * 0.24, size * 0.05);
    ctx.fillRect(cx + w * 0.48, top + size * 0.88 - armSwing, w * 0.24, size * 0.05);
    // head + horns
    ctx.fillStyle = hurt ? '#ffffff' : '#57606a';
    ctx.fillRect(cx - w * 0.3, top + size * 0.08, w * 0.6, size * 0.3);
    ctx.fillStyle = '#e6edf3';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, top + size * 0.12); ctx.lineTo(cx - w * 0.55, top - size * 0.06); ctx.lineTo(cx - w * 0.12, top + size * 0.06);
    ctx.moveTo(cx + w * 0.3, top + size * 0.12); ctx.lineTo(cx + w * 0.55, top - size * 0.06); ctx.lineTo(cx + w * 0.12, top + size * 0.06);
    ctx.fill();
    // eyes + mouth
    ctx.fillStyle = '#79c0ff';
    ctx.fillRect(cx - w * 0.2, top + size * 0.2, w * 0.12, size * 0.05);
    ctx.fillRect(cx + w * 0.08, top + size * 0.2, w * 0.12, size * 0.05);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(cx - w * 0.18, top + size * 0.31, w * 0.36, size * 0.05);
    ctx.fillStyle = '#e6edf3';
    for (var i = 0; i < 4; i++) ctx.fillRect(cx - w * 0.16 + i * w * 0.1, top + size * 0.31, w * 0.045, size * 0.045);
    ctx.restore();
  }

  function render(now) {
    // ceiling + floor
    var ceil = ctx.createLinearGradient(0, 0, 0, H / 2);
    ceil.addColorStop(0, '#03050a'); ceil.addColorStop(1, '#161b22');
    ctx.fillStyle = ceil; ctx.fillRect(0, 0, W, H / 2);
    var floor = ctx.createLinearGradient(0, H / 2, 0, H);
    floor.addColorStop(0, '#1f3a5f'); floor.addColorStop(1, '#0a0d12');
    ctx.fillStyle = floor; ctx.fillRect(0, H / 2, W, H / 2);

    var fov = Math.PI / 3;
    var cols = 240, colW = W / cols;
    var zBuffer = [];
    for (var i = 0; i < cols; i++) {
      var angle = player.dir - fov / 2 + fov * (i / cols);
      var ray = castRay(angle);
      var corrected = ray.dist * Math.cos(angle - player.dir);
      zBuffer[i] = corrected;
      var wallH = Math.min(H * 1.6, H / Math.max(corrected, 0.05));
      var y = (H - wallH) / 2;
      var shade = Math.max(0.18, 1 - corrected / 13) * (ray.side ? 0.72 : 1);
      // brick courses in blue / gray
      var course = Math.floor((ray.side ? ray.x : ray.y) * 2) % 2;
      var base = course ? [10, 20, 80] : [18, 59, 57];
      ctx.fillStyle = 'rgb(' + Math.floor(base[0] * shade + 30 * shade) + ',' +
                              Math.floor(base[1] * shade + 22 * shade) + ',' +
                              Math.floor(base[2] * shade + 40 * shade) + ')';
      ctx.fillRect(i * colW, y, colW + 1, wallH);
      // blue trim lines
      ctx.fillStyle = 'rgba(88,166,255,' + (0.55 * shade) + ')';
      ctx.fillRect(i * colW, y, colW + 1, Math.max(1, wallH * 0.012));
      ctx.fillRect(i * colW, y + wallH * 0.5, colW + 1, Math.max(1, wallH * 0.008));
      ctx.fillRect(i * colW, y + wallH - Math.max(1, wallH * 0.012), colW + 1, Math.max(1, wallH * 0.012));
    }

    // sprites: pickups then enemies, far to near
    var sprites = [];
    pickups.forEach(function (p) { sprites.push({ x: p.x, y: p.y, kind: p.kind }); });
    enemies.forEach(function (e) { sprites.push({ x: e.x, y: e.y, kind: 'demon', e: e }); });
    sprites.forEach(function (s) { s.dist = Math.hypot(s.x - player.x, s.y - player.y); });
    sprites.sort(function (a, b) { return b.dist - a.dist; });
    sprites.forEach(function (s) {
      var dx = s.x - player.x, dy = s.y - player.y;
      var ang = Math.atan2(dy, dx) - player.dir;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      if (Math.abs(ang) > fov / 2 + 0.4) return;
      var screenX = (0.5 + ang / fov) * W;
      var size = H / Math.max(s.dist, 0.1);
      var col = Math.max(0, Math.min(cols - 1, Math.floor(screenX / W * cols)));
      if (zBuffer[col] < s.dist - 0.25) return;
      var baseY = H / 2 + size / 2;
      if (s.kind === 'demon') {
        drawDemon(screenX, baseY, size * 0.92, s.e, now);
      } else {
        var bob = Math.sin(now / 240 + s.x) * size * 0.03;
        var bs = size * 0.2;
        ctx.fillStyle = s.kind === 'health' ? '#e6edf3' : '#1f3a5f';
        ctx.fillRect(screenX - bs / 2, baseY - bs + bob, bs, bs);
        ctx.fillStyle = s.kind === 'health' ? '#2f81f7' : '#58a6ff';
        if (s.kind === 'health') {
          ctx.fillRect(screenX - bs * 0.1, baseY - bs * 0.85 + bob, bs * 0.2, bs * 0.7);
          ctx.fillRect(screenX - bs * 0.35, baseY - bs * 0.6 + bob, bs * 0.7, bs * 0.2);
        } else {
          for (var k = 0; k < 3; k++) ctx.fillRect(screenX - bs * 0.32 + k * bs * 0.26, baseY - bs * 0.8 + bob, bs * 0.16, bs * 0.6);
        }
      }
    });

    // weapon
    var bobY = Math.sin(now / 180) * (keys.forward || keys.back ? 5 : 1.5);
    var gunY = H - 118 + bobY + recoil * 16;
    var gunX = W / 2;
    ctx.save();
    ctx.fillStyle = '#161b22';
    ctx.beginPath();
    ctx.moveTo(gunX - 34, H); ctx.lineTo(gunX - 20, gunY + 34); ctx.lineTo(gunX - 9, gunY);
    ctx.lineTo(gunX + 9, gunY); ctx.lineTo(gunX + 20, gunY + 34); ctx.lineTo(gunX + 34, H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f81f7';
    ctx.fillRect(gunX - 9, gunY + 26, 18, 7);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(gunX - 4, gunY - 16, 8, 20);
    if (flash > 0) {
      ctx.fillStyle = 'rgba(121,192,255,' + flash + ')';
      ctx.beginPath();
      ctx.moveTo(gunX, gunY - 74 * flash);
      ctx.lineTo(gunX + 30 * flash, gunY - 16);
      ctx.lineTo(gunX + 9, gunY - 22);
      ctx.lineTo(gunX - 9, gunY - 22);
      ctx.lineTo(gunX - 30 * flash, gunY - 16);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // crosshair
    ctx.strokeStyle = 'rgba(230,237,243,.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 13, H / 2); ctx.lineTo(W / 2 - 4, H / 2);
    ctx.moveTo(W / 2 + 4, H / 2); ctx.lineTo(W / 2 + 13, H / 2);
    ctx.moveTo(W / 2, H / 2 - 13); ctx.lineTo(W / 2, H / 2 - 4);
    ctx.moveTo(W / 2, H / 2 + 4); ctx.lineTo(W / 2, H / 2 + 13);
    ctx.stroke();

    // HUD bar (arcade)
    ctx.fillStyle = 'rgba(3,5,10,.88)';
    ctx.fillRect(0, H - 64, W, 64);
    ctx.fillStyle = '#58a6ff'; ctx.fillRect(0, H - 64, W, 3);
    ctx.font = '700 15px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    function stat(x, label, value, color) {
      ctx.fillStyle = '#8b949e'; ctx.fillText(label, x, H - 38);
      ctx.fillStyle = color; ctx.font = '800 30px ui-monospace, Menlo, monospace';
      ctx.fillText(value, x, H - 8);
      ctx.font = '700 15px ui-monospace, Menlo, monospace';
    }
    stat(28, 'HEALTH', Math.max(0, Math.ceil(player.hp)) + '%', player.hp > 30 ? '#e6edf3' : '#79c0ff');
    stat(190, 'ARMOR', Math.ceil(player.armor) + '%', '#a5d6ff');
    stat(340, 'SHELLS', String(player.ammo), '#79c0ff');
    stat(470, 'WAVE', String(wave), '#e6edf3');
    stat(570, 'DEMONS', String(enemies.length), '#a5d6ff');
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8b949e'; ctx.fillText('SCORE', W - 28, H - 38);
    ctx.fillStyle = '#e6edf3'; ctx.font = '800 30px ui-monospace, Menlo, monospace';
    ctx.fillText(String(score), W - 28, H - 8);
    ctx.textAlign = 'left';

    // face
    var face = player.hp > 66 ? ':)' : player.hp > 33 ? ':|' : player.hp > 0 ? ':(' : 'X_X';
    ctx.font = '800 30px ui-monospace, Menlo, monospace'; ctx.fillStyle = '#e6edf3'; ctx.textAlign = 'center';
    ctx.fillText(face, 706, H - 14);
    ctx.textAlign = 'left';

    if (hurtFlash > 0) {
      ctx.fillStyle = 'rgba(47,129,247,' + hurtFlash * 0.32 + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (message && now < messageUntil) {
      ctx.textAlign = 'center';
      ctx.font = '800 64px ui-monospace, Menlo, monospace';
      ctx.fillStyle = 'rgba(3,5,10,.55)';
      ctx.fillText(message, W / 2 + 3, H / 2 - 77);
      ctx.fillStyle = message === 'YOU DIED' ? '#58a6ff' : '#e6edf3';
      ctx.fillText(message, W / 2, H / 2 - 80);
      ctx.textAlign = 'left';
    }
    if (paused) {
      ctx.fillStyle = 'rgba(3,5,10,.6)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.font = '800 52px ui-monospace, Menlo, monospace';
      ctx.fillStyle = '#e6edf3'; ctx.fillText('PAUSED', W / 2, H / 2);
      ctx.textAlign = 'left';
    }
  }

  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt, now);
    render(now);
    raf = requestAnimationFrame(frame);
  }

  /* controls */
  var keyMap = {
    KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
    KeyA: 'strafeLeft', KeyD: 'strafeRight',
    ArrowLeft: 'left', ArrowRight: 'right', ShiftLeft: 'shift', ShiftRight: 'shift'
  };
  document.addEventListener('keydown', function (e) {
    if (document.getElementById('doomOverlay').hidden) return;
    if (keyMap[e.code]) { keys[keyMap[e.code]] = true; e.preventDefault(); }
    if (e.code === 'Space') { shoot(); e.preventDefault(); }
    if (e.code === 'KeyR') newGame();
    if (e.code === 'KeyP') togglePause();
  });
  document.addEventListener('keyup', function (e) {
    if (keyMap[e.code]) keys[keyMap[e.code]] = false;
  });
  canvas.addEventListener('click', function () {
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      canvas.requestPointerLock();
    } else {
      shoot();
    }
  });
  document.addEventListener('mousemove', function (e) {
    if (document.pointerLockElement === canvas && !paused) {
      player.dir += e.movementX * 0.0024;
    }
  });
  document.querySelectorAll('.doom-touch button').forEach(function (btn) {
    var k = btn.getAttribute('data-key');
    function on(e) {
      e.preventDefault();
      if (k === 'fire') shoot();
      else keys[k === 'forward' ? 'forward' : k] = true;
    }
    function off(e) {
      e.preventDefault();
      if (k !== 'fire') keys[k === 'forward' ? 'forward' : k] = false;
    }
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointerleave', off);
    btn.addEventListener('pointercancel', off);
  });

  function togglePause() {
    paused = !paused;
    document.getElementById('doomPause').textContent = paused ? 'Resume' : 'Pause';
    statusEl.textContent = paused ? 'Paused.' : 'Back in the fight.';
  }
  document.getElementById('doomNew').addEventListener('click', newGame);
  document.getElementById('doomRestart').addEventListener('click', function () {
    enemies = []; spawnWave(wave); log('wave ' + wave + ' restarted');
  });
  document.getElementById('doomPause').addEventListener('click', togglePause);

  window.SajjadDoom = {
    start: function () { if (!player) newGame(); else start(); },
    stop: stop
  };
  newGame();
  stop(); // idle until the Easter egg is opened
})();
