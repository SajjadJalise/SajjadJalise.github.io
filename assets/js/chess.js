'use strict';
/* A small, self-contained chess game for the Easter egg.
   Full legal moves: castling, en passant, promotion (auto-queen),
   check, checkmate and stalemate. The opponent searches a few plies. */
(function () {
  var GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  var VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  var PST = {
    p: [0,0,0,0,0,0,0,0, 5,10,10,-20,-20,10,10,5, 5,-5,-10,0,0,-10,-5,5, 0,0,0,20,20,0,0,0, 5,5,10,25,25,10,5,5, 10,10,20,30,30,20,10,10, 50,50,50,50,50,50,50,50, 0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,5,5,0,-20,-40, -30,5,10,15,15,10,5,-30, -30,0,15,20,20,15,0,-30, -30,5,15,20,20,15,5,-30, -30,0,10,15,15,10,0,-30, -40,-20,0,0,0,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,5,0,0,0,0,5,-10, -10,10,10,10,10,10,10,-10, -10,0,10,10,10,10,0,-10, -10,5,5,10,10,5,5,-10, -10,0,5,10,10,5,0,-10, -10,0,0,0,0,0,0,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,5,10,10,5,0,0, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 5,10,10,10,10,10,10,5, 0,0,5,10,10,5,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,5,0,0,5,0,-10, -10,5,5,5,5,5,5,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,0,5,5,5,5,0,-10, -10,0,0,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k: [20,30,10,0,0,10,30,20, 20,20,0,0,0,0,20,20, -10,-20,-20,-20,-20,-20,-20,-10, -20,-30,-30,-40,-40,-30,-30,-20, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30]
  };

  function idx(f, r) { return r * 8 + f; }              // r: 0 = rank 8 … 7 = rank 1
  function fileOf(i) { return i % 8; }
  function rankOf(i) { return Math.floor(i / 8); }
  function sqName(i) { return 'abcdefgh'[fileOf(i)] + (8 - rankOf(i)); }
  function opp(c) { return c === 'w' ? 'b' : 'w'; }

  function startState() {
    var back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    var board = new Array(64).fill(null);
    for (var f = 0; f < 8; f++) {
      board[idx(f, 0)] = { t: back[f], c: 'b' };
      board[idx(f, 1)] = { t: 'p', c: 'b' };
      board[idx(f, 6)] = { t: 'p', c: 'w' };
      board[idx(f, 7)] = { t: back[f], c: 'w' };
    }
    return { board: board, turn: 'w', castling: { K: true, Q: true, k: true, q: true }, ep: -1, half: 0 };
  }
  function clone(s) {
    return { board: s.board.slice(), turn: s.turn, ep: s.ep, half: s.half,
             castling: { K: s.castling.K, Q: s.castling.Q, k: s.castling.k, q: s.castling.q } };
  }

  function attacked(s, sq, by) {
    var f = fileOf(sq), r = rankOf(sq), i, df, dr, nf, nr, p;
    // pawns
    var pr = by === 'w' ? r + 1 : r - 1;
    [-1, 1].forEach(function (d) {
      nf = f + d;
      if (nf >= 0 && nf < 8 && pr >= 0 && pr < 8) {
        p = s.board[idx(nf, pr)];
        if (p && p.c === by && p.t === 'p') attacked.found = true;
      }
    });
    if (attacked.found) { attacked.found = false; return true; }
    var kn = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
    for (i = 0; i < kn.length; i++) {
      nf = f + kn[i][0]; nr = r + kn[i][1];
      if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
      p = s.board[idx(nf, nr)];
      if (p && p.c === by && p.t === 'n') return true;
    }
    for (df = -1; df <= 1; df++) for (dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue;
      nf = f + df; nr = r + dr;
      if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
      p = s.board[idx(nf, nr)];
      if (p && p.c === by && p.t === 'k') return true;
    }
    var dirs = [[1,0,'rq'],[-1,0,'rq'],[0,1,'rq'],[0,-1,'rq'],[1,1,'bq'],[1,-1,'bq'],[-1,1,'bq'],[-1,-1,'bq']];
    for (i = 0; i < dirs.length; i++) {
      nf = f; nr = r;
      while (true) {
        nf += dirs[i][0]; nr += dirs[i][1];
        if (nf < 0 || nf > 7 || nr < 0 || nr > 7) break;
        p = s.board[idx(nf, nr)];
        if (!p) continue;
        if (p.c === by && dirs[i][2].indexOf(p.t) >= 0) return true;
        break;
      }
    }
    return false;
  }
  function kingSq(s, c) {
    for (var i = 0; i < 64; i++) { var p = s.board[i]; if (p && p.t === 'k' && p.c === c) return i; }
    return -1;
  }
  function inCheck(s, c) { return attacked(s, kingSq(s, c), opp(c)); }

  function pseudoMoves(s, color) {
    var moves = [];
    function add(from, to, extra) {
      var m = { from: from, to: to, piece: s.board[from].t, capture: !!s.board[to] };
      if (extra) for (var k in extra) m[k] = extra[k];
      moves.push(m);
    }
    for (var i = 0; i < 64; i++) {
      var p = s.board[i];
      if (!p || p.c !== color) continue;
      var f = fileOf(i), r = rankOf(i), nf, nr, q, d;
      if (p.t === 'p') {
        var dir = color === 'w' ? -1 : 1;
        var startRank = color === 'w' ? 6 : 1;
        var promoRank = color === 'w' ? 0 : 7;
        nr = r + dir;
        if (nr >= 0 && nr < 8 && !s.board[idx(f, nr)]) {
          add(i, idx(f, nr), nr === promoRank ? { promo: 'q' } : null);
          if (r === startRank && !s.board[idx(f, r + 2 * dir)]) add(i, idx(f, r + 2 * dir), { dbl: true });
        }
        [-1, 1].forEach(function (df) {
          nf = f + df; nr = r + dir;
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) return;
          var to = idx(nf, nr), target = s.board[to];
          if (target && target.c !== color) add(i, to, nr === promoRank ? { promo: 'q' } : null);
          else if (!target && to === s.ep) add(i, to, { ep: true, capture: true });
        });
      } else if (p.t === 'n' || p.t === 'k') {
        var steps = p.t === 'n'
          ? [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]
          : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
        for (d = 0; d < steps.length; d++) {
          nf = f + steps[d][0]; nr = r + steps[d][1];
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          q = s.board[idx(nf, nr)];
          if (!q || q.c !== color) add(i, idx(nf, nr));
        }
        if (p.t === 'k') {
          var home = color === 'w' ? 7 : 0;
          var rights = color === 'w' ? ['K', 'Q'] : ['k', 'q'];
          if (r === home && f === 4 && !inCheck(s, color)) {
            if (s.castling[rights[0]] && !s.board[idx(5, home)] && !s.board[idx(6, home)] &&
                !attacked(s, idx(5, home), opp(color)) && !attacked(s, idx(6, home), opp(color)))
              add(i, idx(6, home), { castle: 'K' });
            if (s.castling[rights[1]] && !s.board[idx(3, home)] && !s.board[idx(2, home)] && !s.board[idx(1, home)] &&
                !attacked(s, idx(3, home), opp(color)) && !attacked(s, idx(2, home), opp(color)))
              add(i, idx(2, home), { castle: 'Q' });
          }
        }
      } else {
        var dirs = p.t === 'r' ? [[1,0],[-1,0],[0,1],[0,-1]]
                 : p.t === 'b' ? [[1,1],[1,-1],[-1,1],[-1,-1]]
                 : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
        for (d = 0; d < dirs.length; d++) {
          nf = f; nr = r;
          while (true) {
            nf += dirs[d][0]; nr += dirs[d][1];
            if (nf < 0 || nf > 7 || nr < 0 || nr > 7) break;
            q = s.board[idx(nf, nr)];
            if (!q) { add(i, idx(nf, nr)); continue; }
            if (q.c !== color) add(i, idx(nf, nr));
            break;
          }
        }
      }
    }
    return moves;
  }

  function applyMove(s, m) {
    var n = clone(s), p = n.board[m.from];
    n.ep = -1;
    n.half = (p.t === 'p' || n.board[m.to]) ? 0 : n.half + 1;
    if (m.ep) n.board[idx(fileOf(m.to), rankOf(m.from))] = null;
    n.board[m.to] = m.promo ? { t: m.promo, c: p.c } : p;
    n.board[m.from] = null;
    if (m.dbl) n.ep = idx(fileOf(m.from), (rankOf(m.from) + rankOf(m.to)) / 2);
    if (m.castle) {
      var home = p.c === 'w' ? 7 : 0;
      if (m.castle === 'K') { n.board[idx(5, home)] = n.board[idx(7, home)]; n.board[idx(7, home)] = null; }
      else { n.board[idx(3, home)] = n.board[idx(0, home)]; n.board[idx(0, home)] = null; }
    }
    if (p.t === 'k') { if (p.c === 'w') { n.castling.K = n.castling.Q = false; } else { n.castling.k = n.castling.q = false; } }
    [[0,'q'],[7,'k'],[56,'Q'],[63,'K']].forEach(function (pair) {
      if (m.from === pair[0] || m.to === pair[0]) n.castling[pair[1]] = false;
    });
    n.turn = opp(s.turn);
    return n;
  }

  function legalMoves(s, color) {
    return pseudoMoves(s, color).filter(function (m) {
      return !inCheck(applyMove(s, m), color);
    });
  }

  function evaluate(s) { // from White's perspective
    var score = 0;
    for (var i = 0; i < 64; i++) {
      var p = s.board[i];
      if (!p) continue;
      var pst = p.c === 'w' ? PST[p.t][i] : PST[p.t][idx(fileOf(i), 7 - rankOf(i))];
      var v = VALUE[p.t] + pst;
      score += p.c === 'w' ? v : -v;
    }
    return score;
  }
  function orderMoves(s, moves) {
    return moves.sort(function (a, b) {
      function sc(m) { var t = s.board[m.to]; return (t ? VALUE[t.t] * 10 - VALUE[m.piece] : 0) + (m.promo ? 900 : 0); }
      return sc(b) - sc(a);
    });
  }
  function search(s, depth, alpha, beta) {
    var moves = legalMoves(s, s.turn);
    if (!moves.length) return inCheck(s, s.turn) ? (s.turn === 'w' ? -100000 - depth : 100000 + depth) : 0;
    if (depth === 0 || s.half >= 100) return evaluate(s);
    orderMoves(s, moves);
    var i, v;
    if (s.turn === 'w') {
      v = -Infinity;
      for (i = 0; i < moves.length; i++) { v = Math.max(v, search(applyMove(s, moves[i]), depth - 1, alpha, beta)); alpha = Math.max(alpha, v); if (alpha >= beta) break; }
      return v;
    }
    v = Infinity;
    for (i = 0; i < moves.length; i++) { v = Math.min(v, search(applyMove(s, moves[i]), depth - 1, alpha, beta)); beta = Math.min(beta, v); if (alpha >= beta) break; }
    return v;
  }
  function bestMove(s) {
    var moves = orderMoves(s, legalMoves(s, s.turn));
    if (!moves.length) return null;
    var pieces = s.board.filter(Boolean).length;
    var depth = pieces <= 12 ? 3 : 2;
    var best = null, bestScore = s.turn === 'w' ? -Infinity : Infinity;
    var scored = moves.map(function (m) {
      return { m: m, score: search(applyMove(s, m), depth - 1, -Infinity, Infinity) };
    });
    scored.forEach(function (x) {
      if (s.turn === 'w' ? x.score > bestScore : x.score < bestScore) { bestScore = x.score; best = x.m; }
    });
    var near = scored.filter(function (x) { return Math.abs(x.score - bestScore) <= 12; });
    return near[Math.floor(Math.random() * near.length)].m;
  }

  function notation(s, m) {
    if (m.castle) return m.castle === 'K' ? 'O-O' : 'O-O-O';
    var name = m.piece === 'p' ? (m.capture ? 'abcdefgh'[fileOf(m.from)] + 'x' : '') : m.piece.toUpperCase() + (m.capture ? 'x' : '');
    var text = name + sqName(m.to) + (m.promo ? '=Q' : '');
    var next = applyMove(s, m);
    if (inCheck(next, next.turn)) text += legalMoves(next, next.turn).length ? '+' : '#';
    return text;
  }

  /* ---------- UI ---------- */
  var boardEl = document.getElementById('chessBoard');
  if (!boardEl) return;
  var statusEl = document.getElementById('chessStatus');
  var movesEl = document.getElementById('chessMoves');
  var state, history, notations, selected, legalCache, human, orientation, thinking, lastMove;

  function newGame(humanColor) {
    state = startState(); history = []; notations = [];
    selected = -1; legalCache = []; thinking = false; lastMove = null;
    human = humanColor || 'w'; orientation = human;
    document.getElementById('chessFlip').textContent = human === 'w' ? 'Play Black' : 'Play White';
    render();
    maybeEngine();
  }
  function gameOver() {
    var moves = legalMoves(state, state.turn);
    if (moves.length) return null;
    if (inCheck(state, state.turn)) return state.turn === human ? 'Checkmate — the board wins this one. New game?' : 'Checkmate — you win. Beautifully played.';
    return 'Stalemate — an honourable draw.';
  }
  function render() {
    boardEl.innerHTML = '';
    var targets = {};
    legalCache.forEach(function (m) { if (m.from === selected) targets[m.to] = m; });
    var checkSq = inCheck(state, state.turn) ? kingSq(state, state.turn) : -1;
    for (var dr = 0; dr < 8; dr++) for (var df = 0; df < 8; df++) {
      var f = orientation === 'w' ? df : 7 - df;
      var r = orientation === 'w' ? dr : 7 - dr;
      var i = idx(f, r), p = state.board[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sq ' + ((f + r) % 2 ? 'dark' : 'light');
      if (i === selected) btn.classList.add('selected');
      if (lastMove && (i === lastMove.from || i === lastMove.to)) btn.classList.add('last');
      if (i === checkSq) btn.classList.add('check');
      btn.setAttribute('aria-label', sqName(i) + (p ? ' ' + (p.c === 'w' ? 'white ' : 'black ') + p.t : ''));
      if (p) {
        var span = document.createElement('span');
        span.className = p.c === 'w' ? 'piece-w' : 'piece-b';
        span.textContent = GLYPH[p.t];
        btn.appendChild(span);
      }
      if (targets[i]) {
        var mark = document.createElement('span');
        mark.className = state.board[i] ? 'ring' : 'dot';
        btn.appendChild(mark);
      }
      if (df === 0) { var rc = document.createElement('span'); rc.className = 'coord rank'; rc.textContent = 8 - r; btn.appendChild(rc); }
      if (dr === 7) { var fc = document.createElement('span'); fc.className = 'coord file'; fc.textContent = 'abcdefgh'[f]; btn.appendChild(fc); }
      (function (sq) { btn.addEventListener('click', function () { onSquare(sq); }); })(i);
      boardEl.appendChild(btn);
    }
    movesEl.innerHTML = '';
    for (var n = 0; n < notations.length; n += 2) {
      var li = document.createElement('li');
      li.textContent = notations[n] + (notations[n + 1] ? '   ' + notations[n + 1] : '');
      movesEl.appendChild(li);
    }
    movesEl.scrollTop = movesEl.scrollHeight;
    var over = gameOver();
    if (over) statusEl.textContent = over;
    else if (thinking) statusEl.textContent = 'Thinking…';
    else if (state.turn === human) statusEl.textContent = (inCheck(state, human) ? 'Check. ' : '') + 'Your move — you play ' + (human === 'w' ? 'White.' : 'Black.');
    else statusEl.textContent = 'The board is thinking…';
  }
  function doMove(m) {
    notations.push(notation(state, m));
    history.push(state);
    state = applyMove(state, m);
    lastMove = m; selected = -1; legalCache = [];
    render();
  }
  function maybeEngine() {
    if (state.turn === human || gameOver()) return;
    thinking = true; render();
    setTimeout(function () {
      var m = bestMove(state);
      thinking = false;
      if (m) doMove(m); else render();
    }, 420);
  }
  function onSquare(sq) {
    if (thinking || state.turn !== human || gameOver()) return;
    if (selected >= 0) {
      var m = legalCache.filter(function (x) { return x.from === selected && x.to === sq; })[0];
      if (m) { doMove(m); maybeEngine(); return; }
    }
    var p = state.board[sq];
    if (p && p.c === human) {
      selected = sq;
      legalCache = legalMoves(state, human);
    } else { selected = -1; legalCache = []; }
    render();
  }

  document.getElementById('chessNew').addEventListener('click', function () { newGame(human); });
  document.getElementById('chessFlip').addEventListener('click', function () { newGame(human === 'w' ? 'b' : 'w'); });
  document.getElementById('chessUndo').addEventListener('click', function () {
    if (thinking || !history.length) return;
    var steps = state.turn === human && history.length >= 2 ? 2 : 1;
    for (var i = 0; i < steps; i++) { state = history.pop(); notations.pop(); }
    selected = -1; legalCache = []; lastMove = null;
    render(); maybeEngine();
  });

  window.SajjadChess = { start: function () { if (!state) newGame('w'); else render(); } };
  newGame('w');
})();
