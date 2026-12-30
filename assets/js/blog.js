'use strict';
/* Hidden blog editor.
   Type "blog" in the terminal: a password unlocks an expanded writing
   space. The password is a local lock on this device only (this is a
   static site — there is no server to check it against). Publishing
   commits the post to assets/data/posts.json through the GitHub API
   with Sajjad's own token, kept only in this browser if he asks. */
(function () {
  var listEl = document.getElementById('blogList');
  var overlay = document.getElementById('blogOverlay');
  if (!overlay) return;
  var REPO = 'SajjadJalise/SajjadJalise.github.io';
  var POSTS_PATH = 'assets/data/posts.json';
  var unlocked = false;
  /* Sajjad's blog password, stored only as its SHA-256 hash. It opens the
     editor UI; publishing still needs his GitHub token. */
  var PRESET_HASH = 'e3c1939915d0f4dbfa0c085d9fae5b05833ab432f9e97bc856d93e1a6e9b0647';
  var attachments = []; /* {name, file, url, isImage} — uploaded on publish */
  var currentPosts = [];
  var editingSlug = null; /* null = new post, otherwise editing that post */
  var WORKER_URL = ''; /* automatic publish endpoint, filled after deploy */
  var sessionPassword = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function md(text) {
    var lines = esc(text).split(/\n/), html = '', inList = false;
    function inline(s) {
      return s
        .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;(\d+)%\s*(left|center|right)?&quot;)?\)/g, function (m, alt, src, w, al) {
            return '<img class="post-img align-' + (al || 'center') + '" src="' + src + '" alt="' + alt + '" loading="lazy"' +
              (w ? ' style="width:' + w + '%"' : '') + '>';
          })
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+|assets\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    }
    lines.forEach(function (line) {
      var t = line.trim();
      if (/^- /.test(t)) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += '<li>' + inline(t.slice(2)) + '</li>';
        return;
      }
      if (inList) { html += '</ul>'; inList = false; }
      if (!t) return;
      if (/^---+$/.test(t)) html += '<hr>';
      else if (/^&gt; /.test(t)) html += '<blockquote>' + inline(t.slice(5)) + '</blockquote>';
      else if (/^## /.test(t)) html += '<h4>' + inline(t.slice(3)) + '</h4>';
      else if (/^# /.test(t)) html += '<h3>' + inline(t.slice(2)) + '</h3>';
      else html += '<p>' + inline(t) + '</p>';
    });
    if (inList) html += '</ul>';
    return html;
  }

  /* ---------- public blog section ---------- */

  function translateChunk(text) {
    return fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fa&dt=t&q=' + encodeURIComponent(text))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        return (d[0] || []).map(function (seg) { return seg[0]; }).join('') || text;
      })
      .catch(function () {
        return fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=en|fa')
          .then(function (r) { return r.json(); })
          .then(function (d) { return (d.responseData && d.responseData.translatedText) || text; });
      });
  }
  function translatePost(btn) {
    var body = btn.parentElement.querySelector('.post-body');
    if (!body) return;
    if (body.dataset.translated) {
      body.innerHTML = body.dataset.original;
      body.removeAttribute('dir'); body.style.textAlign = '';
      delete body.dataset.translated;
      var note0 = btn.parentElement.querySelector('.translate-note'); if (note0) note0.hidden = true;
      btn.textContent = '[Fa]';
      return;
    }
    var post = currentPosts[+btn.dataset.i];
    if (post && post.bodyFa) {
      if (!body.dataset.original) body.dataset.original = body.innerHTML;
      body.innerHTML = md(post.bodyFa);
      body.dataset.translated = '1';
      body.setAttribute('dir', 'rtl'); body.style.textAlign = 'right';
      var noteFa = btn.parentElement.querySelector('.translate-note'); if (noteFa) noteFa.hidden = false;
      btn.textContent = '[En]';
      return;
    }
    btn.disabled = true; btn.textContent = '[…]';
    if (!body.dataset.original) body.dataset.original = body.innerHTML;
    var nodes = Array.prototype.slice.call(body.querySelectorAll('p,h3,li,blockquote'));
    var chain = Promise.resolve();
    nodes.forEach(function (node) {
      var text = node.textContent.trim();
      if (!text || text.length < 2) return;
      chain = chain.then(function () {
        /* split long paragraphs into <450 char chunks */
        var chunks = [], rest = text;
        while (rest.length > 450) {
          var cut = rest.lastIndexOf('. ', 450);
          if (cut < 100) cut = 450;
          chunks.push(rest.slice(0, cut + 1)); rest = rest.slice(cut + 1).trim();
        }
        chunks.push(rest);
        var out = [];
        var c2 = Promise.resolve();
        chunks.forEach(function (ch) {
          c2 = c2.then(function () { return translateChunk(ch).then(function (t) { out.push(t); }); });
        });
        return c2.then(function () { node.textContent = out.join(' '); });
      });
    });
    chain.then(function () {
      body.dataset.translated = '1';
      body.setAttribute('dir', 'rtl'); body.style.textAlign = 'right';
      var note = btn.parentElement.querySelector('.translate-note'); if (note) note.hidden = false;
      btn.disabled = false; btn.textContent = '[En]';
    }).catch(function () {
      btn.disabled = false; btn.textContent = '[!Fa]';
    });
  }

  var currentPosts = [];
  function renderPosts(posts) {
    currentPosts = posts || [];
    posts = (posts || []).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    if (!listEl) return;
    if (!posts || !posts.length) {
      listEl.innerHTML = '<p class="blog-empty"><span class="c-dim">total 0</span> — no posts yet. ' +
        'The first one is being written somewhere behind a password.</p>';
      return;
    }
    listEl.innerHTML = posts.map(function (p, i) {
      var date = (p.date || '').slice(0, 10);
      var tags = (p.tags || []).map(function (t) { return '#' + esc(t); }).join(' ');
      return '<details class="post' + (i >= 3 ? ' drawer-hidden' : '') + '"' + (i === 0 ? ' open' : '') + '>' +
        '<summary><span class="post-date">' + esc(date) + '</span>' +
        '<span class="post-title">' + esc(p.title) + '</span>' +
        '<span class="post-tags">' + tags + '</span>' +
        '<button type="button" class="translate-btn" data-i="' + i + '" title="ترجمه به فارسی">[Fa]</button></summary>' +
        '<div class="post-body">' + md(p.body || '') + '</div>' +
        '<p class="translate-note" hidden>ترجمه به‌صورت خودکار برگردان فارسی شده</p></details>';
    }).join('');
    listEl.querySelectorAll('.translate-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); translatePost(btn); });
    });
    if (posts.length > 3) {
      var shownPosts = 3;
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'show-more';
      var labelBtn = function () { btn.textContent = '+ show 10 more (' + (posts.length - shownPosts) + ' more)'; };
      labelBtn();
      btn.addEventListener('click', function () {
        shownPosts = Math.min(posts.length, shownPosts + 10);
        listEl.querySelectorAll('.post').forEach(function (el, i) {
          if (i < shownPosts) el.classList.remove('drawer-hidden');
        });
        if (shownPosts >= posts.length) btn.remove(); else labelBtn();
      });
      listEl.appendChild(btn);
    }
  }
  function loadPosts() {
    fetch(POSTS_PATH, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (posts) {
        currentPosts = posts || [];
        renderPosts(currentPosts);
        renderEditorList();
      })
      .catch(function () { currentPosts = []; renderPosts([]); renderEditorList(); });
  }
  function renderEditorList() {
    var box = $('blogPostList');
    if (!box) return;
    box.innerHTML = '';
    if (!currentPosts.length) {
      box.innerHTML = '<p class="blog-note dim">no posts yet — press “new post” and write the first one.</p>';
      return;
    }
    currentPosts.forEach(function (p) {
      var row = document.createElement('div');
      row.className = 'blog-post-row' + (p.slug === editingSlug ? ' active' : '');
      var label = document.createElement('span');
      label.textContent = (p.date || '').slice(0, 10) + ' · ' + p.title;
      row.appendChild(label);
      var edit = document.createElement('button');
      edit.type = 'button'; edit.textContent = 'edit';
      edit.addEventListener('click', function () { editPost(p); });
      row.appendChild(edit);
      box.appendChild(row);
    });
  }
  function setEditing(slugValue, title) {
    editingSlug = slugValue;
    var bar = $('blogEditing');
    if (slugValue) {
      bar.hidden = false;
      bar.textContent = 'editing: ' + title + ' — publish will replace this post.';
    } else bar.hidden = true;
    renderEditorList();
  }
  function editPost(p) {
    attachments.forEach(function (att) { URL.revokeObjectURL(att.url); });
    attachments = []; renderAttachments();
    $('blogTitle').value = p.title || '';
    $('blogTags').value = (p.tags || []).join(', ');
    $('blogBody').value = p.body || '';
    setEditing(p.slug, p.title);
    saveDraft();
    setStatus('loaded “' + p.title + '” into the editor. Change it, then publish.');
    $('blogTitle').focus();
  }
  function newPost() {
    attachments.forEach(function (att) { URL.revokeObjectURL(att.url); });
    attachments = []; renderAttachments();
    $('blogTitle').value = ''; $('blogTags').value = ''; $('blogBody').value = '';
    setEditing(null);
    try { localStorage.removeItem('sj-blog-draft'); } catch (e) {}
    saveDraft();
    setStatus('new post — blank page, sajjad.');
    $('blogTitle').focus();
  }
  loadPosts();

  /* ---------- password lock (local to this device) ---------- */
  function hash(text) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
        .then(function (buf) {
          return Array.prototype.map.call(new Uint8Array(buf), function (b) {
            return ('0' + b.toString(16)).slice(-2);
          }).join('');
        });
    }
    var h = 5381;
    for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
    return Promise.resolve('fallback-' + h);
  }
  function storedHash() {
    if (PRESET_HASH) return PRESET_HASH;
    try { return localStorage.getItem('sj-blog-lock'); } catch (e) { return null; }
  }

  function showLock() {
    $('blogLock').hidden = false;
    $('blogEditor').hidden = true;
    var first = !storedHash();
    $('blogLockTitle').textContent = first ? 'set your blog password' : 'blog is locked';
    $('blogLockNote').textContent = first
      ? 'First time here: choose a password for the editor on this device. It is stored only as a hash in this browser.'
      : 'Enter your password to open the writing space.';
    $('blogPass2Row').hidden = !first;
    $('blogPass').value = ''; $('blogPass2').value = '';
    $('blogLockMsg').textContent = '';
    setTimeout(function () { $('blogPass').focus(); }, 60);
  }
  function showEditor() {
    $('blogLock').hidden = true;
    $('blogEditor').hidden = false;
    renderEditorList();
    loadPosts();
    restoreDraft();
    setTimeout(function () { $('blogTitle').focus(); }, 60);
  }
  function tryUnlock() {
    var pass = $('blogPass').value;
    if (!pass) { $('blogLockMsg').textContent = 'password is empty.'; return; }
    var existing = storedHash();
    if (!existing) {
      if (pass.length < 4) { $('blogLockMsg').textContent = 'use at least 4 characters.'; return; }
      if (pass !== $('blogPass2').value) { $('blogLockMsg').textContent = 'the two passwords do not match.'; return; }
      hash(pass).then(function (h) {
        try { localStorage.setItem('sj-blog-lock', h); } catch (e) {}
        unlocked = true; showEditor();
        setStatus('password set on this device. welcome back, sajjad.');
      });
      return;
    }
    hash(pass).then(function (h) {
      if (h === existing) { unlocked = true; sessionPassword = pass; showEditor(); setStatus('unlocked. write something worth reading.'); }
      else { $('blogLockMsg').textContent = 'wrong password.'; $('blogPass').select(); }
    });
  }

  /* ---------- editor ---------- */
  function setStatus(msg) { $('blogStatus').textContent = msg; }
  function draft() {
    return {
      title: $('blogTitle').value.trim(),
      tags: $('blogTags').value.split(',').map(function (t) { return t.trim(); }).filter(Boolean),
      body: $('blogBody').value.trim()
    };
  }
  function saveDraft() {
    try { localStorage.setItem('sj-blog-draft', JSON.stringify(draft())); } catch (e) {}
    var words = $('blogBody').value.trim().split(/\s+/).filter(Boolean).length;
    $('blogWords').textContent = words + ' words · draft saved on this device';
  }
  function restoreDraft() {
    try {
      var d = JSON.parse(localStorage.getItem('sj-blog-draft') || 'null');
      if (d) {
        $('blogTitle').value = d.title || '';
        $('blogTags').value = (d.tags || []).join(', ');
        $('blogBody').value = d.body || '';
      }
      var token = localStorage.getItem('sj-blog-token');
      if (token) { $('blogToken').value = token; $('blogRemember').checked = true; }
    } catch (e) {}
    saveDraft();
  }
  ['blogTitle', 'blogTags', 'blogBody'].forEach(function (id) {
    $(id).addEventListener('input', saveDraft);
  });
  $('blogPreviewBtn').addEventListener('click', function () {
    var d = draft();
    var box = $('blogPreview');
    box.hidden = !box.hidden;
    if (!box.hidden) {
      box.innerHTML = '<h3>' + esc(d.title || '(untitled)') + '</h3>' + md(d.body || '');
    }
  });
  $('blogCopyBtn').addEventListener('click', function () {
    var post = makePost();
    if (!post) return;
    var text = JSON.stringify(post, null, 2);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () {
        setStatus('post JSON copied — send it to Jal or commit it into assets/data/posts.json.' +
          (attachments.length ? ' Note: ' + attachments.length + ' attachment file(s) are not inside the JSON; send those files too.' : ''));
      });
    } else setStatus('clipboard unavailable in this browser.');
  });
  $('blogDownloadBtn').addEventListener('click', function () {
    var d = draft();
    if (!d.title || !d.body) { setStatus('title and body are both needed.'); return; }
    var blob = new Blob(['# ' + d.title + '\n\n' + d.body + '\n'], { type: 'text/markdown' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = slug(d.title) + '.md';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    setStatus('markdown file downloaded.');
  });
  function slug(title) {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'post';
  }
  function makePost() {
    var d = draft();
    if (!d.title || !d.body) { setStatus('title and body are both needed before publishing.'); return null; }
    var existing = editingSlug
      ? currentPosts.filter(function (p) { return p.slug === editingSlug; })[0]
      : null;
    return {
      title: d.title,
      slug: editingSlug || slug(d.title),
      date: existing ? existing.date : new Date().toISOString(),
      tags: d.tags,
      body: d.body
    };
  }

  /* Offline translation in the editor: NLLB-200 (Meta, distilled 600M,
     quantized) via Transformers.js. First publish downloads the model
     (~900 MB) into the browser cache; after that it runs fully offline.
     The Persian result is saved as bodyFa inside posts.json, so visitors
     never download anything. */
  var translatorPromise = null;
  function getTranslator() {
    if (!translatorPromise) {
      translatorPromise = import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2')
        .then(function (tf) {
          return tf.pipeline('translation', 'Xenova/nllb-200-distilled-600M', {
            dtype: 'q8',
            progress_callback: function (p) {
              if (p && p.status === 'progress' && p.file) {
                setStatus('downloading offline translator… ' + Math.round(p.progress || 0) + '% (' + p.file + ')');
              }
            }
          });
        });
    }
    return translatorPromise;
  }
  function translateOffline(body) {
    return getTranslator().then(function (translator) {
      var lines = body.split('\n');
      var out = [];
      var chain = Promise.resolve();
      lines.forEach(function (line, idx) {
        chain = chain.then(function () {
          var t = line.trim();
          if (!t || t.indexOf('![') === 0 || t === 'S.J' || !/[A-Za-z]{3}/.test(t)) {
            out[idx] = line; return;
          }
          var prefix = '';
          var m = line.match(/^(#{1,3}\s+|>\s+|[-*]\s+)/);
          var text = line;
          if (m) { prefix = m[1]; text = line.slice(prefix.length); }
          text = text.replace(/\*\*/g, '').replace(/\*/g, '');
          setStatus('translating to Persian offline… line ' + (idx + 1) + '/' + lines.length);
          return translator(text, { src_lang: 'eng_Latn', tgt_lang: 'pes_Arab' })
            .then(function (res) { out[idx] = prefix + res[0].translation_text; });
        });
      });
      return chain.then(function () { return out.join('\n'); });
    });
  }

  function b64encodeUtf8(s) {
    var bytes = new TextEncoder().encode(s), bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  function b64decodeUtf8(s) {
    var bin = atob(s.replace(/\n/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  /* ---------- attachments: images + files ---------- */
  function safeName(name) {
    var parts = name.split('.');
    var ext = parts.length > 1 ? '.' + parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    var base = parts.join('.').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'file';
    return base + ext;
  }
  function renderAttachments() {
    var box = $('blogFiles');
    box.innerHTML = '';
    attachments.forEach(function (att, i) {
      var row = document.createElement('div');
      row.className = 'blog-file';
      if (att.isImage) {
        var img = document.createElement('img');
        img.src = att.url; img.alt = '';
        row.appendChild(img);
      }
      var label = document.createElement('span');
      label.textContent = att.name + ' · ' + Math.max(1, Math.round(att.file.size / 1024)) + ' KB';
      row.appendChild(label);
      var insert = document.createElement('button');
      insert.type = 'button'; insert.textContent = 'insert here';
      insert.addEventListener('click', function () { insertAttachment(att); });
      row.appendChild(insert);
      if (att.isImage) {
        att.width = att.width || 100; att.align = att.align || 'center';
        [25, 50, 75, 100].forEach(function (w) {
          var b = document.createElement('button');
          b.type = 'button'; b.textContent = w + '%';
          if (att.width === w) b.className = 'on';
          b.addEventListener('click', function () { att.width = w; restyleAttachment(att); renderAttachments(); });
          row.appendChild(b);
        });
        [['left', '◧'], ['center', '▣'], ['right', '◨']].forEach(function (pair) {
          var b = document.createElement('button');
          b.type = 'button'; b.textContent = pair[1]; b.title = 'align ' + pair[0];
          if (att.align === pair[0]) b.className = 'on';
          b.addEventListener('click', function () { att.align = pair[0]; restyleAttachment(att); renderAttachments(); });
          row.appendChild(b);
        });
      }
      var remove = document.createElement('button');
      remove.type = 'button'; remove.textContent = 'remove';
      remove.addEventListener('click', function () {
        URL.revokeObjectURL(att.url);
        attachments.splice(i, 1);
        renderAttachments();
      });
      row.appendChild(remove);
      box.appendChild(row);
    });
  }
  function attachmentPath(att) {
    return 'blogs/uploads/' + (editingSlug || slug($('blogTitle').value.trim() || 'post')) + '/' + att.name;
  }
  function insertAttachment(att) {
    var ta = $('blogBody');
    var mdText = att.isImage
      ? '\n![' + att.name.replace(/\.[^.]+$/, '') + '](' + attachmentPath(att) + ' "' + (att.width || 100) + '% ' + (att.align || 'center') + '")\n'
      : '\n[' + att.name + '](' + attachmentPath(att) + ')\n';
    var start = ta.selectionStart || ta.value.length;
    ta.value = ta.value.slice(0, start) + mdText + ta.value.slice(ta.selectionEnd || start);
    ta.focus();
    saveDraft();
  }
  function restyleAttachment(att) {
    var ta = $('blogBody');
    var path = attachmentPath(att).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var re = new RegExp('(\\!\\[[^\\]]*\\]\\()' + path + '(?:\\s+"\\d+%\\s*(?:left|center|right)?")?(\\))', 'g');
    ta.value = ta.value.replace(re, '$1' + attachmentPath(att) + ' "' + (att.width || 100) + '% ' + (att.align || 'center') + '"$2');
    saveDraft();
    setStatus(att.name + ': ' + (att.width || 100) + '% wide, aligned ' + (att.align || 'center') + '.');
  }
  function addFiles(fileList) {
    Array.prototype.forEach.call(fileList, function (file) {
      if (file.size > 10 * 1024 * 1024) {
        setStatus(file.name + ' is over 10 MB — GitHub publishing will likely refuse it. Compress it first.');
        return;
      }
      var att = {
        name: safeName(file.name),
        file: file,
        url: URL.createObjectURL(file),
        isImage: /^image\//.test(file.type)
      };
      attachments.push(att);
      insertAttachment(att);
    });
    renderAttachments();
    if (attachments.length) {
      setStatus(attachments.length + ' attachment(s) ready — they upload to the repository when you publish.');
    }
  }
  $('blogFileInput').addEventListener('change', function (e) {
    addFiles(e.target.files);
    e.target.value = '';
  });
  var bodyEl = $('blogBody');
  bodyEl.addEventListener('dragover', function (e) { e.preventDefault(); bodyEl.classList.add('drag'); });
  bodyEl.addEventListener('dragleave', function () { bodyEl.classList.remove('drag'); });
  bodyEl.addEventListener('drop', function (e) {
    e.preventDefault(); bodyEl.classList.remove('drag');
    if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });
  bodyEl.addEventListener('paste', function (e) {
    var files = e.clipboardData && e.clipboardData.files;
    if (files && files.length) { e.preventDefault(); addFiles(files); }
  });
  function uploadAttachment(att, headers) {
    return att.file.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), bin = '';
      for (var i = 0; i < bytes.length; i += 32768) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
      }
      var path = attachmentPath(att);
      var api = 'https://api.github.com/repos/' + REPO + '/contents/' + path;
      return fetch(api + '?ref=main', { headers: headers })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (existing) {
          var payload = {
            message: 'Blog upload: ' + att.name,
            content: btoa(bin),
            branch: 'main'
          };
          if (existing && existing.sha) payload.sha = existing.sha;
          return fetch(api, {
            method: 'PUT',
            headers: Object.assign({ 'Content-Type': 'application/json' }, headers),
            body: JSON.stringify(payload)
          });
        })
        .then(function (r) {
          if (!r.ok) throw new Error('uploading ' + att.name + ' failed (GitHub ' + r.status + ').');
        });
    });
  }

  /* ---------- formatting toolbar ---------- */
  function wrapSelection(before, after, placeholder) {
    var ta = $('blogBody');
    var start = ta.selectionStart || 0, end = ta.selectionEnd || start;
    var sel = ta.value.slice(start, end) || placeholder;
    ta.value = ta.value.slice(0, start) + before + sel + after + ta.value.slice(end);
    ta.focus();
    ta.selectionStart = start + before.length;
    ta.selectionEnd = start + before.length + sel.length;
    saveDraft();
  }
  function prefixLines(prefix) {
    var ta = $('blogBody');
    var start = ta.selectionStart || 0, end = ta.selectionEnd || start;
    var lineStart = ta.value.lastIndexOf('\n', start - 1) + 1;
    var block = ta.value.slice(lineStart, end) || 'text';
    var done = block.split('\n').map(function (l) { return prefix + l; }).join('\n');
    ta.value = ta.value.slice(0, lineStart) + done + ta.value.slice(end);
    ta.focus(); saveDraft();
  }
  Array.prototype.forEach.call(document.querySelectorAll('.blog-toolbar button'), function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-fmt');
      if (f === 'bold') wrapSelection('**', '**', 'bold text');
      else if (f === 'italic') wrapSelection('*', '*', 'italic text');
      else if (f === 'h2') prefixLines('## ');
      else if (f === 'quote') prefixLines('> ');
      else if (f === 'list') prefixLines('- ');
      else if (f === 'link') wrapSelection('[', '](https://)', 'link text');
      else if (f === 'code') wrapSelection('`', '`', 'code');
      else if (f === 'divider') wrapSelection('\n\n---\n\n', '', '');
    });
  });
  /* italic + quote + divider in renderer */
  function fileToB64(file) {
    return file.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), bin = '';
      for (var i = 0; i < bytes.length; i += 32768) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
      }
      return btoa(bin);
    });
  }
  function publishViaWorker(post) {
    setStatus('sending…');
    return Promise.all(attachments.map(function (att) {
      return fileToB64(att.file).then(function (b64) {
        return { path: attachmentPath(att), name: att.name, content: b64 };
      });
    })).then(function (files) {
      return fetch(WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: sessionPassword, post: post, files: files })
      });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || ('send failed (' + r.status + ')'));
        return j.posts || [post];
      });
    }).then(function (posts) {
      currentPosts = posts;
      renderPosts(posts);
      attachments.forEach(function (att) { URL.revokeObjectURL(att.url); });
      attachments = []; renderAttachments();
      setEditing(post.slug, post.title);
      saveDraft();
      setStatus('sent. It is on the site now (GitHub Pages may take up to a minute to show it). Press “new post” for the next one.');
    }).catch(function (err) {
      setStatus((err.message || 'sending failed') + ' — draft is still saved on this device.');
    });
  }
  $('blogPublishBtn').addEventListener('click', function () {
    var post = makePost();
    if (!post) return;
    if (WORKER_URL && sessionPassword) { publishViaWorker(post); return; }
    var token = $('blogToken').value.trim();
    if (!token) {
      setStatus('automatic sending is being set up — for now use Copy post and send it to Jal, or add a token under “advanced”.');
      $('blogToken').focus();
      return;
    }
    try {
      if ($('blogRemember').checked) localStorage.setItem('sj-blog-token', token);
      else localStorage.removeItem('sj-blog-token');
    } catch (e) {}
    var headers = {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json'
    };
    var api = 'https://api.github.com/repos/' + REPO + '/contents/' + POSTS_PATH;
    setStatus(attachments.length ? 'uploading ' + attachments.length + ' attachment(s), then publishing…' : 'publishing…');
    var chain = translateOffline(post.body)
      .then(function (fa) { post.bodyFa = fa; setStatus('Persian translation ready — publishing…'); })
      .catch(function () { setStatus('offline translation failed — publishing English only.'); });
    attachments.forEach(function (att) {
      chain = chain.then(function () { return uploadAttachment(att, headers); });
    });
    chain.then(function () { return fetch(api + '?ref=main', { headers: headers }); })
      .then(function (r) {
        if (r.status === 404) return { sha: null, posts: [] };
        if (!r.ok) throw new Error('GitHub said ' + r.status + ' while reading posts.json — check the token and its repository access.');
        return r.json().then(function (j) {
          return { sha: j.sha, posts: JSON.parse(b64decodeUtf8(j.content) || '[]') };
        });
      })
      .then(function (cur) {
        var posts = [post].concat(cur.posts.filter(function (p) { return p.slug !== post.slug; }));
        var payload = {
          message: 'Blog: ' + post.title,
          content: b64encodeUtf8(JSON.stringify(posts, null, 2) + '\n'),
          branch: 'main'
        };
        if (cur.sha) payload.sha = cur.sha;
        return fetch(api, {
          method: 'PUT',
          headers: Object.assign({ 'Content-Type': 'application/json' }, headers),
          body: JSON.stringify(payload)
        }).then(function (r) {
          if (!r.ok) {
            return r.json().catch(function () { return {}; }).then(function (j) {
              throw new Error('GitHub said ' + r.status + (j.message ? ': ' + j.message : '') +
                ' — the token needs Contents: read and write on this repository.');
            });
          }
          return posts;
        });
      })
      .then(function (posts) {
        var mdText = '---\ntitle: ' + post.title + '\ndate: ' + post.date +
          '\ntags: [' + (post.tags || []).join(', ') + ']\n---\n\n# ' + post.title + '\n\n' + post.body + '\n';
        var mdApi = 'https://api.github.com/repos/' + REPO + '/contents/blogs/' + post.slug + '.md';
        return fetch(mdApi + '?ref=main', { headers: headers })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (existing) {
            var payload = { message: 'Blog text: ' + post.title, content: b64encodeUtf8(mdText), branch: 'main' };
            if (existing && existing.sha) payload.sha = existing.sha;
            return fetch(mdApi, { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(payload) });
          })
          .then(function () { return posts; });
      })
      .then(function (posts) {
        currentPosts = posts;
        renderPosts(posts);
        attachments.forEach(function (att) { URL.revokeObjectURL(att.url); });
        attachments = []; renderAttachments();
        setEditing(post.slug, post.title);
        saveDraft();
        setStatus('published. GitHub Pages usually shows it within a minute — it is already in the blog section and in your post list above. Press “new post” for the next one.');
      })
      .catch(function (err) { setStatus(err.message || 'publishing failed — draft is still saved on this device.'); });
  });
  $('blogNewBtn').addEventListener('click', newPost);
  $('blogLockBtn').addEventListener('click', function () { unlocked = false; showLock(); });
  $('blogUnlockBtn').addEventListener('click', tryUnlock);
  [$('blogPass'), $('blogPass2')].forEach(function (el) {
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter') tryUnlock(); });
  });

  function open() {
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    if (unlocked) showEditor(); else showLock();
  }
  function close() {
    overlay.hidden = true;
    document.body.style.overflow = '';
  }
  $('blogClose').addEventListener('click', close);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !overlay.hidden) close();
  });

  window.SajjadBlog = { open: open, close: close, reload: loadPosts };
})();
