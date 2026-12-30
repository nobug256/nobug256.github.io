/* =========================================================
   nobug256 · newyear
   vanilla JS, no dependencies
   ========================================================= */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU = Math.PI * 2;
  var SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun",serif';

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function uid() { return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function hashStr(str) {
    var h = 0;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
  }
  function storageGet(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) { return fallback; }
  }
  function storageSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function make(tag, className, text) {
    var el = doc.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }
  function isEditable(target) {
    if (!target) return false;
    var tag = (target.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
  }

  var WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  function formatRelative(ts) {
    var diff = Date.now() - Number(ts || 0);
    if (diff < 0) diff = 0;
    var min = Math.floor(diff / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return min + ' 分钟前';
    var hrs = Math.floor(min / 60);
    if (hrs < 24) return hrs + ' 小时前';
    var days = Math.floor(hrs / 24);
    if (days < 7) return days + ' 天前';
    return formatDay(ts, false);
  }

  function formatDay(ts, full) {
    var d = new Date(Number(ts) || Date.now());
    if (full) return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
    var now = new Date();
    var prefix = d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '.' : '';
    return prefix + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }

  /* ---------- 1. toast ---------- */
  var toastEl = $('#toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('show'); }, 2500);
  }

  /* ---------- 2. theme (sync with main site) ---------- */
  var THEME_KEY = 'nobug256-theme';
  var themeToggle = $('#themeToggle');
  var metaTheme = $('meta[name="theme-color"]');

  function syncThemeMeta() {
    if (metaTheme) metaTheme.setAttribute('content', root.getAttribute('data-theme') === 'light' ? '#fbf3e7' : '#0a070d');
  }
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
    syncThemeMeta();
  }
  (function initTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);
      else if (window.matchMedia('(prefers-color-scheme: light)').matches) root.setAttribute('data-theme', 'light');
    } catch (e) { /* ignore */ }
    syncThemeMeta();
  })();
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      showToast(next === 'light' ? '已切换到浅色主题' : '已切换到深色主题');
    });
  }

  /* ---------- 3. scroll progress + nav state ---------- */
  var nav = $('#nav');
  var progress = $('#scrollProgress');
  function onScroll() {
    var y = window.scrollY || doc.documentElement.scrollTop || 0;
    if (nav) nav.classList.toggle('scrolled', y > 12);
    if (progress) {
      var h = doc.documentElement.scrollHeight - window.innerHeight;
      var ratio = h > 0 ? clamp(y / h, 0, 1) : 0;
      progress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { onScroll(); ticking = false; });
  }, { passive: true });
  onScroll();

  /* ---------- 4. mobile menu ---------- */
  var menuBtn = $('#menuBtn');
  var navLinks = $('#navLinks');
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
    navLinks.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    doc.addEventListener('click', function (e) {
      if (!navLinks.classList.contains('open')) return;
      if (navLinks.contains(e.target) || menuBtn.contains(e.target)) return;
      closeMenu();
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  }

  /* ---------- 5. reveal on scroll ---------- */
  var reveals = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('in'); });
  } else {
    var revealCounters = new WeakMap();
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var parent = el.parentElement;
        var n = revealCounters.get(parent) || 0;
        revealCounters.set(parent, n + 1);
        el.style.setProperty('--d', Math.min(n * 85, 420) + 'ms');
        el.classList.add('in');
        revealIO.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { revealIO.observe(el); });
  }

  /* ---------- 6. active nav link ---------- */
  var spyEls = $$('[data-spy]');
  var navLinkEls = $$('.nav-link[data-nav]');
  function setActiveNav(id) {
    navLinkEls.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-nav') === id); });
  }
  if (spyEls.length && navLinkEls.length && 'IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActiveNav(entry.target.id);
      });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    spyEls.forEach(function (el) { spy.observe(el); });
  }

  /* ---------- 7. fireworks canvas ---------- */
  var launchBurst = function () {};
  (function initFireworks() {
    var canvas = $('#fxCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var W = 0, H = 0, dpr = 1;
    var rockets = [], sparks = [];
    var palette = ['#ffc857', '#ff7a6b', '#ff9ec7', '#7dd3fc', '#fde68a', '#86efac', '#c4b5fd', '#ffb86b'];
    var nextAuto = 2600;
    var lastAuto = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    function launchRocket(opts) {
      opts = opts || {};
      if (!W || !H) return;
      var sx = W * (0.14 + Math.random() * 0.72);
      var sy = H + 12;
      var tx = typeof opts.x === 'number' ? opts.x : W * (0.2 + Math.random() * 0.6);
      var ty = typeof opts.y === 'number' ? opts.y : H * (0.16 + Math.random() * 0.28);
      var dur = 0.72 + Math.random() * 0.32;
      var ay = 190;
      rockets.push({
        sx: sx, sy: sy, x: sx, y: sy, px: sx, py: sy, tx: tx, ty: ty,
        vx: (tx - sx) / dur,
        vy: (ty - sy - 0.5 * ay * dur * dur) / dur,
        ay: ay, life: 0, dur: dur,
        color: opts.color || palette[Math.floor(Math.random() * palette.length)]
      });
    }

    function explode(x, y, color) {
      var count = reduceMotion ? 34 : 74 + Math.floor(Math.random() * 34);
      for (var i = 0; i < count; i++) {
        var angle = Math.random() * TAU;
        var speed = (reduceMotion ? 46 : 62) + Math.random() * (reduceMotion ? 90 : 215);
        var maxLife = 0.65 + Math.random() * 0.9;
        sparks.push({
          x: x, y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0, max: maxLife,
          color: Math.random() < 0.2 ? '#fff3dc' : color,
          size: 1.1 + Math.random() * 1.8
        });
      }
    }

    function launchBurstInner(count, opts) {
      count = count || 1;
      for (var i = 0; i < count; i++) {
        (function (idx) {
          window.setTimeout(function () {
            var o = {};
            if (opts) { o.x = opts.x; o.y = opts.y; o.color = opts.color; }
            launchRocket(o);
          }, idx * 175);
        })(i);
      }
    }
    launchBurst = launchBurstInner;

    var lastTs = 0;
    function frame(ts) {
      window.requestAnimationFrame(frame);
      if (doc.hidden) { lastTs = ts; return; }
      var dt = lastTs ? Math.min(0.036, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      if (!reduceMotion && window.scrollY < H * 1.15 && ts > nextAuto && ts - lastAuto > 3000) {
        lastAuto = ts;
        nextAuto = ts + 4200 + Math.random() * 3800;
        launchRocket({});
      }

      ctx.clearRect(0, 0, W, H);
      if (!rockets.length && !sparks.length) return;

      var light = root.getAttribute('data-theme') === 'light';
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';

      for (var i = rockets.length - 1; i >= 0; i--) {
        var r = rockets[i];
        r.px = r.x; r.py = r.y;
        r.life += dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += r.ay * dt;
        if (r.life >= r.dur) {
          explode(r.tx, r.ty, r.color);
          rockets.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.vx * 0.035, r.y - r.vy * 0.035);
        ctx.stroke();
        ctx.fillStyle = '#fff3dc';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 1.9, 0, TAU);
        ctx.fill();
      }

      var drag = Math.exp(-1.15 * dt);
      for (var j = sparks.length - 1; j >= 0; j--) {
        var p = sparks[j];
        p.life += dt;
        if (p.life >= p.max) { sparks.splice(j, 1); continue; }
        p.vx *= drag;
        p.vy = p.vy * drag + 56 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        var k = p.life / p.max;
        var alpha = Math.max(0, 1 - k);
        ctx.globalAlpha = alpha * 0.32;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.4, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - k * 0.35), 0, TAU);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    window.requestAnimationFrame(frame);
  })();

  var fireworksBtn = $('#fireworksBtn');
  if (fireworksBtn) {
    fireworksBtn.addEventListener('click', function () {
      launchBurst(4);
      showToast('烟花已点亮，愿新岁璀璨 ✦');
    });
  }

  /* ---------- 8. countdown ---------- */
  (function initCountdown() {
    var cd = {
      days: $('#cdDays'), hours: $('#cdHours'), minutes: $('#cdMinutes'), seconds: $('#cdSeconds')
    };
    var pillEl = $('#countdownPill');
    var dateEl = $('#countdownDate');
    var headingEl = $('#countdownHeading');
    var progressText = $('#yearProgressText');
    var progressBar = $('#yearProgressBar');
    var todayEl = $('#todayText');
    var nextEl = $('#nextDateText');
    if (!cd.days || !headingEl) return;

    var zeroAnnounced = false;
    var lastHeading = '';
    var lastTitle = '';

    function getTarget(now) {
      var y = now.getFullYear();
      if (now.getMonth() === 0 && now.getDate() === 1) {
        return { date: new Date(y, 0, 1, 0, 0, 0, 0), year: y, celebrate: true };
      }
      return { date: new Date(y + 1, 0, 1, 0, 0, 0, 0), year: y + 1, celebrate: false };
    }

    function setNum(el, val) {
      if (!el) return;
      if (el.textContent === val) return;
      el.textContent = val;
      el.classList.remove('tick');
      void el.offsetWidth;
      el.classList.add('tick');
    }

    function update() {
      var now = new Date();
      var info = getTarget(now);
      var diff = info.date.getTime() - now.getTime();
      var zero = diff <= 0;
      var totalSec = Math.max(0, Math.ceil(diff / 1000));
      var days = Math.floor(totalSec / 86400); totalSec -= days * 86400;
      var hours = Math.floor(totalSec / 3600); totalSec -= hours * 3600;
      var minutes = Math.floor(totalSec / 60);
      var seconds = totalSec - minutes * 60;

      setNum(cd.days, pad2(days));
      setNum(cd.hours, pad2(hours));
      setNum(cd.minutes, pad2(minutes));
      setNum(cd.seconds, pad2(seconds));

      var yearStr = String(info.year);
      $$('[data-target-year]').forEach(function (el) {
        if (el.textContent !== yearStr) el.textContent = yearStr;
      });

      var heading = zero
        ? '<b>' + yearStr + '</b> 新年快乐！'
        : '距离 <b>' + yearStr + '</b> 年元旦还有';
      if (heading !== lastHeading) { headingEl.innerHTML = heading; lastHeading = heading; }

      var dateText = yearStr + ' 年 1 月 1 日 · ' + WEEKDAYS[info.date.getDay()];
      if (dateEl && dateEl.textContent !== dateText) dateEl.textContent = dateText;
      if (pillEl) pillEl.textContent = zero ? '新年进行时' : '元旦倒计时';
      if (nextEl) nextEl.textContent = yearStr + '.01.01';
      if (todayEl) todayEl.textContent = '今天是 ' + now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日 · ' + WEEKDAYS[now.getDay()];

      var start = new Date(info.year - 1, 0, 1, 0, 0, 0, 0).getTime();
      var end = new Date(info.year, 0, 1, 0, 0, 0, 0).getTime();
      var pct = zero ? 100 : clamp(((now.getTime() - start) / (end - start)) * 100, 0, 100);
      if (progressBar) progressBar.style.width = pct.toFixed(2) + '%';
      if (progressText) progressText.textContent = pct.toFixed(1) + '%';

      var title = yearStr + ' 新年快乐 · nobug256';
      if (title !== lastTitle) { doc.title = title; lastTitle = title; }

      if (zero && info.celebrate && !zeroAnnounced) {
        zeroAnnounced = true;
        window.setTimeout(function () {
          launchBurst(5);
          showToast(yearStr + ' 新年快乐！愿新岁胜旧年 ✦');
        }, 500);
      }
    }

    update();
    window.setInterval(update, 500);
  })();

  /* ---------- 9. danmaku (live server + local fallback) ---------- */
  (function initDanmaku() {
    var stage = $('#danmakuStage');
    var layer = $('#danmakuLayer');
    var emptyEl = $('#danmakuEmpty');
    var countEl = $('#danmakuCount');
    var statusEl = $('#danmakuStatus');
    var statusTextEl = $('#danmakuStatusText');
    var card = $('#danmakuCard');
    var form = $('#danmakuForm');
    var input = $('#danmakuInput');
    var lenEl = $('#danmakuLen');
    var randomBtn = $('#danmakuRandom');
    var pauseBtn = $('#danmakuPause');
    if (!stage || !layer || !form || !input) return;

    var KEY = 'nobug256-newyear-danmaku-v1';
    var CLIENT_KEY = 'nobug256-newyear-client-id-v1';
    var COLORS = ['gold', 'red', 'pink', 'jade', 'sky', 'violet', 'cream'];
    var SEEDS = [
      { text: '新年快乐！愿新岁胜旧年', color: 'gold' },
      { text: (new Date().getFullYear() + 1) + '，请对我好一点', color: 'pink' },
      { text: '家人平安喜乐，万事顺遂', color: 'jade' },
      { text: '代码零 Bug，上线不加班', color: 'sky' },
      { text: '暴富暴瘦不脱发！', color: 'red' },
      { text: '想去的地方都能出发', color: 'violet' },
      { text: '考研上岸，一战成硕', color: 'cream' },
      { text: '新的一年也要好好吃饭', color: 'pink' },
      { text: '愿所有遗憾都是惊喜的铺垫', color: 'gold' },
      { text: '烟花向星辰，所愿皆成真', color: 'sky' }
    ];
    var RANDOM_LINES = [
      '新年快乐，万事胜意！', '新的一年，继续热爱生活', '愿所念皆如愿，所行化坦途',
      '暴富暴瘦不脱发', '好运正在派送中…', '愿家人平安健康', '新岁启封，万事可期',
      '今年也要去看一场烟花', '早点睡，多喝水，少生气', '前路浩浩荡荡，万事尽可期待'
    ];

    var localList = storageGet(KEY, null);
    if (!Array.isArray(localList) || !localList.length) {
      localList = SEEDS.slice();
      storageSet(KEY, localList);
    }

    var liveCfg = window.NEWYEAR_LIVE || null;
    var liveBase = normalizeBase(liveCfg && liveCfg.base);
    var liveConfigured = !!liveBase;
    var apiUrl = liveConfigured ? liveBase + '/api/danmaku' : '';
    var wsUrl = liveConfigured ? liveBase.replace(/^http/i, 'ws') + '/ws' : '';

    var clientId = '';
    try { clientId = localStorage.getItem(CLIENT_KEY) || ''; } catch (e) { clientId = ''; }
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(clientId)) {
      clientId = 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(CLIENT_KEY, clientId); } catch (e) { /* ignore */ }
    }

    var liveItems = [];
    var liveSeen = Object.create(null);
    var liveMode = false;
    var wsOpen = false;
    var ws = null;
    var wsFailedOnce = false;
    var restFailedOnce = false;
    var onlineCount = 0;
    var reconnectAttempts = 0;
    var reconnectTimer = null;
    var initialSpawned = false;
    var sending = false;

    var cursor = 0;
    var active = 0;
    var paused = false;
    var laneCursor = 0;

    function normalizeBase(raw) {
      if (typeof raw !== 'string') return '';
      var s = raw.trim().replace(/\/+$/, '');
      if (!/^https?:\/\/[^/]+$/i.test(s)) return '';
      return s;
    }

    function setStatus(state, text) {
      if (statusEl) statusEl.dataset.state = state;
      if (statusTextEl) statusTextEl.textContent = text;
    }

    function refreshStatus() {
      if (!liveConfigured) { setStatus('local', '本地模式 · 仅本机可见'); return; }
      var wsConnecting = !!(ws && ws.readyState === 0);
      if (wsOpen) {
        setStatus('live', '实时在线 · ' + Math.max(1, onlineCount) + ' 人在线');
        return;
      }
      if (wsConnecting) { setStatus('connecting', '正在连接实时弹幕…'); return; }
      if (liveMode) { setStatus('reconnecting', '实时重连中 · 本地兜底'); return; }
      if (wsFailedOnce || restFailedOnce) { setStatus('offline', '实时离线 · 本地模式'); return; }
      setStatus('connecting', '正在连接实时弹幕…');
    }

    function updateCount() {
      if (countEl) countEl.textContent = active + ' 条在飞';
      if (emptyEl) emptyEl.classList.toggle('is-hidden', active > 0);
    }

    function currentList() {
      return liveMode ? liveItems : localList;
    }

    function nextItem() {
      var arr = currentList();
      if (!arr.length) return null;
      cursor = cursor % arr.length;
      var item = arr[cursor];
      cursor = (cursor + 1) % arr.length;
      return item;
    }

    function spawn(item) {
      if (!item) return;
      var text = String(item.text || '').trim();
      if (!text) return;
      text = text.slice(0, 36);
      var color = COLORS.indexOf(item.color) >= 0 ? item.color : 'gold';
      var el = doc.createElement('span');
      el.className = 'danmaku-item';
      el.dataset.color = color;
      el.textContent = text;

      var mobile = window.innerWidth < 600;
      var laneH = mobile ? 36 : 42;
      var topPad = mobile ? 50 : 56;
      var bottomPad = 16;
      var lanes = Math.max(1, Math.floor((stage.clientHeight - topPad - bottomPad) / laneH));
      var lane = laneCursor % lanes;
      laneCursor++;
      el.style.top = Math.round(topPad + lane * laneH + (Math.random() * 6 - 3)) + 'px';

      layer.appendChild(el);

      var width = el.offsetWidth || 260;
      var stageW = stage.clientWidth || 800;
      var travel = stageW + width + 90;
      var speed = text.length > 22 ? 150 : 132;
      var dur = Math.max(7.5, travel / speed);
      el.style.setProperty('--travel', travel + 'px');
      el.style.setProperty('--dur', dur.toFixed(2) + 's');

      active++;
      updateCount();

      el.addEventListener('animationend', function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        active = Math.max(0, active - 1);
        updateCount();
      }, { once: true });
    }

    function setPaused(next) {
      paused = !!next;
      if (card) card.classList.toggle('is-paused', paused);
      if (pauseBtn) {
        pauseBtn.textContent = paused ? '继续弹幕' : '暂停弹幕';
        pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      }
    }

    function updateLen() {
      if (lenEl) lenEl.textContent = String((input.value || '').length);
    }

    function saveLocalList() {
      if (localList.length > 80) localList = localList.slice(localList.length - 80);
      storageSet(KEY, localList);
    }

    function kickSpawn() {
      if (initialSpawned) return;
      initialSpawned = true;
      window.setTimeout(function () { var it = nextItem(); if (it) spawn(it); }, 160);
      window.setTimeout(function () { var it = nextItem(); if (it) spawn(it); }, 820);
      window.setTimeout(function () { var it = nextItem(); if (it) spawn(it); }, 1650);
    }

    function addLiveItem(item, spawnNow) {
      if (!item || item.id == null) return false;
      var idKey = String(item.id);
      if (liveSeen[idKey]) return false;
      liveSeen[idKey] = true;
      var clean = {
        id: item.id,
        text: String(item.text || '').slice(0, 36),
        color: COLORS.indexOf(item.color) >= 0 ? item.color : 'gold',
        createdAt: Number(item.createdAt) || Date.now()
      };
      liveItems.push(clean);
      if (liveItems.length > 200) {
        var old = liveItems.shift();
        if (old) delete liveSeen[String(old.id)];
      }
      if (spawnNow) spawn(clean);
      if (!initialSpawned) kickSpawn();
      return true;
    }

    function loadHistory(spawnNew) {
      if (!liveConfigured || typeof fetch === 'undefined') return;
      var opts = { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' };
      var timer = null;
      if (typeof AbortController !== 'undefined') {
        var ac = new AbortController();
        opts.signal = ac.signal;
        timer = window.setTimeout(function () { try { ac.abort(); } catch (e) { /* ignore */ } }, 5000);
      }
      fetch(apiUrl + '?limit=80', opts)
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (data) {
          if (timer) window.clearTimeout(timer);
          if (!data || !Array.isArray(data.items)) return;
          restFailedOnce = false;
          liveMode = true;
          if (typeof data.online === 'number') onlineCount = data.online;
          data.items.forEach(function (item) { addLiveItem(item, !!spawnNew); });
          liveItems.sort(function (a, b) {
            return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0);
          });
          if (!initialSpawned) kickSpawn();
          refreshStatus();
        })
        .catch(function () {
          if (timer) window.clearTimeout(timer);
          if (!liveMode) { restFailedOnce = true; refreshStatus(); }
        });
    }

    function scheduleReconnect() {
      if (!liveConfigured) return;
      window.clearTimeout(reconnectTimer);
      reconnectAttempts++;
      var delay = Math.min(15000, 800 * Math.pow(1.7, Math.min(reconnectAttempts - 1, 5))) + Math.random() * 400;
      reconnectTimer = window.setTimeout(connectWs, delay);
    }

    function connectWs() {
      if (!liveConfigured || typeof WebSocket === 'undefined') return;
      if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
      window.clearTimeout(reconnectTimer);
      try {
        ws = new WebSocket(wsUrl + '?clientId=' + encodeURIComponent(clientId));
      } catch (e) {
        ws = null;
        wsFailedOnce = true;
        refreshStatus();
        scheduleReconnect();
        return;
      }
      ws.onopen = function () {
        wsOpen = true;
        wsFailedOnce = false;
        reconnectAttempts = 0;
        liveMode = true;
        try { ws.send(JSON.stringify({ type: 'hello', clientId: clientId })); } catch (e) { /* ignore */ }
        refreshStatus();
        loadHistory(false);
        if (!initialSpawned) kickSpawn();
      };
      ws.onmessage = function (ev) {
        var msg;
        try { msg = JSON.parse(String(ev.data)); } catch (e) { return; }
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'hello') {
          liveMode = true;
          if (typeof msg.online === 'number') onlineCount = msg.online;
          refreshStatus();
          return;
        }
        if (msg.type === 'online') {
          if (typeof msg.count === 'number') onlineCount = msg.count;
          if (wsOpen) refreshStatus();
          return;
        }
        if (msg.type === 'danmaku' && msg.item) {
          liveMode = true;
          addLiveItem(msg.item, true);
          refreshStatus();
          return;
        }
        if (msg.type === 'error' && msg.error) showToast(String(msg.error));
      };
      ws.onclose = function () {
        var wasOpen = wsOpen;
        wsOpen = false;
        ws = null;
        if (!wasOpen && !liveMode) wsFailedOnce = true;
        refreshStatus();
        scheduleReconnect();
      };
      ws.onerror = function () { /* onclose follows */ };
      refreshStatus();
    }

    function fallbackSend(text, color, announce) {
      var localItem = { text: text, color: color, own: true, createdAt: Date.now() };
      localList.push(localItem);
      saveLocalList();
      if (liveMode) {
        liveItems.push({
          id: 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
          text: text, color: color, createdAt: localItem.createdAt
        });
      }
      spawn(localItem);
      if (announce) showToast('实时服务不可用，弹幕仅本机可见');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = (input.value || '').trim();
      if (!text) {
        input.focus();
        showToast('先写点祝福再发射吧');
        return;
      }
      if (text.length > 36) text = text.slice(0, 36);
      var checked = form.querySelector('input[name="dmColor"]:checked');
      var color = checked ? checked.value : 'gold';

      function clearInput() {
        input.value = '';
        updateLen();
        input.focus();
      }

      if (!liveConfigured) {
        var item = { text: text, color: color, own: true, createdAt: Date.now() };
        localList.push(item);
        saveLocalList();
        if (paused) setPaused(false);
        spawn(item);
        clearInput();
        showToast('弹幕已发射 ✦（本地模式）');
        return;
      }

      if (sending) return;
      sending = true;
      if (paused) setPaused(false);

      if (typeof fetch === 'undefined') {
        sending = false;
        clearInput();
        fallbackSend(text, color, true);
        return;
      }

      fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Client-Id': clientId },
        body: JSON.stringify({ text: text, color: color, clientId: clientId })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { res: res, data: data || {} };
          });
        })
        .then(function (result) {
          sending = false;
          var data = result.data;
          if (!result.res.ok || !data.ok) {
            if (result.res.status === 429 || result.res.status === 400) {
              showToast(String(data.error || '发送失败，请稍后再试'));
              input.focus();
              return;
            }
            throw new Error(data.error || ('HTTP ' + result.res.status));
          }
          liveMode = true;
          restFailedOnce = false;
          wsFailedOnce = false;
          if (typeof data.online === 'number') onlineCount = data.online;
          addLiveItem(data.item, true);
          refreshStatus();
          clearInput();
          showToast('弹幕已发射，所有在线访客可见 ✦');
        })
        .catch(function () {
          sending = false;
          clearInput();
          if (!liveMode) { restFailedOnce = true; refreshStatus(); }
          fallbackSend(text, color, true);
        });
    });

    input.addEventListener('input', updateLen);

    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () { setPaused(!paused); });
    }

    if (randomBtn) {
      randomBtn.addEventListener('click', function () {
        var line = RANDOM_LINES[Math.floor(Math.random() * RANDOM_LINES.length)];
        input.value = line;
        var c = COLORS[Math.floor(Math.random() * COLORS.length)];
        var radio = form.querySelector('input[name="dmColor"][value="' + c + '"]');
        if (radio) radio.checked = true;
        updateLen();
        input.focus();
        showToast('换了一句，可以直接发射');
      });
    }

    updateLen();
    updateCount();
    refreshStatus();

    if (liveConfigured) {
      connectWs();
      loadHistory(false);
      window.setTimeout(function () {
        if (!liveMode) kickSpawn();
      }, 2600);
    } else {
      kickSpawn();
    }

    window.setInterval(function () {
      if (paused || doc.hidden) return;
      if (active >= 26) return;
      var it = nextItem();
      if (it) spawn(it);
    }, 1450);

    window.setInterval(function () {
      if (liveConfigured && liveMode && !wsOpen && !doc.hidden) loadHistory(true);
    }, 5000);

    window.setInterval(function () {
      if (ws && ws.readyState === 1) {
        try { ws.send(JSON.stringify({ type: 'ping' })); } catch (e) { /* ignore */ }
      }
    }, 20000);

    window.addEventListener('online', function () {
      if (liveConfigured && !wsOpen) connectWs();
    });

    window.addEventListener('storage', function (e) {
      if (e.key !== KEY) return;
      var next = null;
      try { next = JSON.parse(e.newValue || 'null'); } catch (err) { next = null; }
      if (Array.isArray(next) && next.length) { localList = next; cursor = 0; }
    });
  })();

  /* ---------- 10. message board ---------- */
  (function initMessages() {
    var form = $('#messageForm');
    if (!form) return;
    var listEl = $('#messageList');
    var countEl = $('#messageCount');
    var nameInput = $('#msgName');
    var textInput = $('#msgText');
    var lenEl = $('#msgLen');
    var errorEl = $('#messageError');

    var KEY = 'nobug256-newyear-messages-v1';
    var MOODS = ['祝福', '许愿', '日常', '打卡', '吐槽'];
    var AVATARS = [
      ['#ff8a6b', '#ffc857'], ['#a78bfa', '#67d7ff'], ['#ff86b8', '#fb7185'],
      ['#4ade80', '#38bdf8'], ['#fbbf24', '#fb7185'], ['#c4b5fd', '#f0abfc'],
      ['#f97316', '#facc15'], ['#2dd4bf', '#60a5fa']
    ];
    var HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20s-7-4.4-9.2-8.3C1.2 8.7 3 5.5 6.3 5.5c2 0 3.4 1.1 4.2 2.3.8-1.2 2.2-2.3 4.2-2.3 3.3 0 5.1 3.2 3.5 6.2C19 15.6 12 20 12 20z"/></svg>';

    var now = Date.now();
    var SEEDS = [
      { id: 'seed-msg-1', name: 'nobug256', text: '愿新的一年，代码零 Bug，服务器不宕机，想去的地方都能出发。', mood: '祝福', createdAt: now - 25 * 3600 * 1000, likes: 12, liked: false, own: false },
      { id: 'seed-msg-2', name: '晚风', text: '希望今年所有的遗憾，都是明年惊喜的铺垫。', mood: '许愿', createdAt: now - 5 * 3600 * 1000, likes: 8, liked: false, own: false },
      { id: 'seed-msg-3', name: '栗子', text: '已打卡：今年的最后两天也要好好吃饭，认真生活。', mood: '打卡', createdAt: now - 2 * 3600 * 1000, likes: 5, liked: false, own: false },
      { id: 'seed-msg-4', name: '一只猫', text: '元旦有人一起去看烟花吗？没有的话，我待会儿再来问一遍。', mood: '日常', createdAt: now - 58 * 60 * 1000, likes: 3, liked: false, own: false },
      { id: 'seed-msg-5', name: '阿福', text: '年终总结还没写完，但新年 flag 已经立了八个。', mood: '吐槽', createdAt: now - 14 * 60 * 1000, likes: 6, liked: false, own: false }
    ];

    var messages = storageGet(KEY, null);
    if (!Array.isArray(messages) || !messages.length) {
      messages = SEEDS.slice();
      storageSet(KEY, messages);
    }

    function save() {
      var ok = storageSet(KEY, messages);
      if (!ok) showToast('浏览器未允许本地保存，刷新后可能丢失');
      return ok;
    }

    function clearError() { if (errorEl) { errorEl.textContent = ''; errorEl.classList.remove('shake'); } }
    function showError(msg) {
      if (!errorEl) return;
      errorEl.textContent = msg;
      errorEl.classList.remove('shake');
      void errorEl.offsetWidth;
      errorEl.classList.add('shake');
    }

    function updateLen() { if (lenEl) lenEl.textContent = String((textInput.value || '').length); }

    function createMessageEl(msg, animate) {
      var mood = MOODS.indexOf(msg.mood) >= 0 ? msg.mood : '日常';
      var name = String(msg.name || '匿名旅人');
      var av = AVATARS[hashStr(name) % AVATARS.length];

      var item = make('article', 'msg-item' + (animate ? ' is-new' : ''));
      item.dataset.id = msg.id;

      var avatar = make('div', 'msg-avatar', Array.from(name.trim())[0] || '匿');
      avatar.style.setProperty('--av1', av[0]);
      avatar.style.setProperty('--av2', av[1]);
      avatar.setAttribute('aria-hidden', 'true');

      var main = make('div', 'msg-main');
      var head = make('header', 'msg-head');
      var who = make('div', 'msg-who');
      who.appendChild(make('b', 'msg-name', name));
      var moodEl = make('span', 'msg-mood', mood);
      moodEl.dataset.mood = mood;
      who.appendChild(moodEl);
      if (msg.own) who.appendChild(make('span', 'msg-own', '我的'));
      head.appendChild(who);
      var timeEl = make('time', 'msg-time', formatRelative(msg.createdAt));
      timeEl.dateTime = new Date(Number(msg.createdAt) || Date.now()).toISOString();
      head.appendChild(timeEl);

      var text = make('p', 'msg-text', String(msg.text || ''));

      var foot = make('footer', 'msg-foot');
      var likeBtn = make('button', 'like-btn' + (msg.liked ? ' is-liked' : ''));
      likeBtn.type = 'button';
      likeBtn.setAttribute('aria-pressed', msg.liked ? 'true' : 'false');
      likeBtn.setAttribute('aria-label', '点赞这条留言');
      likeBtn.innerHTML = HEART;
      likeBtn.appendChild(make('span', '', String(Number(msg.likes) || 0)));
      foot.appendChild(likeBtn);

      if (msg.own) {
        var delBtn = make('button', 'del-btn', '删除');
        delBtn.type = 'button';
        delBtn.setAttribute('aria-label', '删除这条留言');
        foot.appendChild(delBtn);
      }

      main.appendChild(head);
      main.appendChild(text);
      main.appendChild(foot);
      item.appendChild(avatar);
      item.appendChild(main);
      return item;
    }

    function render(animateId) {
      var sorted = messages.slice().sort(function (a, b) { return Number(b.createdAt || 0) - Number(a.createdAt || 0); });
      listEl.textContent = '';
      sorted.forEach(function (msg) {
        listEl.appendChild(createMessageEl(msg, msg.id === animateId));
      });
      if (countEl) countEl.textContent = String(messages.length);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (nameInput.value || '').trim() || '匿名旅人';
      var text = (textInput.value || '').trim();
      if (!text) {
        showError('写点什么再贴上留言板吧。');
        textInput.focus();
        return;
      }
      if (text.length > 120) text = text.slice(0, 120);
      var checked = form.querySelector('input[name="mood"]:checked');
      var msg = {
        id: uid(), name: name.slice(0, 12), text: text,
        mood: checked ? checked.value : '祝福',
        createdAt: Date.now(), likes: 0, liked: false, own: true
      };
      messages.push(msg);
      if (messages.length > 200) messages = messages.slice(messages.length - 200);
      save();
      clearError();
      render(msg.id);
      textInput.value = '';
      updateLen();
      showToast('留言已贴上留言板');
    });

    textInput.addEventListener('input', function () { updateLen(); clearError(); });
    nameInput.addEventListener('input', clearError);

    listEl.addEventListener('click', function (e) {
      var likeBtn = e.target.closest('.like-btn');
      if (likeBtn) {
        var item = likeBtn.closest('.msg-item');
        var msg = messages.filter(function (m) { return m.id === item.dataset.id; })[0];
        if (!msg) return;
        msg.liked = !msg.liked;
        msg.likes = Math.max(0, (Number(msg.likes) || 0) + (msg.liked ? 1 : -1));
        save();
        likeBtn.classList.toggle('is-liked', !!msg.liked);
        likeBtn.setAttribute('aria-pressed', msg.liked ? 'true' : 'false');
        var num = likeBtn.querySelector('span');
        if (num) num.textContent = String(msg.likes);
        likeBtn.classList.remove('pop');
        void likeBtn.offsetWidth;
        likeBtn.classList.add('pop');
        return;
      }
      var delBtn = e.target.closest('.del-btn');
      if (delBtn) {
        var row = delBtn.closest('.msg-item');
        var id = row ? row.dataset.id : '';
        messages = messages.filter(function (m) { return m.id !== id; });
        save();
        render();
        showToast('这条留言已删除');
      }
    });

    window.addEventListener('storage', function (e) {
      if (e.key !== KEY) return;
      var next = null;
      try { next = JSON.parse(e.newValue || 'null'); } catch (err) { next = null; }
      if (Array.isArray(next)) { messages = next; render(); }
    });

    updateLen();
    render();
  })();

  /* ---------- 11. modals ---------- */
  var lastFocused = null;
  function openModal(modal) {
    if (!modal) return;
    lastFocused = doc.activeElement;
    modal.hidden = false;
    doc.body.classList.add('modal-open');
    var card = modal.querySelector('.modal-card');
    window.setTimeout(function () {
      if (!card) return;
      try { card.focus({ preventScroll: true }); } catch (e) { card.focus(); }
    }, 30);
  }
  function closeModal(modal) {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    var anyOpen = $$('.modal').some(function (m) { return !m.hidden; });
    if (!anyOpen) doc.body.classList.remove('modal-open');
    if (lastFocused && lastFocused.focus) {
      try { lastFocused.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    lastFocused = null;
  }
  $$('.modal').forEach(function (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-modal]')) closeModal(modal);
    });
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    $$('.modal').forEach(function (m) { if (!m.hidden) closeModal(m); });
  });

  /* ---------- 12. wishes + fortune ---------- */
  (function initWishes() {
    var form = $('#wishForm');
    if (!form) return;
    var tagsEl = $('#wishTags');
    var countEl = $('#wishCount');
    var emptyEl = $('#wishEmpty');
    var errorEl = $('#wishError');
    var nameInput = $('#wishName');
    var textInput = $('#wishText');
    var lenEl = $('#wishLen');
    var wishModal = $('#wishModal');
    var wishModalBody = $('#wishModalBody');
    var fortuneBtn = $('#fortuneBtn');
    var fortuneModal = $('#fortuneModal');
    var fortuneModalBody = $('#fortuneModalBody');

    var KEY = 'nobug256-newyear-wishes-v1';
    var TYPES = ['平安', '学业', '事业', '财运', '健康', '随缘'];
    var now = Date.now();
    var SEEDS = [
      { id: 'seed-wish-1', name: 'nobug256', text: '新的一年，所有项目都顺利上线，少写 Bug 多摸鱼。', type: '事业', createdAt: now - 26 * 3600 * 1000, own: false },
      { id: 'seed-wish-2', name: '晚风', text: '家人平安健康，岁岁常欢愉，年年皆胜意。', type: '平安', createdAt: now - 8 * 3600 * 1000, own: false },
      { id: 'seed-wish-3', name: '栗子', text: '顺利上岸，去想去的地方读书。', type: '学业', createdAt: now - 5 * 3600 * 1000, own: false },
      { id: 'seed-wish-4', name: '阿福', text: '暴富！暴富！暴富！重要的事情说三遍。', type: '财运', createdAt: now - 3 * 3600 * 1000, own: false },
      { id: 'seed-wish-5', name: '小满', text: '早睡早起，坚持运动，身体倍儿棒。', type: '健康', createdAt: now - 90 * 60 * 1000, own: false },
      { id: 'seed-wish-6', name: '一只猫', text: '希望新的一年能遇到一个聊得来的人。', type: '随缘', createdAt: now - 35 * 60 * 1000, own: false }
    ];

    var wishes = storageGet(KEY, null);
    if (!Array.isArray(wishes) || !wishes.length) {
      wishes = SEEDS.slice();
      storageSet(KEY, wishes);
    }

    function save() {
      var ok = storageSet(KEY, wishes);
      if (!ok) showToast('浏览器未允许本地保存，刷新后可能丢失');
      return ok;
    }
    function clearError() { if (errorEl) { errorEl.textContent = ''; errorEl.classList.remove('shake'); } }
    function showError(msg) {
      if (!errorEl) return;
      errorEl.textContent = msg;
      errorEl.classList.remove('shake');
      void errorEl.offsetWidth;
      errorEl.classList.add('shake');
    }
    function updateLen() { if (lenEl) lenEl.textContent = String((textInput.value || '').length); }

    function renderTags(animateId) {
      var sorted = wishes.slice().sort(function (a, b) { return Number(b.createdAt || 0) - Number(a.createdAt || 0); });
      tagsEl.textContent = '';
      sorted.forEach(function (w, idx) {
        var type = TYPES.indexOf(w.type) >= 0 ? w.type : '随缘';
        var rot = (((hashStr(w.id) + idx * 7) % 9) - 4) * 0.65;
        var btn = make('button', 'wish-tag' + (w.id === animateId ? ' is-new' : ''));
        btn.type = 'button';
        btn.dataset.id = w.id;
        btn.dataset.type = type;
        btn.style.setProperty('--rot', rot.toFixed(2) + 'deg');
        btn.setAttribute('aria-label', '查看 ' + (w.name || '匿名旅人') + ' 的' + type + '愿望签');
        btn.appendChild(make('span', 'wish-type', type + '签'));
        btn.appendChild(make('strong', 'wish-text', String(w.text || '')));
        btn.appendChild(make('span', 'wish-meta', '— ' + (w.name || '匿名旅人') + ' · ' + formatDay(w.createdAt, false)));
        tagsEl.appendChild(btn);
      });
      if (countEl) countEl.textContent = String(wishes.length);
      if (emptyEl) emptyEl.hidden = wishes.length > 0;
    }

    function openWishDetail(w) {
      if (!wishModal || !wishModalBody) return;
      var type = TYPES.indexOf(w.type) >= 0 ? w.type : '随缘';
      wishModalBody.textContent = '';
      var wrap = make('div', 'wish-detail-inner');
      wrap.dataset.type = type;
      wrap.appendChild(make('span', 'detail-type', type + '签'));
      wrap.appendChild(make('p', 'detail-text', '“' + String(w.text || '') + '”'));
      var meta = make('div', 'detail-meta');
      meta.appendChild(make('span', '', '许愿人 · ' + (w.name || '匿名旅人')));
      meta.appendChild(make('span', '', formatDay(w.createdAt, true)));
      wrap.appendChild(meta);
      if (w.own) {
        var delBtn = make('button', 'btn btn-ghost btn-sm detail-delete', '取下这张愿望签');
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () {
          wishes = wishes.filter(function (x) { return x.id !== w.id; });
          save();
          renderTags();
          closeModal(wishModal);
          showToast('愿望签已取下');
        });
        wrap.appendChild(delBtn);
      }
      wishModalBody.appendChild(wrap);
      openModal(wishModal);
    }

    tagsEl.addEventListener('click', function (e) {
      var tag = e.target.closest('.wish-tag');
      if (!tag) return;
      var w = wishes.filter(function (x) { return x.id === tag.dataset.id; })[0];
      if (w) openWishDetail(w);
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (nameInput.value || '').trim() || '匿名旅人';
      var text = (textInput.value || '').trim();
      if (!text) {
        showError('写下一个愿望再挂上去吧。');
        textInput.focus();
        return;
      }
      if (text.length > 60) text = text.slice(0, 60);
      var checked = form.querySelector('input[name="wishType"]:checked');
      var type = checked && TYPES.indexOf(checked.value) >= 0 ? checked.value : '平安';
      var w = {
        id: uid(), name: name.slice(0, 10), text: text, type: type,
        createdAt: Date.now(), own: true
      };
      wishes.push(w);
      if (wishes.length > 200) wishes = wishes.slice(wishes.length - 200);
      save();
      clearError();
      renderTags(w.id);
      textInput.value = '';
      updateLen();
      showToast('愿望已挂上许愿树 ✦');
    });

    textInput.addEventListener('input', function () { updateLen(); clearError(); });
    nameInput.addEventListener('input', clearError);

    window.addEventListener('storage', function (e) {
      if (e.key !== KEY) return;
      var next = null;
      try { next = JSON.parse(e.newValue || 'null'); } catch (err) { next = null; }
      if (Array.isArray(next)) { wishes = next; renderTags(); }
    });

    updateLen();
    renderTags();

    /* fortune sticks */
    var FORTUNES = [
      { level: '上上签', no: '壹', title: '云开月明', poem: ['拨云见日现晴空', '旧岁烦忧尽随风', '所念所行皆有应', '春来一路看花红'], read: '过去一年的停顿正在收尾，新岁适合大胆迈出第一步。想做的事，先从今天的一小步开始。', color: '赤金', num: '7' },
      { level: '上上签', no: '贰', title: '春风得意', poem: ['春风得意马蹄轻', '好事连连入画屏', '旧愿新期皆有信', '前程一路踏歌行'], read: '新岁气场正旺，适合主动争取机会。别怕开口，也别怕开始，你会比自己想象中走得更远。', color: '朱红', num: '8' },
      { level: '上签', no: '叁', title: '水到渠成', poem: ['涓涓细流终入海', '默默耕耘自有期', '莫问花开迟与早', '东风一到满枝时'], read: '正在坚持的事不会白费，节奏慢一点也没关系。把功夫下在平时，答案会在恰当的时候出现。', color: '青玉', num: '3' },
      { level: '上签', no: '肆', title: '花好月圆', poem: ['月到中天分外明', '人逢喜事倍添情', '寻常日子多珍重', '灯火可亲事事宁'], read: '今年最珍贵的好运藏在日常里。多陪重要的人吃几顿饭，温柔和团圆会给你续航。', color: '月白', num: '6' },
      { level: '上签', no: '伍', title: '蒸蒸日上', poem: ['旭日初升照远山', '千帆竞发水云间', '乘风向暖休回顾', '一步一阶自往还'], read: '事业与学业都有向上之势，适合定一个稍微高一点的目标。稳住节奏，持续投入，就能看见复利。', color: '橙金', num: '9' },
      { level: '中上签', no: '陆', title: '静水流深', poem: ['静水无声流自远', '深根不语木参天', '且将浮躁轻轻放', '日久方知功夫全'], read: '不必急着向世界证明自己。把注意力收回来，读一本书、练一项技能，安静生长的力量最持久。', color: '黛蓝', num: '4' },
      { level: '中上签', no: '柒', title: '柳暗花明', poem: ['山重水复疑无路', '柳暗花明又一村', '转角忽逢新气象', '轻装便可踏春门'], read: '看似卡住的地方其实藏着转折。换个思路、换条路径，或者干脆先休息一下，答案会自己浮出来。', color: '新绿', num: '5' },
      { level: '上上签', no: '捌', title: '万事胜意', poem: ['岁序更新万象和', '平安喜乐入星河', '心中所愿皆如愿', '一路繁花一路歌'], read: '新年给你的关键词是「顺遂」。保持善意与好奇，勇敢去爱、去尝试，好事会一件接一件地来。', color: '星河紫', num: '1' }
    ];
    var lastFortune = -1;

    function drawFortune() {
      if (!fortuneModal || !fortuneModalBody) return;
      var idx;
      do { idx = Math.floor(Math.random() * FORTUNES.length); }
      while (FORTUNES.length > 1 && idx === lastFortune);
      lastFortune = idx;
      var f = FORTUNES[idx];
      var html = '<div class="fortune-ticket">' +
        '<span class="ticket-level">' + f.level + ' · 第' + f.no + '签</span>' +
        '<h3 class="ticket-title">' + f.title + '</h3>' +
        '<div class="ticket-poem">' +
          f.poem.map(function (line) { return '<p>' + line + '</p>'; }).join('') +
        '</div>' +
        '<p class="ticket-read">' + f.read + '</p>' +
        '<div class="ticket-meta"><span>幸运色 · ' + f.color + '</span><span>幸运数字 · ' + f.num + '</span></div>' +
        '<button class="btn btn-primary btn-sm" id="fortuneAgainBtn" type="button">再摇一支</button>' +
      '</div>';
      fortuneModalBody.innerHTML = html;
      var again = $('#fortuneAgainBtn', fortuneModalBody);
      if (again) {
        again.addEventListener('click', function () {
          drawFortune();
          var card = fortuneModal.querySelector('.modal-card');
          if (card) { try { card.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
        });
      }
      if (fortuneModal.hidden) openModal(fortuneModal);
    }

    if (fortuneBtn) {
      fortuneBtn.addEventListener('click', function () { drawFortune(); });
    }
  })();

  /* ---------- 13. mini game: catch the luck ---------- */
  (function initGame() {
    var stage = $('#gameStage');
    var canvas = $('#gameCanvas');
    var overlay = $('#gameOverlay');
    if (!stage || !canvas || !overlay) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var overlayKicker = $('#gameOverKicker');
    var overlayTitle = $('#gameOverTitle');
    var overlayText = $('#gameOverText');
    var resultBox = $('#gameResult');
    var resultScore = $('#resultScore');
    var resultCombo = $('#resultCombo');
    var startBtn = $('#gameStartBtn');
    var resumeBtn = $('#gameResumeBtn');
    var playBtn = $('#gamePlayBtn');
    var pauseBtn = $('#gamePauseBtn');
    var scoreEl = $('#gameScore');
    var comboEl = $('#gameCombo');
    var bestEl = $('#gameBest');
    var timeEl = $('#gameTime');
    var timeBar = $('#gameTimeBar');

    var TIME_LIMIT = 30;
    var BEST_KEY = 'nobug256-newyear-game-best-v1';
    var best = parseInt(storageGet(BEST_KEY, 0), 10);
    if (!isFinite(best) || best < 0) best = 0;

    var W = 0, H = 0, dpr = 1, scale = 1;
    var state = 'ready';
    var score = 0, combo = 0, maxCombo = 0, elapsed = 0, timeLeft = TIME_LIMIT;
    var items = [], particles = [], floaters = [], flash = 0, shake = 0;
    var player = { x: 0, targetX: 0, y: 0, w: 100, h: 28 };
    var keys = { left: false, right: false };
    var spawnAcc = 0, nextSpawn = 0.6, lastTs = 0, visible = true, lastResult = null;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      var nw = rect.width, nh = rect.height;
      if (nw < 10 || nh < 10) return;
      W = nw; H = nh;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = clamp(W / 820, 0.68, 1.08);
      player.w = 100 * scale;
      player.h = 28 * scale;
      player.y = H - 56 * scale;
      if (!player.x) {
        player.x = W / 2; player.targetX = W / 2;
      } else {
        player.x = clamp(player.x, player.w / 2, W - player.w / 2);
        player.targetX = clamp(player.targetX, player.w / 2, W - player.w / 2);
      }
    }

    function rr(x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function addFloater(x, y, text, color) {
      floaters.push({ x: x, y: y, text: text, color: color, life: 0, max: 0.9 });
    }

    function burst(x, y, color, count, big) {
      for (var i = 0; i < count; i++) {
        var a = Math.random() * TAU;
        var sp = (50 + Math.random() * (big ? 210 : 150)) * scale;
        particles.push({
          x: x, y: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 30 * scale,
          life: 0, max: 0.42 + Math.random() * 0.4,
          color: color, size: (1.4 + Math.random() * 2.2) * scale,
          gravity: 240 * scale
        });
      }
    }

    function pulse(el) {
      if (!el) return;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }

    function updateScoreHud(doPulse) {
      if (scoreEl) scoreEl.textContent = String(score);
      if (comboEl) comboEl.textContent = '×' + combo;
      if (bestEl) bestEl.textContent = String(best);
      if (doPulse) { pulse(scoreEl); if (combo > 1) pulse(comboEl); }
    }

    function resetCombo() {
      if (combo === 0) return;
      combo = 0;
      if (comboEl) comboEl.textContent = '×0';
    }

    function spawnItem(forceType) {
      var r = Math.random();
      var type = forceType || (r < 0.44 ? 'fu' : r < 0.68 ? 'redpack' : r < 0.78 ? 'ingot' : 'bomb');
      var baseR = type === 'redpack' ? 19 : type === 'ingot' ? 20 : 19;
      var radius = baseR * scale;
      var x = radius + 12 + Math.random() * Math.max(1, W - radius * 2 - 24);
      var progress = clamp(elapsed / TIME_LIMIT, 0, 1);
      var speed = (148 + progress * 128) * (0.86 + Math.random() * 0.32) * (H / 480);
      items.push({
        type: type, x: x, y: -radius - 12, r: radius, vy: speed,
        wob: Math.random() * TAU, rot: Math.random() - 0.5, vr: (Math.random() - 0.5) * 0.9
      });
    }

    function handleCatch(it) {
      if (it.type === 'bomb') {
        combo = 0;
        score = Math.max(0, score - 20);
        flash = 0.9;
        shake = 11 * scale;
        addFloater(it.x, player.y - 18 * scale, '-20', '#ff8a7e');
        burst(it.x, player.y, '#ff6b5e', 18, true);
      } else {
        var pts = it.type === 'ingot' ? 40 : it.type === 'redpack' ? 25 : 10;
        combo++;
        maxCombo = Math.max(maxCombo, combo);
        score += pts;
        addFloater(it.x, player.y - 18 * scale, '+' + pts, '#ffd166');
        burst(it.x, player.y, it.type === 'fu' ? '#ffc857' : it.type === 'redpack' ? '#ff7a6d' : '#ffe08a', 12, false);
      }
      updateScoreHud(true);
    }

    function update(dt) {
      elapsed += dt;
      timeLeft = Math.max(0, TIME_LIMIT - elapsed);

      var kbd = 640 * scale * dt;
      if (keys.left) player.targetX -= kbd;
      if (keys.right) player.targetX += kbd;
      player.targetX = clamp(player.targetX, player.w / 2, W - player.w / 2);
      player.x += (player.targetX - player.x) * Math.min(1, dt * 15);

      spawnAcc += dt;
      if (spawnAcc >= nextSpawn) {
        spawnAcc = 0;
        nextSpawn = Math.max(0.36, 0.68 - elapsed * 0.0105) * (0.82 + Math.random() * 0.36);
        spawnItem();
      }

      for (var i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        it.y += it.vy * dt;
        it.rot += it.vr * dt;
        it.x = clamp(it.x + Math.sin(elapsed * 2.2 + it.wob) * 9 * scale * dt, it.r + 4, W - it.r - 4);

        var hitY = it.y + it.r * 0.55 >= player.y && it.y - it.r * 0.4 <= player.y + player.h;
        var hitX = Math.abs(it.x - player.x) <= player.w * 0.48 + it.r * 0.35;
        if (hitY && hitX) {
          handleCatch(it);
          items.splice(i, 1);
          continue;
        }
        if (it.y - it.r > H + 12) {
          if (it.type !== 'bomb') resetCombo();
          items.splice(i, 1);
        }
      }

      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.life += dt;
        if (pt.life >= pt.max) { particles.splice(p, 1); continue; }
        pt.vx *= Math.pow(0.96, dt * 60);
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      for (var f = floaters.length - 1; f >= 0; f--) {
        var fl = floaters[f];
        fl.life += dt;
        if (fl.life >= fl.max) { floaters.splice(f, 1); continue; }
        fl.y -= 46 * scale * dt;
      }

      var shown = Math.max(0, timeLeft);
      if (timeEl) timeEl.textContent = shown.toFixed(1) + 's';
      if (timeBar) timeBar.style.width = (shown / TIME_LIMIT * 100).toFixed(1) + '%';

      if (timeLeft <= 0) endGame();
    }

    function drawSmallLantern(x, top, t, s) {
      var sway = Math.sin(t * 1.3 + x * 0.01) * 0.08;
      ctx.save();
      ctx.translate(x, top);
      ctx.rotate(sway);
      var ropeH = Math.max(20, H * 0.07);
      ctx.strokeStyle = 'rgba(255,214,130,.3)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, ropeH); ctx.stroke();
      var rw = 19 * s * scale, rh = 24 * s * scale, cy = ropeH + rh;
      var gl = ctx.createRadialGradient(0, cy, rw * 0.2, 0, cy, rw * 3);
      gl.addColorStop(0, 'rgba(255,93,82,.26)');
      gl.addColorStop(1, 'rgba(255,93,82,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, cy, rw * 3, 0, TAU); ctx.fill();
      var lg = ctx.createRadialGradient(-rw * 0.3, cy - rh * 0.3, rw * 0.1, 0, cy, rh);
      lg.addColorStop(0, '#ff9b76'); lg.addColorStop(0.55, '#e3382f'); lg.addColorStop(1, '#931216');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(0, cy, rw, rh, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd166';
      rr(-rw * 0.45, cy - rh - 3 * scale, rw * 0.9, 4 * scale, 1.5 * scale); ctx.fill();
      rr(-rw * 0.45, cy + rh - 1 * scale, rw * 0.9, 4 * scale, 1.5 * scale); ctx.fill();
      ctx.fillStyle = '#ffe8ad';
      ctx.font = '700 ' + (rh * 0.8) + 'px ' + SERIF;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', 0, cy + 1 * scale);
      ctx.restore();
    }

    function drawBackdrop(t) {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#170d22');
      g.addColorStop(0.55, '#23101f');
      g.addColorStop(1, '#351118');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      var mx = W * 0.82, my = Math.max(74, H * 0.2), mr = Math.max(24, Math.min(W, H) * 0.068);
      var mg = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3.2);
      mg.addColorStop(0, 'rgba(255,214,130,.32)');
      mg.addColorStop(0.45, 'rgba(255,200,87,.09)');
      mg.addColorStop(1, 'rgba(255,200,87,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, mr * 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe7b0';
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(230,180,90,.3)';
      ctx.beginPath(); ctx.arc(mx - mr * 0.28, my - mr * 0.18, mr * 0.16, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + mr * 0.25, my + mr * 0.22, mr * 0.12, 0, TAU); ctx.fill();

      for (var i = 0; i < 30; i++) {
        var sx = (i * 149.3 + 17) % W;
        var sy = ((i * 83.7 + 11) % (H * 0.5)) + 8;
        var tw = 0.42 + 0.34 * Math.sin(t * 1.7 + i * 1.3);
        ctx.fillStyle = 'rgba(255,240,214,' + Math.max(0.1, tw).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 6 === 0 ? 1.6 : 1.1) * scale, 0, TAU);
        ctx.fill();
      }

      drawSmallLantern(W * 0.075, 0, t, 0.9);
      drawSmallLantern(W * 0.925, 0, t + 1.4, 0.9);

      ctx.fillStyle = 'rgba(9,5,14,.6)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.82);
      ctx.quadraticCurveTo(W * 0.16, H * 0.71, W * 0.32, H * 0.8);
      ctx.quadraticCurveTo(W * 0.5, H * 0.66, W * 0.66, H * 0.81);
      ctx.quadraticCurveTo(W * 0.82, H * 0.72, W, H * 0.84);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      var fg = ctx.createLinearGradient(0, H - 84 * scale, 0, H);
      fg.addColorStop(0, 'rgba(255,93,82,0)');
      fg.addColorStop(1, 'rgba(255,93,82,.22)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, H - 84 * scale, W, 84 * scale);
    }

    function drawItems() {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var r = it.r;
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot * 0.3);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (it.type === 'fu') {
          ctx.shadowColor = 'rgba(255,200,87,.65)';
          ctx.shadowBlur = 16;
          var fg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
          fg.addColorStop(0, '#fff3b8');
          fg.addColorStop(0.55, '#ffc857');
          fg.addColorStop(1, '#d97706');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(127,29,29,.72)';
          ctx.lineWidth = 2 * scale;
          ctx.beginPath(); ctx.arc(0, 0, r - 4 * scale, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#9f1239';
          ctx.font = '800 ' + (r * 1.06) + 'px ' + SERIF;
          ctx.fillText('福', 0, 1 * scale);
        } else if (it.type === 'redpack') {
          var rw = r * 1.66, rh = r * 2.04;
          ctx.shadowColor = 'rgba(255,93,82,.55)';
          ctx.shadowBlur = 16;
          var rg = ctx.createLinearGradient(0, -r, 0, r);
          rg.addColorStop(0, '#ff7668');
          rg.addColorStop(1, '#b91c1c');
          ctx.fillStyle = rg;
          rr(-rw / 2, -rh / 2, rw, rh, r * 0.34); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255,209,102,.72)';
          ctx.lineWidth = 1.4 * scale;
          rr(-rw / 2 + 2 * scale, -rh / 2 + 2 * scale, rw - 4 * scale, rh - 4 * scale, r * 0.28); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,220,140,.85)';
          ctx.beginPath();
          ctx.moveTo(-rw / 2 + 3 * scale, -rh / 2 + rh * 0.28);
          ctx.quadraticCurveTo(0, -rh * 0.04, rw / 2 - 3 * scale, -rh / 2 + rh * 0.28);
          ctx.stroke();
          ctx.fillStyle = '#ffd166';
          ctx.beginPath(); ctx.arc(0, rh * 0.12, r * 0.42, 0, TAU); ctx.fill();
          ctx.fillStyle = '#9f1239';
          ctx.font = '800 ' + (r * 0.58) + 'px ' + SERIF;
          ctx.fillText('福', 0, rh * 0.14);
        } else if (it.type === 'ingot') {
          var iw = r * 2.15, ih = r * 1.15;
          ctx.shadowColor = 'rgba(255,200,87,.65)';
          ctx.shadowBlur = 18;
          var ig = ctx.createLinearGradient(0, -ih / 2, 0, ih / 2);
          ig.addColorStop(0, '#fff3b0');
          ig.addColorStop(0.5, '#ffc857');
          ig.addColorStop(1, '#d97706');
          ctx.fillStyle = ig;
          ctx.beginPath();
          ctx.moveTo(-iw * 0.46, -ih * 0.1);
          ctx.quadraticCurveTo(-iw * 0.5, ih * 0.56, 0, ih * 0.56);
          ctx.quadraticCurveTo(iw * 0.5, ih * 0.56, iw * 0.46, -ih * 0.1);
          ctx.quadraticCurveTo(iw * 0.25, ih * 0.12, 0, ih * 0.12);
          ctx.quadraticCurveTo(-iw * 0.25, ih * 0.12, -iw * 0.46, -ih * 0.1);
          ctx.closePath(); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff6c9';
          ctx.beginPath(); ctx.ellipse(0, -ih * 0.12, iw * 0.3, ih * 0.16, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(180,83,9,.55)';
          ctx.lineWidth = 1.2 * scale;
          ctx.beginPath(); ctx.ellipse(0, -ih * 0.12, iw * 0.3, ih * 0.16, 0, 0, TAU); ctx.stroke();
        } else {
          var bg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
          bg.addColorStop(0, '#5d4364');
          bg.addColorStop(0.6, '#2d1c37');
          bg.addColorStop(1, '#120b1a');
          ctx.fillStyle = bg;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,93,82,.62)';
          ctx.lineWidth = 2 * scale;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
          ctx.fillStyle = '#ffd166';
          ctx.font = '800 ' + (r * 0.78) + 'px ' + SERIF;
          ctx.fillText('爆', 0, 1 * scale);
          ctx.strokeStyle = '#f5d0a0';
          ctx.lineWidth = 2 * scale;
          ctx.beginPath();
          ctx.moveTo(r * 0.34, -r * 0.86);
          ctx.quadraticCurveTo(r * 0.78, -r * 1.25, r * 0.54, -r * 1.48);
          ctx.stroke();
          ctx.fillStyle = '#ffd166';
          ctx.beginPath(); ctx.arc(r * 0.54, -r * 1.5, 2.8 * scale, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawPlayer(t) {
      var bob = state === 'playing' ? Math.sin(t * 18) * 1.4 * scale : Math.sin(t * 2.4) * 2.2 * scale;
      var x = player.x, y = player.y + bob, w = player.w, h = player.h;

      ctx.save();
      ctx.translate(x, y + h * 0.55);
      ctx.scale(1, 0.4);
      var gl = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 0.95);
      gl.addColorStop(0, 'rgba(255,200,87,.3)');
      gl.addColorStop(1, 'rgba(255,200,87,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, 0, w * 0.95, 0, TAU); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - w * 0.44, y);
      ctx.quadraticCurveTo(x - w * 0.53, y + h * 0.95, x - w * 0.36, y + h);
      ctx.lineTo(x + w * 0.36, y + h);
      ctx.quadraticCurveTo(x + w * 0.53, y + h * 0.95, x + w * 0.44, y);
      ctx.closePath();
      var bg = ctx.createLinearGradient(0, y, 0, y + h);
      bg.addColorStop(0, '#ff7668');
      bg.addColorStop(0.55, '#d92d2a');
      bg.addColorStop(1, '#8f1418');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,214,130,.85)';
      ctx.lineWidth = 2 * scale;
      ctx.stroke();

      ctx.fillStyle = '#ffd166';
      rr(x - w * 0.5, y - 4 * scale, w, 9 * scale, 5 * scale);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,246,201,.55)';
      rr(x - w * 0.44, y - 3 * scale, w * 0.88, 2 * scale, 1.5 * scale);
      ctx.fill();

      ctx.fillStyle = '#ffe3a3';
      ctx.font = '800 ' + (h * 0.62) + 'px ' + SERIF;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', x, y + h * 0.52);
      ctx.restore();
    }

    function drawParticles() {
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        var a = 1 - p.life / p.max;
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawFloaters() {
      for (var i = 0; i < floaters.length; i++) {
        var f = floaters[i];
        var a = 1 - f.life / f.max;
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = f.color;
        ctx.font = '800 ' + (19 * scale) + 'px ' + SERIF;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
    }

    function render(t) {
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      drawBackdrop(t);
      drawItems();
      drawPlayer(t);
      drawParticles();
      drawFloaters();
      ctx.restore();
      if (flash > 0.01) {
        ctx.fillStyle = 'rgba(255,70,60,' + (flash * 0.28).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    }

    function showOverlay(mode) {
      if (resultBox) resultBox.hidden = mode !== 'over';
      if (resumeBtn) resumeBtn.hidden = mode !== 'paused';
      if (startBtn) startBtn.hidden = mode === 'paused';

      if (mode === 'ready') {
        if (overlayKicker) overlayKicker.textContent = '小游戏 · 30 秒挑战';
        if (overlayTitle) overlayTitle.textContent = '接住新年福气';
        if (overlayText) overlayText.textContent = '移动福袋接住「福」「红包」「金元宝」，躲开「鞭炮」。限时 30 秒，看看你能接住多少好运。';
        if (startBtn) startBtn.textContent = '开始接福';
      } else if (mode === 'paused') {
        if (overlayKicker) overlayKicker.textContent = '已暂停';
        if (overlayTitle) overlayTitle.textContent = '歇一口气';
        if (overlayText) overlayText.textContent = '福气不会跑，准备好再继续。';
      } else if (mode === 'over') {
        var r = lastResult || { score: score, maxCombo: maxCombo, isBest: false };
        if (overlayKicker) overlayKicker.textContent = r.isBest ? '新纪录！' : '时间到';
        if (overlayTitle) overlayTitle.textContent = r.isBest ? '好运爆棚！' : (r.score >= 200 ? '收获满满！' : '接福结束');
        if (overlayText) overlayText.textContent = '这一局接住了 ' + r.score + ' 分的好运。' + (r.isBest ? '刷新了最高分，新年手气正旺。' : '再来一局，把福气接得更满。');
        if (resultScore) resultScore.textContent = String(r.score);
        if (resultCombo) resultCombo.textContent = '×' + r.maxCombo;
        if (startBtn) startBtn.textContent = '再来一局';
      }
      overlay.classList.remove('is-hidden');
    }

    function startGame() {
      resize();
      state = 'playing';
      score = 0; combo = 0; maxCombo = 0; elapsed = 0; timeLeft = TIME_LIMIT;
      items = []; particles = []; floaters = []; flash = 0; shake = 0;
      spawnAcc = 0; nextSpawn = 0.45;
      keys.left = false; keys.right = false;
      lastResult = null;
      player.x = W / 2; player.targetX = W / 2;
      updateScoreHud(false);
      if (timeEl) timeEl.textContent = '30.0s';
      if (timeBar) timeBar.style.width = '100%';
      if (pauseBtn) { pauseBtn.disabled = false; pauseBtn.textContent = '暂停'; }
      if (playBtn) playBtn.textContent = '重新开始';
      overlay.classList.add('is-hidden');
      canvas.setAttribute('tabindex', '-1');
      try { canvas.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }

    function pauseGame() {
      if (state !== 'playing') return;
      state = 'paused';
      keys.left = false; keys.right = false;
      if (pauseBtn) pauseBtn.textContent = '继续';
      showOverlay('paused');
    }

    function resumeGame() {
      if (state !== 'paused') return;
      state = 'playing';
      if (pauseBtn) pauseBtn.textContent = '暂停';
      overlay.classList.add('is-hidden');
      try { canvas.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }

    function togglePause() {
      if (state === 'playing') pauseGame();
      else if (state === 'paused') resumeGame();
    }

    function endGame() {
      state = 'over';
      timeLeft = 0;
      keys.left = false; keys.right = false;
      if (pauseBtn) { pauseBtn.disabled = true; pauseBtn.textContent = '暂停'; }
      if (playBtn) playBtn.textContent = '再来一局';
      var isBest = false;
      if (score > best) {
        best = score;
        isBest = true;
        storageSet(BEST_KEY, best);
      }
      if (bestEl) bestEl.textContent = String(best);
      lastResult = { score: score, maxCombo: maxCombo, isBest: isBest };
      showOverlay('over');
      if (!reduceMotion) launchBurst(2);
    }

    if (startBtn) startBtn.addEventListener('click', startGame);
    if (resumeBtn) resumeBtn.addEventListener('click', resumeGame);
    if (playBtn) playBtn.addEventListener('click', startGame);
    if (pauseBtn) pauseBtn.addEventListener('click', togglePause);

    function pointerToX(e) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width) return W / 2;
      return (e.clientX - rect.left) * (W / rect.width);
    }
    function movePlayerTo(e) {
      if (state !== 'playing') return;
      player.targetX = clamp(pointerToX(e), player.w / 2, W - player.w / 2);
    }
    canvas.addEventListener('pointermove', function (e) { movePlayerTo(e); });
    canvas.addEventListener('pointerdown', function (e) {
      if (state !== 'playing') return;
      e.preventDefault();
      canvas.classList.add('is-grabbing');
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      movePlayerTo(e);
    });
    function releasePointer() { canvas.classList.remove('is-grabbing'); }
    canvas.addEventListener('pointerup', releasePointer);
    canvas.addEventListener('pointercancel', releasePointer);
    canvas.addEventListener('pointerleave', releasePointer);

    doc.addEventListener('keydown', function (e) {
      if (isEditable(e.target)) return;
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        keys.left = true;
        if (state === 'playing') e.preventDefault();
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        keys.right = true;
        if (state === 'playing') e.preventDefault();
      } else if (k === ' ' || k === 'Spacebar') {
        if (e.target && e.target.tagName === 'BUTTON') return;
        if (state === 'playing') { e.preventDefault(); pauseGame(); }
        else if (state === 'paused') { e.preventDefault(); resumeGame(); }
      }
    });
    doc.addEventListener('keyup', function (e) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    });
    window.addEventListener('blur', function () {
      keys.left = false; keys.right = false;
      if (state === 'playing') pauseGame();
    });
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden && state === 'playing') pauseGame();
    });

    if ('IntersectionObserver' in window) {
      var gio = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (!visible && state === 'playing') pauseGame();
      }, { threshold: 0.05 });
      gio.observe(stage);
    }
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function () { resize(); });
      ro.observe(stage);
    }
    window.addEventListener('resize', resize);
    window.addEventListener('load', resize);

    function frame(ts) {
      window.requestAnimationFrame(frame);
      if (!visible) { lastTs = ts; return; }
      var dt = lastTs ? Math.min(0.045, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      if (state === 'playing') update(dt);
      shake = Math.max(0, shake - dt * 36 * scale);
      flash = Math.max(0, flash - dt * 2.4);
      render(ts / 1000);
    }

    resize();
    updateScoreHud(false);
    showOverlay('ready');
    window.requestAnimationFrame(frame);
  })();

  /* ---------- 14. footer year ---------- */
  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

})();
