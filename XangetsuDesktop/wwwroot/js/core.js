/* ============================================================
   JustX — core runtime
   ============================================================ */
(function () {
  'use strict';

  const XG = (window.XG = window.XG || {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  XG.$ = $;
  XG.$$ = $$;

  /* ---------------- basic utils ---------------- */

  const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ENT[c]);
  XG.esc = esc;

  function cleanText(html) {
    if (!html) return '';
    const d = document.createElement('div');
    d.innerHTML = String(html)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n');
    return (d.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  XG.cleanText = cleanText;

  function nl2br(text) {
    return esc(text).replace(/\n/g, '<br>');
  }
  XG.nl2br = nl2br;

  function titleOf(title, lang) {
    if (title == null) return 'Untitled';
    if (typeof title === 'string') return title;
    const l = lang || XG.settings.language || 'english';
    const order =
      l === 'romaji' ? ['romaji', 'english', 'native']
      : l === 'native' ? ['native', 'romaji', 'english']
      : ['english', 'romaji', 'native'];
    for (const k of order) {
      const v = title[k];
      if (v && String(v).trim()) return String(v);
    }
    return 'Untitled';
  }
  XG.titleOf = titleOf;

  const fmtTime = (s) => {
    if (!isFinite(s) || s < 0) s = 0;
    s = Math.floor(s);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0
      ? h + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0')
      : m + ':' + String(sec).padStart(2, '0');
  };
  XG.fmtTime = fmtTime;

  const fmtDate = (v) => {
    if (!v) return '';
    const d = typeof v === 'number' ? new Date(v * 1000) : new Date(v);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };
  XG.fmtDate = fmtDate;

  function timeAgo(ts) {
    if (!ts) return '';
    const diff = Date.now() - ts;
    const m = Math.round(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + 'm ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + 'h ago';
    const d = Math.round(h / 24);
    if (d < 30) return d + 'd ago';
    return fmtDate(ts);
  }
  XG.timeAgo = timeAgo;

  function debounce(fn, ms) {
    let t = 0;
    return function (...a) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, a), ms);
    };
  }
  XG.debounce = debounce;

  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  XG.clamp = clamp;

  XG.icon = function (name, cls) {
    return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  };

  XG.yearOf = function (x) {
    return x && (x.year || x.seasonYear || (x.startDate && x.startDate.year)) || '';
  };

  const STATUS = {
    RELEASING: 'Airing',
    FINISHED: 'Finished',
    NOT_YET_RELEASED: 'Upcoming',
    CANCELLED: 'Cancelled',
    HIATUS: 'Hiatus',
    ONGOING: 'Ongoing',
    COMPLETED: 'Completed',
    UNKNOWN: 'Unknown',
  };
  XG.statusLabel = (s) => STATUS[s] || (s ? String(s).replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : '');

  const FMT = {
    TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Movie', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music',
    MANGA: 'Manga', MANHWA: 'Manhwa', ONE_SHOT: 'One-shot', NOVEL: 'Novel',
  };
  XG.fmtType = (t) => FMT[t] || (t ? String(t).replace(/_/g, ' ') : '');

  /* ---------------- media proxies ---------------- */

  XG.img = function (url, ref) {
    if (!url) return '';
    const u = String(url);
    if (u.startsWith('/') || u.startsWith('data:') || u.startsWith('blob:')) return u;
    let out = '/img?url=' + encodeURIComponent(u);
    if (ref) out += '&ref=' + encodeURIComponent(ref);
    return out;
  };

  XG.subUrl = function (url, ref, origin) {
    let out = '/sub?url=' + encodeURIComponent(url);
    if (ref) out += '&ref=' + encodeURIComponent(ref);
    if (origin) out += '&origin=' + encodeURIComponent(origin);
    return out;
  };

  XG.hlsUrl = function (url, ref, origin) {
    let out = '/hls?url=' + encodeURIComponent(url);
    if (ref) out += '&ref=' + encodeURIComponent(ref);
    if (origin) out += '&origin=' + encodeURIComponent(origin);
    return out;
  };

  XG.streamUrl = function (url, ref, origin) {
    let out = '/stream?url=' + encodeURIComponent(url);
    if (ref) out += '&ref=' + encodeURIComponent(ref);
    if (origin) out += '&origin=' + encodeURIComponent(origin);
    return out;
  };

  /* ---------------- state ---------------- */

  const DEFAULT_SETTINGS = {
    language: 'english',
    server: 'auto',
    audio: 'sub',
    autoplay: true,
    skipIntro: false,
    subSize: 'normal',
    readerWidth: 70,
    readerGap: 8,
    readerBg: '#000000',
    volume: 1,
    muted: false,
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const val = JSON.parse(raw);
      return val && typeof val === 'object' ? val : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  XG.settings = Object.assign({}, DEFAULT_SETTINGS, readJSON('xg.settings.v1', {}));
  XG.library = Object.assign({ anime: {}, manga: {} }, readJSON('xg.library.v1', {}));
  XG.history = Object.assign({ anime: {}, manga: {} }, readJSON('xg.history.v1', {}));
  if (!XG.library.anime) XG.library.anime = {};
  if (!XG.library.manga) XG.library.manga = {};
  if (!XG.history.anime) XG.history.anime = {};
  if (!XG.history.manga) XG.history.manga = {};

  XG.saveSettings = () => writeJSON('xg.settings.v1', XG.settings);
  XG.saveLibrary = () => writeJSON('xg.library.v1', XG.library);
  XG.saveHistory = () => writeJSON('xg.history.v1', XG.history);

  XG.searchKind = (function () {
    try {
      return localStorage.getItem('xg.searchKind.v1') === '"manga"' ? 'manga' : 'anime';
    } catch {
      return 'anime';
    }
  })();

  /* ---------------- API ---------------- */

  const cache = new Map();

  class ApiError extends Error {
    constructor(message, status, body) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.body = body;
    }
  }
  XG.ApiError = ApiError;

  XG.api = async function (path, opts) {
    opts = opts || {};
    let url = '/api' + path;
    if (opts.params) {
      const q = new URLSearchParams();
      Object.entries(opts.params).forEach(([k, v]) => {
        if (v === undefined || v === null || v === '') return;
        q.set(k, String(v));
      });
      const s = q.toString();
      if (s) url += (url.includes('?') ? '&' : '?') + s;
    }

    const ttl = opts.ttl == null ? 60000 : opts.ttl;
    const key = url;
    if (ttl > 0 && !opts.force) {
      const hit = cache.get(key);
      if (hit && Date.now() - hit.at < ttl) return hit.val;
    }

    let res;
    try {
      res = await fetch(url, { headers: { Accept: 'application/json' } });
    } catch (e) {
      throw new ApiError('Could not reach the JustX service.', 0, null);
    }

    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!res.ok || (data && data.error)) {
      const msg = (data && data.error) || 'Request failed (' + res.status + ')';
      throw new ApiError(msg, res.status, data);
    }

    if (ttl > 0) cache.set(key, { at: Date.now(), val: data });
    return data;
  };

  XG.clearApiCache = () => cache.clear();

  /* ---------------- normalizers ---------------- */

  XG.normAnime = function (x) {
    if (!x) return null;
    const cover = x.cover || (x.coverImage && (x.coverImage.extraLarge || x.coverImage.large || x.coverImage.medium)) || '';
    const banner = x.bannerImage || x.banner || cover;
    return {
      id: x.id,
      title: x.title,
      cover,
      banner,
      type: x.type || x.format,
      year: XG.yearOf(x),
      episodes: x.episodes != null ? x.episodes : x.totalEpisodes,
      latestEpisode: x.latestEpisode,
      status: x.status,
      averageScore: x.averageScore,
      description: x.description,
    };
  };

  XG.normManga = function (x) {
    if (!x) return null;
    return {
      id: x.id,
      slug: x.slug,
      title: x.title,
      cover: x.cover,
      banner: x.banner || '',
      type: x.type,
      year: XG.yearOf(x),
      status: x.status,
      genres: Array.isArray(x.genres) ? x.genres : (x.genres ? String(x.genres).split(' ').filter(Boolean) : []),
      chapterCount: x.chapterCount,
      description: x.description,
    };
  };

  /* ---------------- reusable components ---------------- */

  XG.posterCard = function (item, kind, opts) {
    opts = opts || {};
    if (!item) return '';
    const n = kind === 'manga' ? XG.normManga(item) : XG.normAnime(item);
    if (!n) return '';
    const title = titleOf(n.title);
    const badge = opts.badge != null ? opts.badge : (kind === 'anime' && n.latestEpisode ? 'EP ' + n.latestEpisode : '');
    const subParts = kind === 'manga'
      ? [XG.fmtType(n.type), n.year]
      : [XG.fmtType(n.type), n.year];
    if (kind === 'manga' && n.chapterCount) subParts.push(n.chapterCount + ' ch');
    const href = '#/' + kind + '/' + encodeURIComponent(n.id);
    return (
      '<a class="poster" href="' + href + '" title="' + esc(title) + '">' +
        '<div class="poster-img">' +
          '<img src="' + esc(XG.img(n.cover)) + '" alt="" loading="lazy" decoding="async" onerror="this.style.opacity=0">' +
          (badge ? '<span class="poster-badge">' + esc(badge) + '</span>' : '') +
          '<span class="poster-play"><span>' + XG.icon('play') + '</span></span>' +
        '</div>' +
        '<div class="poster-title">' + esc(title) + '</div>' +
        '<div class="poster-sub">' + subParts.filter(Boolean).map(esc).join('<span class="dot"></span>') + '</div>' +
      '</a>'
    );
  };

  XG.posterGrid = function (items, kind, opts) {
    if (!items || !items.length) return '';
    return '<div class="results-grid">' + items.map((i) => XG.posterCard(i, kind, opts)).join('') + '</div>';
  };

  XG.railSection = function (title, sub, moreHref, inner, icon) {
    return (
      '<section class="section">' +
        '<div class="section-head">' +
          '<div><div class="section-title">' + (icon ? XG.icon(icon) : '') + esc(title) + '</div>' +
          (sub ? '<div class="section-sub">' + esc(sub) + '</div>' : '') + '</div>' +
          (moreHref ? '<a class="section-link" href="' + moreHref + '">View all' + XG.icon('chevron-right') + '</a>' : '') +
        '</div>' +
        '<div class="rail">' + inner + '</div>' +
      '</section>'
    );
  };

  XG.emptyState = function (icon, title, text, actionHtml) {
    return (
      '<div class="empty">' + XG.icon(icon) +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(text) + '</p>' +
        (actionHtml || '') +
      '</div>'
    );
  };

  XG.errorView = function (msg) {
    return (
      '<div class="empty">' + XG.icon('info') +
        '<h3>Something went wrong</h3>' +
        '<p>' + esc(msg || 'The service did not respond as expected.') + '</p>' +
        '<button class="btn btn-ghost" data-action="retry" style="margin-top:8px">' + XG.icon('refresh') + 'Try again</button>' +
      '</div>'
    );
  };

  XG.skeletonRail = function (n) {
    let out = '<div class="sk-row">';
    for (let i = 0; i < (n || 6); i++) out += '<div class="sk poster"></div>';
    return out + '</div>';
  };

  XG.skeletonHome = function () {
    return (
      '<div class="sk hero"></div>' +
      '<div style="padding:26px 36px 0"><div class="sk line" style="width:180px;margin-bottom:18px"></div>' +
      XG.skeletonRail(6) + '</div>' +
      '<div style="padding:26px 36px 0"><div class="sk line" style="width:220px;margin-bottom:18px"></div>' +
      XG.skeletonRail(6) + '</div>'
    );
  };

  XG.skeletonDetail = function () {
    return (
      '<div class="sk" style="height:420px;border-radius:0"></div>' +
      '<div style="padding:28px 36px"><div class="sk line" style="width:240px;height:22px;margin-bottom:14px"></div>' +
      '<div class="sk line sm" style="width:160px;margin-bottom:26px"></div>' +
      '<div class="sk line" style="width:100%;max-width:780px;margin-bottom:9px"></div>' +
      '<div class="sk line" style="width:90%;max-width:720px;margin-bottom:9px"></div>' +
      '<div class="sk line" style="width:70%;max-width:560px"></div></div>'
    );
  };

  XG.skeletonGrid = function (n) {
    let out = '<div class="results-grid">';
    for (let i = 0; i < (n || 12); i++) out += '<div class="sk poster"></div>';
    return out + '</div>';
  };

  XG.toast = function (message, type) {
    const box = $('#toasts');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast' + (type === 'error' ? ' error' : '');
    t.innerHTML = XG.icon(type === 'error' ? 'info' : 'check') + '<span>' + esc(message) + '</span>';
    box.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 220);
    }, 3200);
  };

  XG.modal = function (html) {
    const root = $('#modalRoot');
    if (!root) return null;
    root.innerHTML = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    const back = root.firstElementChild;
    back.addEventListener('click', (e) => {
      if (e.target === back) XG.closeModal();
    });
    return back;
  };

  XG.closeModal = function () {
    const root = $('#modalRoot');
    if (root) root.innerHTML = '';
  };

  /* ---------------- library ---------------- */

  const LIB_STATUS = {
    anime: [
      ['watching', 'Watching'], ['completed', 'Completed'], ['planned', 'Plan to Watch'],
      ['onhold', 'On Hold'], ['dropped', 'Dropped'],
    ],
    manga: [
      ['reading', 'Reading'], ['completed', 'Completed'], ['planned', 'Plan to Read'],
      ['onhold', 'On Hold'], ['dropped', 'Dropped'],
    ],
  };
  XG.LIB_STATUS = LIB_STATUS;

  XG.defaultStatus = (kind) => (kind === 'manga' ? 'reading' : 'watching');
  XG.statusOptions = (kind) => LIB_STATUS[kind] || LIB_STATUS.anime;

  XG.libraryItem = function (kind, item) {
    const n = kind === 'manga' ? XG.normManga(item) : XG.normAnime(item);
    return {
      id: String(n.id),
      title: n.title,
      cover: n.cover,
      banner: n.banner,
      type: n.type,
      year: n.year,
      episodes: n.episodes,
      chapterCount: n.chapterCount,
      addedAt: Date.now(),
      updatedAt: Date.now(),
      status: XG.defaultStatus(kind),
    };
  };

  XG.libraryButton = function (kind, item) {
    const n = kind === 'manga' ? XG.normManga(item) : XG.normAnime(item);
    const existing = XG.library[kind] && XG.library[kind][String(n.id)];
    const payload = encodeURIComponent(JSON.stringify({ id: n.id, title: n.title, cover: n.cover, banner: n.banner, type: n.type, year: n.year, episodes: n.episodes, chapterCount: n.chapterCount }));
    return (
      '<button class="btn btn-ghost" data-lib-btn data-lib-kind="' + kind + '" data-lib-id="' + esc(n.id) + '" data-lib-item="' + esc(payload) + '">' +
        XG.icon(existing ? 'check' : 'plus') +
        '<span>' + (existing ? 'In Library' : 'Add to Library') + '</span>' +
      '</button>'
    );
  };

  function syncLibraryButtons(kind, id, exists) {
    $$('[data-lib-btn]').forEach((b) => {
      if (b.dataset.libKind !== kind || String(b.dataset.libId) !== String(id)) return;
      b.innerHTML = XG.icon(exists ? 'check' : 'plus') + '<span>' + (exists ? 'In Library' : 'Add to Library') + '</span>';
    });
  }

  XG.openLibraryModal = function (kind, item) {
    const id = String(item.id);
    const cur = XG.library[kind] && XG.library[kind][id];
    const options = XG.statusOptions(kind).map(([v, label]) =>
      '<button class="modal-option' + (cur && cur.status === v ? ' active' : '') + '" data-status="' + v + '">' +
        esc(label) + (cur && cur.status === v ? XG.icon('check') : '') +
      '</button>'
    ).join('');

    const back = XG.modal(
      '<h3>' + esc(titleOf(item.title)) + '</h3>' +
      '<p>' + (cur ? 'Update your library entry.' : 'Add this title to your library.') + '</p>' +
      '<div class="modal-list" id="libStatusList">' + options + '</div>' +
      (cur ? '<div class="modal-actions"><button class="btn btn-danger btn-sm" id="libRemove">' + XG.icon('trash') + 'Remove</button>' +
        '<button class="btn btn-ghost btn-sm" id="libCancel">Cancel</button></div>'
        : '<div class="modal-actions"><button class="btn btn-ghost btn-sm" id="libCancel">Cancel</button></div>')
    );

    if (!back) return;

    back.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!XG.library[kind]) XG.library[kind] = {};
        const existing = XG.library[kind][id];
        if (existing) {
          existing.status = btn.dataset.status;
          existing.updatedAt = Date.now();
        } else {
          const entry = XG.libraryItem(kind, item);
          entry.status = btn.dataset.status;
          XG.library[kind][id] = entry;
        }
        XG.saveLibrary();
        syncLibraryButtons(kind, id, true);
        XG.closeModal();
        XG.toast('Library updated');
      });
    });

    const cancel = back.querySelector('#libCancel');
    if (cancel) cancel.addEventListener('click', XG.closeModal);

    const remove = back.querySelector('#libRemove');
    if (remove) remove.addEventListener('click', () => {
      delete XG.library[kind][id];
      XG.saveLibrary();
      syncLibraryButtons(kind, id, false);
      XG.closeModal();
      XG.toast('Removed from library');
      if (XG.currentRoute && XG.currentRoute[0] === 'library') XG.route();
    });
  };

  /* ---------------- history ---------------- */

  XG.saveAnimeHistory = function (anime, ep, time, duration) {
    if (!anime || !anime.id) return;
    const id = String(anime.id);
    const n = XG.normAnime(anime);
    const h = XG.history.anime[id] || {
      id, title: n.title, cover: n.cover, type: n.type, year: n.year,
      positions: {}, lastEp: ep, position: 0, duration: 0, updatedAt: Date.now(),
    };
    h.title = n.title;
    h.cover = n.cover;
    h.type = n.type;
    h.year = n.year;
    h.lastEp = ep;
    if (time != null) h.position = time;
    if (duration) h.duration = duration;
    if (!h.positions) h.positions = {};
    if (time != null) {
      const prev = h.positions[ep] || {};
      h.positions[ep] = { t: time, d: duration || prev.d || 0 };
    }
    h.updatedAt = Date.now();
    XG.history.anime[id] = h;
    XG.saveHistory();
  };

  XG.saveMangaHistory = function (manga, chapter, page, pages, source, lang) {
    if (!manga || !manga.id) return;
    const id = String(manga.id);
    const n = XG.normManga(manga);
    const h = XG.history.manga[id] || {
      id, title: n.title, cover: n.cover, type: n.type, year: n.year,
      chapterKey: chapter.key, chapterLabel: chapter.label, source, lang,
      page: 0, pages: pages || 0, progress: 0, updatedAt: Date.now(),
    };
    h.title = n.title;
    h.cover = n.cover;
    h.type = n.type;
    h.year = n.year;
    if (chapter) {
      h.chapterKey = chapter.key;
      h.chapterLabel = chapter.label || ('Chapter ' + chapter.number);
    }
    if (source) h.source = source;
    if (lang) h.lang = lang;
    if (page != null) h.page = page;
    if (pages) h.pages = pages;
    if (pages) h.progress = clamp((page + 1) / pages, 0, 1);
    h.updatedAt = Date.now();
    XG.history.manga[id] = h;
    XG.saveHistory();
  };

  XG.clearHistory = function () {
    XG.history = { anime: {}, manga: {} };
    XG.saveHistory();
  };

  XG.historyEntries = function (kind) {
    const src = XG.history[kind] || {};
    return Object.values(src).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  };

  /* ---------------- continue card ---------------- */

  XG.continueCard = function (kind, h) {
    if (kind === 'manga') {
      const pct = Math.round((h.progress || 0) * 100);
      return (
        '<a class="continue-card" href="#/read/' + encodeURIComponent(h.id) +
          '?chapter=' + encodeURIComponent(h.chapterKey || '') +
          '&source=' + encodeURIComponent(h.source || '') +
          '&lang=' + encodeURIComponent(h.lang || 'en') + '">' +
          '<img src="' + esc(XG.img(h.cover)) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' +
          '<div class="continue-info">' +
            '<div class="continue-title">' + esc(titleOf(h.title)) + '</div>' +
            '<div class="continue-sub">' + esc(h.chapterLabel || 'Chapter') + ' · ' + pct + '%</div>' +
            '<div class="continue-bar"><i style="width:' + pct + '%"></i></div>' +
          '</div>' +
        '</a>'
      );
    }
    const pos = h.position || 0;
    const dur = h.duration || 0;
    const pct = dur > 0 ? clamp(Math.round((pos / dur) * 100), 1, 99) : 0;
    return (
      '<a class="continue-card" href="#/watch/' + encodeURIComponent(h.id) + '/' + encodeURIComponent(h.lastEp || 1) + '">' +
        '<img src="' + esc(XG.img(h.cover)) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' +
        '<div class="continue-info">' +
          '<div class="continue-title">' + esc(titleOf(h.title)) + '</div>' +
          '<div class="continue-sub">Episode ' + esc(h.lastEp || 1) + (pct ? ' · ' + pct + '%' : '') + '</div>' +
          '<div class="continue-bar"><i style="width:' + pct + '%"></i></div>' +
        '</div>' +
      '</a>'
    );
  };

  /* ---------------- routing ---------------- */

  XG.navSeq = 0;
  XG.cleanups = [];
  XG.currentRoute = null;

  XG.onCleanup = function (fn) {
    if (typeof fn === 'function') XG.cleanups.push(fn);
  };

  function runCleanups() {
    const list = XG.cleanups.splice(0);
    for (const fn of list) {
      try { fn(); } catch (e) { console.warn('cleanup', e); }
    }
  }
  XG.runCleanups = runCleanups;

  XG.go = function (hash) {
    if (location.hash === hash) XG.route();
    else location.hash = hash;
  };

  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '') || 'home';
    const qi = raw.indexOf('?');
    const path = qi >= 0 ? raw.slice(0, qi) : raw;
    const qs = qi >= 0 ? raw.slice(qi + 1) : '';
    return {
      parts: path.split('/').filter(Boolean),
      params: Object.fromEntries(new URLSearchParams(qs)),
      path,
    };
  }

  function markNav(parts) {
    let active = parts[0] || 'home';
    if (active === 'anime' && parts[1]) active = 'anime';
    if (active === 'watch') active = 'anime';
    if (active === 'manga' && parts[1]) active = 'manga';
    if (active === 'read') active = 'manga';
    if (active === 'search') active = '';
    if (active === '') active = '';
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === active));
  }

  function syncSearchBox(parts, params) {
    const input = $('#globalSearchInput');
    if (!input) return;
    if (parts[0] === 'search') {
      input.value = params.q || '';
      const kind = params.kind === 'manga' ? 'manga' : 'anime';
      XG.searchKind = kind;
    } else {
      input.value = '';
    }
    $$('#searchKind .kind-btn').forEach((b) => b.classList.toggle('active', b.dataset.kind === XG.searchKind));
  }

  XG.route = async function () {
    const seq = ++XG.navSeq;
    runCleanups();

    const parsed = parseHash();
    XG.currentRoute = parsed.parts;
    XG.params = parsed.params;

    const view = $('#view');
    if (!view) return;
    view.scrollTop = 0;
    const wasFullscreen = document.body.classList.contains('player-fullscreen');
    document.body.classList.remove('reader-open');
    if (!(wasFullscreen && parsed.parts[0] === 'watch')) {
      document.body.classList.remove('player-fullscreen');
      if (wasFullscreen) XG.postHost({ type: 'exitFullscreen' });
    }

    markNav(parsed.parts);
    syncSearchBox(parsed.parts, parsed.params);

    const p = parsed.parts;
    const params = parsed.params;
    const routeName = p[0] || 'home';

    try {
      if (routeName === 'home') await XG.renderHome(seq);
      else if (routeName === 'anime' && p[1]) await XG.renderAnime(p[1], seq);
      else if (routeName === 'anime') await XG.renderSearch('anime', params, seq);
      else if (routeName === 'manga' && p[1]) await XG.renderManga(p[1], seq);
      else if (routeName === 'manga') await XG.renderSearch('manga', params, seq);
      else if (routeName === 'watch') await XG.renderWatch(p[1], p[2] || '1', seq, params);
      else if (routeName === 'read') await XG.renderReader(p[1], params, seq);
      else if (routeName === 'schedule') await XG.renderSchedule(params, seq);
      else if (routeName === 'library') await XG.renderLibrary(params, seq);
      else if (routeName === 'settings') await XG.renderSettings(params, seq);
      else if (routeName === 'search') await XG.renderSearch(params.kind === 'manga' ? 'manga' : 'anime', params, seq);
      else await XG.renderHome(seq);
    } catch (err) {
      if (seq !== XG.navSeq) return;
      console.error(err);
      view.innerHTML = '<div class="page">' + XG.errorView(err && err.message) + '</div>';
    }
  };

  /* ---------------- global events ---------------- */

  function bindGlobal() {
    const view = $('#view');
    if (view) {
      view.addEventListener('click', (e) => {
        const retry = e.target.closest('[data-action="retry"]');
        if (retry) { XG.route(); return; }
      });
    }

    document.addEventListener('click', (e) => {
      const lib = e.target.closest('[data-lib-btn]');
      if (lib) {
        e.preventDefault();
        let item = {};
        try {
          item = JSON.parse(decodeURIComponent(lib.dataset.libItem || ''));
        } catch {}
        XG.openLibraryModal(lib.dataset.libKind, item);
        return;
      }
      const close = e.target.closest('[data-modal-close]');
      if (close) { XG.closeModal(); return; }
    });

    const form = $('#globalSearch');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = ($('#globalSearchInput') || {}).value || '';
        XG.go('#/search?kind=' + XG.searchKind + (q.trim() ? '&q=' + encodeURIComponent(q.trim()) : ''));
      });
    }

    $$('#searchKind .kind-btn').forEach((b) => {
      b.addEventListener('click', () => {
        XG.searchKind = b.dataset.kind === 'manga' ? 'manga' : 'anime';
        writeJSON('xg.searchKind.v1', XG.searchKind);
        $$('#searchKind .kind-btn').forEach((x) => x.classList.toggle('active', x.dataset.kind === XG.searchKind));
        if (XG.currentRoute && XG.currentRoute[0] === 'search') {
          const q = ($('#globalSearchInput') || {}).value || '';
          XG.go('#/search?kind=' + XG.searchKind + (q.trim() ? '&q=' + encodeURIComponent(q.trim()) : ''));
        }
      });
    });

    const back = $('#navBack');
    if (back) back.addEventListener('click', () => window.history.back());
    const fwd = $('#navForward');
    if (fwd) fwd.addEventListener('click', () => window.history.forward());

    const rand = $('#randomBtn');
    if (rand) rand.addEventListener('click', async () => {
      rand.disabled = true;
      try {
        const r = await XG.api('/random', { ttl: 0 });
        const id = (r && r.data && r.data.id) || (r && r.id);
        if (id) XG.go('#/anime/' + encodeURIComponent(id));
        else XG.toast('No random title found', 'error');
      } catch (e) {
        XG.toast('Random pick failed', 'error');
      } finally {
        rand.disabled = false;
      }
    });

    const settingsBtn = $('#settingsBtn');
    if (settingsBtn) settingsBtn.addEventListener('click', () => XG.go('#/settings'));

    window.addEventListener('hashchange', () => XG.route());

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') XG.closeModal();
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) {
        const inp = $('#globalSearchInput');
        if (inp) { e.preventDefault(); inp.focus(); }
      }
    });
  }

  XG.appVersion = '';

  function syncVersionBadges() {
    if (!XG.appVersion) return;
    $$('[data-app-version]').forEach((el) => {
      el.textContent = el.dataset.appVersion === 'badge' ? 'PC ' + XG.appVersion : 'PC v' + XG.appVersion;
    });
  }

  XG.start = function () {
    bindGlobal();
    fetch('/app-info', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (info && info.version) {
          XG.appVersion = String(info.version);
          syncVersionBadges();
        }
      })
      .catch(() => {});
    XG.route();
  };

  document.addEventListener('DOMContentLoaded', XG.start);

  XG.postHost = function (msg) {
    try {
      if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage(msg);
    } catch {}
  };
})();
