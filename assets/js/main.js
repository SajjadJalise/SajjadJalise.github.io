'use strict';
(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Mouse-following light */
  var spot = document.querySelector('.spotlight');
  window.addEventListener('pointermove', function (e) {
    spot.style.setProperty('--mx', e.clientX + 'px');
    spot.style.setProperty('--my', e.clientY + 'px');
  }, { passive: true });

  /* Reveal on scroll */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });

  /* Focus line while reading */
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

  /* Typed role */
  var roles = [
    'Computer Engineering student',
    'graphic designer',
    'book-cover designer',
    'typography enthusiast',
    'Python & C programmer'
  ];
  var typed = document.getElementById('typed');
  if (!reduced && typed) {
    var ri = 0, ci = roles[0].length, deleting = true;
    (function tick() {
      if (deleting) {
        ci--;
        if (ci <= 0) { deleting = false; ri = (ri + 1) % roles.length; ci = 0; }
      } else {
        ci++;
        if (ci >= roles[ri].length) { deleting = true; typed.textContent = roles[ri]; setTimeout(tick, 2100); return; }
      }
      typed.textContent = roles[ri].slice(0, ci);
      setTimeout(tick, deleting ? 32 : 64);
    })();
  }

  /* Tehran clock + year */
  var clock = document.getElementById('tehranTime');
  function setClock() {
    try {
      clock.textContent = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tehran'
      }).format(new Date());
    } catch (e) { clock.textContent = ''; }
  }
  setClock(); setInterval(setClock, 30000);
  document.getElementById('year').textContent = new Date().getFullYear();

  /* Live GitHub — counters, heatmap, repos, activity */
  function countUp(el, target) {
    if (!el) return;
    if (reduced) { el.textContent = target; return; }
    var t0 = null;
    function step(ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, (ts - t0) / 1100);
      el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function ago(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 3600) return Math.max(1, Math.floor(s / 60)) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 86400 * 30) return Math.floor(s / 86400) + 'd ago';
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  var GH = 'https://api.github.com/users/SajjadJalise';
  fetch(GH).then(function (r) { return r.ok ? r.json() : null; }).then(function (u) {
    if (!u) return;
    countUp(document.getElementById('ghRepos'), u.public_repos);
    countUp(document.getElementById('ghFollowers'), u.followers);
    countUp(document.getElementById('ghFollowing'), u.following);
    if (u.bio) document.getElementById('ghBio').textContent = u.bio;
  }).catch(function () {});

  fetch(GH + '/repos?sort=updated&per_page=6')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (repos) {
      var list = document.getElementById('ghRepoList');
      if (!repos || !repos.length) { list.innerHTML = '<a class="repo" href="https://github.com/SajjadJalise/SajjadJalise.github.io" target="_blank" rel="noopener"><span class="repo-name">SajjadJalise.github.io</span><span class="repo-meta">most used repository</span></a>'; return; }
      list.innerHTML = '';
      var langs = {};
      repos.slice(0, 1).forEach(function (repo) {
        if (repo.language) langs[repo.language] = (langs[repo.language] || 0) + 1;
        var a = document.createElement('a');
        a.className = 'repo'; a.href = repo.html_url; a.target = '_blank'; a.rel = 'noopener';
        a.innerHTML = '<span class="repo-name"></span>' +
          (repo.description ? '<span class="repo-desc"></span>' : '') +
          '<span class="repo-meta"></span>';
        a.querySelector('.repo-name').textContent = repo.name;
        if (repo.description) a.querySelector('.repo-desc').textContent = repo.description;
        a.querySelector('.repo-meta').innerHTML =
          (repo.language ? '<span class="lang-dot"></span>' + repo.language + ' · ' : '') +
          '★ ' + repo.stargazers_count + ' · updated ' + ago(repo.updated_at);
        list.appendChild(a);
      });
      var total = Object.values(langs).reduce(function (a, b) { return a + b; }, 0);
      var shades = ['#e6edf3', '#8b949e', '#484f58', '#30363d', '#21262d'];
      var bar = '<div class="lang-bar">', names = '<div class="lang-names">', i = 0;
      Object.keys(langs).sort(function (a, b) { return langs[b] - langs[a]; }).forEach(function (lang) {
        var pct = Math.round(langs[lang] / total * 100);
        bar += '<i style="width:' + pct + '%;background:' + shades[i % shades.length] + '"></i>';
        names += '<span>' + lang + ' ' + pct + '%</span>';
        i++;
      });
      document.getElementById('ghLangs').innerHTML = bar + '</div>' + names + '</div>';
    }).catch(function () {
      document.getElementById('ghRepoList').innerHTML =
        '<p class="c-dim">Live data unavailable — see <a href="https://github.com/SajjadJalise">github.com/SajjadJalise</a></p>';
    });

  fetch(GH + '/events/public?per_page=30')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (events) {
      var ol = document.getElementById('ghActivity');
      if (!events || !events.length) { ol.innerHTML = '<li class="c-dim">No recent public activity.</li>'; return; }
      ol.innerHTML = '';
      var shown = 0;
      events.forEach(function (ev) {
        if (shown >= 6) return;
        var text = null;
        var repo = ev.repo ? ev.repo.name.replace('SajjadJalise/', '') : '';
        if (ev.type === 'PushEvent' && ev.payload && ev.payload.commits && ev.payload.commits.length) {
          text = '<b>push</b> ' + ev.payload.commits.length + ' commit' +
                 (ev.payload.commits.length > 1 ? 's' : '') + ' → ' + repo +
                 '<br><span class="c-dim">“' + ev.payload.commits[ev.payload.commits.length - 1].message.split('\n')[0] + '”</span>';
        } else if (ev.type === 'CreateEvent') {
          text = '<b>created</b> ' + (ev.payload.ref_type || '') + ' in ' + repo;
        } else if (ev.type === 'WatchEvent') {
          text = '<b>starred</b> ' + ev.repo.name;
        } else if (ev.type === 'ForkEvent') {
          text = '<b>forked</b> ' + ev.repo.name;
        }
        if (!text) return;
        var li = document.createElement('li');
        li.innerHTML = text + '<span class="when">' + ago(ev.created_at) + '</span>';
        ol.appendChild(li);
        shown++;
      });
      if (!shown) ol.innerHTML = '<li class="c-dim">No recent public activity.</li>';
    }).catch(function () {});

  fetch('https://github-contributions-api.jogruber.de/v4/SajjadJalise?y=last&_=' + Date.now(), {cache:'no-store'})
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      var grid = document.getElementById('ghHeatGrid');
      var note = document.getElementById('ghHeatNote');
      if (!data || !data.contributions) throw new Error('no data');
      var days = data.contributions;
      var total = days.reduce(function (a, d) { return a + d.count; }, 0);
      countUp(document.getElementById('ghTotal'), total);
      var streak = 0;
      for (var i = days.length - 1; i >= 0; i--) {
        if (days[i].count > 0) streak++;
        else if (i === days.length - 1) continue;
        else break;
      }
      countUp(document.getElementById('ghStreak'), streak);
      var best = days.reduce(function (a, d) { return d.count > a.count ? d : a; }, days[0]);
      var active = days.filter(function (d) { return d.count > 0; }).length;
      document.getElementById('ghHeatTitle').textContent =
        total + ' contributions in the last year';
      note.innerHTML = 'Active on <b>' + active + ' days</b> · best day <b>' + best.count +
        ' contributions</b> (' + best.date + ') · hover a square for its day.';
      var today = new Date().toISOString().slice(0, 10);
      var frag = document.createDocumentFragment();
      days.forEach(function (d, idx) {
        var cell = document.createElement('span');
        cell.className = 'gh-cell' + (d.date === today ? ' today' : '');
        var lvl = d.level != null ? d.level : Math.min(4, d.count);
        cell.style.background = ['#161b22', '#21262d', '#484f58', '#8b949e', '#e6edf3'][lvl];
        cell.title = d.count + ' contribution' + (d.count === 1 ? '' : 's') + ' · ' + d.date;
        cell.style.opacity = '0';
        cell.style.transition = 'opacity .4s ease ' + Math.min(idx * 1.2, 900) + 'ms, transform .15s';
        frag.appendChild(cell);
        requestAnimationFrame(function () { cell.style.opacity = '1'; });
      });
      grid.appendChild(frag);
      grid.scrollIntoView = grid.scrollIntoView; // no-op keep
      var scroller = grid.parentElement;
      scroller.scrollLeft = scroller.scrollWidth;
    })
    .catch(function () {
      document.getElementById('ghHeatNote').innerHTML =
        'Live heatmap unavailable — see the graph on <a href="https://github.com/SajjadJalise">GitHub</a>.';
    });

  /* Code-drawn wave behind the hero — the only "image" is code */
  var canvas = document.getElementById('codeWave');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var chars = '01<>/{}#*=+$SJ_';
    var t = 0;
    function size() {
      canvas.width = canvas.offsetWidth || 1200;
      canvas.height = canvas.offsetHeight || 700;
    }
    size(); window.addEventListener('resize', size);
    (function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = '15px ui-monospace, Menlo, monospace';
      var cols = Math.ceil(canvas.width / 22), rows = Math.ceil(canvas.height / 24);
      for (var row = 0; row < rows; row++) {
        for (var col = 0; col < cols; col++) {
          var wave = Math.sin(col * 0.32 + t) + Math.cos(row * 0.55 - t * 0.8);
          if (wave > 0.85) {
            ctx.fillStyle = wave > 1.55 ? 'rgba(88,166,255,.75)' : 'rgba(127,179,213,.34)';
            ctx.fillText(chars[(row * 7 + col * 3) % chars.length], col * 22, row * 24 + 16);
          }
        }
      }
      t += 0.03;
      if (!reduced) requestAnimationFrame(draw);
    })();
  }

  /* ---- Easter egg: hidden Doom arcade ----
     Ways in (none announced in the navigation):
       1. type "doom" in the terminal (or anywhere on the page)
       2. triple-click the SJ logo
       3. click the small knight in the footer            */
  var overlay = document.getElementById('doomOverlay');
  var lastFocus = null;
  function openDoom() {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden'; document.body.classList.add('game-open');
    if (window.SajjadDoom) window.SajjadDoom.start();
    document.getElementById('doomClose').focus();
  }
  function closeDoom() {
    if (window.SajjadDoom) window.SajjadDoom.stop();
    overlay.hidden = true;
    if (!document.querySelector('.doom-overlay:not([hidden])')) { document.body.style.overflow = ''; document.body.classList.remove('game-open'); }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.getElementById('doomClose').addEventListener('click', closeDoom);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) closeDoom(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !overlay.hidden) closeDoom();
  });
  document.getElementById('knight').addEventListener('click', openDoom);

  var logo = document.getElementById('logo');
  var clicks = 0, clickTimer = null;
  logo.addEventListener('click', function () {
    clicks++;
    logo.classList.remove('spin'); void logo.offsetWidth; logo.classList.add('spin');
    clearTimeout(clickTimer);
    clickTimer = setTimeout(function () { clicks = 0; }, 1400);
    if (clicks >= 3) { clicks = 0; openDoom(); }
    else if (clicks === 1) {
      setTimeout(function () {
        if (clicks === 1) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }, 450);
    }
  });

  var buffer = '';
  document.addEventListener('keydown', function (e) {
    if (!overlay.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.activeElement && document.activeElement.id === 'consoleInput') return;
    if (e.key && e.key.length === 1) {
      buffer = (buffer + e.key.toLowerCase()).slice(-4);
      if (buffer === 'doom') { buffer = ''; openDoom(); }
    }
  });

  /* ---- Interactive terminal ---- */
  var form = document.getElementById('consoleForm');
  var input = document.getElementById('consoleInput');
  var out = document.getElementById('consoleOut');
  function print(text, cls) {
    var p = document.createElement('p');
    if (cls) p.className = cls;
    p.textContent = text;
    out.appendChild(p);
    out.scrollTop = out.scrollHeight;
  }
  function highlightWord(root, word) {
    var rx = new RegExp('(' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) { if (rx.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode); rx.lastIndex = 0; }
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(rx).forEach(function (part) {
        if (part.toLowerCase() === word.toLowerCase()) {
          var m = document.createElement('mark'); m.className = 'hl-search'; m.textContent = part; frag.appendChild(m);
        } else frag.appendChild(document.createTextNode(part));
      });
      node.parentNode.replaceChild(frag, node);
    });
  }
  function printLink(text, href, title, query) {
    var p = document.createElement('p');
    var a = document.createElement('a');
    a.textContent = text; a.href = href;
    a.addEventListener('click', function (e) {
      e.preventDefault(); go('blog');
      setTimeout(function () {
        document.querySelectorAll('.post').forEach(function (post) {
          var t = post.querySelector('.post-title');
          if (t && t.textContent === title) {
            post.classList.remove('drawer-hidden'); post.open = true;
            post.querySelectorAll('mark.hl-search').forEach(function (m) { m.replaceWith(document.createTextNode(m.textContent)); });
            if (query) highlightWord(post, query);
            post.scrollIntoView({behavior:'smooth', block:'start'});
          }
        });
      }, 350);
    });
    p.appendChild(a); out.appendChild(p); out.scrollTop = out.scrollHeight;
  }
  function go(id) {
    var el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }
  var commands = {
    help: function () {
      print('available commands:');
      print('  works     about     code       blog');
      print('  books     contact   whoami     ls [dir]');
      print('  cd <dir>  cat <file>  tree     pwd');
      print('  ls projects · ls blog · cat blog/<post>.md');
      print('  search_blog<word>  search blog titles + text');
      print('  clear     date');
      print('  ...and maybe a few that are not listed.');
    },
    whoami: function () { print('sajjad jalise — computer engineering × graphic design'); },
    about: function () { print('opening about.txt …'); go('about'); },
    projects: function () { print('varraqan/  franklin-nameh/  doom-93/  python-exercises/'); go('projects'); },
    work: function () { commands.projects(); },
    works: function () { commands.projects(); },
    code: function () { print('opening code.py …'); go('code'); },
    github: function () { print('github.com/SajjadJalise'); go('code'); },
    contact: function () { print('running contact.sh …'); go('contact'); },
    books: function () { print('opening books/top-100.txt …'); go('books'); },
    ls: function () { print('index.html  about.txt  projects/  code.py  blog/  books/  currently.md  contact.sh'); },
    'ls -la': function () { print('index.html  about.txt  projects/  code.py  currently.md  contact.sh  .hidden'); },
    date: function () { var n=new Date(); print(n.toString()); try{ print(new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(n)); }catch(e){} },
    clear: function () { out.innerHTML = ''; },
    sudo: function () { print('nice try. this workspace has one owner.'); },
    'sudo hire sajjad': function () {
      print('permission granted. opening contact…');
      setTimeout(function () { go('contact'); }, 600);
    },
    matrix: function () { print('wake up, sajjad…'); matrixRain(); },
    'theme powershell': function () { document.body.classList.add('powershell'); print('theme: powershell (blue). "theme cmd" to return.'); },
    'theme cmd': function () { document.body.classList.remove('powershell'); print('theme: cmd (black).'); },
    doom: function () { print('☠ opening .hidden/doom …'); setTimeout(openDoom, 450); },
    pacman: function () { print('● opening .hidden/pacman … waka waka'); setTimeout(openPac, 450); },
    mario: function () { print('🍄 opening .hidden/mario … let\'s-a go'); setTimeout(openMario, 450); },
    blog: function () { print('opening blog/ …'); go('blog'); },
    blog_admin: function () {
      print('opening .hidden/blog_admin … password required.');
      setTimeout(function () { if (window.SajjadBlog) window.SajjadBlog.open(); }, 450);
    }
  };

  /* ---- mini linux shell (hidden features) ---- */
  var cwd = '~/sajjadjalise', hist = [], histIdx = -1;
  var FS = {
    'about.txt': ['name = "Sajjad Jalise"','field = "Computer Engineering"','university = "University of Tehran — Farabi Branch"','also = "graphic designer"'],
    'currently.md': ['[studying] Programming basics, calculus, physics, computer workshop, Islamic thought — Term 1','[building] CS50x + daily Python','[learning] Figma, German','[reading] hard science fiction'],
    'contact.sh': ['university -> sajjadjalise@ut.ac.ir','gmail -> sajjadjalise@gmail.com','linkedin -> linkedin.com/in/sajjad-jalise','github -> github.com/SajjadJalise'],
    'code.py': ['# code.py','while alive:','    learn(); design(); repeat()']
  };
  var DIRS = {
    '~': 'about.txt  currently.md  contact.sh  code.py  projects/  blog/  books/  .hidden/',
    'projects': 'varraqan/  franklin-nameh/  doom-93/  python-exercises/',
    'blog': '(run: ls blog  — fetching posts…)',
    'books': 'top-100.txt  (001 To Kill a Mockingbird … 100 The Story of My Life)',
    '.hidden': 'doom  pacman  mario  blog_admin  matrix'
  };
  function linux(raw) {

    if (/^tell me a secret$/i.test(raw.trim()) || cmd === 'secret') {
      var secrets = ['matrix','neofetch','fortune','coffee','42','read','quote','dance','make book','git status','sudo hire sajjad','theme powershell','doom','pacman','mario','random-post','konami','cowsay hello'];
      print('🤫 psst… try: ' + secrets[Math.floor(Math.random()*secrets.length)]);
      return true;
    }
    var sb = raw.trim().match(/^search_blog\s*<([^>]*)>$/i) || raw.trim().match(/^search_blog\s+(.+)$/i);
    if (sb) {
      var q = sb[1].trim();
      if (!q) { print('usage: search_blog<word>'); return true; }
      fetch('assets/data/posts.json', {cache:'no-store'}).then(function(r){return r.json();}).then(function(posts){
        var hits = posts.filter(function(p){ return (p.title + ' ' + (p.body||'') + ' ' + (p.bodyFa||'')).toLowerCase().indexOf(q.toLowerCase()) > -1; });
        if (!hits.length) { print('no blog matches "' + q + '"'); return; }
        print(hits.length + ' blog(s) matching "' + q + '":');
        hits.forEach(function(p){ printLink('  → ' + p.title + '  (' + p.slug + '.md)', '#blog', p.title, q); });
      }).catch(function(){ print('search failed'); });
      return true;
    }
    var parts = raw.trim().split(/\s+/), cmd = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
    var a = arg.replace(/\/$/, '').replace(/^~\//, '').replace(/^sajjadjalise\//, '');
    if (cmd === 'pwd') { print('/home/sajjad' + (cwd === '~/sajjadjalise' ? '' : '/' + cwd.split('/').pop())); return true; }
    if (cmd === 'cd') {
      if (!arg || arg === '~' || arg === '..' || arg === '/') { cwd = '~/sajjadjalise'; print(cwd); }
      else if (DIRS[a]) { cwd = '~/sajjadjalise/' + a; print(cwd); if (a === 'blog') go('blog'); if (a === 'projects') go('projects'); if (a === 'books') go('books'); }
      else print('cd: no such directory: ' + arg);
      return true;
    }
    if (cmd === 'ls' || cmd === 'dir') {
      var target = a && a !== '-la' && a !== '-a' && a !== '-l' ? a : (cwd.split('/').length > 2 ? cwd.split('/').pop() : '~');
      if (target === 'blog') {
        fetch('assets/data/posts.json', {cache:'no-store'}).then(function(r){return r.json();}).then(function(posts){
          posts.forEach(function(p){ print('  ' + p.slug + '.md   "' + p.title + '"   ' + (p.date||'').slice(0,10)); });
          print(posts.length + ' post(s). cat blog/<slug>.md to read one here, or: blog');
        }).catch(function(){ print('blog/ is there — run: blog'); });
        return true;
      }
      if (target === 'projects') { print('varraqan/          publishing design with my father'); print('franklin-nameh/    the book campaign'); print('doom-93/           a hidden 1993'); print('python-exercises/  daily practice'); return true; }
      print(DIRS[target] || ('ls: cannot access ' + arg));
      if (arg.indexOf('-a') > -1) print('.hidden/  .secrets (nice try)');
      return true;
    }
    if (cmd === 'cat' || cmd === 'head' || cmd === 'tail') {
      var f = a.replace(/^blog\//, '');
      if (FS[a]) { FS[a].forEach(function(l){ print(l); }); return true; }
      if (/\.md$/.test(f)) {
        fetch('assets/data/posts.json', {cache:'no-store'}).then(function(r){return r.json();}).then(function(posts){
          var post = posts.filter(function(p){ return p.slug + '.md' === f || p.slug === f.replace('.md',''); })[0];
          if (!post) { print('cat: ' + arg + ': no such post. ls blog'); return; }
          print('# ' + post.title);
          (post.body || '').split('\n').slice(0, 12).forEach(function(l){ if (l.trim()) print(l.replace(/[#*>`]/g,'')); });
          print('… full post: blog');
        }).catch(function(){ print('cat: could not read ' + arg); });
        return true;
      }
      print('cat: ' + (arg || '?') + ': no such file. try: ls'); return true;
    }
    if (cmd === 'tree') { print('~/sajjadjalise'); print('├── about.txt'); print('├── currently.md'); print('├── code.py'); print('├── contact.sh'); print('├── projects/ (4)'); print('├── blog/'); print('├── books/top-100.txt'); print('└── .hidden/ …'); return true; }
    if (cmd === 'history') { hist.forEach(function(h,i){ print('  ' + (i+1) + '  ' + h); }); return true; }
    if (cmd === 'uname') { print('SajjadOS 1.0 sajjadjalise x86_64 GNU/Linux (book edition)'); return true; }
    if (cmd === 'hostname') { print('sajjadjalise.github.io'); return true; }
    if (cmd === 'uptime') { print('up since 30 Dec 2026, 1 user, load average: books, code, design'); return true; }
    if (cmd === 'neofetch') { print('        SJ        sajjad@sajjadjalise'); print('   sajjadjalise   ---------------------'); print('                  OS: SajjadOS (terminal edition)'); print('                  Shell: mini-cmd'); print('                  Editor: books + code'); print('                  Theme: black / white / blue'); return true; }
    if (cmd === 'man') { print('man ' + (arg||'sajjad') + ': no manual. the blog explains things, slowly.'); return true; }
    if (cmd === 'fortune') { var f=['A page of code can resemble a page of print.','Design is engineering for the eye.','Commit today; thank yourself tomorrow.','Old paper, new code.']; print(f[Math.floor(Math.random()*f.length)]); return true; }
    if (cmd === 'coffee') { print('☕ brewing… done. now back to work.'); return true; }
    if (cmd === 'vim' || cmd === 'nano' || cmd === 'emacs') { print(cmd + ': not installed. this site is edited by hand.'); return true; }
    if (cmd === 'python' || cmd === 'python3') { print('Python 3 — try: cat code.py'); return true; }
    if (cmd === 'rm') { print('rm: permission denied. some things are worth keeping.'); return true; }
    if (cmd === 'exit' || cmd === 'logout') { print('there is no exit. only scroll.'); return true; }
    if (cmd === 'sl') { print('🚂💨  choo choo — you meant ls, probably.'); return true; }
    if (cmd === 'cowsay') { print('< ' + (arg || 'moo') + ' >'); print('        \\   ^__^'); print('         \\  (oo)\\_______'); return true; }
    if (cmd === 'grep') { print('grep: searching… found: sajjad, books, code, design.'); return true; }
    if (cmd === 'find') { print('./about.txt ./projects ./blog ./books ./contact.sh ./.hidden/doom'); return true; }
    if (cmd === 'open' || cmd === 'xdg-open') { if (a) { go(a === 'projects' ? 'projects' : a); print('opening ' + a + ' …'); } else print('open what? ls'); return true; }
    if (cmd === 'hack') { print('accessing mainframe… just kidding. try: matrix'); return true; }

    if (cmd === '42') { print('42 — the answer. the question is in the books section.'); return true; }
    if (cmd === 'hello' || cmd === 'hi' || cmd === 'salam') { print('salam, sajjad. type help — or don\'t, and explore.'); return true; }
    if (cmd === 'ping') { print('pong — 0.42ms from sajjadjalise.github.io'); return true; }
    if (cmd === 'ssh') { print('ssh: connected to sajjad@ut — welcome home.'); return true; }
    if (cmd === 'git') { if (arg === 'status') print('on branch main — working tree clean, books everywhere.'); else if (arg === 'log') print('latest commits live in the code section.'); else print('git: try git status'); return true; }
    if (cmd === 'make') { print('make ' + (arg||'book') + ': compiling pages… done. bound by hand.'); return true; }
    if (cmd === 'dance') { print('  \\o/   |o|   /o\\   — terminal dance break.'); return true; }
    if (cmd === 'quote') { var q=['"I study engineering and design books."','"Nothing decorative without a reason."','"Old paper, new code."']; print(q[Math.floor(Math.random()*q.length)]); return true; }
    if (cmd === 'read' || cmd === 'random-book') { var b=[
      ['To Kill a Mockingbird — Harper Lee','A small town, a brave father, and a child learning that courage is not a man with a gun — it is standing up when you know you are licked before you begin, and beginning anyway.'],
      ['East of Eden — John Steinbeck','Two families, one valley, and the oldest story retold: that a man may choose. Steinbeck turns Cain and Abel into a question every reader must answer alone — timshel: thou mayest.'],
      ['The Diary of Anne Frank','A girl in hiding writes to an imaginary friend, and the hiding place becomes the whole world: fear, first love, quarrels over potatoes — and a voice that refused to go quiet.'],
      ['The Story of My Life — Helen Keller','Deaf and blind, she finds language at a water pump — w-a-t-e-r spelled into one hand while the other feels it flow — and the world breaks open, word by word.']
    ]; var pick=b[Math.floor(Math.random()*b.length)]; print('📖 ' + pick[0]); print(pick[1]); print('(full shelf: books)'); return true; }
    if (cmd === 'time') { print(new Date().toLocaleTimeString()); return true; }
    if (cmd === 'cal') { var n=new Date(); print(n.toDateString()); try{ print(new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(n)); }catch(e){} return true; }
    if (cmd === 'weather') { print('Qom: look out the window, then check the morning report.'); return true; }
    if (cmd === 'email') { print('sajjadjalise@ut.ac.ir · sajjadjalise@gmail.com'); go('contact'); return true; }
    if (cmd === 'doom' || cmd === 'pacman' || cmd === 'mario') return false;

    if (cmd === 'keys' || cmd === 'shortcuts') { print('Cmd/Ctrl+K  command space'); print('↑ ↓         command history'); print('Tab         complete a command'); print('Esc         close things'); return true; }
    if (cmd === 'skills') { print('graphic design · typography · watercolor painting · Python · C'); return true; }
    if (cmd === 'now') { print('Term 1 at UT Farabi — studying, building CS50x, learning Figma + German.'); return true; }
    if (cmd === 'top') { window.scrollTo({top:0,behavior:'smooth'}); return true; }
    if (cmd === 'bottom') { go('contact'); return true; }
    if (cmd === 'print') { print('opening print…'); setTimeout(function(){window.print();},400); return true; }
    if (cmd === 'fullscreen') { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); return true; }
    if (cmd === 'views') { var v=document.getElementById('viewsCount'); print('views: ' + (v ? v.textContent : '?')); return true; }
    if (cmd === 'copy') { var em = arg.indexOf('gmail')>-1 ? 'sajjadjalise@gmail.com' : 'sajjadjalise@ut.ac.ir'; if (navigator.clipboard) navigator.clipboard.writeText(em); print('copied: ' + em); return true; }
    if (cmd === 'search') {
      if (!arg) { print('search <word> — searches blog posts'); return true; }
      fetch('assets/data/posts.json',{cache:'no-store'}).then(function(r){return r.json();}).then(function(posts){
        var hits=posts.filter(function(p){return (p.title+' '+(p.body||'')).toLowerCase().indexOf(arg.toLowerCase())>-1;});
        if(!hits.length) print('no post matches "' + arg + '"');
        hits.forEach(function(p){ print('  ' + p.slug + '.md — ' + p.title); });
      }).catch(function(){ print('search failed'); });
      return true;
    }
    if (cmd === 'random-post') { fetch('assets/data/posts.json',{cache:'no-store'}).then(function(r){return r.json();}).then(function(posts){ var p=posts[Math.floor(Math.random()*posts.length)]; print('🎲 ' + p.title + ' — cat blog/' + p.slug + '.md'); }); return true; }
    if (cmd === 'konami') { print('↑ ↑ ↓ ↓ ← → ← → B A — some doors need the right knock.'); return true; }
    if (cmd === 'books' && arg) { print('books/top-100.txt — run: books'); return true; }
    return false;
  }
  if (input) input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' && hist.length) { e.preventDefault(); histIdx = Math.max(0, histIdx - 1); input.value = hist[histIdx] || ''; }
    if (e.key === 'ArrowDown' && hist.length) { e.preventDefault(); histIdx = Math.min(hist.length, histIdx + 1); input.value = hist[histIdx] || ''; }
    if (e.key === 'Tab') { e.preventDefault(); var v = input.value; var all = ['help','ls','ls projects','ls blog','cat about.txt','cat currently.md','cd projects','cd blog','tree','neofetch','fortune','whoami','works','about','code','blog','books','contact','clear','history','pwd']; var m = all.filter(function(x){ return x.indexOf(v) === 0; }); if (m.length === 1) input.value = m[0]; else if (m.length) print(m.join('   ')); }
  });
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var raw = input.value.trim();
      input.value = '';
      if (!raw) return;
      print('sajjad@ut:' + cwd + ' $ ' + raw, 'echo'); hist.push(raw); histIdx = hist.length;
      var cmd = raw.toLowerCase();
      if (commands[cmd]) commands[cmd]();
      else if (linux(raw)) {}
      else if (cmd.indexOf('echo ') === 0) print(raw.slice(5));
      else print('command not found: ' + raw + ' — try "help"');
    });
  }

  /* Boot sequence in the hero terminal */
  var boot = [
    'Microsoft Windows [Version 10.0.22631] — sajjad edition',
    '(c) Sajjad Jalise. All rights reserved.',
    '',
    'C:\\sajjad> whoami',
    'sajjad jalise — computer engineering x graphic design',
    'C:\\sajjad> dir',
    '  about.txt   projects\\   code.py   currently.md   contact.sh',
    '',
    '# type "help" and press Enter — this terminal works.',
    '# ...some commands are not listed.'
  ];
  if (out && !out.children.length) {
    if (reduced) {
      boot.forEach(function (l) { print(l, l.indexOf('C:') === 0 ? 'echo' : ''); });
    } else {
      var bi = 0;
      (function bootLine() {
        if (bi >= boot.length) return;
        print(boot[bi], boot[bi].indexOf('C:') === 0 ? 'echo' : '');
        bi++;
        setTimeout(bootLine, bi < 4 ? 260 : 420);
      })();
    }
  }

  /* Scroll progress */
  var bar = document.getElementById('progress');
  if (bar) {
    window.addEventListener('scroll', function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
    }, { passive: true });
  }

  /* Click an email to copy it (still a normal mailto link) */
  var toast = document.createElement('div');
  toast.className = 'toast';
  document.body.appendChild(toast);
  document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
    a.addEventListener('click', function () {
      var addr = a.getAttribute('href').replace('mailto:', '');
      if (navigator.clipboard) navigator.clipboard.writeText(addr).catch(function () {});
      toast.textContent = 'copied: ' + addr;
      toast.classList.add('show');
      setTimeout(function () { toast.classList.remove('show'); }, 1800);
    });
  });

  /* Section commands type themselves when scrolled into view */
  if (!reduced) {
    var cmdIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        cmdIo.unobserve(en.target);
        var span = en.target.querySelector('.cmd-text');
        var full = en.target.getAttribute('data-cmd') || '';
        if (!span || !full) return;
        span.textContent = '';
        var i = 0;
        (function type() {
          span.textContent = full.slice(0, ++i);
          if (i < full.length) setTimeout(type, 42);
        })();
      });
    }, { threshold: 0.6 });
    document.querySelectorAll('.cmd[data-cmd]').forEach(function (el) { cmdIo.observe(el); });
  }

  /* Matrix rain (secret command) */
  function matrixRain() {
    if (document.getElementById('matrixRain')) return;
    var c = document.createElement('canvas');
    c.id = 'matrixRain';
    document.body.appendChild(c);
    c.width = window.innerWidth; c.height = window.innerHeight;
    var x = c.getContext('2d');
    var cols = Math.floor(c.width / 16);
    var drops = Array.from({ length: cols }, function () { return Math.random() * -40; });
    var chars = 'アイウエオカキクケコサシスセソタチツテト0123456789';
    var iv = setInterval(function () {
      x.fillStyle = 'rgba(0,0,0,.12)';
      x.fillRect(0, 0, c.width, c.height);
      x.font = '15px ui-monospace, monospace';
      drops.forEach(function (y, i) {
        x.fillStyle = Math.random() > 0.92 ? '#ccffcc' : '#00ff41';
        x.fillText(chars[Math.floor(Math.random() * chars.length)], i * 16, y * 16);
        drops[i] = y * 16 > c.height && Math.random() > 0.976 ? 0 : y + 1;
      });
    }, 50);
    setTimeout(function () { clearInterval(iv); c.remove(); }, 6000);
    c.addEventListener('click', function () { clearInterval(iv); c.remove(); });
  }

  /* Cmd+K command palette */
  var palette = document.getElementById('palette');
  var paletteInput = document.getElementById('paletteInput');
  var paletteList = document.getElementById('paletteList');
  function runCmd(c){ window.scrollTo({top:0,behavior:reduced?'auto':'smooth'}); setTimeout(function(){ if(input&&form){input.value=c; form.dispatchEvent(new Event('submit',{cancelable:true}));} },450); }
  var items = [
    { label: '[01] works', hint: 'projects/', run: function () { go('projects'); } },
    { label: '[02] about', hint: 'about.txt', run: function () { go('about'); } },
    { label: '[03] code', hint: 'github, live', run: function () { go('code'); } },
    { label: '[04] blog', hint: 'blog/', run: function () { go('blog'); } },
    { label: '[05] books', hint: 'books/top-100.txt', run: function () { go('books'); } },
    { label: '[06] contact', hint: 'contact.sh', run: function () { go('contact'); } },
    { label: 'GitHub', hint: 'github.com/SajjadJalise', run: function () { window.open('https://github.com/SajjadJalise', '_blank'); } },
    { label: 'LinkedIn', hint: 'linkedin.com/in/sajjad-jalise', run: function () { window.open('https://www.linkedin.com/in/sajjad-jalise', '_blank'); } },
    { label: 'Email — university', hint: 'sajjadjalise@ut.ac.ir', run: function () { location.href = 'mailto:sajjadjalise@ut.ac.ir'; } },
    { label: 'Email — Gmail', hint: 'sajjadjalise@gmail.com', run: function () { location.href = 'mailto:sajjadjalise@gmail.com'; } },
    { label: 'Terminal', hint: 'back to top', run: function () { window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); } },
    { hidden: true, label: '> neofetch', hint: 'who is this machine?', run: function () { runCmd('neofetch'); } },
    { label: '> ls projects', hint: 'list my projects in the terminal', run: function () { runCmd('ls projects'); } },
    { label: '> ls blog', hint: 'list blog posts in the terminal', run: function () { runCmd('ls blog'); } },
    { label: '> search blog', hint: 'search titles + text — type: search_blog<word>', run: function () { runCmd('search_blog<>'); } },
    { hidden: true, label: '> tree', hint: 'the whole workspace, as a tree', run: function () { runCmd('tree'); } },
    { hidden: true, label: '> fortune', hint: 'a small fortune', run: function () { runCmd('fortune'); } },
    { hidden: true, label: '> coffee', hint: 'brew one', run: function () { runCmd('coffee'); } },
    { hidden: true, label: '> matrix', hint: 'wake up…', run: function () { runCmd('matrix'); } },
    { hidden: true, label: '> theme powershell', hint: 'blue terminal', run: function () { runCmd('theme powershell'); } },
    { hidden: true, label: '> theme cmd', hint: 'black terminal', run: function () { runCmd('theme cmd'); } },
    { hidden: true, label: '> sudo hire sajjad', hint: 'permission required', run: function () { runCmd('sudo hire sajjad'); } },
    { hidden: true, label: '> read', hint: 'a random book from the shelf', run: function () { runCmd('read'); } },
    { hidden: true, label: '> quote', hint: 'a line from this site', run: function () { runCmd('quote'); } },
    { hidden: true, label: '> git status', hint: 'working tree: books everywhere', run: function () { runCmd('git status'); } },
    { hidden: true, label: '> 42', hint: 'the answer', run: function () { runCmd('42'); } },
    { hidden: true, label: '> keys', hint: 'keyboard shortcuts', run: function () { runCmd('keys'); } },
    { hidden: true, label: '> random-post', hint: 'a random blog post', run: function () { runCmd('random-post'); } },
    { hidden: true, label: '> cat currently.md', hint: 'what I am doing now', run: function () { runCmd('cat currently.md'); } }
  ];
  var filtered = items.filter(function(i){return !i.hidden;}), activeIdx = 0;
  function renderPalette() {
    paletteList.innerHTML = '';
    filtered.forEach(function (item, i) {
      var li = document.createElement('li');
      if (i === activeIdx) li.className = 'active';
      li.innerHTML = '<span></span><small></small>';
      li.querySelector('span').textContent = item.label;
      li.querySelector('small').textContent = item.hint;
      li.addEventListener('click', function () { closePalette(); item.run(); });
      paletteList.appendChild(li);
    });
  }
  function openPalette() {
    palette.hidden = false;
    paletteInput.value = ''; filtered = items.filter(function(i){return !i.hidden;}); activeIdx = 0;
    filtered = items; activeIdx = 0;
    renderPalette();
    paletteInput.focus();
  }
  function closePalette() { palette.hidden = true; }
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      palette.hidden ? openPalette() : closePalette();
    }
    if (palette.hidden) return;
    if (e.key === 'Escape') closePalette();
    if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = Math.min(filtered.length - 1, activeIdx + 1); renderPalette(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = Math.max(0, activeIdx - 1); renderPalette(); }
    if (e.key === 'Enter') { var q = paletteInput.value.trim(); if (/^search_blog\s*</i.test(q) || /^search\s+\S/i.test(q)) { closePalette(); runCmd(q); } else if (filtered[activeIdx]) { var it = filtered[activeIdx]; closePalette(); it.run(); } }
  });
  paletteInput.addEventListener('input', function () {
    var q = paletteInput.value.toLowerCase();
    filtered = items.filter(function (i) { if (i.hidden && q.length < 3) return false; return (i.label + ' ' + i.hint).toLowerCase().indexOf(q) > -1; });
    activeIdx = 0;
    renderPalette();
  });
  palette.addEventListener('click', function (e) { if (e.target === palette) closePalette(); });

  /* Boot loader — ~3 seconds, skippable, respects reduced motion */
  (function bootLoader() {
    var boot = document.getElementById('boot');
    if (!boot) return;
    if (reduced) { boot.remove(); return; }
    var linesEl = document.getElementById('bootLines');
    var barEl = document.getElementById('bootBar');
    var pctEl = document.getElementById('bootPct');
    var lines = [
      'Memory Test :  65536K OK',
      'Detecting IDE drives ... sajjadjalise.github.io',
      'Loading kernel ......... <span class="ok">OK</span>',
      'Mounting /works ........ <span class="ok">OK</span>',
      'Mounting /code ......... <span class="ok">live from GitHub</span>',
      'Starting CMD ........... <span class="blue">C:\\sajjad&gt;</span>'
    ];
    var start = performance.now(), DURATION = 3000, finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      boot.classList.add('done');
      setTimeout(function () { boot.remove(); }, 500);
    }
    boot.addEventListener('click', finish);
    document.addEventListener('keydown', function skip() {
      finish();
      document.removeEventListener('keydown', skip);
    });
    (function frame(now) {
      if (finished) return;
      var k = Math.min(1, (now - start) / DURATION);
      var shown = Math.floor(k * lines.length);
      while (linesEl.children.length < shown) {
        var p = document.createElement('p');
        p.innerHTML = lines[linesEl.children.length];
        linesEl.appendChild(p);
      }
      barEl.style.width = (k * 100) + '%';
      pctEl.textContent = Math.round(k * 100) + '%';
      if (k < 1) requestAnimationFrame(frame);
      else setTimeout(finish, 140);
    })(start);
  })();
})();


  /* Site views counter, terminal style — several counters, first that answers */
  var viewsEl = document.getElementById('viewsCount');
  if (viewsEl) {
    function showViews(n) { viewsEl.textContent = '0x' + n.toString(16).toUpperCase().padStart(4, '0'); }
    var counters = [
      function () {
        return fetch('https://countapi.mileshilliard.com/api/v1/hit/sajjadjalise-views', { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw 0; return r.json(); })
          .then(function (d) { return d.value; });
      },
      function () {
        return fetch('https://abacus.jasoncameron.dev/hit/sajjadjalise.github.io/views', { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw 0; return r.json(); })
          .then(function (d) { return d.value; });
      },
      function () {
        return fetch('https://api.visitorbadge.io/api/visitors?path=https%3A%2F%2Fsajjadjalise.github.io&label=views', { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw 0; return r.text(); })
          .then(function (t) { var m = t.match(/VIEWS:\s*(\d+)/i); if (!m) throw 0; return +m[1]; });
      }
    ];
    (function tryNext(i) {
      if (i >= counters.length) { viewsEl.textContent = '0x0000'; return; }
      counters[i]()
        .then(function (n) { if (typeof n === 'number' && n > 0) showViews(n); else tryNext(i + 1); })
        .catch(function () { tryNext(i + 1); });
    })(0);
  }

  /* Drawer: show 3 works, click to reveal next 10, repeat */
  (function () {
    var items = Array.prototype.slice.call(document.querySelectorAll('.projects .project'));
    if (items.length <= 3) return;
    var shown = 3;
    items.forEach(function (el, i) { if (i >= shown) el.classList.add('drawer-hidden'); });
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'show-more';
    function label() { btn.textContent = '+ show 10 more (' + (items.length - shown) + ' more)'; }
    label();
    btn.addEventListener('click', function () {
      shown = Math.min(items.length, shown + 10);
      items.forEach(function (el, i) {
        if (i < shown) { el.classList.remove('drawer-hidden'); el.classList.add('in'); }
      });
      if (shown >= items.length) btn.remove(); else label();
    });
    document.querySelector('.projects').appendChild(btn);
  })();



  var pacOverlay = document.getElementById('pacOverlay');
  function openPac() {
    if (!pacOverlay) return;
    pacOverlay.hidden = false;
    document.body.style.overflow = 'hidden'; document.body.classList.add('game-open');
    if (window.SajjadPac) window.SajjadPac.start();
    loadPacTop();
  }
  function closePac() {
    if (!pacOverlay) return;
    pacOverlay.hidden = true;
    if (!document.querySelector('.doom-overlay:not([hidden])')) { document.body.style.overflow = ''; document.body.classList.remove('game-open'); }
    if (window.SajjadPac) window.SajjadPac.stop();
  }
  var pacClose = document.getElementById('pacClose');
  if (pacClose) pacClose.addEventListener('click', closePac);
  if (pacOverlay) pacOverlay.addEventListener('click', function (e) { if (e.target === pacOverlay) closePac(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && pacOverlay && !pacOverlay.hidden) closePac();
  });
  var pacFinalScore = null;
  window.__pacGameOver = function (score) {
    pacFinalScore = score;
    var el = document.getElementById('pacTimer');
    if (el) el.textContent = 'score: ' + score;
    var again = document.getElementById('pacAgain');
    if (again) again.hidden = false;
    var nameEl = document.getElementById('pacName');
    if (nameEl) { nameEl.placeholder = 'game over — your name'; nameEl.focus(); }
  };
  var pacAgain = document.getElementById('pacAgain');
  if (pacAgain) pacAgain.addEventListener('click', function () {
    pacAgain.hidden = true; pacFinalScore = null;
    if (window.SajjadPac) window.SajjadPac.restart();
  });
  function loadPacTop() {
    var list = document.getElementById('pacTop');
    if (!list) return;
    fetch('https://sajjad-views.sajjadjalise.workers.dev/scores?game=pacman')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        list.innerHTML = '';
        (d.scores || []).slice(0, 3).forEach(function (s) {
          var li = document.createElement('li');
          li.textContent = s.name + ' — ' + s.score;
          list.appendChild(li);
        });
        if (!list.children.length) list.innerHTML = '<li>no records yet — be the first</li>';
      })
      .catch(function () { list.innerHTML = '<li>records unavailable right now</li>'; });
  }
  var pacForm = document.getElementById('pacScoreForm');
  if (pacForm) pacForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('pacName').value.trim();
    if (!name || pacFinalScore == null) return;
    fetch('https://sajjad-views.sajjadjalise.workers.dev/scores?game=pacman', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, score: pacFinalScore })
    }).then(loadPacTop).catch(loadPacTop);
  });


  var marioOverlay = document.getElementById('marioOverlay');
  function openMario() {
    if (!marioOverlay) return;
    marioOverlay.hidden = false;
    document.body.style.overflow = 'hidden'; document.body.classList.add('game-open');
    if (window.SajjadMario) window.SajjadMario.start();
    loadMarioTop();
  }
  function closeMario() {
    if (!marioOverlay) return;
    marioOverlay.hidden = true;
    if (!document.querySelector('.doom-overlay:not([hidden])')) { document.body.style.overflow = ''; document.body.classList.remove('game-open'); }
    if (window.SajjadMario) window.SajjadMario.stop();
  }
  var marioClose = document.getElementById('marioClose');
  if (marioClose) marioClose.addEventListener('click', closeMario);
  if (marioOverlay) marioOverlay.addEventListener('click', function (e) { if (e.target === marioOverlay) closeMario(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && marioOverlay && !marioOverlay.hidden) closeMario();
  });
  var marioFinalScore = null;
  window.__marioGameOver = function (score) {
    marioFinalScore = score;
    var el = document.getElementById('marioTimer');
    if (el) el.textContent = 'score: ' + score;
    var again = document.getElementById('marioAgain');
    if (again) again.hidden = false;
    var nameEl = document.getElementById('marioName');
    if (nameEl) { nameEl.placeholder = 'game over — your name'; nameEl.focus(); }
  };
  var marioAgain = document.getElementById('marioAgain');
  if (marioAgain) marioAgain.addEventListener('click', function () {
    marioAgain.hidden = true; marioFinalScore = null;
    if (window.SajjadMario) window.SajjadMario.restart();
  });
  function loadMarioTop() {
    var list = document.getElementById('marioTop');
    if (!list) return;
    fetch('https://sajjad-views.sajjadjalise.workers.dev/scores?game=mario')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        list.innerHTML = '';
        (d.scores || []).slice(0, 3).forEach(function (s) {
          var li = document.createElement('li');
          li.textContent = s.name + ' — ' + s.score;
          list.appendChild(li);
        });
        if (!list.children.length) list.innerHTML = '<li>no records yet — be the first</li>';
      })
      .catch(function () { list.innerHTML = '<li>records unavailable right now</li>'; });
  }
  var marioForm = document.getElementById('marioScoreForm');
  if (marioForm) marioForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('marioName').value.trim();
    if (!name || marioFinalScore == null) return;
    fetch('https://sajjad-views.sajjadjalise.workers.dev/scores?game=mario', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, score: marioFinalScore })
    }).then(loadMarioTop).catch(loadMarioTop);
  });

  /* DOOM top records */
  (function () {
    var API = 'https://sajjad-views.sajjadjalise.workers.dev/scores';
    var list = document.getElementById('doomTop');
    var form = document.getElementById('doomScoreForm');
    if (!list || !form) return;
    function render(scores) {
      list.innerHTML = scores && scores.length
        ? scores.map(function (r) { var li = document.createElement('li'); li.textContent = r.name + ' — ' + r.score + 's'; return li.outerHTML; }).join('')
        : '<li>no records yet — be the first</li>';
    }
    function load() {
      fetch(API, { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (d) { render(d.scores); })
        .catch(function () { list.innerHTML = '<li>records unavailable</li>'; });
    }
    load();
    var startedAt = null, timerEl = document.getElementById('doomTimer');
    window.__doomScoreStart = function () {
      startedAt = Date.now(); window.__doomFinalScore = null;
      setInterval(function () {
        if (startedAt && timerEl) timerEl.textContent = 'score: ' + Math.floor((Date.now() - startedAt) / 1000) + 's';
      }, 500);
    };
    window.__doomGameOver = function (kills) {
      var secs = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;
      window.__doomFinalScore = kills * 100;
      if (timerEl) timerEl.textContent = 'score: ' + window.__doomFinalScore;
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      var cont = document.getElementById('doomContinue'); if (cont) cont.hidden = false;
      var nameEl = document.getElementById('doomName');
      if (nameEl) { nameEl.placeholder = 'you died — your name'; nameEl.focus(); }
    };
    var noBtn = document.getElementById('doomNo');
    if (noBtn) noBtn.addEventListener('click', function () { closeDoom(); });
    var againBtn = document.getElementById('doomAgain');
    if (againBtn) againBtn.addEventListener('click', function () {
      var cont2 = document.getElementById('doomContinue'); if (cont2) cont2.hidden = true;
      if (window.SajjadDoom) window.SajjadDoom.restart();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('doomName').value.trim();
      var score = (window.__doomFinalScore != null) ? window.__doomFinalScore : (startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0);
      if (!name) { document.getElementById('doomName').focus(); return; }
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, score: score }) })
        .then(function (r) { return r.json(); }).then(function (d) { render(d.scores); form.reset(); startedAt = Date.now(); })
        .catch(function () {});
    });
  })();

