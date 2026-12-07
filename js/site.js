/* Nikaasi Ventures site script: menu, "Talk to us" dialog, forms, filters */
(function () {
  'use strict';

  // Optional: set to a form endpoint (e.g. Formspree, a CRM webhook or your own API) to receive submissions.
  // Leave empty to go straight to the thank-you page (no data is sent anywhere).
  var FORM_ENDPOINT = '';

  var page = location.pathname.split('/').pop() || 'index.html';
  var hd = document.querySelector('.site-hd');

  // mark the current page in the navigation
  document.querySelectorAll('.site-hd a[href]').forEach(function (a) {
    var h = a.getAttribute('href').split('#')[0];
    if (h === page) a.setAttribute('aria-current', 'page');
  });

  // mobile menu
  var burger = document.querySelector('.burger');
  if (burger && hd) {
    burger.addEventListener('click', function () {
      var open = hd.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
  }

  // header shadow once scrolled
  function onScroll() { if (hd) hd.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // "Talk to us" dialog
  var dlg = document.getElementById('talk');
  function openTalk(e) {
    if (!dlg || typeof dlg.showModal !== 'function') return; // falls back to the contact page
    if (e) e.preventDefault();
    if (hd) { hd.classList.remove('open'); }
    if (!dlg.open) dlg.showModal();
    document.body.classList.add('modal-open');
    var first = dlg.querySelector('input');
    if (first) setTimeout(function () { first.focus(); }, 30);
  }
  document.querySelectorAll('[data-talk]').forEach(function (a) { a.addEventListener('click', openTalk); });
  if (dlg) {
    dlg.addEventListener('close', function () { document.body.classList.remove('modal-open'); });
    dlg.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }
  if (location.hash === '#talk') openTalk();

  // forms
  function fieldOk(el) {
    var v = (el.value || '').trim();
    if (el.required && !v) return false;
    if (v && el.type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (v && el.type === 'tel') return v.replace(/\D/g, '').length >= 10;
    return true;
  }
  function msgFor(el) {
    if (!(el.value || '').trim()) return 'Please fill this in.';
    if (el.type === 'email') return 'Please enter a valid email address.';
    if (el.type === 'tel') return 'Please enter a 10-digit phone number.';
    return 'Please check this field.';
  }
  document.querySelectorAll('form[data-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = null;
      form.querySelectorAll('input,select,textarea').forEach(function (el) {
        var lab = el.closest('label');
        var old = lab && lab.querySelector('.err'); if (old) old.remove();
        el.classList.remove('invalid'); el.removeAttribute('aria-invalid');
        if (!fieldOk(el)) {
          el.classList.add('invalid'); el.setAttribute('aria-invalid', 'true');
          if (lab) { var s = document.createElement('span'); s.className = 'err'; s.textContent = msgFor(el); lab.appendChild(s); }
          if (!bad) bad = el;
        }
      });
      if (bad) { bad.focus(); return; }
      var btn = form.querySelector('[type=submit]');
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Sending…'; }
      var next = function () { location.href = 'thank-you.html'; };
      if (!FORM_ENDPOINT) { next(); return; }
      var data = new FormData(form); data.append('form', form.dataset.form); data.append('page', page);
      fetch(FORM_ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); next(); })
        .catch(function () {
          if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
          var m = form.querySelector('.form-msg');
          if (!m) { m = document.createElement('p'); m.className = 'form-msg'; form.appendChild(m); }
          m.textContent = 'Sorry, that did not send. Please try again, or message us on WhatsApp at +91 96500 76502.';
        });
    });
  });

  // Insights / Projects filters
  document.querySelectorAll('[data-filter]').forEach(function (bar) {
    var list = document.querySelector('[data-list="' + bar.dataset.filter + '"]');
    if (!list) return;
    var tabs = bar.querySelectorAll('button');
    function pick(btn) {
      tabs.forEach(function (t) { var on = t === btn; t.classList.toggle('on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); });
      var v = btn.dataset.value;
      Array.prototype.forEach.call(list.children, function (c) { c.hidden = !(v === 'all' || c.dataset.kind === v); });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (n) { var j = (i + n + tabs.length) % tabs.length; tabs[j].focus(); pick(tabs[j]); }
      });
    });
  });
})();

/* If the map embed is blocked (e.g. by a content security policy), show the static address card instead. */
document.addEventListener('securitypolicyviolation', function (e) {
  if (/frame/.test(e.violatedDirective || '')) {
    document.querySelectorAll('.map-c iframe').forEach(function (f) { f.remove(); });
  }
});
