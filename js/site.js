/* Nikaasi Ventures site script: menu, "Talk to us" dialog, forms, filters */
(function () {
  'use strict';

  // Optional: set to a form endpoint (e.g. Formspree, a CRM webhook or your own API) to receive submissions.
  // Leave empty to go straight to the thank-you page (no data is sent anywhere).
  // Forms are emailed to Nikaasi through FormSubmit (formsubmit.co). The very first submission sends
  // an activation email to this address; click the link in it once, and every form after that arrives.
  var FORM_TO = 'info@nikaasiventures.com';
  var FORM_ENDPOINT = 'https://formsubmit.co/ajax/' + FORM_TO;
  var SUBJECTS = { home: 'Website enquiry (home page)', retail: 'Nikaasi Retail enquiry', medtech: 'Nikaasi MedTech enquiry',
    notify: 'Nikaasi MedTech: notify me at launch', contact: 'Website enquiry (contact page)', talk: 'Talk to us (website)', partner: 'Partner with us (website)' };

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
    // a hidden field people never see; automated spam fills it in
    var hp = document.createElement('input');
    hp.type = 'text'; hp.name = '_honey'; hp.tabIndex = -1; hp.autocomplete = 'off'; hp.setAttribute('aria-hidden', 'true');
    hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    form.appendChild(hp);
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
      if (hp.value) { next(); return; }
      var data = new FormData(form);
      data.delete('_honey');
      data.append('Form', form.dataset.form); data.append('Page', page);
      data.append('_subject', SUBJECTS[form.dataset.form] || 'Website form');
      data.append('_template', 'table'); data.append('_captcha', 'false');
      fetch(FORM_ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json().catch(function () { return {}; }); })
        .then(function (j) { if (j && (j.success === false || j.success === 'false') && !/activat/i.test(j.message || '')) throw new Error(j.message); next(); })
        .catch(function () {
          if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
          var m = form.querySelector('.form-msg');
          if (!m) { m = document.createElement('p'); m.className = 'form-msg'; form.appendChild(m); }
          m.textContent = 'Sorry, that did not send. Please try again, or message us on WhatsApp at +91 99105 95009.';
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

/* ---------- Motion: scroll reveals, counters, Nikaasi Live demo, process circle ---------- */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  function onView(els, fn, opts) {
    els = Array.prototype.slice.call(els);
    if (!els.length) return;
    if (!hasIO || rm) { els.forEach(fn); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } });
    }, opts || { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  // reveal blocks, bars, the network map and the shield
  onView(document.querySelectorAll('[data-reveal],[data-bars],.nmap-net,.shx'), function (el) { el.classList.add('in'); });

  // count-up numbers
  onView(document.querySelectorAll('[data-count]'), function (el) {
    var end = parseInt(el.dataset.count, 10), t0 = null, dur = 1300;
    if (rm || end < 2) { el.textContent = end; return; }
    el.textContent = '0';
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }, { threshold: 0.6 });

  // Nikaasi Live demo: WhatsApp message -> tap the link -> the project page
  var demo = document.querySelector('[data-demo]');
  if (demo && !rm) {
    var scr = demo.querySelector('.lvd-scr');
    var steps = document.querySelectorAll('.dsteps li');
    var T = [700, 1500, 1900, 1000, 900, 1900, 2100, 1900, 3000]; // time spent in states 0..8
    var STEP_OF = [0, 0, 0, 1, 1, 2, 2, 3, 3], FIRST = [0, 3, 5, 7];
    var s = 0, timer = null, visible = false;
    function scrollTo(sel) {
      var el = scr.querySelector(sel);
      if (el) scr.scrollTo({ top: Math.max(0, el.offsetTop - 70), behavior: 'smooth' });
    }
    function show(n) {
      s = n;
      demo.setAttribute('data-s', String(n));
      steps.forEach(function (li, i) { li.classList.toggle('on', i === STEP_OF[n]); });
      if (n <= 4) scr.scrollTop = 0;
      if (n === 6) scrollTo('.lvd-photos');
      if (n === 7) scrollTo('.lvd-pend');
    }
    function tick() {
      clearTimeout(timer);
      if (!visible) return;
      timer = setTimeout(function () { show((s + 1) % T.length); tick(); }, T[s]);
    }
    show(0);
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) tick(); else clearTimeout(timer);
    }, { threshold: 0.35 }).observe(demo);
    demo.querySelector('.lvd-replay').addEventListener('click', function () { show(0); tick(); });
    document.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () { show(FIRST[+b.dataset.go]); tick(); });
    });
  } else if (demo) {
    var rp = demo.querySelector('.lvd-replay'); if (rp) rp.hidden = true;
  }

  // How we work: the circle (desktop) or vertical flow (phones)
  var cyc = document.querySelector('[data-cycle]');
  if (cyc) {
    var nodes = Array.prototype.slice.call(cyc.querySelectorAll('.cyc-s'));
    var N = nodes.length, track = cyc.closest('.cyc-track'), list = cyc.querySelector('.cyc-list');
    var cn = document.getElementById('cyc-cn'), ct = document.getElementById('cyc-ct'), cd = document.getElementById('cyc-cd'), cc = cyc.querySelector('.cyc-c');
    var shown = 0, active = -1, picked = false;
    function setActive(i) {
      if (i === active || i < 0) return;
      active = i;
      nodes.forEach(function (n, j) { n.classList.toggle('on', j === i); });
      var nd = nodes[i];
      cn.textContent = i === N - 1 ? 'After handover' : 'Step ' + (i < 9 ? '0' : '') + (i + 1);
      ct.textContent = nd.querySelector('.cyc-l b').textContent;
      cd.textContent = nd.querySelector('.cyc-p').textContent;
      cc.classList.remove('flip'); void cc.offsetWidth; cc.classList.add('flip');
    }
    function setShown(k) {
      if (k === shown) return;
      shown = k;
      nodes.forEach(function (n, j) { n.classList.toggle('shown', j < k); });
      cyc.classList.toggle('started', k > 0);
      cyc.style.setProperty('--p', k <= 1 ? 0 : (k - 1) / (N - 1));
      if (k > 0 && !picked) setActive(k - 1);
    }
    nodes.forEach(function (n, j) {
      n.querySelector('button').addEventListener('click', function () { picked = true; setActive(j); });
    });
    var desk = matchMedia('(min-width: 861px)');
    var scrollMode = !rm && hasIO && desk.matches && window.innerHeight >= 640;
    if (rm || !hasIO) { setShown(N); setActive(0); }
    else if (scrollMode) {
      root.classList.add('cyc-scroll');
      var onScroll = function () {
        var r = track.getBoundingClientRect();
        var k = 0;
        if (r.top < window.innerHeight * 0.55) {
          var p = Math.min(1, Math.max(0, (90 - r.top) / Math.max(1, r.height - window.innerHeight)));
          k = Math.min(N, Math.floor(p * (N + 0.5)) + 1);
        }
        setShown(k);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    } else if (desk.matches) {
      onView([cyc], function () {
        var k = 0; (function nxt() { setShown(++k); if (k < N) setTimeout(nxt, 260); })();
      });
    } else {
      setActive(0);
      onView(nodes, function (n) {
        n.classList.add('shown');
        var last = nodes.filter(function (x) { return x.classList.contains('shown'); }).pop();
        list.style.setProperty('--fill', (last.offsetTop + 30) + 'px');
      }, { threshold: 0.6 });
    }
  }
})();
