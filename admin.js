(function () {
  var REPO = 'EdOsik777-dev/solyanikovdev', BRANCH = 'main', DATA = 'data/work.json', IMGDIR = 'images/work/';
  var API = 'https://api.github.com/repos/' + REPO + '/contents/';
  var token = '', sha = '', data = null, pending = {}; // pending: path -> {blob, url}
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, props, kids) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) { if (k === 'class') e.className = props[k]; else if (k === 'text') e.textContent = props[k]; else e[k] = props[k]; });
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function msg(t, cls) { var m = $('msg'); m.textContent = t; m.className = cls || ''; }
  function getTok() { try { return sessionStorage.getItem('adm_tok') || localStorage.getItem('adm_tok') || ''; } catch (e) { return ''; } }
  function setTok(v, keep) { try { sessionStorage.removeItem('adm_tok'); localStorage.removeItem('adm_tok'); if (v) (keep ? localStorage : sessionStorage).setItem('adm_tok', v); } catch (e) {} }

  function gh(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opts.headers || {});
    return fetch(API + path + (opts.method ? '' : '?ref=' + BRANCH + '&t=' + Date.now()), opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j; });
    });
  }
  function b64utf8(s) { var b = new TextEncoder().encode(s), bin = ''; for (var i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(bin); }
  function fromB64utf8(s) { var bin = atob(s.replace(/\s/g, '')), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new TextDecoder().decode(b); }
  function blobB64(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(blob); }); }

  function load() {
    msg('Loading…');
    return gh(DATA).then(function (f) {
      sha = f.sha; data = JSON.parse(fromB64utf8(f.content));
      if (!data.cases) data.cases = [];
      pending = {}; show('editor'); render(); msg('Loaded.', 'ok');
    }).catch(function (e) {
      if (e.status === 401 || e.status === 403 || e.status === 404) { msg('Token has no access to the repo: ' + e.message, 'err'); setTok(''); show('login'); }
      else msg('Could not load: ' + e.message, 'err');
    });
  }
  function show(which) {
    $('login').hidden = which !== 'login'; $('editor').hidden = which !== 'editor';
    $('status').hidden = which !== 'editor'; $('logout').hidden = which !== 'editor';
  }

  // ---- image handling ----
  function toWebp(file, maxW) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, s = Math.min(1, maxW / w);
        var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('Could not convert the image')); }, 'image/webp', 0.9);
      };
      im.onerror = function () { rej(new Error('Not an image')); }; im.src = url;
    });
  }
  function slug(s) { return (s || 'img').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'img'; }
  function pickImage(obj, key, thumbEl) {
    var inp = el('input', { type: 'file', accept: 'image/*' });
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      msg('Converting image…');
      toWebp(f, 1900).then(function (blob) {
        var path = IMGDIR + slug(f.name) + '-' + Date.now().toString(36) + '.webp';
        var url = URL.createObjectURL(blob); pending[path] = { blob: blob, url: url };
        obj[key] = '/' + path; thumbEl.style.backgroundImage = cssUrl(url);
        msg('Image ready. It uploads when you press Save.', 'ok');
      }).catch(function (e) { msg(e.message, 'err'); });
    };
    inp.click();
  }
  function cssUrl(u) { return 'url("' + String(u).replace(/["\\\n\r()]/g, encodeURIComponent) + '")'; }
  function okImg(p) { return typeof p === 'string' && /^\/images\/work\/[A-Za-z0-9._-]+$/.test(p); }
  function imgSrc(p) { if (!okImg(p)) return ''; var k = p.replace(/^\//, ''); return pending[k] ? pending[k].url : p; }

  // ---- rendering ----
  function field(label, obj, key, kind, ph) {
    var id = 'f' + Math.random().toString(36).slice(2);
    var inp = kind === 'area' ? el('textarea', { id: id }) : el('input', { id: id, type: 'text' });
    inp.value = obj[key] || ''; if (ph) inp.placeholder = ph;
    inp.oninput = function () { obj[key] = inp.value; };
    return el('div', {}, [el('label', { htmlFor: id, text: label }), inp]);
  }
  function picBlock(label, obj, withCapAlt) {
    var th = el('div', { class: 'thumb' }); th.style.backgroundImage = obj.image ? cssUrl(imgSrc(obj.image)) : 'none';
    var b = el('button', { type: 'button', text: obj.image ? 'Replace image' : 'Choose image' });
    b.onclick = function () { pickImage(obj, 'image', th); b.textContent = 'Replace image'; };
    var left = el('div', {}, [th, el('div', { style: 'margin-top:8px' }, [b])]);
    var right = el('div', {}, [field('Caption', obj, 'caption', 'line'), field('Alt text (for accessibility and search)', obj, 'alt', 'line')]);
    return el('div', { class: 'pic' }, [left, right]);
  }
  function move(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; render(); }

  function render() {
    $('note').value = data.note || ''; $('note').oninput = function () { data.note = $('note').value; };
    var box = $('cases'); box.textContent = '';
    data.cases.forEach(function (c, i) {
      c.main = c.main || {}; c.shots = c.shots || []; c.bullets = c.bullets || [];
      var card = el('div', { class: 'card' });
      var t = el('div', { class: 'case-title' }, [el('h2', { text: 'Case ' + (i < 9 ? '0' : '') + (i + 1) + (c.title ? ' · ' + c.title : '') })]);
      var ctr = el('div', { class: 'row' });
      [['↑', function () { move(data.cases, i, -1); }], ['↓', function () { move(data.cases, i, 1); }]].forEach(function (x) { var bb = el('button', { type: 'button', text: x[0] }); bb.onclick = x[1]; ctr.appendChild(bb); });
      var del = el('button', { type: 'button', class: 'danger', text: 'Delete' });
      del.onclick = function () { if (confirm('Delete this project from the site?')) { data.cases.splice(i, 1); render(); } };
      ctr.appendChild(del); t.appendChild(ctr); card.appendChild(t);

      card.appendChild(field('Project name', c, 'title', 'line'));
      var st = el('select'); ['Live', 'Concept', 'In progress'].forEach(function (v) { var o = el('option', { value: v, text: v }); if (c.status === v) o.selected = true; st.appendChild(o); });
      st.onchange = function () { c.status = st.value; };
      if (!c.status) c.status = 'Live';
      card.appendChild(el('div', { class: 'grid2' }, [el('div', {}, [el('label', { text: 'Status' }), st]), field('Button text', c, 'button', 'line', 'Open live site')]));
      card.appendChild(field('Short line (type of site, niche, language)', c, 'meta', 'line'));
      card.appendChild(field('Live site link (empty = no button)', c, 'url', 'line', 'https://'));

      card.appendChild(el('label', { text: 'Main screenshot' })); card.lastChild.style.marginTop = '16px';
      card.appendChild(picBlock('Main', c.main));

      card.appendChild(el('label', { text: 'More screenshots' })); card.lastChild.style.marginTop = '16px';
      c.shots.forEach(function (s, k) {
        var wrap = el('div', { class: 'shot' });
        var th = el('div', { class: 'thumb' }); th.style.backgroundImage = s.image ? cssUrl(imgSrc(s.image)) : 'none';
        var pb = el('button', { type: 'button', text: s.image ? 'Replace' : 'Choose image' }); pb.onclick = function () { pickImage(s, 'image', th); pb.textContent = 'Replace'; };
        var up = el('button', { type: 'button', text: '←' }), dn = el('button', { type: 'button', text: '→' }), rm = el('button', { type: 'button', class: 'danger', text: '✕' });
        up.onclick = function () { move(c.shots, k, -1); }; dn.onclick = function () { move(c.shots, k, 1); }; rm.onclick = function () { c.shots.splice(k, 1); render(); };
        wrap.appendChild(el('div', {}, [th, el('div', { class: 'row', style: 'margin-top:8px' }, [pb, up, dn, rm])]));
        wrap.appendChild(el('div', {}, [field('Caption', s, 'caption', 'line'), field('Alt text', s, 'alt', 'line')]));
        card.appendChild(wrap);
      });
      var as = el('button', { type: 'button', text: '+ Add screenshot', style: 'margin-top:10px' }); as.onclick = function () { c.shots.push({ image: '', caption: '', alt: '' }); render(); }; card.appendChild(as);

      card.appendChild(field('Description', c, 'description', 'area'));
      card.appendChild(el('label', { text: 'Bullet points' }));
      c.bullets.forEach(function (b, k) {
        var inp = el('input', { type: 'text', value: b }); inp.oninput = function () { c.bullets[k] = inp.value; };
        var rm = el('button', { type: 'button', class: 'danger', text: '✕' }); rm.onclick = function () { c.bullets.splice(k, 1); render(); };
        card.appendChild(el('div', { class: 'bullet' }, [inp, rm]));
      });
      var ab = el('button', { type: 'button', text: '+ Add bullet', style: 'margin-top:10px' }); ab.onclick = function () { c.bullets.push(''); render(); }; card.appendChild(ab);
      box.appendChild(card);
    });
    if (!data.cases.length) box.appendChild(el('p', { class: 'hint', text: 'No projects yet. Add the first one.' }));
  }

  // ---- save ----
  function clean() {
    var out = { note: data.note || '', cases: [] };
    data.cases.forEach(function (c) {
      var o = { title: (c.title || '').trim(), status: c.status || 'Live', meta: (c.meta || '').trim(), url: (c.url || '').trim(), button: (c.button || '').trim(),
        main: { image: okImg(c.main.image) ? c.main.image : '', caption: c.main.caption || '', alt: c.main.alt || '' },
        shots: c.shots.filter(function (s) { return okImg(s.image); }).map(function (s) { return { image: s.image, caption: s.caption || '', alt: s.alt || '' }; }),
        description: (c.description || '').trim(), bullets: c.bullets.map(function (b) { return b.trim(); }).filter(Boolean) };
      if (/^(javascript|data|vbscript|file|blob):/i.test(o.url)) o.url = '__BAD__';
      else if (o.url && !/^https?:\/\//i.test(o.url)) o.url = 'https://' + o.url;
      out.cases.push(o);
    });
    return out;
  }
  function usedPaths(d) { var s = {}; d.cases.forEach(function (c) { if (c.main.image) s[c.main.image.replace(/^\//, '')] = 1; c.shots.forEach(function (x) { s[x.image.replace(/^\//, '')] = 1; }); }); return s; }

  function save() {
    var out = clean();
    for (var q = 0; q < out.cases.length; q++) if (out.cases[q].url === '__BAD__') { msg('Project ' + (q + 1) + ': the link must start with http:// or https://', 'err'); return; }
    for (var i = 0; i < out.cases.length; i++) if (!out.cases[i].title) { msg('Project ' + (i + 1) + ' has no name.', 'err'); return; }
    var used = usedPaths(out), paths = Object.keys(pending).filter(function (p) { return used[p]; });
    $('save').disabled = true; var n = 0;
    function next() {
      if (n >= paths.length) return Promise.resolve();
      var p = paths[n++]; msg('Uploading image ' + n + ' of ' + paths.length + '…');
      return blobB64(pending[p].blob).then(function (b64) { return gh(p, { method: 'PUT', body: JSON.stringify({ message: 'Add image ' + p, content: b64, branch: BRANCH }) }); }).then(next);
    }
    next().then(function () {
      msg('Saving…');
      return gh(DATA, { method: 'PUT', body: JSON.stringify({ message: 'Update selected work (admin)', content: b64utf8(JSON.stringify(out, null, 2) + '\n'), sha: sha, branch: BRANCH }) });
    }).then(function (r) {
      sha = r.content.sha; data = out; paths.forEach(function (p) { pending[p].saved = true; });
      render(); msg('Saved. The site updates in 1–2 minutes.', 'ok');
    }).catch(function (e) {
      msg(e.status === 409 || e.status === 422 ? 'The file changed on GitHub meanwhile. Copy what you need, press “Discard changes” and redo.' : 'Save failed: ' + e.message, 'err');
    }).then(function () { $('save').disabled = false; });
  }

  $('signin').onclick = function () { var v = $('token').value.trim(); if (!v) return; token = v; setTok(v, $('remember').checked); $('token').value = ''; load(); };
  $('logout').onclick = function () { setTok(''); token = ''; data = null; show('login'); msg(''); };
  $('reload').onclick = function () { if (confirm('Throw away unsaved changes?')) load(); };
  $('save').onclick = save;
  $('addcase').onclick = function () { data.cases.push({ title: '', status: 'Live', meta: '', url: '', button: 'Open live site', main: { image: '', caption: '', alt: '' }, shots: [], description: '', bullets: [] }); render(); window.scrollTo(0, document.body.scrollHeight); };

  token = getTok(); if (token) load(); else show('login');
})();
