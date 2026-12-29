/* =========================================================
   nobug256 · personal site scripts
   vanilla JS, no dependencies
   ========================================================= */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. theme ---------- */
  var THEME_KEY = 'nobug256-theme';
  var themeToggle = doc.getElementById('themeToggle');

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
  }

  (function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
    if (saved === 'light' || saved === 'dark') {
      root.setAttribute('data-theme', saved);
    } else if (window.matchMedia('(prefers-color-scheme: light)').matches) {
      root.setAttribute('data-theme', 'light');
    }
  })();

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      showToast(next === 'light' ? '已切换到浅色主题' : '已切换到深色主题');
    });
  }

  /* ---------- 2. nav scroll state ---------- */
  var nav = doc.getElementById('nav');
  var progress = doc.getElementById('scrollProgress');

  function onScroll() {
    var y = window.scrollY || doc.documentElement.scrollTop || 0;
    if (nav) nav.classList.toggle('scrolled', y > 12);

    if (progress) {
      var h = doc.documentElement.scrollHeight - window.innerHeight;
      var ratio = h > 0 ? Math.min(1, Math.max(0, y / h)) : 0;
      progress.style.transform = 'scaleX(' + ratio + ')';
    }
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      onScroll();
      ticking = false;
    });
  }, { passive: true });
  onScroll();

  /* ---------- 3. mobile menu ---------- */
  var menuBtn = doc.getElementById('menuBtn');
  var navLinks = doc.getElementById('navLinks');

  function closeMenu() {
    if (!navLinks || !menuBtn) return;
    navLinks.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }

  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = navLinks.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    navLinks.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });

    doc.addEventListener('click', function (e) {
      if (!navLinks.classList.contains('open')) return;
      if (navLinks.contains(e.target) || menuBtn.contains(e.target)) return;
      closeMenu();
    });

    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });
  }

  /* ---------- 4. typing effect ---------- */
  var typedEl = doc.getElementById('typed');
  var PHRASES = [
    'Kotlin / Compose Multiplatform 开发者',
    '写 Minecraft 启动器',
    '写多线程下载库 segpull',
    '偶尔补一个图形界面',
    '努力做到 0 个 Bug'
  ];

  if (typedEl) {
    if (reduceMotion) {
      typedEl.textContent = PHRASES[0];
    } else {
      var pi = 0, ci = 0, deleting = false;

      (function tick() {
        var current = PHRASES[pi];
        var delay;

        if (!deleting) {
          ci++;
          typedEl.textContent = current.slice(0, ci);
          if (ci >= current.length) {
            deleting = true;
            delay = 1600;
          } else {
            delay = 55 + Math.random() * 45;
          }
        } else {
          ci--;
          typedEl.textContent = current.slice(0, ci);
          if (ci <= 0) {
            deleting = false;
            pi = (pi + 1) % PHRASES.length;
            delay = 320;
          } else {
            delay = 26;
          }
        }
        window.setTimeout(tick, delay);
      })();
    }
  }

  /* ---------- 5. reveal on scroll ---------- */
  var reveals = Array.prototype.slice.call(doc.querySelectorAll('.reveal'));

  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('in'); });
  } else {
    // stagger siblings that enter together
    var counters = new WeakMap();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var parent = el.parentElement;
        var n = counters.get(parent) || 0;
        counters.set(parent, n + 1);
        el.style.setProperty('--d', Math.min(n * 90, 540) + 'ms');
        el.classList.add('in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    reveals.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 6. active nav link ---------- */
  var sections = Array.prototype.slice.call(doc.querySelectorAll('main section[id]'));
  var links = Array.prototype.slice.call(doc.querySelectorAll('.nav-link'));

  function setActive(id) {
    links.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('data-nav') === id);
    });
  }

  if (sections.length && links.length && 'IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---------- 7. card glow follows pointer ---------- */
  var glowCards = Array.prototype.slice.call(doc.querySelectorAll('.card'));

  glowCards.forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
    });
  });

  /* ---------- 8. copy QQ ---------- */
  var copyBtn = doc.getElementById('copyQQ');
  var qqValue = doc.getElementById('qqValue');

  function fallbackCopy(text) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    doc.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
    doc.body.removeChild(ta);
    return ok;
  }

  if (copyBtn && qqValue) {
    copyBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var text = (qqValue.textContent || '').trim();

      function done(ok) {
        if (ok) {
          copyBtn.classList.add('copied');
          showToast('QQ 号已复制：' + text);
          window.setTimeout(function () { copyBtn.classList.remove('copied'); }, 1600);
        } else {
          showToast('复制没成功，手动记一下：' + text);
        }
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
      } else {
        done(fallbackCopy(text));
      }
    });
  }

  /* ---------- 9. toast ---------- */
  var toastEl = doc.getElementById('toast');
  var toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2200);
  }

  /* ---------- 10. footer year ---------- */
  var yearEl = doc.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

})();
