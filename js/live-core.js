/* Nikaasi Live: shared helpers for the client link (track.html) and the admin page (admin.html). */
(function () {
  'use strict';
  var cfg = window.NIKAASI_LIVE || {};
  var configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
  var sb = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nikaasi-live-auth' }
  }) : null;

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // 'YYYY-MM-DD' -> local date (never parsed as UTC)
  function d(iso) { if (!iso) return null; var p = String(iso).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function today() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  function fmtShort(iso) { var x = d(iso); return x ? x.getDate() + ' ' + MONTHS[x.getMonth()] : ''; }
  function fmtLong(iso) { var x = d(iso); return x ? x.getDate() + ' ' + MONTHS_LONG[x.getMonth()] + ' ' + x.getFullYear() : ''; }
  function daysLeft(iso) { var x = d(iso); return x ? Math.round((x - today()) / 86400000) : null; }
  function isoLocal(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
  function addDays(n) { var t = today(); t.setDate(t.getDate() + n); return isoLocal(t); }
  function time12(dt) { var h = dt.getHours(), m = String(dt.getMinutes()).padStart(2, '0'); return (h % 12 || 12) + ':' + m + ' ' + (h < 12 ? 'am' : 'pm'); }
  function when(ts) {
    if (!ts) return '';
    var dt = new Date(ts), day = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    var diff = Math.round((today() - day) / 86400000);
    var label = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : dt.getDate() + ' ' + MONTHS[dt.getMonth()];
    return label + ', ' + time12(dt);
  }
  function fileUrl(path) {
    if (!path) return '';
    if (/^(https?:|img\/|data:)/.test(path)) return path;
    return sb ? sb.storage.from(cfg.BUCKET || 'live').getPublicUrl(path).data.publicUrl : '';
  }
  function phoneDigits(p) { var x = String(p || '').replace(/\D/g, ''); if (x.length === 10) x = '91' + x; return x; }

  /* ---------- example data, shown at track.html#demo and #demo-rollout ---------- */
  function demo(token) {
    var stages = [
      ['Site visit', -36, -36], ['Design & drawings', -28, -26], ['Quote & schedule', -24, -24],
      ['Approvals', -18, -17], ['Civil work', 10, null], ['Production', 23, null],
      ['Quality check', 29, null], ['MEP', 35, null], ['Installation & snags', 42, null], ['Handover', 45, null]
    ];
    var now = new Date();
    var at = function (dayOffset, h, m) { var t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, h, m); return t.toISOString(); };
    if (token === 'demo-rollout') {
      var proj = function (tok, name, addr, due, done, current) {
        return { token: tok, name: name, address: addr, handover_date: addDays(due), done: done, total: 10, current: current, updated_at: at(0, 18, 40) };
      };
      return {
        type: 'client', demo: true, client: { name: 'Store rollout, 4 stores' },
        pm: { name: 'Karan Mehta', phone: '+91 96500 76502' },
        pending: [
          { project: 'Noida, Sector 18', title: 'Approve the signage proof', due_date: addDays(3) },
          { project: 'Jaipur, C-Scheme', title: 'Confirm site access dates', due_date: addDays(6) }
        ],
        projects: [
          proj('demo-noida', 'Noida, Sector 18', 'Shop 22, Sector 18 market, Noida', 20, 8, 'Installation & snags'),
          proj('demo', 'Gurugram, Sector 29', 'Unit G-14, Sector 29, Gurugram', 45, 4, 'Civil work'),
          proj('demo-jaipur', 'Jaipur, C-Scheme', 'C-Scheme, Jaipur', 68, 2, 'Quote & schedule'),
          proj('demo-chd', 'Chandigarh, Sector 17', 'SCO 41, Sector 17, Chandigarh', -8, 10, null)
        ]
      };
    }
    return {
      type: 'project', demo: true, group_token: 'demo-rollout',
      project: { token: 'demo', name: 'Fashion store fit-out', address: 'Unit G-14, Sector 29, Gurugram', handover_date: addDays(45),
                 done: 4, total: 10, current: 'Civil work', updated_at: at(0, 18, 40), pm_name: 'Karan Mehta', pm_phone: '+91 96500 76502' },
      stages: stages.map(function (s) { return { name: s[0], planned: addDays(s[1]), actual: s[2] == null ? null : addDays(s[2]) }; }),
      photos: [
        { id: 'ph1', path: 'img/fitout-work.jpg', note: 'Ceiling framing finished in the main sales area. Conduits laid ahead of boarding.', taken_at: at(0, 18, 12) },
        { id: 'ph2', path: 'img/shell-space.jpg', note: 'Partition lines marked out to the approved layout.', taken_at: at(0, 11, 30) },
        { id: 'ph3', path: 'img/carpenter-in.jpg', note: 'Display unit tops sanded at the workshop, ready for polish.', taken_at: at(-1, 17, 45) }
      ],
      pending: [
        { id: 'pd1', side: 'client', title: 'Approve the floor tile sample', due_date: addDays(2) },
        { id: 'pd2', side: 'client', title: 'Confirm the fascia signage text', due_date: addDays(4) },
        { id: 'pd3', side: 'client', title: 'Second milestone payment', due_date: addDays(7) },
        { id: 'pd4', side: 'us', title: 'Revised MEP drawing', due_date: addDays(3) },
        { id: 'pd5', side: 'us', title: 'Fixture shop drawings', due_date: addDays(6) }
      ],
      comments: [
        { id: 'c1', reply_to: null, photo_id: 'ph3', pending_id: null, about: 'Display unit tops sanded at the workshop, ready for polish.', from_team: false,
          author_name: 'Riya (store manager)', body: 'Can the display tops be a shade lighter than the sample? The store lighting is warm.', created_at: at(-1, 19, 5) },
        { id: 'c2', reply_to: 'c1', photo_id: null, pending_id: null, about: null, from_team: true,
          author_name: 'Karan Mehta', body: 'Yes. The workshop will polish one top a shade lighter and we will share a photo tomorrow before doing the rest.', created_at: at(-1, 20, 15) },
        { id: 'c3', reply_to: null, photo_id: null, pending_id: null, about: null, from_team: false,
          author_name: 'Riya (store manager)', body: 'Mall fit-out team says no drilling after 10 pm this week.', created_at: at(0, 10, 20) }
      ],
      documents: [
        { title: 'Approved layout drawing', path: '' },
        { title: 'Project schedule', path: '' }
      ]
    };
  }

  function getTracking(token) {
    if (/^demo/.test(token)) {
      var x = demo(token === 'demo-rollout' ? 'demo-rollout' : 'demo');
      return Promise.resolve(x);
    }
    if (!sb) return Promise.reject(new Error('not-configured'));
    return sb.rpc('get_tracking', { p_token: token }).then(function (r) {
      if (r.error) throw r.error;
      return r.data;
    });
  }

  // a client's comment or remark (project links only)
  function addComment(token, name, body, photoId, pendingId) {
    if (/^demo/.test(token)) {
      return Promise.resolve({ id: 'demo-' + Date.now(), reply_to: null, photo_id: photoId || null, pending_id: photoId ? null : (pendingId || null),
        about: null, from_team: false, author_name: name, body: body, created_at: new Date().toISOString(), demo: true });
    }
    if (!sb) return Promise.reject(new Error('not-configured'));
    return sb.rpc('add_comment', { p_token: token, p_name: name, p_body: body, p_photo: photoId || null, p_pending: pendingId || null }).then(function (r) {
      if (r.error) throw r.error;
      return r.data;
    });
  }

  window.NL = {
    sb: sb, configured: configured, cfg: cfg, esc: esc, fmtShort: fmtShort, fmtLong: fmtLong, daysLeft: daysLeft,
    when: when, fileUrl: fileUrl, phoneDigits: phoneDigits, getTracking: getTracking, addComment: addComment, addDays: addDays, isoLocal: isoLocal
  };
})();
