/* ============================================================
   Manga detail + reader
   ============================================================ */
(function () {
  'use strict';
  const XG = window.XG;

  const LANG_LABELS = {
    en: 'English', es: 'Spanish', 'es-419': 'Spanish (LATAM)', 'pt-br': 'Portuguese (BR)',
    pt: 'Portuguese', fr: 'French', id: 'Indonesian', vi: 'Vietnamese', th: 'Thai',
    zh: 'Chinese', it: 'Italian', de: 'German', ru: 'Russian', ar: 'Arabic', tr: 'Turkish',
  };

  function langLabel(l) {
    return LANG_LABELS[l] || String(l || '').toUpperCase() || 'English';
  }

  function chapterNum(c) {
    const n = Number(c && c.number);
    if (isFinite(n)) return n;
    const k = Number(c && c.key);
    return isFinite(k) ? k : 0;
  }

  function chapterLabel(c) {
    if (!c) return 'Chapter';
    if (c.label && String(c.label).trim()) return String(c.label);
    return 'Chapter ' + (c.number != null ? c.number : c.key);
  }

  function pageImage(p) {
    if (!p) return '';
    // Page URLs from the API are signed; the proxy field keeps exp/sig intact.
    if (p.proxy && typeof p.proxy === 'string') {
      return '/api/manga/image?' + p.proxy.replace(/^\?/, '');
    }
    if (p.url) return XG.img(p.url);
    return '';
  }

  function chaptersUrl(id, source, lang) {
    return '/manga/manga/' + encodeURIComponent(id) + '/chapters' + (source ? '?source=' + encodeURIComponent(source) + '&lang=' + encodeURIComponent(lang || 'en') : '');
  }

  async function fetchChapters(id, source, lang) {
    const data = await XG.api(chaptersUrl(id, source, lang), { ttl: 300000 });
    return (data.chapters || []).slice().sort((a, b) => chapterNum(a) - chapterNum(b));
  }

  /* ============================ Manga detail ============================ */

  XG.renderManga = async function (id, seq) {
    const view = XG.$('#view');
    const params = XG.params || {};
    view.innerHTML = '<div class="page" style="padding:0">' + XG.skeletonDetail() + '</div>';

    let m, serversRes;
    try {
      [m, serversRes] = await Promise.all([
        XG.api('/manga/manga/' + encodeURIComponent(id), { ttl: 300000 }),
        XG.api('/manga/manga/' + encodeURIComponent(id) + '/servers', { params: { lang: 'en' }, ttl: 300000 }).catch(() => []),
      ]);
    } catch (err) {
      if (seq !== XG.navSeq) return;
      view.innerHTML = '<div class="page">' + XG.errorView(err.message) + '</div>';
      return;
    }
    if (seq !== XG.navSeq) return;

    m = m.data || m;
    let servers = Array.isArray(serversRes) ? serversRes : (serversRes && serversRes.servers) || [];
    servers = servers.filter((s) => s && s.source);
    if (!servers.length) servers = [{ source: 'mangaball', name: 'Mochi', languages: ['en'] }];

    let server = servers.find((s) => s.source === params.source) || servers.find((s) => (s.languages || []).includes('en')) || servers[0];
    const langs = (server.languages && server.languages.length ? server.languages : ['en']);
    let lang = params.lang && langs.includes(params.lang) ? params.lang : (langs.includes('en') ? 'en' : langs[0]);

    const n = XG.normManga(m);
    const title = XG.titleOf(m.title);
    const hist = XG.history.manga[String(m.id)] || null;

    let chapters = [];
    let chapterError = '';
    try {
      chapters = await fetchChapters(m.id, server.source, lang);
    } catch (err) {
      chapterError = err.message || 'Chapters are not available for this source.';
    }
    if (seq !== XG.navSeq) return;

    const firstReadable = chapters.find((c) => chapterNum(c) > 0) || chapters[0];
    let target = firstReadable;
    if (hist && hist.chapterKey != null) {
      const found = chapters.find((c) => String(c.key) === String(hist.chapterKey));
      if (found) target = found;
    }
    const continueLabel = hist && hist.chapterKey != null ? 'Continue ' + chapterLabel(target) : 'Start reading';
    const readHref = target
      ? '#/read/' + encodeURIComponent(m.id) + '?chapter=' + encodeURIComponent(target.key) + '&source=' + encodeURIComponent(server.source) + '&lang=' + encodeURIComponent(lang)
      : '#/manga/' + encodeURIComponent(m.id);

    const meta = [];
    if (m.type) meta.push('<span class="badge solid">' + XG.esc(XG.fmtType(m.type)) + '</span>');
    if (m.status) meta.push('<span class="badge">' + XG.esc(XG.statusLabel(m.status)) + '</span>');
    if (m.year) meta.push('<span class="badge">' + XG.esc(m.year) + '</span>');
    if (m.chapterCount || chapters.length) meta.push('<span class="badge">' + XG.esc(m.chapterCount || chapters.length) + ' chapters</span>');
    if (m.rating) meta.push('<span class="badge amber">' + XG.icon('star') + Number(m.rating).toFixed(1) + '</span>');
    if (m.views) meta.push('<span class="badge">' + XG.icon('eye') + Number(m.views).toLocaleString('en-US') + '</span>');

    const desc = XG.cleanText(m.description);
    const longDesc = desc.length > 460;
    const authors = Array.isArray(m.authors) ? m.authors.join(', ') : (m.authors || '');
    const artists = Array.isArray(m.artists) ? m.artists.join(', ') : (m.artists || '');

    const serverOptions = servers.map((s) =>
      '<option value="' + XG.esc(s.source) + '"' + (s.source === server.source ? ' selected' : '') + '>' + XG.esc(s.name || s.source) + '</option>'
    ).join('');
    const langOptions = langs.map((l) =>
      '<option value="' + XG.esc(l) + '"' + (l === lang ? ' selected' : '') + '>' + XG.esc(langLabel(l)) + '</option>'
    ).join('');

    const sourceQuery = '?source=' + encodeURIComponent(server.source) + '&lang=' + encodeURIComponent(lang);

    view.innerHTML =
      '<div class="manga-page">' +
        '<section class="detail-hero manga-hero">' +
          '<div class="detail-bg" style="background-image:url(\'' + XG.esc(XG.img(m.banner || n.cover)) + '\')"></div>' +
          '<div class="detail-inner">' +
            '<div class="detail-poster"><img src="' + XG.esc(XG.img(n.cover)) + '" alt="" onerror="this.style.opacity=0"></div>' +
            '<div class="detail-info">' +
              '<div class="detail-eyebrow">' + XG.esc(XG.fmtType(m.type) || 'Manga') + '</div>' +
              '<h1 class="detail-title">' + XG.esc(title) + '</h1>' +
              (m.native && m.native !== title ? '<div class="detail-romaji">' + XG.esc(m.native) + '</div>' : '') +
              '<div class="detail-meta">' + meta.join('') + '</div>' +
              '<div class="detail-genres">' +
                (m.genres || []).map((g) => '<a class="chip" href="#/manga?genre=' + encodeURIComponent(g) + '">' + XG.esc(g) + '</a>').join('') +
              '</div>' +
              '<p class="detail-desc' + (longDesc ? '' : ' expanded') + '" id="detailDesc">' + XG.nl2br(desc) + '</p>' +
              (longDesc ? '<button class="desc-toggle" id="descToggle">Read more ' + XG.icon('chevron-down') + '</button>' : '') +
              '<div class="detail-actions">' +
                '<a class="btn btn-primary' + (target ? '' : ' disabled') + '" href="' + readHref + '">' +
                  XG.icon('book') + XG.esc(continueLabel) +
                '</a>' +
                XG.libraryButton('manga', n) +
                (m.anilistId || m.id ? '<a class="btn btn-ghost" href="https://anilist.co/manga/' + (m.anilistId || m.id) + '" target="_blank" rel="noreferrer">' + XG.icon('external') + 'AniList</a>' : '') +
              '</div>' +
              '<div class="detail-extra">' +
                (m.volumes ? '<span><b>' + XG.esc(m.volumes) + '</b> volumes</span>' : '') +
                (m.favourites ? '<span><b>' + Number(m.favourites).toLocaleString('en-US') + '</b> favourites</span>' : '') +
                (m.malId ? '<a href="https://myanimelist.net/manga/' + m.malId + '" target="_blank" rel="noreferrer"><b>MAL</b> ' + XG.icon('external') + '</a>' : '') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<div class="manga-body">' +
          '<section class="chapter-panel">' +
            '<div class="chapter-head">' +
              '<div><div class="section-title">Chapters</div>' +
                '<div class="section-sub">' + (chapters.length ? chapters.length + ' chapters available · ' + XG.esc(server.name || server.source) : 'No chapters found') + '</div>' +
              '</div>' +
              '<div class="chapter-tools">' +
                '<select class="select" id="sourceSelect" aria-label="Source">' + serverOptions + '</select>' +
                '<select class="select" id="langSelect" aria-label="Language">' + langOptions + '</select>' +
              '</div>' +
            '</div>' +
            (chapters.length
              ? '<div class="chapter-jump"><div class="mini-search"><input class="mini-input" id="chapterJump" type="text" placeholder="Jump to chapter…" aria-label="Jump to chapter"><button class="btn btn-ghost btn-sm" id="chapterJumpBtn">Go</button></div>' +
                '<button class="btn btn-ghost btn-sm" id="chapterSort">Newest first ' + XG.icon('sort') + '</button></div>' +
                '<div id="chapterList"></div><div class="chapter-more" id="chapterMore"></div>'
              : XG.emptyState('book', 'No chapters here', chapterError || 'Try another source or language using the menus above.', '')) +
          '</section>' +

          '<aside class="manga-side">' +
            '<div class="side-card">' +
              '<h3>Details</h3>' +
              '<div class="side-row"><span>Status</span><b>' + XG.esc(XG.statusLabel(m.status) || 'Unknown') + '</b></div>' +
              '<div class="side-row"><span>Type</span><b>' + XG.esc(XG.fmtType(m.type) || '—') + '</b></div>' +
              '<div class="side-row"><span>Released</span><b>' + XG.esc(m.year || '—') + '</b></div>' +
              '<div class="side-row"><span>Chapters</span><b>' + XG.esc(m.chapterCount || chapters.length || '—') + '</b></div>' +
              (m.volumes ? '<div class="side-row"><span>Volumes</span><b>' + XG.esc(m.volumes) + '</b></div>' : '') +
              (m.rating ? '<div class="side-row"><span>Rating</span><b>' + Number(m.rating).toFixed(1) + ' / 10</b></div>' : '') +
              (authors ? '<div class="side-row col"><span>Author</span><b>' + XG.esc(authors) + '</b></div>' : '') +
              (artists && artists !== authors ? '<div class="side-row col"><span>Artist</span><b>' + XG.esc(artists) + '</b></div>' : '') +
              (m.updatedAt ? '<div class="side-row"><span>Updated</span><b>' + XG.esc(XG.fmtDate(m.updatedAt)) + '</b></div>' : '') +
            '</div>' +
            '<div class="side-card side-tip">' +
              '<h3>Reading tip</h3><p>Use ← and → to move between chapters while reading. Your progress is saved automatically.</p>' +
            '</div>' +
          '</aside>' +
        '</div>' +

        '<div class="manga-extra" id="mangaExtra"></div>' +
      '</div>';

    /* description toggle */
    const descToggle = XG.$('#descToggle');
    if (descToggle) {
      descToggle.addEventListener('click', () => {
        const dd = XG.$('#detailDesc');
        const expanded = dd.classList.toggle('expanded');
        descToggle.innerHTML = (expanded ? 'Show less ' + XG.icon('chevron-up') : 'Read more ' + XG.icon('chevron-down'));
      });
    }

    /* source / language */
    const srcSel = XG.$('#sourceSelect');
    if (srcSel) srcSel.addEventListener('change', () => {
      const s = servers.find((x) => x.source === srcSel.value);
      const l = s && s.languages && s.languages.length ? (s.languages.includes(lang) ? lang : (s.languages.includes('en') ? 'en' : s.languages[0])) : lang;
      XG.go('#/manga/' + encodeURIComponent(m.id) + '?source=' + encodeURIComponent(srcSel.value) + '&lang=' + encodeURIComponent(l));
    });
    const langSel = XG.$('#langSelect');
    if (langSel) langSel.addEventListener('change', () => {
      XG.go('#/manga/' + encodeURIComponent(m.id) + '?source=' + encodeURIComponent(server.source) + '&lang=' + encodeURIComponent(langSel.value));
    });

    /* chapter list */
    let descOrder = true;
    let limit = 60;

    function chapterRow(c) {
      const isHist = hist && String(hist.chapterKey) === String(c.key);
      return (
        '<a class="chapter-row' + (isHist ? ' current' : '') + '" href="#/read/' + encodeURIComponent(m.id) +
          '?chapter=' + encodeURIComponent(c.key) + '&source=' + encodeURIComponent(server.source) + '&lang=' + encodeURIComponent(lang) + '">' +
          '<span class="chapter-num">' + XG.esc(chapterLabel(c)) + '</span>' +
          '<span class="chapter-title">' + XG.esc(c.title || '') + '</span>' +
          '<span class="chapter-meta">' + (c.group ? XG.esc(c.group) + ' · ' : '') + XG.esc(XG.fmtDate(c.releasedAt)) + '</span>' +
          (isHist ? '<span class="chapter-flag">' + XG.icon('bookmark') + '</span>' : '') +
        '</a>'
      );
    }

    function renderChapters() {
      const list = XG.$('#chapterList');
      const more = XG.$('#chapterMore');
      if (!list) return;
      const sorted = descOrder ? chapters.slice().reverse() : chapters.slice();
      const visible = sorted.slice(0, limit);
      list.innerHTML = visible.map(chapterRow).join('');
      if (more) {
        if (limit < sorted.length) {
          more.innerHTML = '<button class="btn btn-ghost btn-sm" id="chapterMoreBtn">Load ' + Math.min(60, sorted.length - limit) + ' more chapters</button>';
          const b = XG.$('#chapterMoreBtn');
          if (b) b.addEventListener('click', () => { limit += 60; renderChapters(); });
        } else {
          more.innerHTML = '';
        }
      }
    }
    renderChapters();

    const sortBtn = XG.$('#chapterSort');
    if (sortBtn) sortBtn.addEventListener('click', () => {
      descOrder = !descOrder;
      limit = 60;
      sortBtn.innerHTML = (descOrder ? 'Newest first' : 'Oldest first') + ' ' + XG.icon('sort');
      renderChapters();
    });

    const jumpBtn = XG.$('#chapterJumpBtn');
    if (jumpBtn) {
      const doJump = () => {
        const inp = XG.$('#chapterJump');
        const q = (inp.value || '').trim().toLowerCase();
        if (!q) return;
        const found = chapters.find((c) =>
          String(c.number).toLowerCase() === q ||
          String(c.key).toLowerCase() === q ||
          chapterLabel(c).toLowerCase().includes(q) ||
          (c.title || '').toLowerCase().includes(q)
        );
        if (found) {
          XG.go('#/read/' + encodeURIComponent(m.id) + '?chapter=' + encodeURIComponent(found.key) + '&source=' + encodeURIComponent(server.source) + '&lang=' + encodeURIComponent(lang));
        } else {
          XG.toast('Chapter not found', 'error');
        }
      };
      jumpBtn.addEventListener('click', doJump);
      const inp = XG.$('#chapterJump');
      if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJump(); });
    }

    /* related */
    XG.api('/manga/manga/' + encodeURIComponent(m.id) + '/related', { ttl: 900000 })
      .then((rel) => {
        if (seq !== XG.navSeq) return;
        const recs = (rel && (rel.recommendations || rel.relations)) || [];
        const box = XG.$('#mangaExtra');
        if (!box || !recs.length) return;
        const items = recs.map((r) => (r.manga ? Object.assign({}, r.manga, { _badge: r.relation }) : r)).filter((x) => x && x.id);
        box.innerHTML =
          '<section class="section">' +
            '<div class="section-head"><div><div class="section-title">More like this</div>' +
            '<div class="section-sub">Readers also enjoyed</div></div></div>' +
            '<div class="manga-extra-grid">' + items.slice(0, 18).map((x) => XG.posterCard(x, 'manga', { badge: x._badge || '' })).join('') + '</div>' +
          '</section>';
      })
      .catch(() => {});

    /* save current selection for reader defaults */
    XG.settings._lastSource = server.source;
    XG.settings._lastLang = lang;
  };

  /* ============================ Reader ============================ */

  XG.renderReader = async function (id, params, seq) {
    const view = XG.$('#view');
    params = params || {};
    document.body.classList.add('reader-open');

    view.innerHTML = '<div class="reader"><div class="reader-loading"><div class="spinner"></div></div></div>';

    let m, chapters;
    try {
      m = await XG.api('/manga/manga/' + encodeURIComponent(id), { ttl: 300000 });
      m = m.data || m;
    } catch (err) {
      if (seq !== XG.navSeq) return;
      view.innerHTML = '<div class="reader"><div class="reader-loading"><div style="text-align:center"><h3 style="margin:0 0 8px">Manga unavailable</h3>' +
        '<p style="color:#888;font-size:13px">' + XG.esc(err.message) + '</p>' +
        '<a class="btn btn-ghost btn-sm" href="#/manga/' + encodeURIComponent(id) + '" style="margin-top:12px">Go back</a></div></div></div>';
      return;
    }
    if (seq !== XG.navSeq) return;

    const hist = XG.history.manga[String(m.id)] || null;
    const source = params.source || (hist && hist.source) || XG.settings._lastSource || 'mangaball';
    const lang = params.lang || (hist && hist.lang) || XG.settings._lastLang || 'en';

    try {
      chapters = await fetchChapters(m.id, source, lang);
    } catch {
      chapters = [];
    }
    if (seq !== XG.navSeq) return;

    let chapter = null;
    if (params.chapter != null) chapter = chapters.find((c) => String(c.key) === String(params.chapter));
    if (!chapter && hist) chapter = chapters.find((c) => String(c.key) === String(hist.chapterKey));
    if (!chapter) chapter = chapters.find((c) => chapterNum(c) > 0) || chapters[0];

    if (!chapter) {
      view.innerHTML = '<div class="reader"><div class="reader-loading"><div style="text-align:center"><h3 style="margin:0 0 8px">Chapter unavailable</h3>' +
        '<p style="color:#888;font-size:13px">No readable chapters were found for this title.</p>' +
        '<a class="btn btn-ghost btn-sm" href="#/manga/' + encodeURIComponent(m.id) + '" style="margin-top:12px">Go back</a></div></div></div>';
      return;
    }

    let pageData;
    try {
      pageData = await XG.api('/manga/manga/' + encodeURIComponent(m.id) + '/chapters/' + encodeURIComponent(chapter.key) + '/pages',
        { params: { source, lang }, ttl: 600000 });
    } catch (err) {
      if (seq !== XG.navSeq) return;
      view.innerHTML = '<div class="reader"><div class="reader-loading"><div style="text-align:center"><h3 style="margin:0 0 8px">Pages unavailable</h3>' +
        '<p style="color:#888;font-size:13px">' + XG.esc(err.message) + '</p>' +
        '<a class="btn btn-ghost btn-sm" href="#/manga/' + encodeURIComponent(m.id) + '" style="margin-top:12px">Go back</a></div></div></div>';
      return;
    }
    if (seq !== XG.navSeq) return;

    const pages = (pageData.pages || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
    const idx = chapters.findIndex((c) => String(c.key) === String(chapter.key));
    const prevChapter = idx > 0 ? chapters[idx - 1] : null;
    const nextChapter = idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null;
    const title = XG.titleOf(m.title);
    const sameChapter = hist && String(hist.chapterKey) === String(chapter.key);
    const restorePage = sameChapter ? Math.max(0, Math.min(hist.page || 0, pages.length - 1)) : 0;

    const readerBgMap = { black: '#000000', slate: '#141416', white: '#f4f4f4' };
    const bg = readerBgMap[XG.settings.readerBg] || XG.settings.readerBg || '#000000';

    const linkFor = (c) => '#/read/' + encodeURIComponent(m.id) + '?chapter=' + encodeURIComponent(c.key) + '&source=' + encodeURIComponent(source) + '&lang=' + encodeURIComponent(lang);

    view.innerHTML =
      '<div class="reader" id="reader">' +
        '<div class="reader-scroll" id="readerScroll" style="background:' + XG.esc(bg) + '">' +
          '<div class="reader-pages" id="readerPages" style="--reader-width:' + XG.esc(XG.settings.readerWidth) + 'vw;--reader-gap:' + XG.esc(XG.settings.readerGap) + 'px">' +
            pages.map((p, i) =>
              '<img class="reader-page" id="rpage-' + i + '" data-index="' + i + '" src="' + XG.esc(pageImage(p)) + '" alt="Page ' + (i + 1) + '"' +
                (i < 2 || i <= restorePage + 1 ? ' loading="eager"' : ' loading="lazy"') + ' decoding="async"' +
                ' onerror="this.classList.add(\'failed\')">'
            ).join('') +
            '<div class="reader-end">' +
              '<div>' + (nextChapter ? 'You have reached the end of ' + XG.esc(chapterLabel(chapter)) : 'You are all caught up') + '</div>' +
              (nextChapter
                ? '<a class="btn btn-primary" href="' + linkFor(nextChapter) + '">Next: ' + XG.esc(chapterLabel(nextChapter)) + XG.icon('arrow-right') + '</a>'
                : '<a class="btn btn-ghost" href="#/manga/' + encodeURIComponent(m.id) + '">Back to series</a>') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<header class="reader-header" id="readerHeader">' +
          '<a class="icon-btn" href="#/manga/' + encodeURIComponent(m.id) + '" title="Back to series">' + XG.icon('arrow-left') + '</a>' +
          '<div class="reader-title"><h1>' + XG.esc(title) + '</h1><p>' + XG.esc(chapterLabel(chapter)) + ' · ' + XG.esc(langLabel(lang)) + '</p></div>' +
          '<button class="btn btn-ghost btn-sm" id="readerChapters">' + XG.icon('list') + 'Chapters</button>' +
          '<button class="icon-btn" id="readerSettingsBtn" title="Reader settings">' + XG.icon('settings') + '</button>' +
        '</header>' +

        '<div class="reader-progress"><i id="readerBar"></i></div>' +

        '<div class="reader-toolbar">' +
          '<button class="icon-btn" id="readerPrev"' + (prevChapter ? '' : ' disabled') + ' title="Previous chapter">' + XG.icon('chevron-left') + '</button>' +
          '<span class="page-count" id="readerCount">1 / ' + pages.length + '</span>' +
          '<button class="icon-btn" id="readerNext"' + (nextChapter ? '' : ' disabled') + ' title="Next chapter">' + XG.icon('chevron-right') + '</button>' +
        '</div>' +

        '<div class="reader-settings hidden" id="readerSettings">' +
          '<h3>Reader</h3>' +
          '<div class="reader-setting"><label>Page width <span id="widthVal">' + XG.settings.readerWidth + '%</span></label>' +
            '<input type="range" id="readerWidth" min="30" max="100" step="1" value="' + XG.settings.readerWidth + '"></div>' +
          '<div class="reader-setting"><label>Page gap <span id="gapVal">' + XG.settings.readerGap + 'px</span></label>' +
            '<input type="range" id="readerGap" min="0" max="40" step="1" value="' + XG.settings.readerGap + '"></div>' +
          '<div class="reader-setting"><label>Background</label><div class="seg" id="readerBg">' +
            '<button data-bg="#000000" class="' + (bg === '#000000' ? 'active' : '') + '">Black</button>' +
            '<button data-bg="#141416" class="' + (bg === '#141416' ? 'active' : '') + '">Slate</button>' +
            '<button data-bg="#f4f4f4" class="' + (bg === '#f4f4f4' ? 'active' : '') + '">White</button>' +
          '</div></div>' +
          '<div class="reader-setting-hint">Settings are saved for future chapters.</div>' +
        '</div>' +
      '</div>';

    if (!pages.length) {
      XG.$('#readerPages').innerHTML = XG.emptyState('book', 'No pages', 'This chapter has no pages available.', '');
    }

    const scroller = XG.$('#readerScroll');
    const pagesEl = XG.$('#readerPages');
    const header = XG.$('#readerHeader');
    const bar = XG.$('#readerBar');
    const count = XG.$('#readerCount');
    const settings = XG.$('#readerSettings');
    const imgs = XG.$$('.reader-page', view);

    XG.saveMangaHistory(m, chapter, restorePage, pages.length, source, lang);

    /* restore position once the pages above the saved one have real height */
    if (restorePage > 0) {
      const target = XG.$('#rpage-' + restorePage);
      const ahead = imgs.slice(0, restorePage + 1);
      const waits = ahead.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((done) => {
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        });
      });
      Promise.race([
        Promise.all(waits),
        new Promise((done) => setTimeout(done, 10000)),
      ]).then(() => {
        if (!document.body.contains(scroller)) return;
        if (target) {
          const prevBehavior = scroller.style.scrollBehavior;
          scroller.style.scrollBehavior = 'auto';
          scroller.scrollTop = Math.max(0, target.offsetTop - 76);
          scroller.style.scrollBehavior = prevBehavior;
        }
        restoring = false;
        lastSave = Date.now();
        updateProgress();
      });
    }

    let currentPage = restorePage;
    let lastSave = Date.now();
    let lastY = 0;
    let ticking = false;
    let restoring = restorePage > 0;

    function layoutReady() {
      return scroller.scrollHeight > scroller.clientHeight + 40;
    }

    function updateProgress() {
      const max = scroller.scrollHeight - scroller.clientHeight;
      const pct = max > 0 ? XG.clamp(scroller.scrollTop / max, 0, 1) : 0;
      if (bar) bar.style.width = (pct * 100) + '%';

      /* Before pages have real height, every offset is zero. Do not treat that
         as "scrolled to the end", and do not overwrite saved progress. */
      if (!layoutReady()) return;

      let idx = 0;
      if (imgs.length) {
        const probe = scroller.scrollTop + scroller.clientHeight * 0.32;
        for (let i = 0; i < imgs.length; i++) {
          if (imgs[i].offsetTop <= probe) idx = i;
        }
        if (max > 8 && scroller.scrollTop >= max - 4) idx = imgs.length - 1;
      }
      currentPage = idx;
      if (count) count.textContent = (Math.min(idx + 1, pages.length)) + ' / ' + pages.length;

      const now = Date.now();
      if (!restoring && now - lastSave > 1400) {
        lastSave = now;
        XG.saveMangaHistory(m, chapter, idx, pages.length, source, lang);
      }

      if (scroller.scrollTop > lastY + 24 && scroller.scrollTop > 220) header.classList.add('hidden');
      else if (scroller.scrollTop < lastY - 18 || scroller.scrollTop < 80) header.classList.remove('hidden');
      lastY = scroller.scrollTop;
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { updateProgress(); ticking = false; });
    }
    scroller.addEventListener('scroll', onScroll, { passive: true });
    updateProgress();

    /* header buttons */
    XG.$('#readerChapters').addEventListener('click', openChapterList);
    XG.$('#readerSettingsBtn').addEventListener('click', () => {
      settings.classList.toggle('hidden');
    });

    function closeSettings() {
      settings.classList.add('hidden');
    }

    /* settings controls */
    const widthInput = XG.$('#readerWidth');
    widthInput.addEventListener('input', () => {
      XG.settings.readerWidth = Number(widthInput.value);
      pagesEl.style.setProperty('--reader-width', XG.settings.readerWidth + 'vw');
      XG.$('#widthVal').textContent = XG.settings.readerWidth + '%';
      XG.saveSettings();
    });
    const gapInput = XG.$('#readerGap');
    gapInput.addEventListener('input', () => {
      XG.settings.readerGap = Number(gapInput.value);
      pagesEl.style.setProperty('--reader-gap', XG.settings.readerGap + 'px');
      XG.$('#gapVal').textContent = XG.settings.readerGap + 'px';
      XG.saveSettings();
    });
    XG.$$('#readerBg button').forEach((b) => {
      b.addEventListener('click', () => {
        const color = b.dataset.bg;
        XG.settings.readerBg = color;
        XG.saveSettings();
        scroller.style.background = color;
        XG.$$('#readerBg button').forEach((x) => x.classList.toggle('active', x === b));
      });
    });

    /* chapter navigation */
    const prevBtn = XG.$('#readerPrev');
    const nextBtn = XG.$('#readerNext');
    if (prevBtn && prevChapter) prevBtn.addEventListener('click', () => { XG.saveMangaHistory(m, chapter, currentPage, pages.length, source, lang); XG.go(linkFor(prevChapter)); });
    if (nextBtn && nextChapter) nextBtn.addEventListener('click', () => { XG.saveMangaHistory(m, chapter, currentPage, pages.length, source, lang); XG.go(linkFor(nextChapter)); });

    function openChapterList() {
      const list = chapters.slice().reverse();
      const back = XG.modal(
        '<h3>' + XG.esc(title) + '</h3><p>' + chapters.length + ' chapters · ' + XG.esc(langLabel(lang)) + '</p>' +
        '<input class="mini-input" id="modalChSearch" placeholder="Find a chapter…" style="width:100%;margin-bottom:10px">' +
        '<div class="modal-chapters" id="modalChapters">' + list.map((c) =>
          '<a class="modal-option' + (String(c.key) === String(chapter.key) ? ' active' : '') + '" href="' + linkFor(c) + '" data-chapter-link>' +
            '<span>' + XG.esc(chapterLabel(c)) + (c.title ? ' · ' + XG.esc(c.title) : '') + '</span>' +
            (String(c.key) === String(chapter.key) ? XG.icon('check') : '') +
          '</a>'
        ).join('') + '</div>' +
        '<div class="modal-actions"><button class="btn btn-ghost btn-sm" data-modal-close>Close</button></div>'
      );
      if (!back) return;
      const search = back.querySelector('#modalChSearch');
      const box = back.querySelector('#modalChapters');
      search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        Array.from(box.children).forEach((el) => {
          el.style.display = !q || (el.textContent || '').toLowerCase().includes(q) ? '' : 'none';
        });
      });
      // close the modal when a chapter is chosen (hashchange will re-render)
      box.addEventListener('click', (e) => {
        if (e.target.closest('[data-chapter-link]')) XG.closeModal();
      });
    }

    /* keyboard */
    function onKey(e) {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
      if (e.key === 'Escape') {
        if (!settings.classList.contains('hidden')) { closeSettings(); return; }
        XG.go('#/manga/' + encodeURIComponent(m.id));
      } else if (e.key === 'ArrowRight' && nextChapter) {
        XG.go(linkFor(nextChapter));
      } else if (e.key === 'ArrowLeft' && prevChapter) {
        XG.go(linkFor(prevChapter));
      }
    }
    document.addEventListener('keydown', onKey);

    XG.onCleanup(() => {
      XG.saveMangaHistory(m, chapter, currentPage, pages.length, source, lang);
      document.removeEventListener('keydown', onKey);
      scroller.removeEventListener('scroll', onScroll);
      document.body.classList.remove('reader-open');
    });
  };
})();