/* contact background: same live code wave as hero */
(function () {
  var canvas = document.getElementById('contactRain');
  if (!canvas) return;
  var ctx = canvas.getContext('2d'), running=false, raf=null, t=0;
  var chars='01<>/{}[]();:=+*#$@abcdef';
  function resize(){canvas.width=canvas.offsetWidth||1200;canvas.height=canvas.offsetHeight||600;}
  function draw(){
    t+=0.018; ctx.clearRect(0,0,canvas.width,canvas.height); ctx.font='13px monospace';
    var cols=Math.ceil(canvas.width/22), rows=Math.ceil(canvas.height/24);
    for(var col=0;col<cols;col++)for(var row=0;row<rows;row++){
      var wave=Math.sin(col*0.32+t)+Math.cos(row*0.55-t*0.8);
      if(wave>0.85){ctx.fillStyle=wave>1.55?'rgba(88,166,255,.75)':'rgba(127,179,213,.34)';
        ctx.fillText(chars[(col*7+row*13)%chars.length],col*22,row*24);}
    }
    if(running)raf=requestAnimationFrame(draw);
  }
  resize();window.addEventListener('resize',resize);
  new IntersectionObserver(function(es){es.forEach(function(e){
    if(e.isIntersecting&&!running){running=true;resize();draw();}
    else if(!e.isIntersecting&&running){running=false;cancelAnimationFrame(raf);}
  });}).observe(canvas);
})();
