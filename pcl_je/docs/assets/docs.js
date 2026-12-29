/* =========================================================
   PCL-JE docs scripts · vanilla JS, no dependencies
   ========================================================= */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var THEME_KEY = 'nobug256-theme';
  var SIDEBAR_KEY = 'pcl-je-sidebar-collapsed';
  var mobileMq = window.matchMedia('(max-width: 900px)');

  /* ---------- 1. theme (shared key with main site) ---------- */
  (function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
    if (saved === 'light' || saved === 'dark') {
      root.setAttribute('data-theme', saved);
    } else if (window.matchMedia('(prefers-color-scheme: light)').matches) {
      root.setAttribute('data-theme', 'light');
    }
  })();

  var themeBtn = doc.getElementById('docThemeToggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- 2. sidebar collapse / drawer ---------- */
  var body = doc.body;
  var toggleBtn = doc.getElementById('sidebarToggle');
  var collapseBtn = doc.getElementById('sidebarCollapse');
  var stubBtn = doc.getElementById('sidebarStub');

  function setCollapsed(collapsed) {
    body.classList.toggle('sidebar-collapsed', !!collapsed);
    try { localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  (function initSidebar() {
    var saved = null;
    try { saved = localStorage.getItem(SIDEBAR_KEY); } catch (e) { /* ignore */ }
    if (saved === '1') body.classList.add('sidebar-collapsed');
  })();

  if (collapseBtn) collapseBtn.addEventListener('click', function () { setCollapsed(true); });
  if (stubBtn) stubBtn.addEventListener('click', function () { setCollapsed(false); });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (mobileMq.matches) {
        body.classList.toggle('sidebar-open');
      } else {
        body.classList.toggle('sidebar-collapsed');
        try {
          localStorage.setItem(SIDEBAR_KEY, body.classList.contains('sidebar-collapsed') ? '1' : '0');
        } catch (err) { /* ignore */ }
      }
    });
  }

  doc.addEventListener('click', function (e) {
    if (!mobileMq.matches || !body.classList.contains('sidebar-open')) return;
    var sidebar = doc.getElementById('docSidebar');
    if (sidebar && sidebar.contains(e.target)) return;
    if (toggleBtn && toggleBtn.contains(e.target)) return;
    body.classList.remove('sidebar-open');
  });

  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') body.classList.remove('sidebar-open');
    if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test((doc.activeElement || {}).tagName || '')) {
      var search = doc.getElementById('docSearch');
      if (search) { e.preventDefault(); search.focus(); }
    }
  });

  /* ---------- 3. sidebar search filter ---------- */
  var search = doc.getElementById('docSearch');
  var searchBox = search ? search.closest('.sidebar-search') : null;
  var nav = doc.getElementById('docNav');

  function applyFilter(raw) {
    if (!nav) return;
    var q = (raw || '').trim().toLowerCase();
    var groups = nav.querySelectorAll('.nav-group');
    var total = 0;

    groups.forEach(function (group) {
      var items = group.querySelectorAll('li');
      var visible = 0;
      items.forEach(function (li) {
        var item = li.querySelector('.nav-item');
        var hay = ((item && (item.getAttribute('data-title') || '') + ' ' + (item.getAttribute('data-path') || '')) || '').toLowerCase();
        var hit = !q || hay.indexOf(q) !== -1;
        li.classList.toggle('hidden', !hit);
        if (hit) visible++;
      });
      total += visible;
      group.classList.toggle('hidden', visible === 0);
      if (q) group.open = visible > 0;
    });

    if (nav) nav.parentElement.classList.toggle('sidebar-empty', total === 0);
    if (searchBox) searchBox.classList.toggle('has-value', q.length > 0);
  }

  if (search) {
    search.addEventListener('input', function () { applyFilter(search.value); });
  }
  var clearBtn = doc.getElementById('docSearchClear');
  if (clearBtn && search) {
    clearBtn.addEventListener('click', function () {
      search.value = '';
      applyFilter('');
      search.focus();
    });
  }

  /* ---------- 4. copy button on code blocks ---------- */
  Array.prototype.forEach.call(doc.querySelectorAll('.doc-article pre'), function (pre) {
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-code-btn';
    btn.textContent = '复制';
    btn.setAttribute('aria-label', '复制代码');
    btn.addEventListener('click', function () {
      var code = pre.querySelector('code');
      var text = (code || pre).innerText;
      function done(ok) {
        btn.textContent = ok ? '已复制' : '复制失败';
        btn.classList.toggle('copied', ok);
        window.setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('copied');
        }, 1500);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        var ta = doc.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        doc.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = doc.execCommand('copy'); } catch (err) { ok = false; }
        doc.body.removeChild(ta);
        done(ok);
      }
    });
    pre.appendChild(btn);
  });

  /* ---------- 5. TOC scrollspy ---------- */
  var tocLinks = Array.prototype.slice.call(doc.querySelectorAll('.doc-toc a'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    var headings = [];
    tocLinks.forEach(function (a) {
      var id = decodeURIComponent((a.getAttribute('href') || '').replace(/^#/, ''));
      byId[id] = a;
      var el = doc.getElementById(id);
      if (el) headings.push(el);
    });

    function setActive(id) {
      tocLinks.forEach(function (a) {
        var target = decodeURIComponent((a.getAttribute('href') || '').replace(/^#/, ''));
        a.classList.toggle('active', target === id);
      });
    }

    var visible = {};
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        visible[entry.target.id] = entry.isIntersecting;
      });
      for (var i = 0; i < headings.length; i++) {
        if (visible[headings[i].id]) { setActive(headings[i].id); break; }
      }
    }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });

    headings.forEach(function (h) { spy.observe(h); });
  }
})();
