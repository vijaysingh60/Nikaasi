/* Nikaasi Live: team admin page (admin.html).
   Sign in with Supabase Auth; every read and write is checked by the database rules in supabase/schema.sql. */
(function () {
  'use strict';
  var NL = window.NL, sb = NL.sb, esc = NL.esc;
  var BUCKET = (NL.cfg && NL.cfg.BUCKET) || 'live';
  var $ = function (id) { return document.getElementById(id); };
  var S = { projects: [], clients: [], cur: null, tab: 'details', user: null, userName: '', newCounts: {} };
  var TABS = [['details', 'Details'], ['stages', 'Stages'], ['photos', 'Photos'], ['pending', 'Pending'], ['docs', 'Documents'], ['comments', 'Comments'], ['share', 'Link']];

  /* ---------- small helpers ---------- */
  function show(id) { ['v-login', 'v-setup', 'v-app'].forEach(function (v) { $(v).hidden = v !== id; }); }
  var toastT;
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  function fail(e) { console.error(e); toast('Could not save: ' + ((e && e.message) || 'check the connection')); }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); }
  function newToken() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function linkFor(token) { return new URL('track.html', location.href).href.split('#')[0] + '#' + token; }
  function val(form, name) { var el = form.elements[name]; return el ? String(el.value || '').trim() : ''; }
  function orNull(v) { return v === '' ? null : v; }
  function pct(p) { var st = p.stages || [], done = st.filter(function (s) { return s.actual_date; }).length; return st.length ? Math.round(done / st.length * 100) : 0; }
  function project() { return S.projects.find(function (p) { return p.id === S.cur; }); }
  function copy(text) {
    var done = function () { toast('Link copied'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { prompt('Copy this link', text); });
    else prompt('Copy this link', text);
  }
  function waShare(name, link) {
    var msg = 'Hi, here is the live progress link for ' + name + '. It shows site photos, stages and anything we need from you, updated every day:\n' + link;
    return 'https://wa.me/?text=' + encodeURIComponent(msg);
  }
  function confirmClick(btn, label, fn) {
    if (btn.dataset.armed) { fn(); return; }
    btn.dataset.armed = '1'; var old = btn.textContent; btn.textContent = label;
    setTimeout(function () { delete btn.dataset.armed; btn.textContent = old; }, 4000);
  }

  /* ---------- auth ---------- */
  function start() {
    if (!NL.configured) { show('v-setup'); return; }
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (s) enter(s.user); else show('v-login');
    });
    sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') show('v-login'); });
  }
  $('f-login').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector('button'); $('login-err').textContent = '';
    if (!val(f, 'email') || !val(f, 'password')) { $('login-err').textContent = 'Enter your email and password.'; return; }
    btn.disabled = true; btn.textContent = 'Signing in…';
    sb.auth.signInWithPassword({ email: val(f, 'email'), password: f.elements.password.value }).then(function (r) {
      btn.disabled = false; btn.textContent = 'Sign in';
      if (r.error) { $('login-err').textContent = 'That email and password did not match.'; return; }
      f.elements.password.value = '';
      enter(r.data.user);
    });
  });
  function enter(user) {
    sb.from('admins').select('user_id,name').eq('user_id', user.id).maybeSingle().then(function (r) {
      if (!r.data) {
        sb.auth.signOut(); show('v-login');
        $('login-err').textContent = 'This login is not on the Nikaasi team list. Ask an admin to add you.'; return;
      }
      S.user = user; S.userName = r.data.name || 'Nikaasi team'; $('who').textContent = r.data.name || user.email; show('v-app'); refresh();
      setInterval(function () { loadCounts(); }, 60000);
      processQueue();
    });
  }
  $('b-out').addEventListener('click', function () { sb.auth.signOut(); });

  /* ---------- data ---------- */
  function refresh(keepOpen) {
    return Promise.all([
      sb.from('projects').select('id,name,address,handover_date,pm_name,pm_phone,token,archived,client_id,updated_at,stages(actual_date)').order('updated_at', { ascending: false }),
      sb.from('clients').select('id,name,token').order('name')
    ]).then(function (rs) {
      if (rs[0].error) throw rs[0].error;
      S.projects = rs[0].data || []; S.clients = rs[1].data || [];
      return loadCounts(true);
    }).then(function () {
      renderList();
      if (keepOpen && S.cur) renderMain();
    }).catch(fail);
  }

  /* ---------- project list ---------- */
  function renderList() {
    var q = $('q').value.toLowerCase(), showArch = $('show-arch').checked;
    var items = S.projects.filter(function (p) {
      if (!showArch && (p.archived || pct(p) === 100)) return false;
      return !q || (p.name + ' ' + (p.address || '')).toLowerCase().indexOf(q) >= 0;
    });
    $('list').innerHTML = items.length ? items.map(function (p) {
      var c = S.clients.find(function (x) { return x.id === p.client_id; }), v = pct(p);
      var nc = S.newCounts[p.id] || 0;
      return '<button type="button" class="ad-item' + (p.id === S.cur ? ' on' : '') + '" data-open="' + p.id + '"><b>' + esc(p.name) + (nc ? '<span class="ad-badge" title="New client comments">' + nc + '</span>' : '') + '</b>' +
        '<small>' + esc([c && c.name, p.handover_date && 'Handover ' + NL.fmtShort(p.handover_date)].filter(Boolean).join(' · ') || (p.address || '')) + (p.archived ? ' · archived' : '') + '</small>' +
        '<div class="bar' + (v === 100 ? ' full' : '') + '"><i style="width:' + v + '%"></i></div></button>';
    }).join('') : '<p class="ad-empty" style="padding:12px 4px">No projects yet.</p>';
  }
  $('q').addEventListener('input', renderList);
  $('show-arch').addEventListener('change', renderList);
  $('list').addEventListener('click', function (e) { var b = e.target.closest('[data-open]'); if (b) openProject(b.dataset.open, 'details'); });
  $('b-new').addEventListener('click', function () { S.cur = null; renderList(); renderNew(); });
  $('b-clients').addEventListener('click', function () { S.cur = null; renderList(); renderClients(); });

  function openProject(id, tab) { S.cur = id; S.tab = tab || S.tab; renderList(); renderMain(); $('wrap').classList.add('editing'); window.scrollTo(0, 0); }
  function backBtn() { return '<button type="button" class="b o s ad-back" data-back style="margin-bottom:14px">&larr; All projects</button>'; }
  $('main').addEventListener('click', function (e) { if (e.target.closest('[data-back]')) { $('wrap').classList.remove('editing'); S.cur = null; renderList(); } });

  function clientOptions(sel) {
    return '<option value="">No client group (single project)</option>' + S.clients.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('') + '<option value="__new">+ New client…</option>';
  }
  function detailsFields(p) {
    p = p || {};
    return '<div class="ad-grid">' +
      '<label class="full">Project name<small>As the client will see it, e.g. "Fashion store fit-out" or "Noida, Sector 18"</small><input name="name" required value="' + esc(p.name) + '"></label>' +
      '<label class="full">Site address<input name="address" value="' + esc(p.address) + '"></label>' +
      '<label>Client<small>Group a client\'s stores under one link</small><select name="client_id">' + clientOptions(p.client_id) + '</select></label>' +
      '<label data-newclient hidden>New client name<input name="new_client" placeholder="e.g. Brand name"></label>' +
      '<label>Handover date<input type="date" name="handover_date" value="' + esc(p.handover_date || '') + '"></label>' +
      '<label>Project manager<input name="pm_name" value="' + esc(p.pm_name) + '"></label>' +
      '<label>Project manager phone<small>With country code, e.g. +91 98xxx xxxxx</small><input type="tel" name="pm_phone" value="' + esc(p.pm_phone) + '"></label>' +
      '</div>';
  }
  function bindClientSelect(form) {
    var sel = form.elements.client_id, box = form.querySelector('[data-newclient]');
    sel.addEventListener('change', function () { box.hidden = sel.value !== '__new'; if (!box.hidden) form.elements.new_client.focus(); });
  }
  function resolveClient(form) {
    var v = form.elements.client_id.value;
    if (v !== '__new') return Promise.resolve(orNull(v));
    var name = val(form, 'new_client');
    if (!name) return Promise.reject(new Error('Enter the new client name'));
    return sb.from('clients').insert({ name: name }).select('id').single().then(function (r) { if (r.error) throw r.error; return r.data.id; });
  }

  /* ---------- new project ---------- */
  function renderNew() {
    $('wrap').classList.add('editing');
    $('main').innerHTML = backBtn() + '<h1 class="ad-h">New project</h1><p class="ad-sub">The ten standard stages are added automatically. You get the client link straight after saving.</p>' +
      '<form class="ad-card" id="f-new" novalidate>' + detailsFields() + '<div class="ad-row" style="margin-top:18px"><button class="b" type="submit">Create project</button><span class="note-err" data-err></span></div></form>';
    var f = $('f-new'); bindClientSelect(f); f.elements.name.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!val(f, 'name')) { f.querySelector('[data-err]').textContent = 'Give the project a name.'; return; }
      var btn = f.querySelector('button'); btn.disabled = true;
      resolveClient(f).then(function (cid) {
        return sb.from('projects').insert({ name: val(f, 'name'), address: orNull(val(f, 'address')), client_id: cid,
          handover_date: orNull(val(f, 'handover_date')), pm_name: orNull(val(f, 'pm_name')), pm_phone: orNull(val(f, 'pm_phone')) }).select('id').single();
      }).then(function (r) {
        if (r.error) throw r.error;
        toast('Project created'); return refresh().then(function () { openProject(r.data.id, 'share'); });
      }).catch(function (err) { btn.disabled = false; f.querySelector('[data-err]').textContent = err.message || 'Could not create the project.'; });
    });
  }

  /* ---------- clients ---------- */
  function renderClients() {
    $('wrap').classList.add('editing');
    var rows = S.clients.map(function (c) {
      var n = S.projects.filter(function (p) { return p.client_id === c.id && !p.archived; }).length;
      return '<div class="ad-card"><div class="ad-row" style="justify-content:space-between"><div><b style="color:var(--navy);font-size:16px">' + esc(c.name) + '</b><div class="ad-sub" style="margin:2px 0 0">' + n + (n === 1 ? ' active project' : ' active projects') + '</div></div>' +
        '<button class="b o s" type="button" data-rename="' + c.id + '">Rename</button></div>' +
        '<div class="linkbox" style="margin-top:12px"><input readonly value="' + esc(linkFor(c.token)) + '" aria-label="Client link">' +
        '<button class="b s" type="button" data-copy="' + esc(linkFor(c.token)) + '">Copy</button>' +
        '<a class="b g s" target="_blank" rel="noopener" href="' + esc(waShare(c.name, linkFor(c.token))) + '">WhatsApp</a></div></div>';
    }).join('');
    $('main').innerHTML = backBtn() + '<h1 class="ad-h">Clients</h1><p class="ad-sub">A client link shows all of that client\'s stores, each with its own progress bar. Use it for multi-store rollouts.</p>' +
      '<form class="ad-card ad-row" id="f-client" novalidate><input name="name" placeholder="New client name" aria-label="New client name" style="flex:1 1 220px"><button class="b" type="submit">Add client</button></form>' +
      (rows || '<p class="ad-empty">No clients yet.</p>');
    $('f-client').addEventListener('submit', function (e) {
      e.preventDefault(); var name = val(e.target, 'name'); if (!name) return;
      sb.from('clients').insert({ name: name }).then(function (r) { if (r.error) return fail(r.error); toast('Client added'); refresh().then(renderClients); });
    });
  }
  $('main').addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]'); if (c) { copy(c.dataset.copy); return; }
    var r = e.target.closest('[data-rename]');
    if (r) {
      var cl = S.clients.find(function (x) { return x.id === r.dataset.rename; });
      var name = prompt('Client name', cl.name); if (!name || !name.trim()) return;
      sb.from('clients').update({ name: name.trim() }).eq('id', cl.id).then(function (x) { if (x.error) return fail(x.error); refresh().then(renderClients); });
    }
  });

  /* ---------- project editor ---------- */
  function renderMain() {
    var p = project(); if (!p) return;
    $('main').innerHTML = backBtn() + '<h1 class="ad-h">' + esc(p.name) + '</h1><p class="ad-sub">' + esc(p.address || '') + (p.archived ? ' · archived' : '') + '</p>' +
      '<div class="ad-tabs" role="tablist">' + TABS.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (S.tab === t[0]) + '" class="' + (S.tab === t[0] ? 'on' : '') + '" data-tab="' + t[0] + '">' + t[1] + (t[0] === 'comments' && S.newCounts[p.id] ? '<span class="ad-badge">' + S.newCounts[p.id] + '</span>' : '') + '</button>'; }).join('') + '</div><div id="pane"></div>';
    ({ details: tabDetails, stages: tabStages, photos: tabPhotos, pending: tabPending, docs: tabDocs, comments: tabComments, share: tabShare })[S.tab](p);
  }
  $('main').addEventListener('click', function (e) { var t = e.target.closest('[data-tab]'); if (t) { S.tab = t.dataset.tab; renderMain(); } });

  function tabDetails(p) {
    $('pane').innerHTML = '<form class="ad-card" id="f-det" novalidate>' + detailsFields(p) +
      '<div class="ad-row" style="margin-top:18px;justify-content:space-between"><div class="ad-row"><button class="b" type="submit">Save details</button><span class="note-err" data-err></span></div>' +
      '<button class="b o s" type="button" id="b-arch">' + (p.archived ? 'Restore project' : 'Archive project') + '</button></div></form>' +
      '<p class="ad-sub">Archiving hides the project from the list and turns its client link off. Nothing is deleted.</p>';
    var f = $('f-det'); bindClientSelect(f);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (!val(f, 'name')) { f.querySelector('[data-err]').textContent = 'The project needs a name.'; return; }
      resolveClient(f).then(function (cid) {
        return sb.from('projects').update({ name: val(f, 'name'), address: orNull(val(f, 'address')), client_id: cid,
          handover_date: orNull(val(f, 'handover_date')), pm_name: orNull(val(f, 'pm_name')), pm_phone: orNull(val(f, 'pm_phone')) }).eq('id', p.id);
      }).then(function (r) { if (r.error) throw r.error; toast('Saved'); refresh(true); })
        .catch(function (err) { f.querySelector('[data-err]').textContent = err.message || 'Could not save.'; });
    });
    $('b-arch').addEventListener('click', function () {
      sb.from('projects').update({ archived: !p.archived }).eq('id', p.id).then(function (r) { if (r.error) return fail(r.error); toast(p.archived ? 'Project restored' : 'Project archived'); refresh(true); });
    });
  }

  function tabStages(p) {
    $('pane').innerHTML = '<div class="ad-card"><p class="ad-empty">Loading stages…</p></div>';
    sb.from('stages').select('id,position,name,planned_date,actual_date').eq('project_id', p.id).order('position').then(function (r) {
      if (r.error) return fail(r.error);
      var st = r.data;
      $('pane').innerHTML = '<form class="ad-card" id="f-stg"><p class="ad-sub" style="margin-top:0">A stage counts as complete once it has an actual date. The client sees the first stage without one as the current stage.</p>' +
        st.map(function (s) {
          return '<div class="ad-stg" data-id="' + s.id + '"><span class="n">' + String(s.position).padStart(2, '0') + '</span><span class="nm">' + esc(s.name) + '</span>' +
            '<label>Planned<input type="date" name="p_' + s.id + '" value="' + esc(s.planned_date || '') + '"></label>' +
            '<label>Actual<input type="date" name="a_' + s.id + '" value="' + esc(s.actual_date || '') + '"></label>' +
            '<span class="act"><button class="b o s" type="button" data-today="' + s.id + '">Done today</button></span></div>';
        }).join('') + '<div class="ad-row" style="margin-top:16px"><button class="b" type="submit">Save stages</button></div></form>';
      var f = $('f-stg');
      f.addEventListener('click', function (e) {
        var b = e.target.closest('[data-today]'); if (b) { f.elements['a_' + b.dataset.today].value = NL.isoLocal(new Date()); }
      });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var changed = st.filter(function (s) {
          return (f.elements['p_' + s.id].value || null) !== (s.planned_date || null) || (f.elements['a_' + s.id].value || null) !== (s.actual_date || null);
        });
        if (!changed.length) { toast('No changes'); return; }
        Promise.all(changed.map(function (s) {
          return sb.from('stages').update({ planned_date: f.elements['p_' + s.id].value || null, actual_date: f.elements['a_' + s.id].value || null }).eq('id', s.id);
        })).then(function (rs) {
          var bad = rs.find(function (x) { return x.error; }); if (bad) throw bad.error;
          toast('Stages saved'); refresh(true);
        }).catch(fail);
      });
    });
  }

  /* ---------- photos: compressed on the phone, queued, retried on weak networks ---------- */
  function tabPhotos(p) {
    $('pane').innerHTML = '<form class="ad-card" id="f-ph" novalidate>' +
      '<div class="ad-grid"><label class="full">Photos<small>Take or choose one or more. They are resized on the phone before upload.</small><input type="file" name="files" accept="image/*" multiple></label>' +
      '<label class="full">Note for the client<small>One short line on what the photo shows</small><input name="note" maxlength="200" placeholder="e.g. Ceiling framing finished in the sales area"></label></div>' +
      '<div class="ad-row" style="margin-top:16px"><button class="b" type="submit">Upload</button><span class="note-err" data-err></span></div><div class="q" id="queue"></div></form>' +
      '<div id="ph-list"><p class="ad-empty">Loading photos…</p></div>';
    var f = $('f-ph');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var files = Array.prototype.slice.call(f.elements.files.files);
      if (!files.length) { f.querySelector('[data-err]').textContent = 'Choose at least one photo.'; return; }
      f.querySelector('[data-err]').textContent = '';
      var note = val(f, 'note');
      Promise.all(files.map(function (file) {
        return compress(file).then(function (blob) {
          var taken = file.lastModified && file.lastModified < Date.now() + 60000 && Date.now() - file.lastModified < 7 * 86400000 ? new Date(file.lastModified).toISOString() : new Date().toISOString();
          return qAdd({ id: uuid(), kind: 'photo', projectId: p.id, note: note, blob: blob, ext: 'jpg', type: blob.type || 'image/jpeg', takenAt: taken, tries: 0, createdAt: Date.now() });
        });
      })).then(function () { f.reset(); toast(files.length + (files.length === 1 ? ' photo' : ' photos') + ' added to the upload queue'); processQueue(); });
    });
    renderQueue(); loadPhotos(p);
  }
  function loadPhotos(p) {
    sb.from('photos').select('id,path,note,taken_at').eq('project_id', p.id).order('taken_at', { ascending: false }).then(function (r) {
      var box = $('ph-list'); if (!box) return;
      if (r.error) return fail(r.error);
      box.innerHTML = r.data.length ? '<div class="ad-ph">' + r.data.map(function (ph) {
        return '<figure><img src="' + esc(NL.fileUrl(ph.path)) + '" alt="" loading="lazy"><figcaption><b>' + esc(NL.when(ph.taken_at)) + '</b><span>' + esc(ph.note || '') + '</span>' +
          '<button class="b x s" type="button" data-delph="' + ph.id + '" data-path="' + esc(ph.path) + '">Delete</button></figcaption></figure>';
      }).join('') + '</div>' : '<p class="ad-empty">No photos yet.</p>';
    });
  }
  $('main').addEventListener('click', function (e) {
    var b = e.target.closest('[data-delph]'); if (!b) return;
    confirmClick(b, 'Tap again to delete', function () {
      sb.from('photos').delete().eq('id', b.dataset.delph).then(function (r) {
        if (r.error) return fail(r.error);
        sb.storage.from(BUCKET).remove([b.dataset.path]); toast('Photo deleted'); var p = project(); if (p) loadPhotos(p);
      });
    });
  });

  function compress(file) {
    if (!/^image\//.test(file.type) || /gif|svg/.test(file.type)) return Promise.resolve(file);
    var load = window.createImageBitmap ? createImageBitmap(file, { imageOrientation: 'from-image' }) : Promise.reject();
    return load.then(function (img) {
      var max = 1600, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return new Promise(function (res) { c.toBlob(function (b) { res(b || file); }, 'image/jpeg', 0.74); });
    }).catch(function () { return file; });
  }

  // queue kept in IndexedDB so uploads survive a closed tab or a dropped connection
  var dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no-idb')); return; }
      var r = indexedDB.open('nikaasi-live-uploads', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('q', { keyPath: 'id' }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    }).catch(function () { return null; });
    return dbp;
  }
  var mem = {}; // fallback when IndexedDB is unavailable
  function req(store, mode, fn) {
    return idb().then(function (db) {
      if (!db) return null;
      return new Promise(function (res) {
        var tx = db.transaction('q', mode), r = fn(tx.objectStore('q'));
        tx.oncomplete = function () { res(r ? r.result : null); };
        tx.onerror = tx.onabort = function () { res(null); };
      });
    });
  }
  function qAdd(item) { return idb().then(function (db) { if (!db) { mem[item.id] = item; return; } return req('q', 'readwrite', function (st) { return st.put(item); }); }); }
  function qDel(id) { return idb().then(function (db) { if (!db) { delete mem[id]; return; } return req('q', 'readwrite', function (st) { return st.delete(id); }); }); }
  function qAll() { return idb().then(function (db) { if (!db) return Object.keys(mem).map(function (k) { return mem[k]; }); return req('q', 'readonly', function (st) { return st.getAll(); }).then(function (x) { return x || []; }); }); }

  var running = false, retryTimer = null, status = {};
  function processQueue() {
    if (running || !S.user) return;
    running = true;
    qAll().then(function (items) {
      items.sort(function (a, b) { return a.createdAt - b.createdAt; });
      var next = items[0];
      if (!next) { running = false; renderQueue(); return; }
      if (!navigator.onLine) { running = false; status[next.id] = 'Waiting for network'; renderQueue(); return; }
      status[next.id] = 'Uploading'; renderQueue();
      var folder = next.kind === 'doc' ? next.projectId + '/docs/' : next.projectId + '/';
      var path = folder + next.id + '.' + next.ext;
      return sb.storage.from(BUCKET).upload(path, next.blob, { contentType: next.type, upsert: true, cacheControl: '31536000' }).then(function (u) {
        if (u.error) throw u.error;
        var row = next.kind === 'doc' ? sb.from('documents').insert({ project_id: next.projectId, title: next.title, path: path })
                                      : sb.from('photos').insert({ project_id: next.projectId, path: path, note: next.note || null, taken_at: next.takenAt });
        return row.then(function (r) { if (r.error) throw r.error; });
      }).then(function () {
        delete status[next.id];
        return qDel(next.id).then(function () {
          running = false;
          var p = project(); if (p && p.id === next.projectId) { if (S.tab === 'photos') loadPhotos(p); if (S.tab === 'docs') loadDocs(p); }
          processQueue();
        });
      }).catch(function (err) {
        next.tries = (next.tries || 0) + 1; qAdd(next);
        var wait = Math.min(60, Math.pow(2, next.tries)) * 1000;
        status[next.id] = 'Retrying in ' + Math.round(wait / 1000) + ' s (' + ((err && err.message) || 'network') + ')';
        running = false; renderQueue();
        clearTimeout(retryTimer); retryTimer = setTimeout(processQueue, wait);
      });
    });
  }
  window.addEventListener('online', processQueue);
  window.addEventListener('beforeunload', function (e) { if (running) { e.preventDefault(); e.returnValue = ''; } });
  function renderQueue() {
    var box = $('queue'); if (!box) return;
    qAll().then(function (items) {
      var p = project(); items = items.filter(function (i) { return !p || i.projectId === p.id; });
      box.innerHTML = items.map(function (i) {
        return '<div><span>' + esc(i.kind === 'doc' ? i.title : (i.note || 'Photo')) + '</span><span class="' + (/Retry|Waiting/.test(status[i.id] || '') ? 'err' : '') + '">' + esc(status[i.id] || 'Queued') + '</span></div>';
      }).join('');
    });
  }

  /* ---------- pending items ---------- */
  function tabPending(p) {
    $('pane').innerHTML = '<form class="ad-card" id="f-pd" novalidate><div class="ad-grid">' +
      '<label>Who is it waiting on<select name="side"><option value="client">Waiting on the client</option><option value="us">Pending from us</option></select></label>' +
      '<label>Due date<input type="date" name="due_date"></label>' +
      '<label class="full">Item<small>e.g. Approve the floor tile sample, Site access from 8 pm, Revised MEP drawing</small><input name="title" maxlength="140"></label></div>' +
      '<div class="ad-row" style="margin-top:16px"><button class="b" type="submit">Add item</button><span class="note-err" data-err></span></div></form>' +
      '<div class="ad-card" id="pd-list"><p class="ad-empty">Loading…</p></div>' +
      '<p class="ad-sub">Do not add prices, rates or vendor names here: everything on this tab is shown on the client\'s link.</p>';
    var f = $('f-pd');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (!val(f, 'title')) { f.querySelector('[data-err]').textContent = 'Describe the item.'; return; }
      sb.from('pending_items').insert({ project_id: p.id, side: val(f, 'side'), title: val(f, 'title'), due_date: orNull(val(f, 'due_date')) }).then(function (r) {
        if (r.error) return fail(r.error); f.elements.title.value = ''; f.elements.due_date.value = ''; toast('Item added'); loadPending(p);
      });
    });
    loadPending(p);
  }
  function loadPending(p) {
    sb.from('pending_items').select('id,side,title,due_date,done').eq('project_id', p.id).order('done').order('due_date', { nullsFirst: false }).then(function (r) {
      if (r.error) return fail(r.error); var box = $('pd-list'); if (!box) return;
      box.innerHTML = r.data.length ? r.data.map(function (i) {
        return '<div class="ad-pd' + (i.done ? ' done' : '') + '"><input type="checkbox" aria-label="Done" data-done="' + i.id + '"' + (i.done ? ' checked' : '') + '>' +
          '<span>' + esc(i.title) + (i.due_date ? ' <small style="color:var(--mute)">· ' + NL.fmtShort(i.due_date) + '</small>' : '') + '</span>' +
          '<span class="tag' + (i.side === 'us' ? ' us' : '') + '">' + (i.side === 'us' ? 'From us' : 'Client') + '</span>' +
          '<button class="b x s" type="button" data-delpd="' + i.id + '">Remove</button></div>';
      }).join('') : '<p class="ad-empty">Nothing pending. Ticked items disappear from the client\'s link.</p>';
    });
  }
  $('main').addEventListener('change', function (e) {
    var c = e.target.closest('[data-done]'); if (!c) return;
    sb.from('pending_items').update({ done: c.checked }).eq('id', c.dataset.done).then(function (r) { if (r.error) return fail(r.error); var p = project(); if (p) loadPending(p); });
  });
  $('main').addEventListener('click', function (e) {
    var b = e.target.closest('[data-delpd]'); if (!b) return;
    sb.from('pending_items').delete().eq('id', b.dataset.delpd).then(function (r) { if (r.error) return fail(r.error); var p = project(); if (p) loadPending(p); });
  });

  /* ---------- documents ---------- */
  function tabDocs(p) {
    $('pane').innerHTML = '<form class="ad-card" id="f-doc" novalidate><div class="ad-grid">' +
      '<label>Title<small>As the client will see it</small><input name="title" placeholder="e.g. Approved layout drawing" maxlength="120"></label>' +
      '<label>File<small>PDF or image</small><input type="file" name="file" accept="application/pdf,image/*"></label></div>' +
      '<div class="ad-row" style="margin-top:16px"><button class="b" type="submit">Upload document</button><span class="note-err" data-err></span></div><div class="q" id="queue"></div></form>' +
      '<div class="ad-card" id="doc-list"><p class="ad-empty">Loading…</p></div>' +
      '<p class="ad-sub">Only upload what the client should see: approved drawings, the schedule, the handover report. Never quotes with rates or vendor details.</p>';
    var f = $('f-doc');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var file = f.elements.file.files[0], title = val(f, 'title');
      if (!title || !file) { f.querySelector('[data-err]').textContent = 'Add a title and choose a file.'; return; }
      var ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
      qAdd({ id: uuid(), kind: 'doc', projectId: p.id, title: title, blob: file, ext: ext, type: file.type || 'application/pdf', tries: 0, createdAt: Date.now() })
        .then(function () { f.reset(); toast('Document added to the upload queue'); processQueue(); renderQueue(); });
    });
    renderQueue(); loadDocs(p);
  }
  function loadDocs(p) {
    sb.from('documents').select('id,title,path,created_at').eq('project_id', p.id).order('created_at').then(function (r) {
      if (r.error) return fail(r.error); var box = $('doc-list'); if (!box) return;
      box.innerHTML = r.data.length ? r.data.map(function (d) {
        return '<div class="ad-pd"><span class="tag us">' + esc((d.path.split('.').pop() || '').toUpperCase()) + '</span><a href="' + esc(NL.fileUrl(d.path)) + '" target="_blank" rel="noopener">' + esc(d.title) + '</a>' +
          '<span></span><button class="b x s" type="button" data-deldoc="' + d.id + '" data-path="' + esc(d.path) + '">Delete</button></div>';
      }).join('') : '<p class="ad-empty">No documents yet.</p>';
    });
  }
  $('main').addEventListener('click', function (e) {
    var b = e.target.closest('[data-deldoc]'); if (!b) return;
    confirmClick(b, 'Tap again to delete', function () {
      sb.from('documents').delete().eq('id', b.dataset.deldoc).then(function (r) {
        if (r.error) return fail(r.error); sb.storage.from(BUCKET).remove([b.dataset.path]); toast('Document deleted'); var p = project(); if (p) loadDocs(p);
      });
    });
  });

  /* ---------- client comments ---------- */
  function loadCounts(quiet) {
    return sb.from('comments').select('project_id').eq('status', 'new').eq('from_team', false).eq('hidden', false).then(function (r) {
      if (r.error) { if (!quiet) fail(r.error); return; }
      var before = JSON.stringify(S.newCounts);
      S.newCounts = {};
      (r.data || []).forEach(function (c) { S.newCounts[c.project_id] = (S.newCounts[c.project_id] || 0) + 1; });
      var total = Object.keys(S.newCounts).reduce(function (a, k) { return a + S.newCounts[k]; }, 0);
      $('inbox-n').innerHTML = total ? '<span class="ad-badge">' + total + '</span>' : '';
      if (!quiet && before !== JSON.stringify(S.newCounts)) renderList();
    });
  }
  function cmHtml(c, isReply) {
    return '<div class="cm' + (c.from_team ? ' team' : '') + (isReply ? ' reply' : '') + '">' +
      '<div class="cm-h"><b>' + esc(c.author_name) + '</b>' + (c.from_team ? '<span class="cm-badge">Nikaasi</span>' : '') +
      (c.hidden ? '<span class="tag">Hidden</span>' : '') + '<time>' + esc(NL.when(c.created_at)) + '</time></div>' +
      (c.about && !isReply ? '<div class="cm-ab">About: ' + esc(c.about) + '</div>' : '') +
      '<p>' + esc(c.body) + '</p></div>';
  }
  function threadHtml(t, replies, withProject) {
    var pr = withProject && S.projects.find(function (p) { return p.id === t.project_id; });
    var isNew = !t.from_team && t.status === 'new' && !t.hidden;
    return '<div class="ad-cmt' + (isNew ? ' new' : '') + (t.hidden ? ' hid' : '') + '">' +
      (pr ? '<div class="ad-cmt-p">' + esc(pr.name) + ' · <button type="button" data-open-cm="' + pr.id + '">Open project</button></div>' : '') +
      cmHtml(t) + replies.map(function (r) { return cmHtml(r, true); }).join('') +
      '<form data-reply="' + t.id + '" data-pid="' + t.project_id + '" novalidate><textarea name="body" maxlength="1000" placeholder="Reply' + (t.from_team ? '' : ' to ' + esc(t.author_name)) + '" aria-label="Reply"></textarea>' +
      '<button class="b s" type="submit">Reply</button></form>' +
      '<div class="ad-cmt-act">' +
      (t.from_team ? '' : '<button class="b o s" type="button" data-cm-status="' + t.id + '" data-to="' + (t.status === 'new' ? 'handled' : 'new') + '">' + (t.status === 'new' ? 'Mark as handled' : 'Mark as new') + '</button>') +
      '<button class="b x s" type="button" data-cm-hide="' + t.id + '" data-to="' + (t.hidden ? '0' : '1') + '">' + (t.hidden ? 'Show on the link again' : 'Hide from the link') + '</button>' +
      '</div></div>';
  }
  function threadsFrom(rows, withProject) {
    var tops = rows.filter(function (c) { return !c.reply_to; });
    return tops.map(function (t) { return threadHtml(t, rows.filter(function (r) { return r.reply_to === t.id; }), withProject); }).join('');
  }
  function tabComments(p) {
    $('pane').innerHTML = '<div id="cm-pane"><p class="ad-empty">Loading comments…</p></div>' +
      '<form class="ad-card" id="f-cm-new" novalidate><span class="eye">Write to the client</span>' +
      '<p class="ad-sub" style="margin:6px 0 10px">Shows on their link as a message from ' + esc(S.userName) + '. For anything urgent, also WhatsApp them.</p>' +
      '<div class="ad-row"><textarea name="body" maxlength="1000" style="flex:1 1 260px;min-height:64px" aria-label="Message to the client"></textarea><button class="b" type="submit">Post</button></div></form>' +
      '<p class="ad-sub">Clients see every comment and reply that is not hidden. Hidden comments stay here for the team.</p>';
    $('f-cm-new').addEventListener('submit', function (e) {
      e.preventDefault(); var body = val(e.target, 'body'); if (!body) return;
      sb.from('comments').insert({ project_id: p.id, from_team: true, author_name: S.userName, body: body, status: 'handled' }).then(function (r) {
        if (r.error) return fail(r.error); e.target.reset(); toast('Posted to the client link'); loadComments(p);
      });
    });
    loadComments(p);
  }
  function loadComments(p) {
    sb.from('comments').select('*').eq('project_id', p.id).order('created_at', { ascending: false }).then(function (r) {
      var box = $('cm-pane'); if (!box) return;
      if (r.error) return fail(r.error);
      var rows = (r.data || []).slice().reverse();
      // newest threads first, replies oldest first
      var tops = rows.filter(function (c) { return !c.reply_to; }).reverse();
      box.innerHTML = tops.length ? tops.map(function (t) { return threadHtml(t, rows.filter(function (x) { return x.reply_to === t.id; }), false); }).join('')
        : '<div class="ad-card"><p class="ad-empty">No comments on this project yet.</p></div>';
    });
  }
  function renderInbox() {
    $('wrap').classList.add('editing');
    $('main').innerHTML = backBtn() + '<h1 class="ad-h">Client comments</h1><p class="ad-sub">New comments from client links, newest first. Replying marks a comment as handled.</p><div id="cm-pane"><p class="ad-empty">Loading…</p></div>';
    loadInbox();
  }
  function loadInbox() {
    sb.from('comments').select('*').eq('status', 'new').eq('from_team', false).eq('hidden', false).is('reply_to', null)
      .order('created_at', { ascending: false }).limit(100).then(function (r) {
        var box = $('cm-pane'); if (!box) return;
        if (r.error) return fail(r.error);
        box.innerHTML = r.data.length ? r.data.map(function (t) { return threadHtml(t, [], true); }).join('')
          : '<div class="ad-card"><p class="ad-empty">No new comments. Everything is handled.</p></div>';
      });
  }
  function afterCommentChange() {
    loadCounts().then(function () {
      if (S.cur && S.tab === 'comments') { var p = project(); if (p) { renderMain(); } }
      else if ($('cm-pane')) loadInbox();
    });
  }
  $('b-inbox').addEventListener('click', function () { S.cur = null; renderList(); renderInbox(); });
  $('main').addEventListener('submit', function (e) {
    var f = e.target.closest('[data-reply]'); if (!f) return;
    e.preventDefault(); var body = val(f, 'body'); if (!body) return;
    var btn = f.querySelector('button'); btn.disabled = true;
    sb.from('comments').insert({ project_id: f.dataset.pid, reply_to: f.dataset.reply, from_team: true, author_name: S.userName, body: body, status: 'handled' }).then(function (r) {
      if (r.error) throw r.error;
      return sb.from('comments').update({ status: 'handled' }).eq('id', f.dataset.reply);
    }).then(function (r) {
      if (r && r.error) throw r.error;
      toast('Reply posted to the client link'); afterCommentChange();
    }).catch(function (err) { btn.disabled = false; fail(err); });
  });
  $('main').addEventListener('click', function (e) {
    var o = e.target.closest('[data-open-cm]'); if (o) { openProject(o.dataset.openCm, 'comments'); return; }
    var st = e.target.closest('[data-cm-status]');
    if (st) {
      sb.from('comments').update({ status: st.dataset.to }).eq('id', st.dataset.cmStatus).then(function (r) {
        if (r.error) return fail(r.error); toast(st.dataset.to === 'handled' ? 'Marked as handled' : 'Marked as new'); afterCommentChange();
      });
      return;
    }
    var hd = e.target.closest('[data-cm-hide]');
    if (hd) {
      var hide = hd.dataset.to === '1';
      var go = function () {
        sb.from('comments').update({ hidden: hide }).eq('id', hd.dataset.cmHide).then(function (r) {
          if (r.error) return fail(r.error); toast(hide ? 'Hidden from the client link' : 'Shown on the client link again'); afterCommentChange();
        });
      };
      if (hide) confirmClick(hd, 'Tap again to hide', go); else go();
    }
  });

  /* ---------- link ---------- */
  function tabShare(p) {
    var link = linkFor(p.token), c = S.clients.find(function (x) { return x.id === p.client_id; });
    $('pane').innerHTML = '<div class="ad-card"><span class="eye">Client link for this project</span>' +
      '<div class="linkbox" style="margin-top:10px"><input readonly value="' + esc(link) + '" aria-label="Client link">' +
      '<button class="b s" type="button" data-copy="' + esc(link) + '">Copy</button>' +
      '<a class="b g s" target="_blank" rel="noopener" href="' + esc(waShare(p.name, link)) + '">Send on WhatsApp</a>' +
      '<a class="b o s" target="_blank" rel="noopener" href="' + esc(link) + '">Open</a></div>' +
      '<p class="ad-sub" style="margin:14px 0 0">Anyone with this link can see this project\'s progress, so share it only with the client. ' +
      (p.archived ? '<b>This project is archived, so the link is switched off.</b>' : '') + '</p>' +
      '<div class="ad-row" style="margin-top:14px"><button class="b o s" type="button" id="b-regen">Make a new link</button><span class="ad-sub" style="margin:0">The old link stops working straight away.</span></div></div>' +
      (c ? '<div class="ad-card"><span class="eye">All of ' + esc(c.name) + '\'s stores</span><div class="linkbox" style="margin-top:10px"><input readonly value="' + esc(linkFor(c.token)) + '" aria-label="Client group link">' +
           '<button class="b s" type="button" data-copy="' + esc(linkFor(c.token)) + '">Copy</button><a class="b g s" target="_blank" rel="noopener" href="' + esc(waShare(c.name, linkFor(c.token))) + '">Send on WhatsApp</a></div></div>' : '');
    $('b-regen').addEventListener('click', function (e) {
      confirmClick(e.target, 'Tap again: old link stops working', function () {
        sb.from('projects').update({ token: newToken() }).eq('id', p.id).then(function (r) { if (r.error) return fail(r.error); toast('New link made'); refresh(true); });
      });
    });
  }

  start();
})();
