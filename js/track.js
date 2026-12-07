/* Nikaasi Live: the client's tracking link.
   Address: track.html#<token>   (a project link or a multi-store client link) */
(function () {
  'use strict';
  var NL = window.NL, esc = NL.esc;
  var app = document.getElementById('app');
  var PHOTOS_SHOWN = 6;
  var WA = '<svg width="16" height="16" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4C9.4 4 4 9.2 4 15.7c0 2.3.7 4.5 1.9 6.3L4.6 28l6.2-1.6c1.6.8 3.4 1.3 5.2 1.3 6.6 0 12-5.2 12-11.7S22.6 4 16 4z" fill="none" stroke="#fff" stroke-width="2.4"/></svg>';
  var CALL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>';

  function token() { return decodeURIComponent((location.hash || '').replace(/^#/, '')).trim(); }

  function state(title, text) {
    app.innerHTML = '<div class="state"><img src="img/logo-ventures-tagline-light.svg" alt="Nikaasi Ventures"><h1>' + esc(title) + '</h1><p>' + text + '</p></div>';
    document.title = title + ' | Nikaasi Live';
  }

  function head(o) {
    var dl = NL.daysLeft(o.due);
    var days = dl == null ? '' : dl >= 0
      ? '<div class="tk-days"><b>' + dl + '</b><span>' + (dl === 1 ? 'day left' : 'days left') + '</span></div>'
      : '<div class="tk-days"><b style="font-size:20px">Handed over</b></div>';
    return '<header class="tk-hd">' +
      (o.back ? '<a class="tk-back" href="#' + esc(o.back) + '">&larr; All stores</a>' : '') +
      '<div class="tk-brand"><b><img src="img/mark.svg" alt="">Nikaasi Live</b><small>' + (o.updated ? 'Updated ' + esc(NL.when(o.updated).replace(/^Today/, 'today').replace(/^Yesterday/, 'yesterday')) : '') + '</small></div>' +
      '<h1>' + esc(o.title) + '</h1>' + (o.addr ? '<div class="tk-addr">' + esc(o.addr) + '</div>' : '') +
      (o.due ? '<div class="tk-due"><div><span>' + esc(o.dueLabel || 'Handover') + '</span><b>' + esc(o.dueText || NL.fmtLong(o.due)) + '</b></div>' + days + '</div>' : '') +
      '</header>';
  }

  function pmCard(name, phone, role) {
    if (!name) return '';
    var init = name.split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
    var digits = NL.phoneDigits(phone);
    var btns = digits ? '<div class="btns"><a class="call" href="tel:+' + digits + '">' + CALL + 'Call</a>' +
      '<a class="wa" href="https://wa.me/' + digits + '" target="_blank" rel="noopener">' + WA + 'WhatsApp</a></div>' +
      '<p class="empty" style="margin-top:10px;text-align:center;font-size:12.5px">' + esc(phone) + '</p>' : '';
    return '<section class="tk-card"><div class="tk-t"><span class="eye">Your project manager</span></div>' +
      '<div class="pm"><span class="av">' + esc(init) + '</span><div><b>' + esc(name) + '</b><span>' + esc(role) + '</span></div></div>' + btns + '</section>';
  }

  function footer(demo) {
    return '<footer class="tk-ft"><img src="img/logo-ventures.svg" alt="Nikaasi Ventures">This link is private to your project. Please do not forward it outside your team.' +
      (demo ? '<br><br>Example data, shown for illustration.' : '') + '</footer>';
  }

  function renderProject(x) {
    var p = x.project, total = p.total || x.stages.length || 10, done = p.done || 0;
    var pct = Math.round(done / total * 100);
    var finished = done >= total;
    var curIndex = x.stages.findIndex(function (s) { return !s.actual; });
    var st = x.stages.map(function (s, i) {
      var cls = s.actual ? 'd' : i === curIndex ? 'n' : '';
      var late = !s.actual && s.planned && NL.daysLeft(s.planned) < 0;
      var right = s.actual
        ? (s.planned ? 'Plan ' + NL.fmtShort(s.planned) + '<br>' : '') + 'Done ' + NL.fmtShort(s.actual)
        : (s.planned ? 'Plan ' + NL.fmtShort(s.planned) : 'To be dated') + (i === curIndex ? '<br>' + (late ? '<span class="late">Running late</span>' : 'In progress') : '');
      return '<div class="st ' + cls + '"><i></i><span>' + esc(s.name) + '</span><em>' + right + '</em></div>';
    }).join('');

    var photos = x.photos.map(function (ph, i) {
      return '<div class="ph"' + (i >= PHOTOS_SHOWN ? ' hidden' : '') + '><button type="button" data-full="' + esc(NL.fileUrl(ph.path)) + '" aria-label="Open photo">' +
        '<img src="' + esc(NL.fileUrl(ph.path)) + '" alt="' + esc(ph.note || 'Site photo') + '" loading="lazy"></button>' +
        '<p><b>' + esc(NL.when(ph.taken_at)) + '</b>' + (ph.note ? ' · ' + esc(ph.note) : '') + '</p></div>';
    }).join('');
    var more = x.photos.length > PHOTOS_SHOWN ? '<button class="more" type="button" data-more>Show earlier photos (' + (x.photos.length - PHOTOS_SHOWN) + ')</button>' : '';

    function pend(side) {
      var items = x.pending.filter(function (i) { return i.side === side; });
      if (!items.length) return '<p class="empty">Nothing at the moment.</p>';
      return items.map(function (i) {
        return '<div class="pd"><span>' + esc(i.title) + '</span><em>' + (i.due_date ? (side === 'client' ? 'By ' : '') + NL.fmtShort(i.due_date) : '') + '</em></div>';
      }).join('');
    }

    var docs = x.documents.length ? x.documents.map(function (doc) {
      var url = NL.fileUrl(doc.path);
      var ext = (doc.path.split('.').pop() || 'file').slice(0, 4).toUpperCase();
      return url ? '<a class="doc" href="' + esc(url) + '" target="_blank" rel="noopener"><i>' + esc(ext) + '</i><span>' + esc(doc.title) + '</span><b>Open</b></a>'
                 : '<div class="doc"><i>PDF</i><span>' + esc(doc.title) + '</span></div>';
    }).join('') : '<p class="empty">Drawings, the schedule and the handover report will appear here.</p>';

    app.innerHTML = (x.demo ? '<div class="demo-note">Example link with sample data</div>' : '') + '<div class="tk">' +
      head({ title: p.name, addr: p.address, due: p.handover_date, updated: p.updated_at, back: x.group_token }) +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Progress</span><span class="eye">' + pct + '%</span></div>' +
      '<div class="bar' + (finished ? ' full' : '') + '"><i style="width:' + pct + '%"></i></div>' +
      '<div class="prog"><span>' + (finished ? 'All ' + total + ' stages complete' : 'Stage ' + (done + 1) + ' of ' + total) + '</span><b>' + esc(finished ? 'Handed over' : p.current || '') + '</b></div></section>' +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Stages</span><span class="eye">Planned · actual</span></div>' + st + '</section>' +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Site photos</span><span class="eye">Latest first</span></div>' + (photos || '<p class="empty">Site photos will appear here from the first site visit.</p>') + more + '</section>' +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Pending</span></div><div class="sub">Waiting on you</div>' + pend('client') +
      '<div class="sub" style="margin-top:14px">Pending from us</div>' + pend('us') + '</section>' +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Documents</span></div>' + docs + '</section>' +
      pmCard(p.pm_name, p.pm_phone, 'Project manager, Nikaasi Retail') +
      footer(x.demo) + '</div>';
    document.title = p.name + ' | Nikaasi Live';
  }

  function renderClient(x) {
    var ps = x.projects;
    var done = ps.reduce(function (a, p) { return a + (p.done || 0); }, 0), total = ps.reduce(function (a, p) { return a + (p.total || 10); }, 0);
    var pct = total ? Math.round(done / total * 100) : 0;
    var handed = ps.filter(function (p) { return p.done >= p.total; }).length;
    var next = ps.filter(function (p) { return p.done < p.total && p.handover_date; })
      .sort(function (a, b) { return a.handover_date < b.handover_date ? -1 : 1; })[0];
    var updated = ps.reduce(function (a, p) { return !a || p.updated_at > a ? p.updated_at : a; }, null);
    var rows = ps.map(function (p) {
      var pp = Math.round((p.done || 0) / (p.total || 10) * 100), fin = p.done >= p.total;
      return '<a class="store" href="#' + esc(p.token) + '"><div class="top"><b>' + esc(p.name) + '</b><small>' + esc(fin ? 'Handed over' : (p.current || '')) + '</small></div>' +
        '<div class="bar' + (fin ? ' full' : '') + '"><i style="width:' + pp + '%"></i></div>' +
        '<div class="meta"><span>' + pp + '%</span><span>' + (p.handover_date ? (fin ? 'Handed over ' : 'Handover ') + NL.fmtShort(p.handover_date) : '') + ' &rsaquo;</span></div></a>';
    }).join('');
    var pending = x.pending.length ? x.pending.map(function (i) {
      return '<div class="pd"><span>' + esc(i.title) + '<small>' + esc(i.project) + '</small></span><em>' + (i.due_date ? 'By ' + NL.fmtShort(i.due_date) : '') + '</em></div>';
    }).join('') : '<p class="empty">Nothing at the moment.</p>';

    app.innerHTML = (x.demo ? '<div class="demo-note">Example link with sample data</div>' : '') + '<div class="tk">' +
      head({ title: x.client.name, addr: ps.length + (ps.length === 1 ? ' store' : ' stores'), updated: updated,
             due: next && next.handover_date, dueLabel: 'Next handover', dueText: next ? next.name + ', ' + NL.fmtLong(next.handover_date) : '' }) +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Overall</span><span class="eye">' + pct + '%</span></div><div class="bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="prog"><span>' + handed + ' of ' + ps.length + ' handed over</span><b>' + (ps.length - handed) + ' in progress</b></div></section>' +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Your stores</span><span class="eye">Tap for details</span></div>' + (rows || '<p class="empty">No stores yet.</p>') + '</section>' +
      '<section class="tk-card"><div class="tk-t"><span class="eye">Waiting on you</span></div>' + pending + '</section>' +
      (x.pm ? pmCard(x.pm.name, x.pm.phone, 'Rollout manager, Nikaasi Retail') : '') +
      footer(x.demo) + '</div>';
    document.title = x.client.name + ' | Nikaasi Live';
  }

  function load() {
    var t = token();
    window.scrollTo(0, 0);
    if (!t) { state('Link incomplete', 'This page needs the full link we shared with you. Please open it again from WhatsApp, or ask your project manager to resend it.'); return; }
    NL.getTracking(t).then(function (x) {
      if (!x) { state('Link not found', 'This link is not active. Please check you have the full link, or ask your project manager to resend it.'); return; }
      if (x.type === 'client') renderClient(x); else renderProject(x);
    }).catch(function (e) {
      if (e && e.message === 'not-configured') state('Not set up yet', 'Nikaasi Live has not been connected to its database yet. <a href="#demo">See an example link</a>.');
      else state('Could not load', 'The connection may be weak. <a href="#' + esc(t) + '" onclick="location.reload();return false">Try again</a>.');
    });
  }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-full]');
    if (b) { var lb = document.getElementById('lb'); lb.querySelector('img').src = b.dataset.full; lb.classList.add('on'); lb.querySelector('button').focus(); return; }
    if (e.target.closest('[data-more]')) {
      app.querySelectorAll('.ph[hidden]').forEach(function (n) { n.hidden = false; });
      e.target.closest('[data-more]').remove();
    }
  });
  var lb = document.getElementById('lb');
  function closeLb() { lb.classList.remove('on'); lb.querySelector('img').src = ''; }
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'BUTTON') closeLb(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLb(); });

  window.addEventListener('hashchange', load);
  load();
})();
