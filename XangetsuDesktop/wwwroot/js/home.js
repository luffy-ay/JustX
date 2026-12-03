/* ============================================================
   Home
   ============================================================ */
(function () {
  'use strict';
  const XG = window.XG;

  function heroSlide(item, i, active) {
    const a = XG.normAnime(item);
    if (!a) return '';
    const title = XG.titleOf(a.title);
    const ep = (XG.history.anime[String(a.id)] || {}).lastEp || 1;
    const meta = [];
    if (a.type) meta.push('<span class="badge solid">' + XG.esc(XG.fmtType(a.type)) + '</span>');
    if (a.year) meta.push('<span class="badge">' + XG.esc(a.year) + '</span>');
    if (a.status) meta.push('<span class="badge">' + XG.esc(XG.statusLabel(a.status)) + '</span>');
    if (a.episodes) meta.push('<span class="badge">' + XG.esc(a.episodes) + ' episodes</span>');
    else if (a.latestEpisode) meta.push('<span class="badge">Episode ' + XG.esc(a.latestEpisode) + '</span>');

    return (
      '<div class="hero-slide' + (active ? ' active' : '') + '" data-slide="' + i + '">' +
        '<div class="hero-bg" style="background-image:url(\'' + XG.esc(XG.img(a.banner || a.cover)) + '\')"></div>' +
        '<div class="hero-content">' +
          '<div class="hero-eyebrow">Trending now</div>' +
          '<h1 class="hero-title">' + XG.esc(title) + '</h1>' +
          '<div class="hero-meta">' + meta.join('') + '</div>' +
          '<p class="hero-desc">' + XG.esc(XG.cleanText(a.description)) + '</p>' +
          '<div class="hero-actions">' +
            '<a class="btn btn-primary" href="#/watch/' + encodeURIComponent(a.id) + '/' + encodeURIComponent(ep) + '">' +
              XG.icon('play') + (ep > 1 ? 'Resume episode ' + ep : 'Watch now') +
            '</a>' +
            '<a class="btn btn-ghost" href="#/anime/' + encodeURIComponent(a.id) + '">' + XG.icon('info') + 'Details</a>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  XG.renderHome = async function (seq) {
    const view = XG.$('#view');
    view.innerHTML = '<div class="home-page">' + XG.skeletonHome() + '</div>';

    const [home, mangaHome] = await Promise.all([
      XG.api('/home', { ttl: 300000 }),
      XG.api('/manga/home', { ttl: 300000 }).catch(() => null),
    ]);
    if (seq !== XG.navSeq) return;

    const trending = (home.trending || []).map(XG.normAnime).filter(Boolean);
    const slides = trending.slice(0, 6);

    let html = '<div class="home-page">';

    if (slides.length) {
      html +=
        '<section class="hero" id="hero">' +
          slides.map((s, i) => heroSlide(s, i, i === 0)).join('') +
          '<div class="hero-dots">' +
            slides.map((_, i) => '<button class="hero-dot' + (i === 0 ? ' active' : '') + '" data-hero-dot="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>').join('') +
          '</div>' +
        '</section>';
    }

    const cont = []
      .concat(XG.historyEntries('anime').map((h) => ({ kind: 'anime', h })))
      .concat(XG.historyEntries('manga').map((h) => ({ kind: 'manga', h })))
      .sort((a, b) => (b.h.updatedAt || 0) - (a.h.updatedAt || 0))
      .slice(0, 10);

    if (cont.length) {
      html += XG.railSection(
        'Continue',
        'Pick up where you left off',
        '#/library?tab=history',
        cont.map((c) => XG.continueCard(c.kind, c.h)).join('')
      );
    }

    if (home.genres && home.genres.length) {
      html +=
        '<section class="section">' +
          '<div class="section-head"><div><div class="section-title">Browse by genre</div>' +
          '<div class="section-sub">Find your next obsession</div></div>' +
          '<a class="section-link" href="#/anime">Explore anime' + XG.icon('chevron-right') + '</a></div>' +
          '<div class="genre-row">' +
            home.genres.map((g) => '<a class="chip" href="#/anime?genre=' + encodeURIComponent(g) + '">' + XG.esc(g) + '</a>').join('') +
          '</div>' +
        '</section>';
    }

    if (trending.length) {
      html += XG.railSection('Trending now', 'The titles everyone is watching',
        '#/anime?sort=trending', trending.map((a) => XG.posterCard(a, 'anime')).join(''));
    }

    if (home.latestEpisode && home.latestEpisode.length) {
      html += XG.railSection('Latest episodes', 'Freshly aired',
        '#/anime?sort=trending', home.latestEpisode.slice(0, 14).map((a) => XG.posterCard(a, 'anime')).join(''));
    }

    if (home.airing && home.airing.length) {
      html += XG.railSection('Top airing', 'Currently on the air',
        '#/anime?status=RELEASING', home.airing.slice(0, 14).map((a) => XG.posterCard(a, 'anime')).join(''));
    }

    if (home.popular && home.popular.length) {
      html += XG.railSection('Most popular', 'All-time community favourites',
        '#/anime', home.popular.slice(0, 14).map((a) => XG.posterCard(a, 'anime')).join(''));
    }

    if (home.favourite && home.favourite.length) {
      html += XG.railSection('Favourites', 'Loved by ProjectJust',
        '#/anime?sort=trending', home.favourite.slice(0, 14).map((a) => XG.posterCard(a, 'anime')).join(''));
    }

    if (home.latestCompleted && home.latestCompleted.length) {
      html += XG.railSection('Latest completed', 'Binge from start to finish',
        '#/anime?status=FINISHED', home.latestCompleted.slice(0, 14).map((a) => XG.posterCard(a, 'anime')).join(''));
    }

    if (home.upcoming && home.upcoming.length) {
      html += XG.railSection('Top upcoming', 'Mark your calendar',
        '#/anime?status=NOT_YET_RELEASED', home.upcoming.slice(0, 14).map((a) => XG.posterCard(a, 'anime')).join(''));
    }

    if (mangaHome && mangaHome.spotlight && mangaHome.spotlight.length) {
      html += XG.railSection('From the manga shelf', 'Read the original story',
        '#/manga', mangaHome.spotlight.slice(0, 14).map((m) => XG.posterCard(m, 'manga')).join(''));
    }

    html += '<div class="home-footer">JustX · an independent desktop client</div></div>';
    view.innerHTML = html;

    /* hero rotation */
    if (slides.length > 1) {
      const hero = XG.$('#hero');
      let index = 0;
      let timer = 0;
      let paused = false;

      const show = (n) => {
        index = (n + slides.length) % slides.length;
        XG.$$('.hero-slide', hero).forEach((s, i) => s.classList.toggle('active', i === index));
        XG.$$('.hero-dot', hero).forEach((d, i) => d.classList.toggle('active', i === index));
      };
      const tick = () => {
        if (!paused) show(index + 1);
      };
      timer = setInterval(tick, 9000);

      XG.$$('.hero-dot', hero).forEach((d) => {
        d.addEventListener('click', () => {
          show(Number(d.dataset.heroDot));
          clearInterval(timer);
          timer = setInterval(tick, 9000);
        });
      });
      hero.addEventListener('mouseenter', () => { paused = true; });
      hero.addEventListener('mouseleave', () => { paused = false; });

      XG.onCleanup(() => clearInterval(timer));
    }
  };
})();
