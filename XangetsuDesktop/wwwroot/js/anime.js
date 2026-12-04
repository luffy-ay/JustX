/* ============================================================
   Anime detail + watch + player
   ============================================================ */
(function () {
  'use strict';
  const XG = window.XG;

  const SERVER_ORDER = ['momo', 'onyx', 'calm', 'gigi', 'nami', 'revo', 'tara', 'veda'];
  const SERVER_LABELS = { momo: 'Momo', onyx: 'Onyx', calm: 'Calm', gigi: 'Gigi', nami: 'Nami', revo: 'Revo', tara: 'Tara', veda: 'Veda' };
  const AUDIO_LABELS = { sub: 'Sub', dub: 'Dub', hindi: 'Hindi' };
  const AUDIO_ORDER = ['sub', 'dub', 'hindi'];

  function audioKeys(av) {
    return AUDIO_ORDER.filter((k) => av && av[k]);
  }

  function allServers(servers) {
    const keys = Object.keys(servers || {});
    return SERVER_ORDER.filter((k) => keys.includes(k))
      .concat(keys.filter((k) => !SERVER_ORDER.includes(k)).sort());
  }

  function serverLabel(k) {
    return SERVER_LABELS[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : 'Server');
  }

  /* ============================ Anime detail ============================ */

  XG.renderAnime = async function (id, seq) {
    const view = XG.$('#view');
    view.innerHTML = '<div class="page" style="padding:0">' + XG.skeletonDetail() + '</div>';

    let data, epData, gallery;
    try {
      [data, epData, gallery] = await Promise.all([
        XG.api('/anime/' + encodeURIComponent(id), { ttl: 300000 }),
        XG.api('/anime/' + encodeURIComponent(id) + '/episodes', { params: { page: 1 }, ttl: 300000 }).catch(() => null),
        XG.api('/anime/' + encodeURIComponent(id) + '/gallery', { ttl: 900000 }).catch(() => null),
      ]);
    } catch (err) {
      if (seq !== XG.navSeq) return;
      view.innerHTML = '<div class="page">' + XG.errorView(err.message) + '</div>';
      return;
    }
    if (seq !== XG.navSeq) return;

    const a = data.data || data;
    const n = XG.normAnime(a);
    const title = XG.titleOf(a.title);
    const romaji = a.title && a.title.romaji && a.title.romaji !== title ? a.title.romaji : '';
    const hist = XG.history.anime[String(a.id)] || null;
    const startEp = hist && hist.lastEp ? hist.lastEp : 1;
    const totalEpisodes = a.episodes || (epData && epData.totalEpisodes) || 0;
    const galleryData = gallery && (gallery.data || gallery);
    const backdrops = (galleryData && galleryData.backdrops) || [];
    const characters = a.characters || [];
    const relations = a.relations || [];
    const recommendations = a.recommendations || [];

    const meta = [];
    if (a.format) meta.push('<span class="badge solid">' + XG.esc(XG.fmtType(a.format)) + '</span>');
    if (a.status) meta.push('<span class="badge">' + XG.esc(XG.statusLabel(a.status)) + '</span>');
    if (a.seasonYear || a.startDate) meta.push('<span class="badge">' + XG.esc(a.seasonYear || a.startDate.year) + '</span>');
    if (totalEpisodes) meta.push('<span class="badge">' + XG.esc(totalEpisodes) + ' episodes</span>');
    if (a.duration) meta.push('<span class="badge">' + XG.esc(a.duration) + ' min</span>');
    if (a.averageScore) meta.push('<span class="badge amber">' + XG.icon('star') + (a.averageScore / 10).toFixed(1) + '</span>');
    if (a.nextAiringEpisode) meta.push('<span class="badge green">' + XG.icon('clock') + 'EP ' + XG.esc(a.nextAiringEpisode.episode) + ' in ' + XG.esc(Math.max(0, Math.ceil((a.nextAiringEpisode.airingAt * 1000 - Date.now()) / 86400000))) + 'd</span>');

    const desc = XG.cleanText(a.description);
    const longDesc = desc.length > 460;
    const trailerUrl = a.trailer && a.trailer.site === 'youtube' ? 'https://www.youtube.com/watch?v=' + a.trailer.id : '';

    let html =
      '<div class="detail-page">' +
        '<section class="detail-hero">' +
          '<div class="detail-bg" style="background-image:url(\'' + XG.esc(XG.img(a.bannerImage || n.cover)) + '\')"></div>' +
          '<div class="detail-inner">' +
            '<div class="detail-poster"><img src="' + XG.esc(XG.img(n.cover)) + '" alt="" onerror="this.style.opacity=0"></div>' +
            '<div class="detail-info">' +
              '<div class="detail-eyebrow">' + XG.esc(XG.fmtType(a.format) || 'Anime') + '</div>' +
              '<h1 class="detail-title">' + XG.esc(title) + '</h1>' +
              (romaji ? '<div class="detail-romaji">' + XG.esc(romaji) + '</div>' : '') +
              '<div class="detail-meta">' + meta.join('') + '</div>' +
              '<div class="detail-genres">' +
                (a.genres || []).map((g) => '<a class="chip" href="#/anime?genre=' + encodeURIComponent(g) + '">' + XG.esc(g) + '</a>').join('') +
              '</div>' +
              '<p class="detail-desc' + (longDesc ? '' : ' expanded') + '" id="detailDesc">' + XG.nl2br(desc) + '</p>' +
              (longDesc ? '<button class="desc-toggle" id="descToggle">Read more ' + XG.icon('chevron-down') + '</button>' : '') +
              '<div class="detail-actions">' +
                '<a class="btn btn-primary" href="#/watch/' + encodeURIComponent(a.id) + '/' + encodeURIComponent(startEp) + '">' +
                  XG.icon('play') + (startEp > 1 ? 'Resume EP ' + startEp : 'Watch now') +
                '</a>' +
                XG.libraryButton('anime', n) +
                (trailerUrl ? '<a class="btn btn-ghost" href="' + XG.esc(trailerUrl) + '" target="_blank" rel="noreferrer">' + XG.icon('external') + 'Trailer</a>' : '') +
              '</div>' +
              '<div class="detail-extra">' +
                (a.popularity ? '<span><b>' + Number(a.popularity).toLocaleString('en-US') + '</b> popularity</span>' : '') +
                (a.favourites ? '<span><b>' + Number(a.favourites).toLocaleString('en-US') + '</b> favourites</span>' : '') +
                (a.idMal ? '<a href="https://myanimelist.net/anime/' + a.idMal + '" target="_blank" rel="noreferrer"><b>MAL</b> ' + XG.icon('external') + '</a>' : '') +
                '<a href="https://anilist.co/anime/' + a.id + '" target="_blank" rel="noreferrer"><b>AniList</b> ' + XG.icon('external') + '</a>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<div class="tabs" id="detailTabs">' +
          '<button class="tab active" data-tab="episodes">Episodes' + (totalEpisodes ? ' <span>' + totalEpisodes + '</span>' : '') + '</button>' +
          '<button class="tab" data-tab="characters">Characters' + (characters.length ? ' <span>' + characters.length + '</span>' : '') + '</button>' +
          (backdrops.length ? '<button class="tab" data-tab="gallery">Gallery <span>' + backdrops.length + '</span></button>' : '') +
          (relations.length ? '<button class="tab" data-tab="relations">Related <span>' + relations.length + '</span></button>' : '') +
          (recommendations.length ? '<button class="tab" data-tab="recommendations">More like this</button>' : '') +
        '</div>' +

        '<div class="tab-body">' +
          '<div class="tab-panel" data-panel="episodes" id="epPanel">' +
            '<div class="ep-head"><div><div class="section-title" style="font-size:16px">Episodes</div>' +
            '<div class="section-sub">' + (epData ? (epData.totalEpisodes || 0) + ' total' : 'Episode list unavailable') + '</div></div>' +
            '<div class="ep-jump"><span>Jump to</span><input class="mini-input" id="epJump" type="number" min="1" max="' + (totalEpisodes || 1) + '" placeholder="EP"><button class="btn btn-ghost btn-sm" id="epJumpBtn">Go</button></div>' +
            '</div><div id="epListWrap"></div><div class="ep-pager" id="epPager"></div>' +
          '</div>' +

          '<div class="tab-panel hidden" data-panel="characters">' +
            (characters.length
              ? '<div class="character-grid">' + characters.slice(0, 40).map((c) => {
                  const va = (c.voiceActors || [])[0];
                  return '<div class="character-card">' +
                    '<img src="' + XG.esc(XG.img(c.node && c.node.image)) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' +
                    '<div><div class="character-name">' + XG.esc(c.node && c.node.name) + '</div>' +
                    '<div class="character-role">' + XG.esc((c.role || '').toLowerCase()) + '</div>' +
                    (va ? '<div class="character-va">CV ' + XG.esc(va.name) + '</div>' : '') +
                    '</div></div>';
                }).join('') + '</div>'
              : XG.emptyState('user', 'No characters', 'Character information is not available for this title.', '')) +
          '</div>' +

          '<div class="tab-panel hidden" data-panel="gallery">' +
            (backdrops.length
              ? '<div class="gallery-grid">' + backdrops.map((g) =>
                  '<button class="gallery-item" data-gallery-full="' + XG.esc(g.full || g.thumb) + '">' +
                    '<img src="' + XG.esc(XG.img(g.thumb || g.full)) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' +
                  '</button>').join('') + '</div>'
              : XG.emptyState('grid', 'No artwork', 'No gallery images for this title yet.', '')) +
          '</div>' +

          '<div class="tab-panel hidden" data-panel="relations">' +
            (relations.length
              ? '<div class="results-grid">' + relations.map((r) => XG.posterCard(r.node, 'anime', { badge: r.relationType })).join('') + '</div>'
              : XG.emptyState('link', 'No related titles', '', '')) +
          '</div>' +

          '<div class="tab-panel hidden" data-panel="recommendations">' +
            (recommendations.length
              ? XG.posterGrid(recommendations, 'anime')
              : XG.emptyState('wand', 'No recommendations', '', '')) +
          '</div>' +
        '</div>' +
      '</div>';

    view.innerHTML = html;

    /* description toggle */
    const descToggle = XG.$('#descToggle');
    if (descToggle) {
      descToggle.addEventListener('click', () => {
        const dd = XG.$('#detailDesc');
        const expanded = dd.classList.toggle('expanded');
        descToggle.innerHTML = (expanded ? 'Show less ' + XG.icon('chevron-up') : 'Read more ' + XG.icon('chevron-down'));
      });
    }

    /* tabs */
    const tabs = XG.$$('#detailTabs .tab');
    tabs.forEach((t) => {
      t.addEventListener('click', () => {
        tabs.forEach((x) => x.classList.toggle('active', x === t));
        XG.$$('.tab-panel', view).forEach((p) => p.classList.toggle('hidden', p.dataset.panel !== t.dataset.tab));
      });
    });

    /* gallery lightbox */
    XG.$$('[data-gallery-full]', view).forEach((b) => {
      b.addEventListener('click', () => {
        XG.modal(
          '<img src="' + XG.esc(XG.img(b.dataset.galleryFull)) + '" alt="" style="width:100%;border-radius:12px;display:block">' +
          '<div class="modal-actions"><button class="btn btn-ghost btn-sm" data-modal-close>Close</button></div>'
        );
      });
    });

    /* episode pagination */
    let epPage = 1;
    let epState = epData;

    function epRow(ep) {
      const pos = hist && hist.positions ? hist.positions[ep.number] : null;
      const pct = pos && pos.d > 0 ? XG.clamp((pos.t / pos.d) * 100, 0, 100) : 0;
      const label = ep.title && String(ep.title).trim() ? ep.title : 'Episode ' + ep.number;
      const img = ep.image ? XG.img(ep.image) : '';
      return (
        '<a class="ep-row" href="#/watch/' + encodeURIComponent(a.id) + '/' + encodeURIComponent(ep.number) + '">' +
          '<div class="ep-thumb">' +
            (img ? '<img src="' + XG.esc(img) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' : '<div class="ep-thumb-empty">' + XG.icon('play') + '</div>') +
            '<span class="ep-num">EP ' + XG.esc(ep.number) + '</span>' +
          '</div>' +
          '<div class="ep-main">' +
            '<div class="ep-title">' + XG.esc(label) + '</div>' +
            '<div class="ep-sub">' + (ep.airDate ? XG.esc(XG.fmtDate(ep.airDate)) : '') + (pos ? '<span>·</span><span>Watched ' + Math.round(pct) + '%</span>' : '') + '</div>' +
            (pct > 0 ? '<div class="ep-progress"><i style="width:' + pct + '%"></i></div>' : '') +
          '</div>' +
          '<span class="ep-play">' + XG.icon('play') + '</span>' +
        '</a>'
      );
    }

    function renderEpPage() {
      const wrap = XG.$('#epListWrap');
      const pager = XG.$('#epPager');
      if (!wrap || !pager) return;
      if (!epState || !epState.episodes || !epState.episodes.length) {
        wrap.innerHTML = XG.emptyState('tv', 'No episodes yet', 'Episodes will appear once this title starts airing.', '');
        pager.innerHTML = '';
        return;
      }
      wrap.innerHTML = '<div class="ep-list">' + epState.episodes.map(epRow).join('') + '</div>';
      const total = epState.totalPages || Math.ceil((epState.totalEpisodes || 0) / (epState.episodesPerPage || 25)) || 1;
      if (total > 1) {
        pager.innerHTML =
          '<button class="btn btn-ghost btn-sm" id="epPrev"' + (epPage <= 1 ? ' disabled' : '') + '>' + XG.icon('chevron-left') + 'Previous</button>' +
          '<span class="pager-label">Page ' + epPage + ' of ' + total + '</span>' +
          '<button class="btn btn-ghost btn-sm" id="epNext"' + (epPage >= total ? ' disabled' : '') + '>' + 'Next' + XG.icon('chevron-right') + '</button>';
        const prev = XG.$('#epPrev');
        const next = XG.$('#epNext');
        const load = async (p) => {
          try {
            const d = await XG.api('/anime/' + encodeURIComponent(a.id) + '/episodes', { params: { page: p }, ttl: 120000 });
            epState = d;
            epPage = p;
            renderEpPage();
          } catch (e) {
            XG.toast('Could not load episodes', 'error');
          }
        };
        if (prev) prev.addEventListener('click', () => load(epPage - 1));
        if (next) next.addEventListener('click', () => load(epPage + 1));
      } else {
        pager.innerHTML = '';
      }
    }
    renderEpPage();

    const jumpBtn = XG.$('#epJumpBtn');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        const inp = XG.$('#epJump');
        const val = Number(inp.value);
        if (val >= 1 && (!totalEpisodes || val <= totalEpisodes)) {
          XG.go('#/watch/' + encodeURIComponent(a.id) + '/' + val);
        } else {
          XG.toast('Enter a valid episode number', 'error');
        }
      });
    }
    const jump = XG.$('#epJump');
    if (jump) jump.addEventListener('keydown', (e) => { if (e.key === 'Enter') jumpBtn && jumpBtn.click(); });
  };

  /* ============================ Watch ============================ */

  XG.renderWatch = async function (id, epParam, seq, params) {
    const view = XG.$('#view');
    const ep = Math.max(1, Number(epParam) || 1);
    params = params || {};

    view.innerHTML = '<div class="watch-page"><div class="sk" style="height:44px;width:60%;margin-bottom:18px"></div>' +
      '<div class="sk" style="width:100%;aspect-ratio:16/9;border-radius:16px"></div></div>';

    let animeRes, serversRes;
    try {
      [animeRes, serversRes] = await Promise.all([
        XG.api('/anime/' + encodeURIComponent(id), { ttl: 300000 }),
        XG.api('/watch/' + encodeURIComponent(id) + '/episode/' + ep + '/servers', { ttl: 0 }),
      ]);
    } catch (err) {
      if (seq !== XG.navSeq) return;
      view.innerHTML =
        '<div class="page">' + XG.emptyState('server', 'No stream available',
          'This episode does not have any working servers right now. ' + (err.message || ''),
          '<a class="btn btn-ghost btn-sm" href="#/anime/' + encodeURIComponent(id) + '">Back to details</a>') + '</div>';
      return;
    }
    if (seq !== XG.navSeq) return;

    const a = animeRes.data || animeRes;
    const n = XG.normAnime(a);
    const title = XG.titleOf(a.title);
    const servers = (serversRes && serversRes.servers) || {};
    const serverKeys = allServers(servers);
    const audioMap = {};
    serverKeys.forEach((k) => { audioMap[k] = audioKeys(servers[k]); });

    let audio = params.audio && AUDIO_ORDER.includes(params.audio) ? params.audio : (XG.settings.audio || 'sub');
    if (!serverKeys.some((k) => audioMap[k].includes(audio))) {
      audio = (serverKeys[0] && audioMap[serverKeys[0]][0]) || 'sub';
    }

    let server = params.server && serverKeys.includes(params.server) && audioMap[params.server].includes(audio)
      ? params.server
      : null;
    if (!server) {
      const pref = XG.settings.server;
      if (pref && pref !== 'auto' && serverKeys.includes(pref) && audioMap[pref].includes(audio)) server = pref;
    }
    if (!server) server = serverKeys.find((k) => audioMap[k].includes(audio)) || serverKeys[0] || 'onyx';

    const epPage = Math.max(1, Math.ceil(ep / 25));
    let epData = null;
    try {
      epData = await XG.api('/anime/' + encodeURIComponent(id) + '/episodes', { params: { page: epPage }, ttl: 300000 });
    } catch {}
    if (seq !== XG.navSeq) return;

    const totalEpisodes = a.episodes || (epData && epData.totalEpisodes) || 0;
    const epInfo = epData && epData.episodes ? epData.episodes.find((x) => Number(x.number) === ep) : null;
    const epTitle = epInfo && epInfo.title ? epInfo.title : 'Episode ' + ep;
    const hasPrev = ep > 1;
    const hasNext = totalEpisodes ? ep < totalEpisodes : true;

    const serverChips = serverKeys.map((k) => {
      const ok = audioMap[k].includes(audio);
      return '<button class="server-chip' + (k === server ? ' active' : '') + (ok ? '' : ' disabled') + '" data-server="' + k + '"' + (ok ? '' : ' disabled') + '>' +
        '<span class="dot' + (ok ? '' : ' off') + '"></span>' + XG.esc(serverLabel(k)) + '</button>';
    }).join('');

    const audioToggle = AUDIO_ORDER.filter((k) => serverKeys.some((s) => audioMap[s].includes(k))).map((k) =>
      '<button data-audio="' + k + '" class="' + (k === audio ? 'active' : '') + '">' + AUDIO_LABELS[k] + '</button>'
    ).join('');

    view.innerHTML =
      '<div class="watch-page">' +
        '<div class="watch-top">' +
          '<a class="icon-btn" href="#/anime/' + encodeURIComponent(id) + '" title="Back to details">' + XG.icon('arrow-left') + '</a>' +
          '<div class="watch-title">' + XG.esc(title) + '</div>' +
          '<div class="watch-ep">Episode ' + ep + '</div>' +
        '</div>' +

        '<div class="player-shell sub-' + XG.esc(XG.settings.subSize || 'normal') + '" id="playerShell">' +
          '<video id="video" playsinline preload="metadata"></video>' +
          '<div class="player-overlay" id="playerOverlay">' +
            '<div class="player-top">' +
              '<div class="player-top-title">' + XG.esc(title) + '<small>Episode ' + ep + ' · ' + XG.esc(serverLabel(server)) + ' · ' + AUDIO_LABELS[audio] + '</small></div>' +
              '<div class="badge" id="playerQualityBadge">HLS</div>' +
            '</div>' +
            '<div class="player-bottom">' +
              '<div class="player-progress"><input id="seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek"></div>' +
              '<div class="player-controls">' +
                '<button class="player-btn big" id="playBtn" title="Play / pause">' + XG.icon('play') + '</button>' +
                '<button class="player-btn" id="prevEp" title="Previous episode"' + (hasPrev ? '' : ' disabled') + '>' + XG.icon('skip-back') + '</button>' +
                '<button class="player-btn" id="nextEp" title="Next episode"' + (hasNext ? '' : ' disabled') + '>' + XG.icon('skip-forward') + '</button>' +
                '<span class="player-time" id="timeText">0:00 / 0:00</span>' +
                '<div class="player-spacer"></div>' +
                '<button class="btn btn-sm btn-ghost hidden" id="skipIntroBtn">Skip intro</button>' +
                '<button class="player-btn" id="serverBtn" title="Servers">' + XG.icon('server') + '</button>' +
                '<button class="player-btn" id="ccBtn" title="Subtitles">' + XG.icon('cc') + '</button>' +
                '<button class="player-btn" id="settingsBtn2" title="Quality and speed">' + XG.icon('settings') + '</button>' +
                '<div class="volume-wrap">' +
                  '<button class="player-btn" id="muteBtn" title="Mute">' + XG.icon('volume') + '</button>' +
                  '<input id="volume" type="range" min="0" max="100" value="100" aria-label="Volume">' +
                '</div>' +
                '<button class="player-btn" id="fsBtn" title="Fullscreen">' + XG.icon('maximize') + '</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="player-menu hidden" id="playerMenu"></div>' +
          '<div class="player-msg" id="playerMsg"><div class="box"><div class="spinner"></div><h3>Preparing stream</h3><p>Connecting to ' + XG.esc(serverLabel(server)) + '…</p></div></div>' +
        '</div>' +

        '<div class="watch-grid">' +
          '<div class="watch-info">' +
            '<h1>' + XG.esc(title) + '</h1>' +
            '<div class="sub">Episode ' + ep + ' · ' + XG.esc(epTitle) + '</div>' +
            '<div class="watch-section"><h3>Audio</h3><div class="audio-toggle" id="audioToggle">' + audioToggle + '</div></div>' +
            '<div class="watch-section"><h3>Servers</h3><div class="server-chips" id="serverChips">' + serverChips + '</div></div>' +
            '<p class="watch-desc">' + XG.nl2br(XG.cleanText(a.description)) + '</p>' +
            '<div class="watch-links"><a class="btn btn-ghost btn-sm" href="#/anime/' + encodeURIComponent(id) + '">' + XG.icon('info') + 'Series details</a>' +
              '<a class="btn btn-ghost btn-sm" href="https://anilist.co/anime/' + a.id + '" target="_blank" rel="noreferrer">' + XG.icon('external') + 'AniList</a></div>' +
          '</div>' +
          '<aside class="ep-side">' +
            '<div class="ep-side-head"><h3>Episodes</h3><span class="badge">' + (totalEpisodes || ep) + '</span></div>' +
            '<div class="ep-side-list" id="epSideList"></div>' +
            '<div class="ep-side-foot" id="epSideFoot"></div>' +
          '</aside>' +
        '</div>' +
      '</div>';

    /* ---------- episode sidebar ---------- */
    const epSideList = XG.$('#epSideList');
    const epSideFoot = XG.$('#epSideFoot');
    let sidePage = epPage;
    let sideData = epData;

    function renderSidebar() {
      if (!epSideList) return;
      if (!sideData || !sideData.episodes || !sideData.episodes.length) {
        epSideList.innerHTML = '<div class="ep-side-empty">No episodes</div>';
        epSideFoot.innerHTML = '';
        return;
      }
      epSideList.innerHTML = sideData.episodes.map((e) => {
        const label = e.title && String(e.title).trim() ? e.title : 'Episode ' + e.number;
        const pos = XG.history.anime[String(a.id)] && XG.history.anime[String(a.id)].positions
          ? XG.history.anime[String(a.id)].positions[e.number] : null;
        return '<a class="ep-side-item' + (Number(e.number) === ep ? ' active' : '') + '" href="#/watch/' + encodeURIComponent(a.id) + '/' + encodeURIComponent(e.number) + '?server=' + encodeURIComponent(server) + '">' +
          '<span class="n">' + XG.esc(e.number) + '</span>' +
          '<span class="t">' + XG.esc(label) + '</span>' +
          (pos && pos.t > 30 ? '<span class="p"></span>' : '') +
        '</a>';
      }).join('');
      const total = sideData.totalPages || 1;
      epSideFoot.innerHTML = total > 1
        ? '<div class="ep-side-pager"><button class="icon-btn" id="sidePrev"' + (sidePage <= 1 ? ' disabled' : '') + '>' + XG.icon('chevron-left') + '</button>' +
          '<span>' + sidePage + ' / ' + total + '</span>' +
          '<button class="icon-btn" id="sideNext"' + (sidePage >= total ? ' disabled' : '') + '>' + XG.icon('chevron-right') + '</button></div>'
        : '';
      const prev = XG.$('#sidePrev');
      const next = XG.$('#sideNext');
      const load = async (p) => {
        if (p < 1 || (total && p > total)) return;
        try {
          sideData = await XG.api('/anime/' + encodeURIComponent(a.id) + '/episodes', { params: { page: p }, ttl: 120000 });
          sidePage = p;
          renderSidebar();
          const active = epSideList.querySelector('.ep-side-item.active');
          if (active) active.scrollIntoView({ block: 'nearest' });
        } catch (e) { XG.toast('Could not load episodes', 'error'); }
      };
      if (prev) prev.addEventListener('click', () => load(sidePage - 1));
      if (next) next.addEventListener('click', () => load(sidePage + 1));
    }
    renderSidebar();

    /* ---------- player ---------- */
    const shell = XG.$('#playerShell');
    const video = XG.$('#video');
    const msg = XG.$('#playerMsg');
    const overlay = XG.$('#playerOverlay');
    const seek = XG.$('#seek');
    const timeText = XG.$('#timeText');
    const playBtn = XG.$('#playBtn');
    const muteBtn = XG.$('#muteBtn');
    const volume = XG.$('#volume');
    const menu = XG.$('#playerMenu');
    const qualityBadge = XG.$('#playerQualityBadge');
    const skipIntroBtn = XG.$('#skipIntroBtn');

    let hls = null;
    let currentServer = server;
    let currentAudio = audio;
    let streamToken = 0;
    let subtitles = [];
    let currentSub = -1;
    let intro = null;
    let outro = null;
    let fallbackTries = 0;
    let failedServers = new Set();
    let savedAt = 0;
    let didSkipIntro = false;
    let idleTimer = 0;
    let blobs = [];
    let attached = false;

    const hist = XG.history.anime[String(a.id)];
    let resumeAt = 0;
    if (hist && hist.positions && hist.positions[ep] && hist.positions[ep].d) {
      const p = hist.positions[ep];
      if (p.t > 20 && p.t < p.d - 15) resumeAt = p.t;
    } else if (hist && Number(hist.lastEp) === ep && hist.position > 20) {
      resumeAt = hist.position;
    }

    try {
      video.volume = XG.settings.muted ? 0 : XG.clamp(Number(XG.settings.volume), 0, 1);
    } catch { video.volume = 1; }
    volume.value = String(Math.round(video.volume * 100));
    volume.style.setProperty('--vol', volume.value + '%');
    updateMuteIcon();

    function updateMuteIcon() {
      if (!muteBtn) return;
      muteBtn.innerHTML = XG.icon(video.muted || video.volume === 0 ? 'volume-x' : 'volume');
    }

    function showMsg(html) {
      if (!msg) return;
      msg.innerHTML = '<div class="box">' + html + '</div>';
      msg.classList.remove('hidden');
    }

    function hideMsg() {
      if (msg) msg.classList.add('hidden');
    }

    function saveProgress(force) {
      if (!video || !video.duration || !isFinite(video.duration)) return;
      if (!force && Math.abs(video.currentTime - savedAt) < 4) return;
      savedAt = video.currentTime;
      XG.saveAnimeHistory(
        { id: a.id, title: a.title, cover: n.cover, banner: n.banner, type: a.format, year: XG.yearOf(a), episodes: a.episodes },
        ep, video.currentTime, video.duration
      );
    }

    function setRangeFill(el, pct) {
      if (el) el.style.setProperty('--seek', pct + '%');
    }

    function updateTime() {
      const cur = video.currentTime || 0;
      const dur = video.duration || 0;
      if (timeText) timeText.textContent = XG.fmtTime(cur) + ' / ' + XG.fmtTime(dur);
      if (seek && dur > 0) {
        const v = Math.round((cur / dur) * 1000);
        if (!seek.matches(':active')) seek.value = String(v);
        setRangeFill(seek, (v / 10) + '%');
      }

      if (skipIntroBtn) {
        const inIntro = intro && cur >= intro.start - 1 && cur < intro.end - 1;
        if (inIntro) {
          skipIntroBtn.classList.remove('hidden');
          skipIntroBtn.textContent = 'Skip intro';
          skipIntroBtn.dataset.mode = '';
        } else if (outro && hasNext && cur >= outro.start && cur < (video.duration || outro.end)) {
          skipIntroBtn.classList.remove('hidden');
          skipIntroBtn.textContent = 'Next episode';
          skipIntroBtn.dataset.mode = 'next';
        } else {
          skipIntroBtn.classList.add('hidden');
          skipIntroBtn.dataset.mode = '';
        }
      }

      if (XG.settings.skipIntro && intro && !didSkipIntro && cur >= intro.start + 1 && cur < intro.end) {
        didSkipIntro = true;
        video.currentTime = intro.end;
      }

      saveProgress(false);
    }

    function setPlayingIcon() {
      if (!playBtn) return;
      playBtn.innerHTML = XG.icon(video.paused ? 'play' : 'pause');
    }

    function activity() {
      if (!shell) return;
      shell.classList.remove('idle');
      clearTimeout(idleTimer);
      if (video && !video.paused) {
        idleTimer = setTimeout(() => {
          if (!menu || menu.classList.contains('hidden')) shell.classList.add('idle');
        }, 2800);
      }
    }

    function closeMenu() {
      if (menu) menu.classList.add('hidden');
    }

    function menuItem(label, active, attrs, sub) {
      return '<button class="player-menu-item' + (active ? ' active' : '') + '" ' + attrs + '>' +
        '<span>' + XG.esc(label) + '</span>' + (sub ? '<small>' + XG.esc(sub) + '</small>' : '') +
        (active ? XG.icon('check') : '') + '</button>';
    }

    function openMenu(kind) {
      if (!menu) return;
      if (!menu.classList.contains('hidden') && menu.dataset.kind === kind) {
        closeMenu();
        return;
      }
      let html = '';
      if (kind === 'subs') {
        html += '<div class="player-menu-head">Subtitles</div>' + menuItem('Off', currentSub < 0, 'data-sub="-1"');
        subtitles.forEach((s, i) => {
          html += menuItem(s.label || 'Subtitle ' + (i + 1), currentSub === i, 'data-sub="' + i + '"');
        });
        if (!subtitles.length) html += '<div class="player-menu-empty">No subtitles available</div>';
      } else if (kind === 'servers') {
        html += '<div class="player-menu-head">Servers · ' + AUDIO_LABELS[currentAudio] + '</div>';
        serverKeys.forEach((k) => {
          const ok = audioMap[k].includes(currentAudio);
          html += menuItem(serverLabel(k), k === currentServer, 'data-srv="' + k + '"' + (ok ? '' : ' disabled'), ok ? '' : 'unavailable');
        });
      } else {
        const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
        html += '<div class="player-menu-head">Playback speed</div>';
        speeds.forEach((sp) => {
          html += menuItem(sp === 1 ? 'Normal' : sp + '×', Math.abs(video.playbackRate - sp) < 0.01, 'data-speed="' + sp + '"');
        });
        html += '<div class="player-menu-head">Quality</div>';
        if (hls && hls.levels && hls.levels.length) {
          html += menuItem('Auto', hls.autoLevelEnabled, 'data-q="-1"');
          hls.levels.forEach((lv, i) => {
            const label = (lv.height ? lv.height + 'p' : Math.round(lv.bitrate / 1000) + ' kbps');
            html += menuItem(label, hls.currentLevel === i && !hls.autoLevelEnabled, 'data-q="' + i + '"');
          });
        } else {
          html += '<div class="player-menu-empty">Single quality stream</div>';
        }
      }
      menu.innerHTML = html;
      menu.dataset.kind = kind;
      menu.classList.remove('hidden');
      activity();

      menu.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => {
        selectSubtitle(Number(b.dataset.sub));
        closeMenu();
      }));
      menu.querySelectorAll('[data-srv]').forEach((b) => b.addEventListener('click', async () => {
        const s = b.dataset.srv;
        if (!s || s === currentServer) { closeMenu(); return; }
        closeMenu();
        await switchServer(s);
      }));
      menu.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => {
        video.playbackRate = Number(b.dataset.speed);
        closeMenu();
        XG.toast('Speed ' + video.playbackRate + '×');
      }));
      menu.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
        const q = Number(b.dataset.q);
        if (hls) hls.currentLevel = q >= 0 ? q : -1;
        closeMenu();
        updateQualityBadge();
      }));
    }

    function updateQualityBadge() {
      if (!qualityBadge) return;
      if (!hls) { qualityBadge.textContent = 'Direct'; return; }
      if (hls.currentLevel >= 0 && hls.levels[hls.currentLevel] && hls.levels[hls.currentLevel].height) {
        qualityBadge.textContent = hls.levels[hls.currentLevel].height + 'p';
      } else {
        qualityBadge.textContent = 'Auto';
      }
    }

    function destroyHls() {
      if (hls) {
        try { hls.destroy(); } catch {}
        hls = null;
      }
    }

    function clearTracks() {
      video.querySelectorAll('track').forEach((t) => t.remove());
      blobs.forEach((b) => { try { URL.revokeObjectURL(b); } catch {} });
      blobs = [];
      currentSub = -1;
    }

    function setServerChips() {
      XG.$$('#serverChips .server-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.server === currentServer);
      });
    }

    function setAudioButtons() {
      XG.$$('#audioToggle button').forEach((b) => b.classList.toggle('active', b.dataset.audio === currentAudio));
    }

    async function selectSubtitle(idx) {
      const s = idx >= 0 ? subtitles[idx] : null;
      currentSub = s ? idx : -1;
      video.querySelectorAll('track').forEach((t) => t.remove());
      if (!s) {
        for (const t of Array.from(video.textTracks || [])) t.mode = 'disabled';
        return;
      }
      const ref = currentRef;
      let src = XG.subUrl(s.file, ref);
      try {
        if (s.offset) {
          const res = await fetch(src);
          let txt = await res.text();
          txt = shiftVtt(txt, Number(s.offset) || 0);
          const blob = URL.createObjectURL(new Blob([txt], { type: 'text/vtt' }));
          blobs.push(blob);
          src = blob;
        }
      } catch {}
      const tr = document.createElement('track');
      tr.kind = 'subtitles';
      tr.label = s.label || 'Subtitle';
      tr.srclang = 'en';
      tr.src = src;
      tr.default = true;
      video.appendChild(tr);
      const track = video.textTracks[video.textTracks.length - 1];
      if (track) track.mode = 'showing';
    }

    function shiftVtt(text, offset) {
      const parse = (t) => {
        const m = t.replace(',', '.').match(/(\d+):(\d+):(\d+)\.(\d+)/);
        if (!m) return 0;
        return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number('0.' + m[4]);
      };
      const fmt = (s) => {
        if (s < 0) s = 0;
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = Math.floor(s % 60);
        const ms = Math.round((s - Math.floor(s)) * 1000);
        return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0') + '.' + String(ms).padStart(3, '0');
      };
      return text.replace(/(\d{1,2}:\d{2}:\d{2}[.,]\d{3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{3})/g, (m, a, b) => {
        return fmt(parse(a) + offset) + ' --> ' + fmt(parse(b) + offset);
      });
    }

    let currentRef = '';

    function serverChipsHtml() {
      return serverKeys.map((k) => {
        const ok = audioMap[k].includes(currentAudio);
        return '<button class="server-chip' + (k === currentServer ? ' active' : '') + (ok ? '' : ' disabled') + '" data-server="' + k + '"' + (ok ? '' : ' disabled') + '>' +
          '<span class="dot' + (ok ? '' : ' off') + '"></span>' + XG.esc(serverLabel(k)) + '</button>';
      }).join('');
    }

    function bindServerChips() {
      XG.$$('#serverChips .server-chip').forEach((chip) => {
        chip.addEventListener('click', async () => {
          if (chip.classList.contains('active') || chip.disabled) return;
          const s = chip.dataset.server;
          if (!s || !audioMap[s].includes(currentAudio)) return;
          await switchServer(s);
        });
      });
    }

    async function switchServer(s) {
      if (!audioMap[s] || !audioMap[s].includes(currentAudio)) return;
      const at = video.currentTime || 0;
      currentServer = s;
      XG.settings.server = s;
      XG.saveSettings();
      setServerChips();
      failedServers = new Set();
      fallbackTries = 0;
      await loadStream(at);
    }

    async function switchAudio(k) {
      if (k === currentAudio) return;
      if (!serverKeys.some((s) => audioMap[s].includes(k))) return;
      const at = video.currentTime || 0;
      currentAudio = k;
      XG.settings.audio = k;
      XG.saveSettings();
      setAudioButtons();
      const canStay = audioMap[currentServer] && audioMap[currentServer].includes(k);
      if (!canStay) {
        const next = serverKeys.find((s) => audioMap[s].includes(k));
        if (next) currentServer = next;
      }
      const wrap = XG.$('#serverChips');
      if (wrap) { wrap.innerHTML = serverChipsHtml(); bindServerChips(); }
      setServerChips();
      failedServers = new Set();
      fallbackTries = 0;
      await loadStream(at);
    }

    function showStreamError(message) {
      showMsg('<h3>Stream unavailable</h3><p>' + XG.esc(message || 'This server did not respond. Try another episode or server.') + '</p>' +
        '<button class="btn btn-primary btn-sm" id="msgRetry" style="margin-top:14px">' + XG.icon('refresh') + 'Retry</button>');
      const r = XG.$('#msgRetry');
      if (r) r.addEventListener('click', () => { failedServers = new Set(); fallbackTries = 0; loadStream(0); });
    }

    async function fallback() {
      failedServers.add(currentServer);
      if (fallbackTries >= 4) {
        showStreamError('Every server refused the connection. Try another episode or come back later.');
        return;
      }
      fallbackTries++;
      const next = serverKeys.find((s) => s !== currentServer && !failedServers.has(s) && audioMap[s].includes(currentAudio));
      if (!next) {
        showStreamError('No other server supports this audio track right now.');
        return;
      }
      currentServer = next;
      setServerChips();
      XG.toast('Switched to ' + serverLabel(next));
      const at = video.currentTime || 0;
      await loadStream(at);
    }

    async function loadStream(seekTo) {
      const token = ++streamToken;
      destroyHls();
      clearTracks();
      intro = null;
      outro = null;
      didSkipIntro = false;
      closeMenu();
      showMsg('<div class="spinner"></div><h3>Preparing stream</h3><p>Connecting to ' + XG.esc(serverLabel(currentServer)) + '…</p>');

      let data;
      try {
        data = await XG.api('/watch/' + encodeURIComponent(a.id) + '/episode/' + ep + '/' + currentServer, { ttl: 0 });
      } catch (e) {
        if (token !== streamToken) return;
        fallback();
        return;
      }
      if (token !== streamToken) return;

      let audioData = data[currentAudio];
      if (!audioData || !audioData.sources || !audioData.sources.length) {
        const alt = AUDIO_ORDER.find((k) => data[k] && data[k].sources && data[k].sources.length);
        if (alt) {
          currentAudio = alt;
          setAudioButtons();
          audioData = data[alt];
        }
      }
      if (!audioData || !audioData.sources || !audioData.sources.length) {
        fallback();
        return;
      }

      const src = audioData.sources[0];
      const ref = (audioData.headers && (audioData.headers.Referer || audioData.headers.referer)) || '';
      const origin = (audioData.headers && (audioData.headers.Origin || audioData.headers.origin)) || '';
      currentRef = ref;
      intro = audioData.intro || null;
      outro = audioData.outro || null;
      subtitles = (audioData.subtitles || []).filter((s) => (s.kind || 'captions') !== 'thumbnails');

      const isHls = src.isM3U8 || /\.m3u8(\?|$)/i.test(src.url);
      const startAt = Number(seekTo) > 1 ? Number(seekTo) : resumeAt;

      if (!isHls) {
        video.src = XG.streamUrl(src.url, ref, origin);
        const onMeta = () => {
          if (startAt) { try { video.currentTime = startAt; } catch {} }
          video.play().catch(() => showPlayPrompt());
          hideMsg();
        };
        video.addEventListener('loadedmetadata', onMeta, { once: true });
        video.load();
        setupSubtitleDefault();
        return;
      }

      if (!window.Hls) {
        showMsg('<h3>Player unavailable</h3><p>The HLS engine failed to load. Restart JustX and try again.</p>');
        return;
      }

      if (!window.Hls.isSupported()) {
        video.src = XG.hlsUrl(src.url, ref, origin);
        video.addEventListener('loadedmetadata', () => {
          if (startAt) { try { video.currentTime = startAt; } catch {} }
          video.play().catch(() => showPlayPrompt());
          hideMsg();
        }, { once: true });
        setupSubtitleDefault();
        return;
      }

      hls = new window.Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 60,
        maxBufferLength: 40,
        maxMaxBufferLength: 90,
        manifestLoadingMaxRetry: 2,
        manifestLoadingRetryDelay: 800,
        levelLoadingMaxRetry: 2,
        fragLoadingMaxRetry: 2,
        startLevel: -1,
      });

      hls.loadSource(XG.hlsUrl(src.url, ref, origin));

      hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        if (token !== streamToken) return;
        hideMsg();
        updateQualityBadge();
        try { video.play().catch(() => showPlayPrompt()); } catch {}
      });

      hls.on(window.Hls.Events.LEVEL_SWITCHED, () => updateQualityBadge());

      hls.on(window.Hls.Events.ERROR, (evt, payload) => {
        if (token !== streamToken || !payload || !payload.fatal) return;
        console.warn('HLS fatal', payload.type, payload.details);
        fallback();
      });

      hls.attachMedia(video);
      video.addEventListener('loadedmetadata', () => {
        if (token !== streamToken) return;
        if (startAt) { try { video.currentTime = startAt; } catch {} }
        setupSubtitleDefault();
      }, { once: true });
    }

    async function setupSubtitleDefault() {
      if (!subtitles.length || currentSub >= 0) return;
      const preferred = subtitles.findIndex((s) => s.default);
      const idx = preferred >= 0 ? preferred : 0;
      try { await selectSubtitle(idx); } catch { currentSub = -1; }
    }

    function showPlayPrompt() {
      showMsg('<h3>Ready to play</h3><p>Autoplay was blocked by the system. Press play to start.</p>' +
        '<button class="btn btn-primary btn-sm" id="msgPlay" style="margin-top:14px">' + XG.icon('play') + 'Play</button>' +
        (currentSub >= 0 ? '' : '<button class="btn btn-ghost btn-sm" id="msgNoSub" style="margin-top:14px;margin-left:8px">Watch without subtitles</button>'));
      const p = XG.$('#msgPlay');
      if (p) p.addEventListener('click', () => { hideMsg(); video.play().catch(() => {}); });
      const n = XG.$('#msgNoSub');
      if (n) n.addEventListener('click', () => { hideMsg(); video.play().catch(() => {}); });
    }

    /* ---------- player events ---------- */

    video.addEventListener('click', () => {
      if (video.paused) video.play().catch(() => {}); else video.pause();
    });
    video.addEventListener('play', () => { setPlayingIcon(); hideMsg(); activity(); });
    video.addEventListener('pause', () => { setPlayingIcon(); clearTimeout(idleTimer); shell.classList.remove('idle'); saveProgress(true); });
    video.addEventListener('timeupdate', updateTime);
    video.addEventListener('durationchange', updateTime);
    video.addEventListener('loadedmetadata', updateTime);
    video.addEventListener('ended', () => {
      saveProgress(true);
      if (XG.settings.autoplay && hasNext) {
        XG.go('#/watch/' + encodeURIComponent(a.id) + '/' + (ep + 1) + '?server=' + encodeURIComponent(currentServer));
      }
    });
    video.addEventListener('error', () => {
      if (!hls) fallback();
    });
    video.addEventListener('dblclick', toggleFullscreen);

    playBtn.addEventListener('click', () => {
      if (video.paused) video.play().catch(() => {}); else video.pause();
    });
    XG.$('#prevEp').addEventListener('click', () => {
      if (hasPrev) { saveProgress(true); XG.go('#/watch/' + encodeURIComponent(a.id) + '/' + (ep - 1) + '?server=' + encodeURIComponent(currentServer)); }
    });
    XG.$('#nextEp').addEventListener('click', () => {
      if (hasNext) { saveProgress(true); XG.go('#/watch/' + encodeURIComponent(a.id) + '/' + (ep + 1) + '?server=' + encodeURIComponent(currentServer)); }
    });

    seek.addEventListener('input', () => {
      if (!video.duration) return;
      const pct = Number(seek.value) / 1000;
      setRangeFill(seek, pct * 100);
      video.currentTime = pct * video.duration;
    });
    seek.addEventListener('change', () => { saveProgress(true); });

    volume.addEventListener('input', () => {
      const v = Number(volume.value) / 100;
      video.volume = v;
      video.muted = v === 0;
      volume.style.setProperty('--vol', volume.value + '%');
      XG.settings.volume = v;
      XG.settings.muted = video.muted;
      XG.saveSettings();
      updateMuteIcon();
    });
    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.volume === 0) { video.volume = 1; volume.value = '100'; volume.style.setProperty('--vol', '100%'); }
      XG.settings.muted = video.muted;
      XG.saveSettings();
      updateMuteIcon();
    });

    XG.$('#serverBtn').addEventListener('click', (e) => { e.stopPropagation(); openMenu('servers'); });
    XG.$('#ccBtn').addEventListener('click', (e) => { e.stopPropagation(); openMenu('subs'); });
    XG.$('#settingsBtn2').addEventListener('click', (e) => { e.stopPropagation(); openMenu('settings'); });
    XG.$('#fsBtn').addEventListener('click', toggleFullscreen);

    skipIntroBtn.addEventListener('click', () => {
      if (skipIntroBtn.dataset.mode === 'next' && hasNext) {
        saveProgress(true);
        XG.go('#/watch/' + encodeURIComponent(a.id) + '/' + (ep + 1) + '?server=' + encodeURIComponent(currentServer));
      } else if (intro) {
        video.currentTime = intro.end;
        didSkipIntro = true;
      }
    });

    function toggleFullscreen() {
      const on = !document.body.classList.contains('player-fullscreen');
      document.body.classList.toggle('player-fullscreen', on);
      XG.postHost({ type: on ? 'fullscreen' : 'exitFullscreen' });
    }

    shell.addEventListener('mousemove', activity);
    shell.addEventListener('mouseenter', activity);
    shell.addEventListener('mouseleave', () => {
      if (video && !video.paused && (!menu || menu.classList.contains('hidden'))) shell.classList.add('idle');
    });
    shell.addEventListener('click', (e) => {
      if (!menu || menu.classList.contains('hidden')) return;
      if (!e.target.closest('#playerMenu') && !e.target.closest('#serverBtn') && !e.target.closest('#ccBtn') && !e.target.closest('#settingsBtn2')) closeMenu();
    });

    /* server chips + audio */
    bindServerChips();
    XG.$$('#audioToggle button').forEach((b) => {
      b.addEventListener('click', () => switchAudio(b.dataset.audio));
    });

    /* keyboard */
    function onKey(e) {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        if (video.paused) video.play().catch(() => {}); else video.pause();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault(); video.currentTime = Math.max(0, video.currentTime - (e.shiftKey ? 30 : 10));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault(); video.currentTime = Math.min(video.duration || 0, video.currentTime + (e.shiftKey ? 30 : 10));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        adjustVolume(0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        adjustVolume(-0.05);
      } else if (e.key === 'm') {
        video.muted = !video.muted;
        XG.settings.muted = video.muted;
        XG.saveSettings();
        updateMuteIcon();
      } else if (e.key === 'f') {
        toggleFullscreen();
      } else if (e.key === 'n' && hasNext) {
        XG.go('#/watch/' + encodeURIComponent(a.id) + '/' + (ep + 1) + '?server=' + encodeURIComponent(currentServer));
      } else if (e.key === 'p' && hasPrev) {
        XG.go('#/watch/' + encodeURIComponent(a.id) + '/' + (ep - 1) + '?server=' + encodeURIComponent(currentServer));
      } else if (e.key === 'Escape') {
        if (document.body.classList.contains('player-fullscreen')) {
          document.body.classList.remove('player-fullscreen');
          XG.postHost({ type: 'exitFullscreen' });
        } else {
          closeMenu();
        }
      }
    }
    function adjustVolume(delta) {
      const next = clamp01(video.volume + delta);
      video.volume = next;
      video.muted = next === 0;
      volume.value = String(Math.round(next * 100));
      volume.style.setProperty('--vol', volume.value + '%');
      XG.settings.volume = next;
      XG.settings.muted = video.muted;
      XG.saveSettings();
      updateMuteIcon();
    }
    function clamp01(v) { return Math.min(1, Math.max(0, v)); }
    document.addEventListener('keydown', onKey);

    /* cleanup */
    XG.onCleanup(() => {
      saveProgress(true);
      clearTimeout(idleTimer);
      document.removeEventListener('keydown', onKey);
      destroyHls();
      blobs.forEach((b) => { try { URL.revokeObjectURL(b); } catch {} });
      try { video.pause(); video.removeAttribute('src'); video.load(); } catch {}
    });

    /* go */
    loadStream(0);

    /* mark as watched (does not clobber resume position) */
    XG.saveAnimeHistory(
      { id: a.id, title: a.title, cover: n.cover, banner: n.banner, type: a.format, year: XG.yearOf(a), episodes: a.episodes },
      ep, resumeAt > 0 ? resumeAt : null, 0
    );
  };
})();
